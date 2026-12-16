/**
 * AMD-FIN-002 / F-P35-TAX — ConfigureTaxProfile + ResolveIncompleteTaxClassification.
 * Infrastructure only for rounding/POS. No invented statutory GST rates.
 * REL-STAT-01 remains OPEN.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import { enableCompanyAccounts } from './financial-accounts';
import type { ConfigureTaxProfileInput, ResolveIncompleteTaxClassificationInput } from './schemas';

export const P35_TAX_COMMANDS = [
  'ConfigureTaxProfile',
  'ResolveIncompleteTaxClassification',
] as const;

export type P35TaxCommand = (typeof P35_TAX_COMMANDS)[number];

const DOMAIN = 'BUSINESS';
const INDIA_GST_ADAPTER = 'INDIA_GST_V1_INFRA';

async function assertTaxAdmin(client: PoolClient, ctx: RequestContext, companyId: string) {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: [],
    action: 'ConfigureTaxProfile',
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId,
      accessMode: 'COMPANY',
      financialSensitivity: 'operational',
      capabilityAvailable: true,
    },
  });
  return { company, membership };
}

export async function configureTaxProfileCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: ConfigureTaxProfileInput
) {
  await assertTaxAdmin(client, ctx, body.companyId);
  await enableCompanyAccounts(client, {
    companyId: body.companyId,
    accountCodes: ['TAX_PAYABLE', 'TAX_RECOVERABLE', 'SUSPENSE'],
    actorUserId: ctx.userId,
  });

  const adapterCode = (body.adapterCode ?? 'MANUAL_EVIDENCE').toUpperCase();
  const jurisdictionUpper = body.jurisdictionCode.trim().toUpperCase();
  if (adapterCode === 'INDIA_GST' || adapterCode === INDIA_GST_ADAPTER) {
    // C7 / REL-STAT-01: Do not reuse India GST adapter rules on non-India jurisdictions.
    if (jurisdictionUpper !== 'IN' && !jurisdictionUpper.startsWith('IN-') && !jurisdictionUpper.startsWith('IN_')) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'INDIA_GST adapter cannot be applied to non-India jurisdictions; international statutory rules remain unavailable.',
        400,
        { reasonCode: 'INTERNATIONAL_INDIA_GST_MISUSE_BLOCKED', jurisdictionCode: jurisdictionUpper }
      );
    }
    // Adapter scaffold only — statutory POS/CGST/SGST/IGST decisions remain review-required.
  } else if (adapterCode !== 'MANUAL_EVIDENCE') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Unsupported tax adapter; unverified statutory adapters remain blocked.',
      400,
      { reasonCode: 'UNSUPPORTED_TAX_ADAPTER', adapterCode }
    );
  }

  const jurisdictionId = randomUUID();
  const statutoryStatus = 'STATUTORY_REVIEW_REQUIRED';
  await client.query(
    `INSERT INTO biz.tax_jurisdiction (
       jurisdiction_id, company_id, code, display_name, adapter_code, config_json,
       statutory_status, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$8)`,
    [
      jurisdictionId,
      body.companyId,
      body.jurisdictionCode.trim().toUpperCase(),
      body.displayName?.trim() || body.jurisdictionCode.trim(),
      adapterCode === 'INDIA_GST' ? INDIA_GST_ADAPTER : adapterCode,
      JSON.stringify({
        placeOfSupplyInfrastructure: true,
        roundingInfrastructure: true,
        activatedStatutoryComponents: [],
        note: 'REL-STAT-01 OPEN — no invented CGST/SGST/IGST/UTGST decisions',
      }),
      statutoryStatus,
      ctx.userId,
    ]
  );

  let registrationId: string | null = null;
  if (body.registrationNumber?.trim()) {
    registrationId = randomUUID();
    await client.query(
      `INSERT INTO biz.tax_registration (
         tax_registration_id, company_id, jurisdiction_id, registration_number, status,
         evidence_json, created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,'ACTIVE',$5::jsonb,$6,$6)`,
      [
        registrationId,
        body.companyId,
        jurisdictionId,
        body.registrationNumber.trim(),
        JSON.stringify({ sourceEvidence: body.registrationEvidence ?? null }),
        ctx.userId,
      ]
    );
  }

  // Versioned rounding + POS infrastructure rows (statutory review required).
  const roundingRuleId = randomUUID();
  await client.query(
    `INSERT INTO biz.tax_rounding_rule (
       rounding_rule_id, company_id, jurisdiction_id, rule_version, algorithm_code,
       statutory_status, config_json, effective_from, created_by_user_id
     ) VALUES ($1,$2,$3,'tax.round.v1-infra','LARGEST_REMAINDER_PRESERVED','STATUTORY_REVIEW_REQUIRED',$4::jsonb,$5::date,$6)`,
    [
      roundingRuleId,
      body.companyId,
      jurisdictionId,
      JSON.stringify({ preservesApprovedDecimalContracts: true, inventsStatutoryRules: false }),
      body.effectiveFrom ?? new Date().toISOString().slice(0, 10),
      ctx.userId,
    ]
  );
  const posRuleId = randomUUID();
  await client.query(
    `INSERT INTO biz.tax_place_of_supply_rule (
       pos_rule_id, company_id, jurisdiction_id, rule_version, adapter_code,
       statutory_status, config_json, effective_from, created_by_user_id
     ) VALUES ($1,$2,$3,'tax.pos.v1-infra',$4,'STATUTORY_REVIEW_REQUIRED',$5::jsonb,$6::date,$7)`,
    [
      posRuleId,
      body.companyId,
      jurisdictionId,
      adapterCode === 'INDIA_GST' ? INDIA_GST_ADAPTER : adapterCode,
      JSON.stringify({
        indiaGstOperationalEvidenceFirst: adapterCode === 'INDIA_GST' || adapterCode === INDIA_GST_ADAPTER,
        activatedCgstSgstIgstUtgst: false,
      }),
      body.effectiveFrom ?? new Date().toISOString().slice(0, 10),
      ctx.userId,
    ]
  );

  const snapshot = {
    jurisdictionId,
    registrationId,
    roundingRuleId,
    posRuleId,
    companyId: body.companyId,
    adapterCode: adapterCode === 'INDIA_GST' ? INDIA_GST_ADAPTER : adapterCode,
    statutoryStatus,
    relStat01: 'OPEN',
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ConfigureTaxProfile',
    companyId: body.companyId,
    momentId: null,
    eventName: 'TaxProfileConfigured',
    domainCode: DOMAIN,
    aggregateType: 'TAX_JURISDICTION',
    aggregateId: jurisdictionId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CONFIGURETAXPROFILE',
    auditResourceType: 'TAX_JURISDICTION',
    auditResourceId: jurisdictionId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    ...snapshot,
    eventIds: [domainEventId],
  };
}

export async function resolveIncompleteTaxClassificationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: ResolveIncompleteTaxClassificationInput
) {
  await assertTaxAdmin(client, ctx, body.companyId);

  if (!body.unresolvedReason?.trim()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unresolved classification reason is required.', 400, {
      reasonCode: 'UNRESOLVED_REASON_REQUIRED',
    });
  }
  if (!body.jurisdictionId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'jurisdictionId is required.', 400, {
      reasonCode: 'JURISDICTION_REQUIRED',
    });
  }

  const jur = await client.query(
    `SELECT 1 FROM biz.tax_jurisdiction WHERE jurisdiction_id = $1 AND company_id = $2`,
    [body.jurisdictionId, body.companyId]
  );
  if (!jur.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Jurisdiction not found for company.', 400, {
      reasonCode: 'JURISDICTION_NOT_FOUND',
    });
  }

  // Restricted SUSPENSE tax-classification dimension — not a balancing plug.
  if (body.useSuspenseTaxClassification === true && !body.amount) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Suspense tax classification requires exact amount evidence.',
      400,
      { reasonCode: 'SUSPENSE_TAX_AMOUNT_REQUIRED' }
    );
  }

  const taxSnapshotId = randomUUID();
  await client.query(
    `INSERT INTO biz.tax_snapshot (
       tax_snapshot_id, company_id, source_document_type, source_document_id,
       completeness_status, treatment, jurisdiction_id, components_json, rule_version,
       recoverability_status, suspense_tax_classification, unresolved_reason, created_by_user_id
     ) VALUES (
       $1,$2,$3,$4,'INCOMPLETE',$5,$6,$7::jsonb,'tax.resolve.v1','NOT_ESTABLISHED',$8,$9,$10
     )`,
    [
      taxSnapshotId,
      body.companyId,
      body.sourceDocumentType,
      body.sourceDocumentId,
      body.treatment ?? 'NOT_RECORDED',
      body.jurisdictionId,
      JSON.stringify({
        amount: body.amount ?? null,
        currencyCode: body.currencyCode ?? null,
        restrictedVisibility: true,
        notBalancingPlug: true,
      }),
      body.useSuspenseTaxClassification === true,
      body.unresolvedReason.trim(),
      ctx.userId,
    ]
  );

  const snapshot = {
    taxSnapshotId,
    companyId: body.companyId,
    jurisdictionId: body.jurisdictionId,
    completenessStatus: 'INCOMPLETE',
    suspenseTaxClassification: body.useSuspenseTaxClassification === true,
    recoverabilityStatus: 'NOT_ESTABLISHED',
    note: 'Recorded input tax does not establish ITC eligibility',
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ResolveIncompleteTaxClassification',
    companyId: body.companyId,
    momentId: null,
    eventName: 'IncompleteTaxClassificationResolved',
    domainCode: DOMAIN,
    aggregateType: 'TAX_SNAPSHOT',
    aggregateId: taxSnapshotId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RESOLVEINCOMPLETETAXCLASSIFICATION',
    auditResourceType: 'TAX_SNAPSHOT',
    auditResourceId: taxSnapshotId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    ...snapshot,
    eventIds: [domainEventId],
  };
}
