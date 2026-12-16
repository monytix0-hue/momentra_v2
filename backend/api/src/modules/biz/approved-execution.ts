/**
 * AMD-D12-001 — Shared approved-command execution boundary.
 * Does not invent APPROVED→EXECUTED status; records biz.approved_command_execution.
 * Missing domain handlers remain fail-closed. Synthetic handlers are test-only.
 */
import { createHash, randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { recordBizCommandSideEffects } from './events';
import { assertExecutableCommand, type P28ImplementedCommand } from './command-registry';
import { classifyCommandRisk } from './risk-classification';
import {
  isFinanceRiskCommand,
  rejectClientRiskFactSupply,
  resolveAuthoritativeRiskFacts,
} from './risk-facts';
import { dispatchBizDomainCommand } from './command-executor';
import { evaluateApprovalRequirement } from './approval-policy';

const DOMAIN = 'BUSINESS';

/** Test-only synthetic handlers — never registered as production commands. */
const SYNTHETIC_TEST_HANDLERS = new Map<
  string,
  (client: PoolClient, ctx: RequestContext, payload: Record<string, unknown>) => Promise<{ resourceId: string }>
>();

export function registerSyntheticApprovedHandler(
  commandId: string,
  handler: (client: PoolClient, ctx: RequestContext, payload: Record<string, unknown>) => Promise<{ resourceId: string }>
): void {
  if (!commandId.startsWith('SYNTHETIC_TEST_')) {
    throw new Error('Synthetic handlers must use SYNTHETIC_TEST_ prefix');
  }
  SYNTHETIC_TEST_HANDLERS.set(commandId, handler);
}

export function clearSyntheticApprovedHandlers(): void {
  SYNTHETIC_TEST_HANDLERS.clear();
}

function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export interface ExecuteApprovedCommandInput {
  companyId: string;
  approvalRequestId: string;
  /** Optional expected payload fingerprint for lost-response safety. */
  expectedPayloadHash?: string | null;
}

export async function executeApprovedCommand(
  client: PoolClient,
  ctx: RequestContext,
  input: ExecuteApprovedCommandInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, input.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: input.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.decide',
    requiredPermissions: ['PERM-APPR-ACT'],
    resource: { companyId: input.companyId, financialSensitivity: 'governance', state: 'ACTIVE' },
  });

  const locked = await client.query<{
    approval_request_id: string;
    company_id: string;
    moment_id: string | null;
    status: string;
    submitted_by_user_id: string;
    decided_by_user_id: string | null;
    payload_hash: string;
    payload_json: Record<string, unknown>;
    target_command_id: string | null;
    action_code: string;
    version: string;
  }>(
    `SELECT approval_request_id, company_id, moment_id, status, submitted_by_user_id, decided_by_user_id,
            payload_hash, payload_json, target_command_id, action_code, version
     FROM biz.approval_request
     WHERE approval_request_id = $1 AND company_id = $2
     FOR UPDATE`,
    [input.approvalRequestId, input.companyId]
  );
  const row = locked.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Approval request not found.', 404);
  }
  if (row.status !== 'APPROVED') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Cannot execute approval in status ${row.status}.`,
      400,
      { reasonCode: 'APPROVAL_NOT_EXECUTABLE', status: row.status }
    );
  }

  // Already committed?
  const prior = await client.query<{ execution_id: string; resource_id: string | null }>(
    `SELECT execution_id, resource_id FROM biz.approved_command_execution
     WHERE approval_request_id = $1 AND status = 'COMMITTED'`,
    [input.approvalRequestId]
  );
  if (prior.rows[0]) {
    return {
      commandId: 'executeApprovedCommand',
      executionId: prior.rows[0].execution_id,
      status: 'COMMITTED',
      idempotentReplay: true,
      resourceId: prior.rows[0].resource_id,
    };
  }

  const payloadJson = row.payload_json ?? {};
  const meta = (payloadJson._approvalMeta ?? {}) as Record<string, unknown>;
  const original = (payloadJson.originalCommand ?? {}) as Record<string, unknown>;
  const immutablePayload = (original.payload ?? {}) as Record<string, unknown>;
  const payloadHash = String(original.businessPayloadHash ?? row.payload_hash);
  if (input.expectedPayloadHash && input.expectedPayloadHash !== payloadHash) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Immutable payload fingerprint mismatch.', 400, {
      reasonCode: 'PAYLOAD_FINGERPRINT_MISMATCH',
    });
  }

  const requesterId = row.submitted_by_user_id;
  const approverId = row.decided_by_user_id;
  if (!approverId || approverId === requesterId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Independent approver evidence missing or invalid.', 403, {
      reasonCode: 'INDEPENDENT_APPROVER_REQUIRED',
    });
  }

  // Revalidate requester still active member (no laundering via another executor).
  const requester = await client.query<{ status: string }>(
    `SELECT status FROM biz.company_membership
     WHERE company_id = $1 AND user_id = $2`,
    [input.companyId, requesterId]
  );
  if (!requester.rows[0] || requester.rows[0].status !== 'ACTIVE') {
    await insertExecution(client, {
      companyId: input.companyId,
      approvalRequestId: input.approvalRequestId,
      targetCommandId: String(row.target_command_id ?? original.commandId ?? row.action_code),
      payloadHash,
      requesterUserId: requesterId,
      approverUserId: approverId,
      executorUserId: ctx.userId,
      status: 'REJECTED_PRECHECK',
      errorCode: 'REQUESTER_REVOKED',
    });
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Original requester is no longer an active company member; approval cannot execute.',
      403,
      { reasonCode: 'REQUESTER_REVOKED' }
    );
  }

  const targetCommandId = String(row.target_command_id ?? original.commandId ?? row.action_code);
  const policyRuleIds = Array.isArray(meta.triggeringRuleIds)
    ? (meta.triggeringRuleIds as string[])
    : meta.policyRuleId
      ? [String(meta.policyRuleId)]
      : [];

  // Re-resolve Finance risk facts and revalidate approval applicability at execution.
  if (isFinanceRiskCommand(targetCommandId)) {
    rejectClientRiskFactSupply(immutablePayload);
    const riskFacts = await resolveAuthoritativeRiskFacts(client, ctx, {
      commandId: targetCommandId,
      companyId: input.companyId,
      payload: { ...immutablePayload, companyId: input.companyId },
    });
    const riskOutcome = classifyCommandRisk({
      commandId: targetCommandId,
      companyId: input.companyId,
      facts: riskFacts.facts,
    });
    const submitRisk = (meta.riskClassification ?? {}) as Record<string, unknown>;
    if (riskOutcome.status === 'UNAVAILABLE') {
      await insertExecution(client, {
        companyId: input.companyId,
        approvalRequestId: input.approvalRequestId,
        targetCommandId,
        payloadHash,
        requesterUserId: requesterId,
        approverUserId: approverId,
        executorUserId: ctx.userId,
        status: 'REJECTED_PRECHECK',
        errorCode: 'RISK_FACTS_UNAVAILABLE',
        policyRuleIds,
      });
      throw new AppError(
        ErrorCode.GOVERNANCE_DENIED,
        'Authoritative risk facts are unavailable at execution; approved command blocked.',
        403,
        { reasonCode: 'RISK_FACTS_UNAVAILABLE', detail: riskOutcome.reasonCode }
      );
    }
    if (
      submitRisk.status === 'CLASSIFIED' &&
      submitRisk.result &&
      riskOutcome.evidence.result !== submitRisk.result
    ) {
      await insertExecution(client, {
        companyId: input.companyId,
        approvalRequestId: input.approvalRequestId,
        targetCommandId,
        payloadHash,
        requesterUserId: requesterId,
        approverUserId: approverId,
        executorUserId: ctx.userId,
        status: 'REJECTED_PRECHECK',
        errorCode: 'RISK_EVIDENCE_CHANGED',
        policyRuleIds,
      });
      throw new AppError(
        ErrorCode.GOVERNANCE_DENIED,
        'Risk classification changed since approval; execution blocked.',
        403,
        {
          reasonCode: 'RISK_EVIDENCE_CHANGED',
          submitted: submitRisk.result,
          current: riskOutcome.evidence.result,
        }
      );
    }

    const currency =
      typeof meta.policyCurrencyCode === 'string'
        ? meta.policyCurrencyCode
        : typeof immutablePayload.currencyCode === 'string'
          ? immutablePayload.currencyCode
          : access.company.baseCurrencyCode;
    const reEval = await evaluateApprovalRequirement(client, {
      companyId: input.companyId,
      momentId: row.moment_id,
      actionCode: String(original.actionCode ?? row.action_code),
      currencyCode: currency,
      amount: (meta.amount as string | number | null | undefined) ?? null,
      quantity: (meta.quantity as string | number | null | undefined) ?? null,
      quantityUomId: (meta.quantityUomId as string | null | undefined) ?? null,
      locationId: (meta.locationId as string | null | undefined) ?? null,
      requesterRoleTemplateId:
        typeof meta.requesterRoleTemplateId === 'string'
          ? meta.requesterRoleTemplateId
          : normalizeRoleTemplateId(access.membership.roleCode),
      riskClass: riskOutcome.evidence.result,
      riskClassificationAvailable: true,
      failClosedOnUnresolvedEvidence: true,
    });
    if (reEval.outcome === 'EVALUATION_BLOCKED' || reEval.required) {
      // Still required is expected — approval already granted. Block only on evaluation failure or rule-id drift.
      if (reEval.outcome === 'EVALUATION_BLOCKED') {
        await insertExecution(client, {
          companyId: input.companyId,
          approvalRequestId: input.approvalRequestId,
          targetCommandId,
          payloadHash,
          requesterUserId: requesterId,
          approverUserId: approverId,
          executorUserId: ctx.userId,
          status: 'REJECTED_PRECHECK',
          errorCode: 'POLICY_EVIDENCE_UNRESOLVED',
          policyRuleIds,
        });
        throw new AppError(
          ErrorCode.GOVERNANCE_DENIED,
          'Approval policy evidence unresolved at execution.',
          403,
          { reasonCode: 'POLICY_EVIDENCE_UNRESOLVED', unresolvedEvidence: reEval.unresolvedEvidence }
        );
      }
      const currentRuleIds = new Set(reEval.triggeringRules.map((r) => r.ruleId));
      const priorIds = policyRuleIds.filter(Boolean);
      if (priorIds.length > 0 && priorIds.some((id) => !currentRuleIds.has(id))) {
        await insertExecution(client, {
          companyId: input.companyId,
          approvalRequestId: input.approvalRequestId,
          targetCommandId,
          payloadHash,
          requesterUserId: requesterId,
          approverUserId: approverId,
          executorUserId: ctx.userId,
          status: 'REJECTED_PRECHECK',
          errorCode: 'POLICY_CHANGED',
          policyRuleIds,
        });
        throw new AppError(
          ErrorCode.GOVERNANCE_DENIED,
          'Approval policy changed since decision; execution blocked.',
          403,
          { reasonCode: 'POLICY_CHANGED' }
        );
      }
    }
  }

  // Synthetic test handler path
  const synthetic = SYNTHETIC_TEST_HANDLERS.get(targetCommandId);
  if (synthetic) {
    const out = await synthetic(client, ctx, immutablePayload);
    const executionId = await insertExecution(client, {
      companyId: input.companyId,
      approvalRequestId: input.approvalRequestId,
      targetCommandId,
      payloadHash,
      requesterUserId: requesterId,
      approverUserId: approverId,
      executorUserId: ctx.userId,
      status: 'COMMITTED',
      resourceId: out.resourceId,
      policyRuleIds,
    });
    await recordBizCommandSideEffects(client, ctx, {
      eventName: 'ApprovedCommandExecuted',
      commandId: 'executeApprovedCommand',
      companyId: input.companyId,
      domainCode: DOMAIN,
      aggregateType: 'APPROVAL_REQUEST',
      aggregateId: input.approvalRequestId,
      scopeType: 'COMPANY',
      scopeId: input.companyId,
      payload: {
        executionId,
        approvalRequestId: input.approvalRequestId,
        targetCommandId,
        synthetic: true,
      },
      auditActionCode: 'BIZ_APPROVED_COMMAND_EXECUTE',
      auditResourceType: 'APPROVAL_EXECUTION',
      auditResourceId: executionId,
      afterSnapshot: { status: 'COMMITTED', targetCommandId, synthetic: true },
    });
    return {
      commandId: 'executeApprovedCommand',
      executionId,
      status: 'COMMITTED',
      targetCommandId,
      resourceId: out.resourceId,
      synthetic: true,
    };
  }

  // Production path: dispatch through shared domain handlers (Finance + other wired commands).
  let resolvedType: P28ImplementedCommand;
  try {
    resolvedType = assertExecutableCommand(targetCommandId) as P28ImplementedCommand;
  } catch {
    await insertExecution(client, {
      companyId: input.companyId,
      approvalRequestId: input.approvalRequestId,
      targetCommandId,
      payloadHash,
      requesterUserId: requesterId,
      approverUserId: approverId,
      executorUserId: ctx.userId,
      status: 'REJECTED_PRECHECK',
      errorCode: 'HANDLER_UNAVAILABLE',
      policyRuleIds,
    });
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Approved command handler unavailable for ${targetCommandId}; execution remains fail-closed.`,
      400,
      { reasonCode: 'HANDLER_UNAVAILABLE', targetCommandId }
    );
  }

  try {
    const merged = {
      ...immutablePayload,
      companyId: input.companyId,
      ...(row.moment_id ? { momentId: immutablePayload.momentId ?? row.moment_id } : {}),
    };
    const dispatched = await dispatchBizDomainCommand(client, ctx, resolvedType, merged);
    const executionId = await insertExecution(client, {
      companyId: input.companyId,
      approvalRequestId: input.approvalRequestId,
      targetCommandId,
      payloadHash,
      requesterUserId: requesterId,
      approverUserId: approverId,
      executorUserId: ctx.userId,
      status: 'COMMITTED',
      resourceId: dispatched.resourceId,
      policyRuleIds,
    });
    await recordBizCommandSideEffects(client, ctx, {
      eventName: 'ApprovedCommandExecuted',
      commandId: 'executeApprovedCommand',
      companyId: input.companyId,
      domainCode: DOMAIN,
      aggregateType: 'APPROVAL_REQUEST',
      aggregateId: input.approvalRequestId,
      scopeType: 'COMPANY',
      scopeId: input.companyId,
      payload: {
        executionId,
        approvalRequestId: input.approvalRequestId,
        targetCommandId,
        resourceId: dispatched.resourceId,
      },
      auditActionCode: 'BIZ_APPROVED_COMMAND_EXECUTE',
      auditResourceType: 'APPROVAL_EXECUTION',
      auditResourceId: executionId,
      afterSnapshot: { status: 'COMMITTED', targetCommandId, resourceId: dispatched.resourceId },
    });
    return {
      commandId: 'executeApprovedCommand',
      executionId,
      status: 'COMMITTED',
      targetCommandId,
      resourceId: dispatched.resourceId,
      domainResult: dispatched.result,
    };
  } catch (err) {
    const details = err instanceof AppError ? (err.details as { reasonCode?: string } | undefined) : undefined;
    const errorCode =
      typeof details?.reasonCode === 'string'
        ? details.reasonCode
        : err instanceof AppError
          ? err.code
          : 'DOMAIN_EXECUTION_FAILED';
    await insertExecution(client, {
      companyId: input.companyId,
      approvalRequestId: input.approvalRequestId,
      targetCommandId,
      payloadHash,
      requesterUserId: requesterId,
      approverUserId: approverId,
      executorUserId: ctx.userId,
      status: 'REJECTED_PRECHECK',
      errorCode,
      policyRuleIds,
    });
    throw err;
  }
}

async function insertExecution(
  client: PoolClient,
  args: {
    companyId: string;
    approvalRequestId: string;
    targetCommandId: string;
    payloadHash: string;
    requesterUserId: string;
    approverUserId: string;
    executorUserId: string;
    status: 'COMMITTED' | 'REJECTED_PRECHECK' | 'ROLLED_BACK';
    resourceId?: string | null;
    errorCode?: string | null;
    policyRuleIds?: string[];
  }
): Promise<string> {
  const executionId = randomUUID();
  await client.query(
    `INSERT INTO biz.approved_command_execution (
       execution_id, company_id, approval_request_id, target_command_id, payload_hash,
       requester_user_id, approver_user_id, executor_user_id, policy_rule_ids, status,
       resource_id, error_code, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid[],$10,$11,$12,$7,$7)`,
    [
      executionId,
      args.companyId,
      args.approvalRequestId,
      args.targetCommandId,
      args.payloadHash,
      args.requesterUserId,
      args.approverUserId,
      args.executorUserId,
      args.policyRuleIds ?? [],
      args.status,
      args.resourceId ?? null,
      args.errorCode ?? null,
    ]
  );
  return executionId;
}

export { hashPayload as hashApprovedPayload };
