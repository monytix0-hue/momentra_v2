/**
 * WP-P2.8 — Shared approval policy + request lifecycle commands.
 * SEC-P16-05: no Owner/Admin/single-owner self-approval exceptions.
 * Does not execute deferred domain engines (stock/creative/finance).
 */
import { randomUUID, createHash } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordBizCommandSideEffects } from './events';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { assertIndependentApprover } from './authz/approval-independence';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertValidRiskClassOrThrow,
  assertValidRoleTemplateOrThrow,
  evaluateApprovalRequirement,
} from './approval-policy';
import { assertIsoCurrencyCode, parseMoneyDecimal, parseQuantityDecimal } from './decimal';
import { rejectClientRiskSupply, classifyCommandRisk } from './risk-classification';
import {
  resolveAuthoritativeRiskFacts,
  rejectClientRiskFactSupply,
  isFinanceRiskCommand,
} from './risk-facts';
import { assertActiveCompanyMember } from './membership-authz';

const DOMAIN = 'BUSINESS';

export const P28_APPROVAL_LIFECYCLE_COMMANDS = [
  'ConfigureApprovalPolicy',
  'SubmitApprovalRequest',
  'ApproveRequest',
  'RejectRequest',
  'WithdrawApprovalRequest',
] as const;

export type P28ApprovalLifecycleCommand = (typeof P28_APPROVAL_LIFECYCLE_COMMANDS)[number];

/** Domain-gated approval commands — remain unavailable until their engines ship. */
export const P28_DEFERRED_APPROVAL_DOMAIN_COMMANDS = [
  'ApproveStockRequest',
  'ApproveOrReleaseProductionPlan',
  'SubmitCreativeForApproval',
  'DecideCreativeApproval',
] as const;

export interface ConfigureApprovalPolicyInput {
  companyId: string;
  momentId?: string | null;
  actionCode: string;
  currencyCode: string;
  thresholdAmount?: string | number | null;
  thresholdQuantity?: string | number | null;
  quantityUomId?: string | null;
  roleTemplateId?: string | null;
  locationId?: string | null;
  riskClass?: string | null;
  requiresApproval: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
  ruleId?: string | null;
  expectedVersion?: number;
  actorUserId?: string;
  ownerUserId?: string;
}

export interface SubmitApprovalRequestInput {
  companyId: string;
  momentId?: string | null;
  actionCode: string;
  targetCommandId?: string | null;
  payload: Record<string, unknown>;
  currencyCode?: string;
  amount?: string | number | null;
  quantity?: string | number | null;
  quantityUomId?: string | null;
  locationId?: string | null;
  riskClass?: unknown;
  actorUserId?: string;
}

export interface DecideApprovalInput {
  companyId: string;
  approvalRequestId: string;
  expectedVersion: number;
  decisionNote?: string | null;
  actorUserId?: string;
}

export interface WithdrawApprovalInput {
  companyId: string;
  approvalRequestId: string;
  expectedVersion: number;
  actorUserId?: string;
}

function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function canonicalPayload(payload: Record<string, unknown>): Record<string, unknown> {
  // Stable JSON: sort top-level keys for fingerprinting.
  const keys = Object.keys(payload).sort();
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = payload[k];
  return out;
}

/**
 * Design SM: approved → stale on source_or_policy_changed.
 * Durable status vocabulary maps stale → EXPIRED.
 * PENDING / REJECTED / WITHDRAWN / already-EXPIRED are not mutated.
 * Only same company + action_code; moment filter: company-wide change
 * invalidates all matching action APPROVED rows; moment-scoped change
 * invalidates that moment's rows and company-wide (moment_id NULL) rows.
 */
async function expireApprovedOnPolicyChange(
  client: PoolClient,
  companyId: string,
  actionCode: string,
  momentId: string | null,
  actorUserId: string
): Promise<{ count: number; expiredRequestIds: string[] }> {
  const r = await client.query<{ approval_request_id: string }>(
    `UPDATE biz.approval_request
     SET status = 'EXPIRED', updated_at = now(), updated_by_user_id = $4, version = version + 1
     WHERE company_id = $1
       AND action_code = $2
       AND status = 'APPROVED'
       AND (
         $3::uuid IS NULL
         OR moment_id IS NULL
         OR moment_id = $3
       )
     RETURNING approval_request_id`,
    [companyId, actionCode, momentId, actorUserId]
  );
  return {
    count: r.rowCount ?? 0,
    expiredRequestIds: r.rows.map((row) => row.approval_request_id),
  };
}

export async function configureApprovalPolicyCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: ConfigureApprovalPolicyInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.policy.configure',
    requiredPermissions: ['PERM-GOV-SETTINGS-WRITE'],
    resource: { companyId: body.companyId, financialSensitivity: 'governance', state: 'ACTIVE' },
  });

  const currency = assertIsoCurrencyCode(body.currencyCode);
  const actionCode = body.actionCode.trim();
  if (!actionCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'actionCode is required.', 400);
  }
  let threshold: string | null = null;
  if (body.thresholdAmount !== null && body.thresholdAmount !== undefined && body.thresholdAmount !== '') {
    threshold = parseMoneyDecimal(body.thresholdAmount, currency, {
      allowZero: true,
      field: 'thresholdAmount',
    });
  }

  let thresholdQuantity: string | null = null;
  let quantityUomId: string | null = body.quantityUomId ?? null;
  const hasQty =
    body.thresholdQuantity !== null &&
    body.thresholdQuantity !== undefined &&
    body.thresholdQuantity !== '';
  if (hasQty !== Boolean(quantityUomId)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'thresholdQuantity and quantityUomId must be configured together.',
      400,
      { reasonCode: 'QTY_UOM_PAIR_REQUIRED' }
    );
  }
  if (hasQty) {
    thresholdQuantity = parseQuantityDecimal(body.thresholdQuantity as string | number, {
      maxScale: 6,
      field: 'thresholdQuantity',
    });
    if (!(Number(thresholdQuantity) > 0)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'thresholdQuantity must be positive.', 400);
    }
    const uom = await client.query<{ uom_id: string; company_id: string | null }>(
      `SELECT uom_id, company_id FROM biz.unit_of_measure WHERE uom_id = $1`,
      [quantityUomId]
    );
    if (!uom.rows[0] || (uom.rows[0].company_id && uom.rows[0].company_id !== body.companyId)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'quantityUomId is not valid for this company.', 400, {
        reasonCode: 'INVALID_QUANTITY_UOM',
      });
    }
  }

  let roleTemplateId: string | null = body.roleTemplateId ?? null;
  if (roleTemplateId) {
    roleTemplateId = normalizeRoleTemplateId(roleTemplateId) ?? roleTemplateId;
    assertValidRoleTemplateOrThrow(roleTemplateId);
  }
  assertValidRiskClassOrThrow(body.riskClass ?? null);
  const riskClass = body.riskClass ?? null;

  let locationId: string | null = body.locationId ?? null;
  if (locationId) {
    const loc = await client.query<{ location_id: string; company_id: string }>(
      `SELECT location_id, company_id FROM biz.location WHERE location_id = $1`,
      [locationId]
    );
    if (!loc.rows[0] || loc.rows[0].company_id !== body.companyId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'locationId is not valid for this company.', 400, {
        reasonCode: 'INVALID_LOCATION',
      });
    }
  }

  const effectiveFrom = body.effectiveFrom;
  const effectiveTo = body.effectiveTo ?? null;
  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'effectiveTo must be on or after effectiveFrom.', 400);
  }

  const momentId = body.momentId ?? null;
  let ruleId = body.ruleId ?? null;
  let version = 1;

  if (ruleId) {
    const existing = await client.query<{ version: string; company_id: string }>(
      `SELECT version, company_id FROM biz.approval_threshold_rule WHERE rule_id = $1 FOR UPDATE`,
      [ruleId]
    );
    if (!existing.rows[0] || existing.rows[0].company_id !== body.companyId) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Approval policy rule not found.', 404);
    }
    const current = Number(existing.rows[0].version);
    if (body.expectedVersion !== undefined && body.expectedVersion !== current) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Approval policy version conflict.', 409);
    }
    version = current + 1;
    await client.query(
      `UPDATE biz.approval_threshold_rule SET
         moment_id = $2, action_code = $3, currency_code = $4, threshold_amount = $5,
         threshold_quantity = $6, quantity_uom_id = $7, role_template_id = $8, location_id = $9,
         risk_class = $10,
         requires_approval = $11, effective_from = $12::date, effective_to = $13::date,
         version = $14, updated_at = now(), updated_by_user_id = $15
       WHERE rule_id = $1`,
      [
        ruleId,
        momentId,
        actionCode,
        currency,
        threshold,
        thresholdQuantity,
        quantityUomId,
        roleTemplateId,
        locationId,
        riskClass,
        body.requiresApproval,
        effectiveFrom,
        effectiveTo,
        version,
        ctx.userId,
      ]
    );
  } else {
    ruleId = randomUUID();
    await client.query(
      `INSERT INTO biz.approval_threshold_rule (
         rule_id, company_id, moment_id, action_code, currency_code, threshold_amount,
         threshold_quantity, quantity_uom_id, role_template_id, location_id, risk_class,
         requires_approval, effective_from, effective_to, version,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::date,$14::date,1,$15,$15)`,
      [
        ruleId,
        body.companyId,
        momentId,
        actionCode,
        currency,
        threshold,
        thresholdQuantity,
        quantityUomId,
        roleTemplateId,
        locationId,
        riskClass,
        body.requiresApproval,
        effectiveFrom,
        effectiveTo,
        ctx.userId,
      ]
    );
  }

  const expired = await expireApprovedOnPolicyChange(
    client,
    body.companyId,
    actionCode,
    momentId,
    ctx.userId
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ApprovalPolicyConfigured',
    commandId: 'ConfigureApprovalPolicy',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'APPROVAL_POLICY',
    aggregateId: ruleId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      ruleId,
      companyId: body.companyId,
      momentId,
      actionCode,
      currencyCode: currency,
      thresholdAmount: threshold,
      thresholdQuantity,
      quantityUomId,
      roleTemplateId,
      locationId,
      riskClass,
      requiresApproval: body.requiresApproval,
      version,
      expiredApprovedCount: expired.count,
      expiredRequestIds: expired.expiredRequestIds,
      invalidationEvent: 'source_or_policy_changed',
    },
    auditActionCode: 'BIZ_APPROVAL_POLICY_CONFIGURE',
    auditResourceType: 'APPROVAL_POLICY',
    auditResourceId: ruleId,
    afterSnapshot: {
      ruleId,
      companyId: body.companyId,
      actionCode,
      requiresApproval: body.requiresApproval,
      version,
      expiredApprovedCount: expired.count,
      expiredRequestIds: expired.expiredRequestIds,
    },
  });

  if (expired.expiredRequestIds.length > 0) {
    await recordBizCommandSideEffects(client, ctx, {
      eventName: 'ApprovalRequestsStaled',
    commandId: 'ConfigureApprovalPolicy',
    companyId: body.companyId,
      domainCode: DOMAIN,
      aggregateType: 'APPROVAL_REQUEST',
      aggregateId: expired.expiredRequestIds[0]!,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: {
        companyId: body.companyId,
        actionCode,
        momentId,
        ruleId,
        policyVersion: version,
        expiredRequestIds: expired.expiredRequestIds,
        reason: 'source_or_policy_changed',
      },
      auditActionCode: 'BIZ_APPROVAL_STALE',
      auditResourceType: 'APPROVAL_REQUEST',
      auditResourceId: expired.expiredRequestIds[0]!,
      afterSnapshot: {
        status: 'EXPIRED',
        expiredRequestIds: expired.expiredRequestIds,
        triggeringRuleId: ruleId,
      },
    });
  }

  return {
    commandId: 'ConfigureApprovalPolicy',
    ruleId,
    companyId: body.companyId,
    momentId,
    actionCode,
    currencyCode: currency,
    thresholdAmount: threshold,
    thresholdQuantity,
    quantityUomId,
    roleTemplateId,
    locationId,
    riskClass,
    requiresApproval: body.requiresApproval,
    effectiveFrom,
    effectiveTo,
    version,
    expiredApprovedCount: expired.count,
    expiredRequestIds: expired.expiredRequestIds,
    domainEventId,
  };
}

export async function submitApprovalRequestCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: SubmitApprovalRequestInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.submit',
    requiredPermissions: ['PERM-APPR-SUBMIT'],
    resource: {
      companyId: body.companyId,
      momentId: body.momentId ?? undefined,
      financialSensitivity: 'none',
      state: 'ACTIVE',
    },
  });

  const actionCode = body.actionCode.trim();
  const payload = canonicalPayload(body.payload ?? {});
  const businessPayloadHash = hashPayload(payload);
  const approvalRequestId = randomUUID();

  // Snapshot policy + original command evidence into payload_json (immutable after insert).
  rejectClientRiskSupply(body.riskClass);
  rejectClientRiskFactSupply(payload);
  const currency = body.currencyCode ? assertIsoCurrencyCode(body.currencyCode) : access.company.baseCurrencyCode;
  const targetCommandId = body.targetCommandId ?? actionCode;
  const riskFacts = isFinanceRiskCommand(targetCommandId)
    ? await resolveAuthoritativeRiskFacts(client, ctx, {
        commandId: targetCommandId,
        companyId: body.companyId,
        payload,
      })
    : {
        facts: {},
        evidenceRefs: [],
        evidenceVersion: null as string | null,
        reasonCode: 'NO_FINANCE_RISK_RESOLVER',
      };
  const riskOutcome = classifyCommandRisk({
    commandId: targetCommandId,
    companyId: body.companyId,
    facts: riskFacts.facts,
  });
  const evaluation = await evaluateApprovalRequirement(client, {
    companyId: body.companyId,
    momentId: body.momentId ?? null,
    actionCode,
    currencyCode: currency,
    amount: body.amount ?? null,
    quantity: body.quantity ?? null,
    quantityUomId: body.quantityUomId ?? null,
    locationId: body.locationId ?? null,
    requesterRoleTemplateId: roleId,
    riskClass: riskOutcome.status === 'CLASSIFIED' ? riskOutcome.evidence.result : null,
    riskClassificationAvailable: riskOutcome.status === 'CLASSIFIED',
    failClosedOnUnresolvedEvidence: true,
  });
  if (evaluation.outcome === 'EVALUATION_BLOCKED') {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'Approval policy cannot be evaluated because required evidence is unresolved.',
      403,
      {
        reasonCode: 'APPROVAL_EVALUATION_BLOCKED',
        unresolvedEvidence: evaluation.unresolvedEvidence,
        riskUnavailableReason:
          riskOutcome.status === 'UNAVAILABLE' ? riskOutcome.reasonCode : riskFacts.reasonCode ?? null,
      }
    );
  }
  const snapPayload = {
    originalCommand: {
      commandId: targetCommandId,
      actionCode,
      payload,
      businessPayloadHash,
    },
    _approvalMeta: {
      schemaVersion: 'biz.v1',
      submittedAt: new Date().toISOString(),
      correlationId: ctx.correlationId,
      companyId: body.companyId,
      momentId: body.momentId ?? null,
      requesterUserId: ctx.userId,
      policyCurrencyCode: currency,
      amount: body.amount ?? null,
      quantity: body.quantity ?? null,
      quantityUomId: body.quantityUomId ?? null,
      locationId: body.locationId ?? null,
      requesterRoleTemplateId: roleId,
      evaluationReasonCode: evaluation.reasonCode,
      evaluationOutcome: evaluation.outcome,
      policyRuleId: evaluation.triggeringRules[0]?.ruleId ?? evaluation.matchedRules[0]?.ruleId ?? null,
      policyVersion: evaluation.triggeringRules[0]?.version ?? evaluation.matchedRules[0]?.version ?? null,
      triggeringRuleIds: evaluation.triggeringRules.map((r) => r.ruleId),
      approvalRequiredAtSubmit: evaluation.required,
      riskClassification: {
        status: riskOutcome.status,
        result: riskOutcome.status === 'CLASSIFIED' ? riskOutcome.evidence.result : null,
        classificationVersion:
          riskOutcome.status === 'CLASSIFIED'
            ? riskOutcome.evidence.classificationVersion
            : riskFacts.evidenceVersion,
        reasonCodes:
          riskOutcome.status === 'CLASSIFIED'
            ? riskOutcome.evidence.reasonCodes
            : [riskOutcome.status === 'UNAVAILABLE' ? riskOutcome.reasonCode : 'UNAVAILABLE'],
        evidenceRefs: riskFacts.evidenceRefs,
        inputFacts: riskOutcome.status === 'CLASSIFIED' ? riskOutcome.evidence.inputFacts : riskFacts.facts,
        resolveReasonCode: riskFacts.reasonCode ?? null,
      },
    },
  };
  const snapHash = hashPayload(snapPayload);

  await client.query(
    `INSERT INTO biz.approval_request (
       approval_request_id, company_id, moment_id, action_code, payload_hash, payload_json,
       status, submitted_by_user_id, target_command_id, version,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,'PENDING',$7,$8,1,$7,$7)`,
    [
      approvalRequestId,
      body.companyId,
      body.momentId ?? null,
      actionCode,
      snapHash,
      JSON.stringify(snapPayload),
      ctx.userId,
      body.targetCommandId ?? null,
    ]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ApprovalSubmitted',
    commandId: 'SubmitApprovalRequest',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'APPROVAL_REQUEST',
    aggregateId: approvalRequestId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      approvalRequestId,
      companyId: body.companyId,
      actionCode,
      payloadHash: snapHash,
      status: 'PENDING',
    },
    auditActionCode: 'BIZ_APPROVAL_SUBMIT',
    auditResourceType: 'APPROVAL_REQUEST',
    auditResourceId: approvalRequestId,
    afterSnapshot: {
      approvalRequestId,
      status: 'PENDING',
      payloadHash: snapHash,
      submittedByUserId: ctx.userId,
    },
  });

  return {
    commandId: 'SubmitApprovalRequest',
    approvalRequestId,
    companyId: body.companyId,
    momentId: body.momentId ?? null,
    actionCode,
    status: 'PENDING',
    payloadHash: snapHash,
    businessPayloadHash,
    version: 1,
    domainEventId,
  };
}

async function loadPendingForUpdate(
  client: PoolClient,
  companyId: string,
  approvalRequestId: string
) {
  const r = await client.query<{
    approval_request_id: string;
    company_id: string;
    status: string;
    submitted_by_user_id: string;
    version: string;
    action_code: string;
    payload_hash: string;
  }>(
    `SELECT approval_request_id, company_id, status, submitted_by_user_id, version, action_code, payload_hash
     FROM biz.approval_request
     WHERE approval_request_id = $1
     FOR UPDATE`,
    [approvalRequestId]
  );
  const row = r.rows[0];
  if (!row || row.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Approval request not found.', 404);
  }
  return {
    approvalRequestId: row.approval_request_id,
    companyId: row.company_id,
    status: row.status,
    submittedByUserId: row.submitted_by_user_id,
    version: Number(row.version),
    actionCode: row.action_code,
    payloadHash: row.payload_hash,
  };
}

export async function approveRequestCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: DecideApprovalInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.decide',
    requiredPermissions: ['PERM-APPR-ACT'],
    resource: { companyId: body.companyId, financialSensitivity: 'none', state: 'ACTIVE' },
  });

  const row = await loadPendingForUpdate(client, body.companyId, body.approvalRequestId);
  if (row.status !== 'PENDING') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Cannot approve request in status ${row.status}.`, 400, {
      reasonCode: 'INVALID_APPROVAL_TRANSITION',
    });
  }
  if (body.expectedVersion !== row.version) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Approval request version conflict.', 409);
  }
  assertIndependentApprover({
    submitterUserId: row.submittedByUserId,
    approverUserId: ctx.userId,
  });

  const version = row.version + 1;
  await client.query(
    `UPDATE biz.approval_request SET
       status = 'APPROVED', decided_by_user_id = $2, version = $3,
       updated_at = now(), updated_by_user_id = $2
     WHERE approval_request_id = $1`,
    [row.approvalRequestId, ctx.userId, version]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ApprovalApproved',
    commandId: 'ApproveRequest',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'APPROVAL_REQUEST',
    aggregateId: row.approvalRequestId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      approvalRequestId: row.approvalRequestId,
      status: 'APPROVED',
      decidedByUserId: ctx.userId,
      submittedByUserId: row.submittedByUserId,
      decisionNote: body.decisionNote ?? null,
      version,
    },
    auditActionCode: 'BIZ_APPROVAL_APPROVE',
    auditResourceType: 'APPROVAL_REQUEST',
    auditResourceId: row.approvalRequestId,
    afterSnapshot: {
      approvalRequestId: row.approvalRequestId,
      status: 'APPROVED',
      decidedByUserId: ctx.userId,
      version,
    },
  });

  return {
    commandId: 'ApproveRequest',
    approvalRequestId: row.approvalRequestId,
    status: 'APPROVED',
    version,
    decidedByUserId: ctx.userId,
    domainEventId,
  };
}

export async function rejectRequestCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: DecideApprovalInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.decide',
    requiredPermissions: ['PERM-APPR-ACT'],
    resource: { companyId: body.companyId, financialSensitivity: 'none', state: 'ACTIVE' },
  });

  const row = await loadPendingForUpdate(client, body.companyId, body.approvalRequestId);
  if (row.status !== 'PENDING') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Cannot reject request in status ${row.status}.`, 400, {
      reasonCode: 'INVALID_APPROVAL_TRANSITION',
    });
  }
  if (body.expectedVersion !== row.version) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Approval request version conflict.', 409);
  }
  assertIndependentApprover({
    submitterUserId: row.submittedByUserId,
    approverUserId: ctx.userId,
  });

  const version = row.version + 1;
  await client.query(
    `UPDATE biz.approval_request SET
       status = 'REJECTED', decided_by_user_id = $2, version = $3,
       updated_at = now(), updated_by_user_id = $2
     WHERE approval_request_id = $1`,
    [row.approvalRequestId, ctx.userId, version]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ApprovalRejected',
    commandId: 'RejectRequest',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'APPROVAL_REQUEST',
    aggregateId: row.approvalRequestId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      approvalRequestId: row.approvalRequestId,
      status: 'REJECTED',
      decidedByUserId: ctx.userId,
      decisionNote: body.decisionNote ?? null,
      version,
    },
    auditActionCode: 'BIZ_APPROVAL_REJECT',
    auditResourceType: 'APPROVAL_REQUEST',
    auditResourceId: row.approvalRequestId,
    afterSnapshot: {
      approvalRequestId: row.approvalRequestId,
      status: 'REJECTED',
      decidedByUserId: ctx.userId,
      version,
    },
  });

  return {
    commandId: 'RejectRequest',
    approvalRequestId: row.approvalRequestId,
    status: 'REJECTED',
    version,
    decidedByUserId: ctx.userId,
    domainEventId,
  };
}

export async function withdrawApprovalRequestCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: WithdrawApprovalInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.withdraw',
    requiredPermissions: ['PERM-APPR-SUBMIT'],
    resource: { companyId: body.companyId, financialSensitivity: 'none', state: 'ACTIVE' },
  });

  const row = await loadPendingForUpdate(client, body.companyId, body.approvalRequestId);
  if (row.status !== 'PENDING') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Cannot withdraw request in status ${row.status}.`, 400, {
      reasonCode: 'INVALID_APPROVAL_TRANSITION',
    });
  }
  if (row.submittedByUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Only the submitter may withdraw this request.', 403);
  }
  if (body.expectedVersion !== row.version) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Approval request version conflict.', 409);
  }

  const version = row.version + 1;
  await client.query(
    `UPDATE biz.approval_request SET
       status = 'WITHDRAWN', version = $2, updated_at = now(), updated_by_user_id = $3
     WHERE approval_request_id = $1`,
    [row.approvalRequestId, version, ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ApprovalWithdrawn',
    commandId: 'WithdrawApprovalRequest',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'APPROVAL_REQUEST',
    aggregateId: row.approvalRequestId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      approvalRequestId: row.approvalRequestId,
      status: 'WITHDRAWN',
      version,
    },
    auditActionCode: 'BIZ_APPROVAL_WITHDRAW',
    auditResourceType: 'APPROVAL_REQUEST',
    auditResourceId: row.approvalRequestId,
    afterSnapshot: {
      approvalRequestId: row.approvalRequestId,
      status: 'WITHDRAWN',
      version,
    },
  });

  return {
    commandId: 'WithdrawApprovalRequest',
    approvalRequestId: row.approvalRequestId,
    status: 'WITHDRAWN',
    version,
    domainEventId,
  };
}
