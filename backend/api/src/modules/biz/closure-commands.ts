/**
 * NXT-B08.2 — Approved A–D closure commands (plans, share update, documents, marketing execution).
 * Dependency E (moment_relationship) intentionally omitted.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';
import { recordBizCommandSideEffects } from './events';
import {
  submitApprovalRequestCommand,
  approveRequestCommand,
  rejectRequestCommand,
} from './approval-commands';

const DOMAIN = 'BUSINESS';

export const P_B082_CLOSURE_COMMANDS = [
  'CreateBusinessPlan',
  'ReviseBusinessPlan',
  'ArchiveBusinessPlan',
  'DefineBusinessTarget',
  'ReviseBusinessTarget',
  'PostBusinessUpdate',
  'CorrectBusinessUpdate',
  'RegisterBusinessDocument',
  'ArchiveBusinessDocument',
  'RecordCampaignCreative',
  'UpsertCampaignCalendarEntry',
  'RecordCampaignActivity',
  'RecordCampaignResult',
  'CorrectCampaignResult',
  'SubmitCreativeForApproval',
  'DecideCreativeApproval',
] as const;

export type PB082ClosureCommand = (typeof P_B082_CLOSURE_COMMANDS)[number];

async function assertMomentRow(
  client: PoolClient,
  companyId: string,
  momentId: string
): Promise<{ momentType: string; lifecycleStatus: string }> {
  const r = await client.query<{ moment_type: string; lifecycle_status: string }>(
    `SELECT moment_type, lifecycle_status FROM biz.business_moment
     WHERE company_id = $1 AND moment_id = $2`,
    [companyId, momentId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  return { momentType: r.rows[0].moment_type, lifecycleStatus: r.rows[0].lifecycle_status };
}

function authzWrite(
  ctx: RequestContext,
  companyId: string,
  roleId: string,
  action: string,
  perms: string[],
  momentId: string
) {
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: perms,
    resource: {
      companyId,
      momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });
}

async function actor(client: PoolClient, ctx: RequestContext, companyId: string) {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  return { roleId };
}

function requireString(v: unknown, field: string): string {
  if (typeof v !== 'string' || !v.trim()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} is required.`, 400);
  }
  return v.trim();
}

function requireUuid(v: unknown, field: string): string {
  const s = requireString(v, field);
  if (!/^[0-9a-f-]{36}$/i.test(s)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a uuid.`, 400);
  }
  return s;
}

function occOrThrow(expected: unknown, actual: number, entity: string) {
  const exp = typeof expected === 'number' ? expected : Number(expected);
  if (!Number.isFinite(exp) || exp !== actual) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, `${entity} version conflict.`, 409, {
      reasonCode: 'OCC_VERSION_MISMATCH',
      expectedVersion: exp,
      actualVersion: actual,
    });
  }
}

const TARGET_METRICS = new Set([
  'SALES_REVENUE',
  'GROSS_MARGIN',
  'EXPENSE_CAP',
  'PRODUCTION_OUTPUT_QTY',
  'CAMPAIGN_SPEND_CAP',
  'CAMPAIGN_OBSERVED_RESULT',
]);

export async function createBusinessPlanCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  await assertMomentRow(client, companyId, momentId);
  authzWrite(ctx, companyId, roleId, 'CreateBusinessPlan', ['PERM-PLAN-WRITE'], momentId);
  const planId = randomUUID();
  const title = requireString(body.title, 'title');
  const periodKind = requireString(body.periodKind, 'periodKind');
  const periodStart = requireString(body.periodStart, 'periodStart');
  await client.query(
    `INSERT INTO biz.business_plan (
       plan_id, company_id, moment_id, title, status, period_kind, period_start, period_end,
       owner_user_id, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,'ACTIVE',$5,$6::date,$7::date,$8,1,$9,$9)`,
    [
      planId,
      companyId,
      momentId,
      title,
      periodKind,
      periodStart,
      typeof body.periodEnd === 'string' ? body.periodEnd : null,
      typeof body.ownerUserId === 'string' ? body.ownerUserId : ctx.userId,
      ctx.userId,
    ]
  );
  await recordBizCommandSideEffects(client, ctx, {
    eventName: 'BusinessPlanCreated',
    commandId: 'CreateBusinessPlan',
    companyId,
    momentId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_PLAN',
    aggregateId: planId,
    aggregateVersion: 1,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { planId, companyId, momentId, title, version: 1 },
    auditActionCode: 'BIZ_PLAN_CREATE',
    auditResourceType: 'BUSINESS_PLAN',
    auditResourceId: planId,
    afterSnapshot: {},
  });
  return { planId, version: 1 };
}

export async function reviseBusinessPlanCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const planId = requireUuid(body.planId, 'planId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{
    moment_id: string;
    version: string;
    status: string;
    title: string;
    period_kind: string;
    period_start: string;
    period_end: string | null;
    owner_user_id: string | null;
  }>(
    `SELECT moment_id, version::text, status, title, period_kind, period_start::text, period_end::text, owner_user_id
     FROM biz.business_plan WHERE company_id = $1 AND plan_id = $2`,
    [companyId, planId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Plan not found.', 404);
  const row = cur.rows[0];
  if (row.status === 'ARCHIVED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Archived plan cannot be revised.', 400);
  }
  authzWrite(ctx, companyId, roleId, 'ReviseBusinessPlan', ['PERM-PLAN-WRITE'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'plan');
  const title = typeof body.title === 'string' ? body.title.trim() : row.title;
  const summary = requireString(body.changeSummary ?? 'revise', 'changeSummary');
  const next = version + 1;
  await client.query(
    `UPDATE biz.business_plan SET title = $1, version = $2, updated_at = now(), updated_by_user_id = $3
     WHERE plan_id = $4 AND version = $5`,
    [title, next, ctx.userId, planId, version]
  );
  await client.query(
    `INSERT INTO biz.business_plan_revision (
       revision_id, company_id, plan_id, revision_no, change_summary, snapshot_json, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
    [
      randomUUID(),
      companyId,
      planId,
      next,
      summary,
      JSON.stringify({
        prior: {
          title: row.title,
          periodKind: row.period_kind,
          periodStart: row.period_start,
          periodEnd: row.period_end,
          ownerUserId: row.owner_user_id,
          version,
        },
        next: { title, version: next },
      }),
      ctx.userId,
    ]
  );
  await recordBizCommandSideEffects(client, ctx, {
    eventName: 'BusinessPlanRevised',
    commandId: 'ReviseBusinessPlan',
    companyId,
    momentId: row.moment_id,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_PLAN',
    aggregateId: planId,
    aggregateVersion: next,
    scopeType: 'MOMENT',
    scopeId: row.moment_id,
    payload: { planId, version: next, changeSummary: summary },
    auditActionCode: 'BIZ_PLAN_REVISE',
    auditResourceType: 'BUSINESS_PLAN',
    auditResourceId: planId,
    afterSnapshot: {},
  });
  return { planId, version: next };
}

export async function archiveBusinessPlanCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const planId = requireUuid(body.planId, 'planId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{ moment_id: string; version: string; status: string }>(
    `SELECT moment_id, version::text, status FROM biz.business_plan WHERE company_id = $1 AND plan_id = $2`,
    [companyId, planId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Plan not found.', 404);
  const row = cur.rows[0];
  authzWrite(ctx, companyId, roleId, 'ArchiveBusinessPlan', ['PERM-PLAN-WRITE'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'plan');
  const next = version + 1;
  await client.query(
    `UPDATE biz.business_plan SET status = 'ARCHIVED', archived_at = now(), version = $1,
       updated_at = now(), updated_by_user_id = $2
     WHERE plan_id = $3 AND version = $4`,
    [next, ctx.userId, planId, version]
  );
  return { planId, version: next, status: 'ARCHIVED' };
}

export async function defineBusinessTargetCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  await assertMomentRow(client, companyId, momentId);
  authzWrite(ctx, companyId, roleId, 'DefineBusinessTarget', ['PERM-PLAN-WRITE'], momentId);
  const metricCode = requireString(body.metricCode, 'metricCode');
  if (!TARGET_METRICS.has(metricCode)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unsupported metricCode.', 400);
  }
  const unitCode = requireString(body.unitCode, 'unitCode');
  const targetValue = Number(body.targetValue);
  if (!Number.isFinite(targetValue) || targetValue < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'targetValue must be >= 0.', 400);
  }
  const periodKind = requireString(body.periodKind, 'periodKind');
  const periodStart = requireString(body.periodStart, 'periodStart');
  const targetId = randomUUID();
  // Supersede any prior ACTIVE for same key
  await client.query(
    `UPDATE biz.business_target SET status = 'SUPERSEDED', updated_at = now(), updated_by_user_id = $1
     WHERE company_id = $2 AND moment_id = $3 AND metric_code = $4 AND period_start = $5::date AND status = 'ACTIVE'`,
    [ctx.userId, companyId, momentId, metricCode, periodStart]
  );
  await client.query(
    `INSERT INTO biz.business_target (
       target_id, company_id, moment_id, plan_id, metric_code, unit_code, target_value, currency_code,
       period_kind, period_start, period_end, owner_user_id, status, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7::numeric,$8,$9,$10::date,$11::date,$12,'ACTIVE',1,$13,$13)`,
    [
      targetId,
      companyId,
      momentId,
      typeof body.planId === 'string' ? body.planId : null,
      metricCode,
      unitCode,
      targetValue,
      typeof body.currencyCode === 'string' ? body.currencyCode : null,
      periodKind,
      periodStart,
      typeof body.periodEnd === 'string' ? body.periodEnd : null,
      typeof body.ownerUserId === 'string' ? body.ownerUserId : ctx.userId,
      ctx.userId,
    ]
  );
  await recordBizCommandSideEffects(client, ctx, {
    eventName: 'BusinessTargetDefined',
    commandId: 'DefineBusinessTarget',
    companyId,
    momentId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_TARGET',
    aggregateId: targetId,
    aggregateVersion: 1,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { targetId, metricCode, targetValue, version: 1 },
    auditActionCode: 'BIZ_TARGET_DEFINE',
    auditResourceType: 'BUSINESS_TARGET',
    auditResourceId: targetId,
    afterSnapshot: {},
  });
  return { targetId, version: 1 };
}

export async function reviseBusinessTargetCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const targetId = requireUuid(body.targetId, 'targetId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{
    moment_id: string;
    version: string;
    status: string;
    metric_code: string;
    unit_code: string;
    target_value: string;
    currency_code: string | null;
    period_kind: string;
    period_start: string;
    period_end: string | null;
    plan_id: string | null;
    owner_user_id: string | null;
  }>(
    `SELECT moment_id, version::text, status, metric_code, unit_code, target_value::text, currency_code,
            period_kind, period_start::text, period_end::text, plan_id, owner_user_id
     FROM biz.business_target WHERE company_id = $1 AND target_id = $2`,
    [companyId, targetId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Target not found.', 404);
  const row = cur.rows[0];
  if (row.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only ACTIVE targets can be revised.', 400);
  }
  authzWrite(ctx, companyId, roleId, 'ReviseBusinessTarget', ['PERM-PLAN-WRITE'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'target');
  const newValue = body.targetValue != null ? Number(body.targetValue) : Number(row.target_value);
  if (!Number.isFinite(newValue) || newValue < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'targetValue must be >= 0.', 400);
  }
  const newId = randomUUID();
  await client.query(
    `UPDATE biz.business_target SET status = 'SUPERSEDED', updated_at = now(), updated_by_user_id = $1
     WHERE target_id = $2 AND version = $3`,
    [ctx.userId, targetId, version]
  );
  await client.query(
    `INSERT INTO biz.business_target (
       target_id, company_id, moment_id, plan_id, metric_code, unit_code, target_value, currency_code,
       period_kind, period_start, period_end, owner_user_id, status, version, supersedes_target_id,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7::numeric,$8,$9,$10::date,$11::date,$12,'ACTIVE',1,$13,$14,$14)`,
    [
      newId,
      companyId,
      row.moment_id,
      row.plan_id,
      row.metric_code,
      typeof body.unitCode === 'string' ? body.unitCode : row.unit_code,
      newValue,
      typeof body.currencyCode === 'string' ? body.currencyCode : row.currency_code,
      row.period_kind,
      row.period_start,
      row.period_end,
      row.owner_user_id,
      targetId,
      ctx.userId,
    ]
  );
  return { targetId: newId, version: 1, supersedesTargetId: targetId };
}

export async function postBusinessUpdateCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  await assertMomentRow(client, companyId, momentId);
  authzWrite(ctx, companyId, roleId, 'PostBusinessUpdate', ['PERM-ACT-WRITE'], momentId);
  const updateBody = requireString(body.body, 'body');
  if (updateBody.length > 8000) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'body too long.', 400);
  }
  const visibility =
    typeof body.visibility === 'string' ? body.visibility : 'MOMENT_MEMBERS';
  const updateId = randomUUID();
  await client.query(
    `INSERT INTO biz.business_update (
       update_id, company_id, moment_id, author_user_id, body, visibility,
       related_record_type, related_record_id, media_upload_id, status, version
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PUBLISHED',1)`,
    [
      updateId,
      companyId,
      momentId,
      ctx.userId,
      updateBody,
      visibility,
      typeof body.relatedRecordType === 'string' ? body.relatedRecordType : null,
      typeof body.relatedRecordId === 'string' ? body.relatedRecordId : null,
      typeof body.mediaUploadId === 'string' ? body.mediaUploadId : null,
    ]
  );
  await recordBizCommandSideEffects(client, ctx, {
    eventName: 'BusinessUpdatePosted',
    commandId: 'PostBusinessUpdate',
    companyId,
    momentId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_UPDATE',
    aggregateId: updateId,
    aggregateVersion: 1,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { updateId, visibility, version: 1 },
    auditActionCode: 'BIZ_UPDATE_POST',
    auditResourceType: 'BUSINESS_UPDATE',
    auditResourceId: updateId,
    afterSnapshot: {},
  });
  return { updateId, version: 1 };
}

export async function correctBusinessUpdateCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const updateId = requireUuid(body.updateId, 'updateId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{
    moment_id: string;
    version: string;
    body: string;
    status: string;
    author_user_id: string;
  }>(
    `SELECT moment_id, version::text, body, status, author_user_id
     FROM biz.business_update WHERE company_id = $1 AND update_id = $2`,
    [companyId, updateId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Update not found.', 404);
  const row = cur.rows[0];
  authzWrite(ctx, companyId, roleId, 'CorrectBusinessUpdate', ['PERM-ACT-WRITE'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'update');
  const newBody = requireString(body.body, 'body');
  const next = version + 1;
  await client.query(
    `UPDATE biz.business_update SET body = $1, status = 'CORRECTED', version = $2, updated_at = now()
     WHERE update_id = $3 AND version = $4`,
    [newBody, next, updateId, version]
  );
  await client.query(
    `INSERT INTO biz.business_update_correction (
       correction_id, update_id, company_id, prior_body, new_body, reason, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      randomUUID(),
      updateId,
      companyId,
      row.body,
      newBody,
      typeof body.reason === 'string' ? body.reason : null,
      ctx.userId,
    ]
  );
  return { updateId, version: next };
}

export async function registerBusinessDocumentCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  await assertMomentRow(client, companyId, momentId);
  authzWrite(ctx, companyId, roleId, 'RegisterBusinessDocument', ['PERM-ACT-WRITE'], momentId);
  const mediaUploadId = requireUuid(body.mediaUploadId, 'mediaUploadId');
  const media = await client.query<{
    status: string;
    content_type: string;
    size_bytes: string | null;
    checksum_sha256: string | null;
    scope_type: string;
    scope_id: string;
  }>(
    `SELECT status, content_type, size_bytes::text, checksum_sha256, scope_type, scope_id::text
     FROM platform.media_upload WHERE media_upload_id = $1`,
    [mediaUploadId]
  );
  if (!media.rows[0] || media.rows[0].status !== 'COMPLETED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'mediaUploadId must reference a COMPLETED upload.', 400, {
      reasonCode: 'INVALID_MEDIA_REFERENCE',
    });
  }
  const m = media.rows[0];
  if (m.scope_type === 'COMPANY' && m.scope_id !== companyId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Media scope company mismatch.', 403);
  }
  if (m.scope_type === 'MOMENT' && m.scope_id !== momentId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Media scope moment mismatch.', 403);
  }
  const documentId = randomUUID();
  const category = requireString(body.categoryCode, 'categoryCode');
  const title = requireString(body.title, 'title');
  try {
    await client.query(
      `INSERT INTO biz.document_registry (
         document_id, company_id, moment_id, category_code, title, media_upload_id,
         source_record_type, source_record_id, content_type, size_bytes, checksum_sha256,
         status, version, created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::bigint,$11,'ACTIVE',1,$12,$12)`,
      [
        documentId,
        companyId,
        momentId,
        category,
        title,
        mediaUploadId,
        typeof body.sourceRecordType === 'string' ? body.sourceRecordType : null,
        typeof body.sourceRecordId === 'string' ? body.sourceRecordId : null,
        m.content_type,
        m.size_bytes,
        m.checksum_sha256,
        ctx.userId,
      ]
    );
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === '23505') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Document already registered for this media.', 409);
    }
    throw e;
  }
  return { documentId, version: 1, mediaUploadId };
}

export async function archiveBusinessDocumentCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const documentId = requireUuid(body.documentId, 'documentId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{ moment_id: string; version: string; status: string }>(
    `SELECT moment_id, version::text, status FROM biz.document_registry
     WHERE company_id = $1 AND document_id = $2`,
    [companyId, documentId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Document not found.', 404);
  const row = cur.rows[0];
  authzWrite(ctx, companyId, roleId, 'ArchiveBusinessDocument', ['PERM-ACT-WRITE'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'document');
  const next = version + 1;
  await client.query(
    `UPDATE biz.document_registry SET status = 'ARCHIVED', archived_at = now(), version = $1,
       updated_at = now(), updated_by_user_id = $2
     WHERE document_id = $3 AND version = $4`,
    [next, ctx.userId, documentId, version]
  );
  return { documentId, version: next, status: 'ARCHIVED' };
}

function assertCampaignMoment(momentType: string) {
  if (momentType !== 'CLIENT_CAMPAIGN' && momentType !== 'OWN_BUSINESS_CAMPAIGN') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Marketing execution requires a Campaign Moment.', 400, {
      reasonCode: 'MOMENT_TYPE_INELIGIBLE',
    });
  }
}

export async function recordCampaignCreativeCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  const moment = await assertMomentRow(client, companyId, momentId);
  assertCampaignMoment(moment.momentType);
  authzWrite(ctx, companyId, roleId, 'RecordCampaignCreative', ['PERM-MKT-CREATIVE'], momentId);
  const creativeId = randomUUID();
  await client.query(
    `INSERT INTO biz.campaign_creative (
       creative_id, company_id, moment_id, title, channel_code, deliverable_status,
       media_upload_id, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,'DRAFT',$6,1,$7,$7)`,
    [
      creativeId,
      companyId,
      momentId,
      requireString(body.title, 'title'),
      typeof body.channelCode === 'string' ? body.channelCode : null,
      typeof body.mediaUploadId === 'string' ? body.mediaUploadId : null,
      ctx.userId,
    ]
  );
  return { creativeId, version: 1, deliverableStatus: 'DRAFT' };
}

export async function upsertCampaignCalendarEntryCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  const moment = await assertMomentRow(client, companyId, momentId);
  assertCampaignMoment(moment.momentType);
  authzWrite(ctx, companyId, roleId, 'UpsertCampaignCalendarEntry', ['PERM-MKT-CREATIVE'], momentId);
  const entryId =
    typeof body.calendarEntryId === 'string' ? body.calendarEntryId : randomUUID();
  const title = requireString(body.title, 'title');
  const entryDate = requireString(body.entryDate, 'entryDate');
  const status = typeof body.status === 'string' ? body.status : 'PLANNED';
  await client.query(
    `INSERT INTO biz.campaign_calendar_entry (
       calendar_entry_id, company_id, moment_id, title, entry_date, channel_code, creative_id,
       status, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,1,$9,$9)
     ON CONFLICT (calendar_entry_id) DO UPDATE SET
       title = EXCLUDED.title,
       entry_date = EXCLUDED.entry_date,
       channel_code = EXCLUDED.channel_code,
       creative_id = EXCLUDED.creative_id,
       status = EXCLUDED.status,
       version = biz.campaign_calendar_entry.version + 1,
       updated_at = now(),
       updated_by_user_id = EXCLUDED.updated_by_user_id`,
    [
      entryId,
      companyId,
      momentId,
      title,
      entryDate,
      typeof body.channelCode === 'string' ? body.channelCode : null,
      typeof body.creativeId === 'string' ? body.creativeId : null,
      status,
      ctx.userId,
    ]
  );
  return { calendarEntryId: entryId };
}

export async function recordCampaignActivityCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  const moment = await assertMomentRow(client, companyId, momentId);
  assertCampaignMoment(moment.momentType);
  authzWrite(ctx, companyId, roleId, 'RecordCampaignActivity', ['PERM-MKT-CREATIVE'], momentId);
  const activityId = randomUUID();
  await client.query(
    `INSERT INTO biz.campaign_activity (
       activity_id, company_id, moment_id, activity_type, title, notes, occurred_on,
       creative_id, calendar_entry_id, status, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,$9,'RECORDED',1,$10,$10)`,
    [
      activityId,
      companyId,
      momentId,
      requireString(body.activityType, 'activityType'),
      requireString(body.title, 'title'),
      typeof body.notes === 'string' ? body.notes : null,
      requireString(body.occurredOn, 'occurredOn'),
      typeof body.creativeId === 'string' ? body.creativeId : null,
      typeof body.calendarEntryId === 'string' ? body.calendarEntryId : null,
      ctx.userId,
    ]
  );
  return { activityId, version: 1 };
}

/** Snapshot ledger/inventory counters for zero-posting proof. */
export async function snapshotPostingCounters(client: PoolClient, companyId: string) {
  const r = await client.query<{
    journals: string;
    obligations: string;
    inv_moves: string;
    journal_net: string;
    inv_qty: string;
  }>(
    `SELECT
       (SELECT COUNT(*)::text FROM biz.journal_entry WHERE company_id = $1) AS journals,
       (SELECT COUNT(*)::text FROM biz.obligation WHERE company_id = $1) AS obligations,
       (SELECT COUNT(*)::text FROM biz.inventory_movement WHERE company_id = $1) AS inv_moves,
       (SELECT COALESCE(SUM(jl.debit_base - jl.credit_base),0)::text
          FROM biz.journal_line jl
          JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
         WHERE je.company_id = $1) AS journal_net,
       (SELECT COALESCE(SUM(on_hand_qty),0)::text FROM biz.inventory_balance WHERE company_id = $1) AS inv_qty`,
    [companyId]
  );
  return {
    journals: Number(r.rows[0]?.journals ?? 0),
    obligations: Number(r.rows[0]?.obligations ?? 0),
    inventoryMovements: Number(r.rows[0]?.inv_moves ?? 0),
    accountNet: r.rows[0]?.journal_net ?? '0',
    inventoryQty: r.rows[0]?.inv_qty ?? '0',
  };
}

export async function recordCampaignResultCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const momentId = requireUuid(body.momentId, 'momentId');
  const { roleId } = await actor(client, ctx, companyId);
  const moment = await assertMomentRow(client, companyId, momentId);
  assertCampaignMoment(moment.momentType);
  authzWrite(ctx, companyId, roleId, 'RecordCampaignResult', ['PERM-MKT-RESULTS'], momentId);
  const before = await snapshotPostingCounters(client, companyId);
  const resultId = randomUUID();
  const observedValue = Number(body.observedValue);
  if (!Number.isFinite(observedValue)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'observedValue must be numeric.', 400);
  }
  await client.query(
    `INSERT INTO biz.campaign_result (
       result_id, company_id, moment_id, metric_code, metric_unit, observed_value,
       period_start, period_end, channel_code, evidence_document_id, evidence_media_upload_id,
       status, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::numeric,$7::date,$8::date,$9,$10,$11,'RECORDED',1,$12,$12)`,
    [
      resultId,
      companyId,
      momentId,
      requireString(body.metricCode, 'metricCode'),
      requireString(body.metricUnit, 'metricUnit'),
      observedValue,
      requireString(body.periodStart, 'periodStart'),
      requireString(body.periodEnd, 'periodEnd'),
      typeof body.channelCode === 'string' ? body.channelCode : null,
      typeof body.evidenceDocumentId === 'string' ? body.evidenceDocumentId : null,
      typeof body.evidenceMediaUploadId === 'string' ? body.evidenceMediaUploadId : null,
      ctx.userId,
    ]
  );
  const after = await snapshotPostingCounters(client, companyId);
  if (
    before.journals !== after.journals ||
    before.obligations !== after.obligations ||
    before.inventoryMovements !== after.inventoryMovements ||
    before.accountNet !== after.accountNet ||
    before.inventoryQty !== after.inventoryQty
  ) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'RecordCampaignResult violated zero financial/inventory posting invariant.',
      500,
      { reasonCode: 'CAMPAIGN_RESULT_POSTING_LEAK', before, after }
    );
  }
  await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CampaignResultRecorded',
    commandId: 'RecordCampaignResult',
    companyId,
    momentId,
    domainCode: DOMAIN,
    aggregateType: 'CAMPAIGN_RESULT',
    aggregateId: resultId,
    aggregateVersion: 1,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { resultId, observedValue, version: 1, postingInvariant: 'ZERO' },
    auditActionCode: 'BIZ_CAMPAIGN_RESULT_RECORD',
    auditResourceType: 'CAMPAIGN_RESULT',
    auditResourceId: resultId,
    afterSnapshot: {},
  });
  return { resultId, version: 1, postingInvariant: 'ZERO' as const, counters: after };
}

export async function correctCampaignResultCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const resultId = requireUuid(body.resultId, 'resultId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{
    moment_id: string;
    version: string;
    status: string;
    metric_code: string;
    metric_unit: string;
    observed_value: string;
    period_start: string;
    period_end: string;
    channel_code: string | null;
  }>(
    `SELECT moment_id, version::text, status, metric_code, metric_unit, observed_value::text,
            period_start::text, period_end::text, channel_code
     FROM biz.campaign_result WHERE company_id = $1 AND result_id = $2`,
    [companyId, resultId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Result not found.', 404);
  const row = cur.rows[0];
  if (row.status !== 'RECORDED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only RECORDED results can be corrected.', 400);
  }
  authzWrite(ctx, companyId, roleId, 'CorrectCampaignResult', ['PERM-MKT-RESULTS'], row.moment_id);
  const version = Number(row.version);
  occOrThrow(body.expectedVersion, version, 'result');
  const before = await snapshotPostingCounters(client, companyId);
  const newValue = body.observedValue != null ? Number(body.observedValue) : Number(row.observed_value);
  const newId = randomUUID();
  await client.query(
    `UPDATE biz.campaign_result SET status = 'SUPERSEDED', updated_at = now(), updated_by_user_id = $1
     WHERE result_id = $2 AND version = $3`,
    [ctx.userId, resultId, version]
  );
  await client.query(
    `INSERT INTO biz.campaign_result (
       result_id, company_id, moment_id, metric_code, metric_unit, observed_value,
       period_start, period_end, channel_code, status, version, supersedes_result_id,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::numeric,$7::date,$8::date,$9,'RECORDED',1,$10,$11,$11)`,
    [
      newId,
      companyId,
      row.moment_id,
      row.metric_code,
      row.metric_unit,
      newValue,
      row.period_start,
      row.period_end,
      row.channel_code,
      resultId,
      ctx.userId,
    ]
  );
  const after = await snapshotPostingCounters(client, companyId);
  if (
    before.journals !== after.journals ||
    before.obligations !== after.obligations ||
    before.inventoryMovements !== after.inventoryMovements ||
    before.accountNet !== after.accountNet ||
    before.inventoryQty !== after.inventoryQty
  ) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'CorrectCampaignResult violated zero financial/inventory posting invariant.',
      500,
      { reasonCode: 'CAMPAIGN_RESULT_POSTING_LEAK', before, after }
    );
  }
  return { resultId: newId, version: 1, supersedesResultId: resultId, postingInvariant: 'ZERO' as const };
}

export async function submitCreativeForApprovalCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const creativeId = requireUuid(body.creativeId, 'creativeId');
  const { roleId } = await actor(client, ctx, companyId);
  const cur = await client.query<{ moment_id: string; deliverable_status: string; version: string }>(
    `SELECT moment_id, deliverable_status, version::text FROM biz.campaign_creative
     WHERE company_id = $1 AND creative_id = $2`,
    [companyId, creativeId]
  );
  if (!cur.rows[0]) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Creative not found.', 404);
  const row = cur.rows[0];
  authzWrite(ctx, companyId, roleId, 'SubmitCreativeForApproval', ['PERM-MKT-CREATIVE'], row.moment_id);
  const submitted = await submitApprovalRequestCommand(client, ctx, {
    companyId,
    momentId: row.moment_id,
    actionCode: 'DecideCreativeApproval',
    targetCommandId: 'DecideCreativeApproval',
    payload: { creativeId },
    currencyCode: 'INR',
  });
  await client.query(
    `UPDATE biz.campaign_creative SET deliverable_status = 'IN_REVIEW', approval_request_id = $1,
       updated_at = now(), updated_by_user_id = $2
     WHERE creative_id = $3`,
    [submitted.approvalRequestId, ctx.userId, creativeId]
  );
  return { creativeId, approvalRequestId: submitted.approvalRequestId, deliverableStatus: 'IN_REVIEW' };
}

export async function decideCreativeApprovalCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: Record<string, unknown>
) {
  const companyId = requireUuid(body.companyId, 'companyId');
  const approvalRequestId = requireUuid(body.approvalRequestId, 'approvalRequestId');
  const decision = requireString(body.decision, 'decision').toUpperCase();
  if (decision !== 'APPROVE' && decision !== 'REJECT') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'decision must be APPROVE or REJECT.', 400);
  }
  const expectedVersion = Number(body.expectedVersion);
  const decided =
    decision === 'APPROVE'
      ? await approveRequestCommand(client, ctx, {
          companyId,
          approvalRequestId,
          expectedVersion,
          decisionNote: typeof body.decisionNote === 'string' ? body.decisionNote : null,
        })
      : await rejectRequestCommand(client, ctx, {
          companyId,
          approvalRequestId,
          expectedVersion,
          decisionNote: typeof body.decisionNote === 'string' ? body.decisionNote : null,
        });
  const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  await client.query(
    `UPDATE biz.campaign_creative SET deliverable_status = $1, updated_at = now(), updated_by_user_id = $2
     WHERE company_id = $3 AND approval_request_id = $4`,
    [status, ctx.userId, companyId, approvalRequestId]
  );
  return { ...decided, deliverableStatus: status };
}
