/**
 * WP-P2.5 — Moment setup draft, capability config, activation, lifecycle.
 * Reuses runCommand / outbox / authz. No finance or inventory posting.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordBizCommandSideEffects } from './events';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { invalidateCompanyAuthzCache } from './authz/cache';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertCapabilitiesConfigurable,
  forbiddenCapabilitiesForType,
  P25_IMPLEMENTED_CAPABILITIES,
} from './capability-catalog';
import { assertActiveCompanyMember } from './membership-authz';
import { isCanonicalMomentType } from './moment-types';
import type {
  ActivateMomentInput,
  ConfigureMomentCapabilitiesInput,
  CreateMomentSetupDraftInput,
  TransitionMomentLifecycleInput,
  UpdateAuthorizedMomentSettingsInput,
  UpdateMomentSetupInput,
} from './schemas';

const DOMAIN = 'BUSINESS';

type LifecycleStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED' | 'REOPENED';
type SetupStatus = 'DRAFT' | 'READY_FOR_REVIEW' | 'ACTIVATING' | 'ACTIVATED' | 'DISCARDED';
type AccessMode = 'COMPANY' | 'RESTRICTED';

export interface BusinessMomentRow {
  momentId: string;
  companyId: string;
  momentType: string;
  displayName: string;
  description: string | null;
  operatingModel: string | null;
  accessMode: AccessMode;
  lifecycleStatus: LifecycleStatus;
  setupStatus: SetupStatus;
  setupConfigJson: Record<string, unknown>;
  startsAt: string | null;
  endsAt: string | null;
  activatedAt: string | null;
  version: number;
}

function rejectClientActorSpoof(body: { ownerUserId?: string; actorUserId?: string }, ctx: RequestContext): void {
  if (body.ownerUserId && body.ownerUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied owner identity is not authoritative.', 403);
  }
  if (body.actorUserId && body.actorUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied actor identity is not authoritative.', 403);
  }
}

function mapMoment(row: {
  moment_id: string;
  company_id: string;
  moment_type: string;
  display_name: string;
  description: string | null;
  operating_model: string | null;
  access_mode: AccessMode;
  lifecycle_status: LifecycleStatus;
  setup_status: SetupStatus;
  setup_config_json: Record<string, unknown>;
  starts_at: Date | null;
  ends_at: Date | null;
  activated_at: Date | null;
  version: string | number;
}): BusinessMomentRow {
  return {
    momentId: row.moment_id,
    companyId: row.company_id,
    momentType: row.moment_type,
    displayName: row.display_name,
    description: row.description,
    operatingModel: row.operating_model,
    accessMode: row.access_mode,
    lifecycleStatus: row.lifecycle_status,
    setupStatus: row.setup_status,
    setupConfigJson: row.setup_config_json ?? {},
    startsAt: row.starts_at ? row.starts_at.toISOString() : null,
    endsAt: row.ends_at ? row.ends_at.toISOString() : null,
    activatedAt: row.activated_at ? row.activated_at.toISOString() : null,
    version: Number(row.version),
  };
}

export async function loadBusinessMoment(
  client: PoolClient,
  companyId: string,
  momentId: string,
  forUpdate = false
): Promise<BusinessMomentRow | null> {
  const r = await client.query(
    `SELECT moment_id, company_id, moment_type, display_name, description, operating_model,
            access_mode, lifecycle_status, setup_status, setup_config_json,
            starts_at, ends_at, activated_at, version
     FROM biz.business_moment
     WHERE company_id = $1 AND moment_id = $2
     ${forUpdate ? 'FOR UPDATE' : ''}`,
    [companyId, momentId]
  );
  if (!r.rows[0]) return null;
  return mapMoment(r.rows[0]);
}

async function assertMomentWriteActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  moment?: BusinessMomentRow | null
) {
  // Company + membership loaded, then actor membership re-locked FOR UPDATE so
  // concurrent RevokeAccess cannot race past a request-start membership check.
  const { company } = await assertActiveCompanyMember(client, ctx, companyId);
  const lockedMembership = await client.query<{
    membership_id: string;
    company_id: string;
    user_id: string;
    role_code: string;
    status: 'ACTIVE' | 'INVITED' | 'REVOKED';
    version: string;
  }>(
    `SELECT membership_id, company_id, user_id, role_code, status, version
     FROM biz.company_membership
     WHERE company_id = $1 AND user_id = $2
     FOR UPDATE`,
    [companyId, ctx.userId]
  );
  const row = lockedMembership.rows[0];
  if (!row || row.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
  }
  const membership = {
    membershipId: row.membership_id,
    companyId: row.company_id,
    userId: row.user_id,
    roleCode: row.role_code,
    status: row.status,
    version: Number(row.version),
  };
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  let momentGrantPermissions: string[] | undefined;
  if (moment?.accessMode === 'RESTRICTED') {
    const grant = await client.query<{ permission_set: string[] }>(
      `SELECT permission_set FROM biz.moment_grant
       WHERE company_id = $1 AND moment_id = $2 AND user_id = $3 AND status = 'ACTIVE'
       FOR UPDATE`,
      [companyId, moment.momentId, ctx.userId]
    );
    momentGrantPermissions = grant.rows[0]?.permission_set ?? [];
  }

  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions,
    action: 'moment.write',
    requiredPermissions: ['PERM-MOMENT-WRITE'],
    resource: {
      companyId,
      momentId: moment?.momentId,
      accessMode: moment?.accessMode ?? 'COMPANY',
    },
  });

  return { company, membership, roleId };
}

function toProjection(m: BusinessMomentRow) {
  return {
    momentId: m.momentId,
    companyId: m.companyId,
    momentType: m.momentType,
    displayName: m.displayName,
    description: m.description,
    operatingModel: m.operatingModel,
    accessMode: m.accessMode,
    lifecycleStatus: m.lifecycleStatus,
    setupStatus: m.setupStatus,
    setupConfig: m.setupConfigJson,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
    activatedAt: m.activatedAt,
    version: m.version,
  };
}

export async function createMomentSetupDraftCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  body: CreateMomentSetupDraftInput
) {
  rejectClientActorSpoof(body, ctx);
  if (body.companyId && body.companyId !== companyId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company identity mismatch.', 403);
  }
  if (body.momentId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client-supplied moment identity is not authoritative for creation.',
      403
    );
  }
  if (!isCanonicalMomentType(body.momentType)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unsupported Moment type.', 400);
  }

  await assertMomentWriteActor(client, ctx, companyId, null);

  const momentId = randomUUID();
  const accessMode = body.accessMode ?? 'COMPANY';
  const setupConfig = body.setupConfig ?? {};

  await client.query(
    `INSERT INTO biz.business_moment (
       moment_id, company_id, moment_type, display_name, description, operating_model,
       access_mode, lifecycle_status, setup_status, setup_config_json,
       starts_at, ends_at, version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,'DRAFT','DRAFT',$8::jsonb,$9,$10,1,$11,$11
     )`,
    [
      momentId,
      companyId,
      body.momentType,
      body.displayName,
      body.description ?? null,
      body.operatingModel ?? null,
      accessMode,
      JSON.stringify(setupConfig),
      body.startsAt ?? null,
      body.endsAt ?? null,
      ctx.userId,
    ]
  );

  // Seed SETUP_GUIDED capability row as configured+enabled foundation.
  await client.query(
    `INSERT INTO biz.moment_capability (
       moment_capability_id, company_id, moment_id, capability_code, enabled, config_json, version,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,'SETUP_GUIDED', TRUE, '{}'::jsonb, 1, $4, $4)`,
    [randomUUID(), companyId, momentId, ctx.userId]
  );

  const moment = (await loadBusinessMoment(client, companyId, momentId))!;

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'SetupDraftCreated',
    commandId: 'CreateMomentSetupDraft',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, momentId, momentType: body.momentType, accessMode },
    auditActionCode: 'BIZ_MOMENT_SETUP_DRAFT_CREATE',
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: toProjection(moment),
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'CreateMomentSetupDraft' as const,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    warnings: [] as unknown[],
    eventIds: [domainEventId],
  };
}

export async function updateMomentSetupCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  body: UpdateMomentSetupInput
) {
  rejectClientActorSpoof(body, ctx);
  const existing = await loadBusinessMoment(client, companyId, momentId, true);
  if (!existing) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (existing.lifecycleStatus !== 'DRAFT' || existing.setupStatus === 'ACTIVATED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Setup can only be updated before activation.', 400);
  }
  if (existing.setupStatus === 'DISCARDED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Setup draft has been discarded.', 400);
  }
  if (body.expectedVersion !== undefined && existing.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }

  await assertMomentWriteActor(client, ctx, companyId, existing);

  const nextConfig = body.setupConfig
    ? { ...existing.setupConfigJson, ...body.setupConfig }
    : existing.setupConfigJson;

  const updated = await client.query(
    `UPDATE biz.business_moment
     SET display_name = COALESCE($3, display_name),
         description = COALESCE($4, description),
         operating_model = COALESCE($5, operating_model),
         access_mode = COALESCE($6, access_mode),
         setup_config_json = $7::jsonb,
         starts_at = COALESCE($8, starts_at),
         ends_at = COALESCE($9, ends_at),
         setup_status = 'DRAFT',
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $10
     WHERE company_id = $1 AND moment_id = $2 AND version = $11
     RETURNING moment_id, company_id, moment_type, display_name, description, operating_model,
               access_mode, lifecycle_status, setup_status, setup_config_json,
               starts_at, ends_at, activated_at, version`,
    [
      companyId,
      momentId,
      body.displayName ?? null,
      body.description === undefined ? null : body.description,
      body.operatingModel ?? null,
      body.accessMode ?? null,
      JSON.stringify(nextConfig),
      body.startsAt === undefined ? null : body.startsAt,
      body.endsAt === undefined ? null : body.endsAt,
      ctx.userId,
      existing.version,
    ]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }
  const moment = mapMoment(updated.rows[0]);

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'SetupUpdated',
    commandId: 'UpdateMomentSetup',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, momentId, version: moment.version },
    auditActionCode: 'BIZ_MOMENT_SETUP_UPDATE',
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: toProjection(moment),
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'UpdateMomentSetup' as const,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    warnings: [] as unknown[],
    eventIds: [domainEventId],
  };
}

export async function configureMomentCapabilitiesCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  body: ConfigureMomentCapabilitiesInput
) {
  rejectClientActorSpoof(body, ctx);
  const existing = await loadBusinessMoment(client, companyId, momentId, true);
  if (!existing) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (existing.lifecycleStatus !== 'DRAFT') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Capabilities are configured during setup.', 400);
  }
  if (body.expectedVersion !== undefined && existing.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }

  await assertMomentWriteActor(client, ctx, companyId, existing);

  if (!isCanonicalMomentType(existing.momentType)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unsupported Moment type.', 400);
  }

  try {
    assertCapabilitiesConfigurable(existing.momentType, body.capabilityCodes);
  } catch (e) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, (e as Error).message, 400);
  }

  // Replace configured capability set (always keep SETUP_GUIDED).
  await client.query(
    `DELETE FROM biz.moment_capability WHERE company_id = $1 AND moment_id = $2`,
    [companyId, momentId]
  );

  const codes = new Set<string>(['SETUP_GUIDED', ...body.capabilityCodes]);
  if (
    (existing.momentType === 'CLIENT_CAMPAIGN' || existing.momentType === 'OWN_BUSINESS_CAMPAIGN') &&
    !codes.has('SETUP_CAMPAIGN_MODE')
  ) {
    codes.add('SETUP_CAMPAIGN_MODE');
  }

  for (const code of codes) {
    const enabled = true;
    // Deferred codes may be stored as configured but never executable.
    await client.query(
      `INSERT INTO biz.moment_capability (
         moment_capability_id, company_id, moment_id, capability_code, enabled, config_json, version,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,$5,'{}'::jsonb,1,$6,$6)`,
      [randomUUID(), companyId, momentId, code, enabled, ctx.userId]
    );
  }

  const bumped = await client.query(
    `UPDATE biz.business_moment
     SET version = version + 1, updated_at = now(), updated_by_user_id = $3
     WHERE company_id = $1 AND moment_id = $2
     RETURNING moment_id, company_id, moment_type, display_name, description, operating_model,
               access_mode, lifecycle_status, setup_status, setup_config_json,
               starts_at, ends_at, activated_at, version`,
    [companyId, momentId, ctx.userId]
  );
  const moment = mapMoment(bumped.rows[0]!);

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CapabilitiesConfigured',
    commandId: 'ConfigureMomentCapabilities',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, momentId, capabilityCodes: [...codes] },
    auditActionCode: 'BIZ_MOMENT_CAPABILITIES_CONFIGURE',
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: { ...toProjection(moment), capabilityCodes: [...codes] },
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'ConfigureMomentCapabilities' as const,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    capabilityCodes: [...codes],
    warnings: [] as unknown[],
    eventIds: [domainEventId],
  };
}

export function validateMomentSetupCompleteness(moment: BusinessMomentRow): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!moment.displayName?.trim()) errors.push('displayName is required.');
  if (!isCanonicalMomentType(moment.momentType)) errors.push('momentType is invalid.');
  if (moment.setupStatus === 'DISCARDED') errors.push('Setup draft is discarded.');
  if (moment.lifecycleStatus !== 'DRAFT') errors.push('Moment is not in DRAFT lifecycle.');
  if (
    (moment.momentType === 'CLIENT_CAMPAIGN' || moment.momentType === 'OWN_BUSINESS_CAMPAIGN') &&
    !moment.operatingModel
  ) {
    errors.push('operatingModel is required for campaign Moments.');
  }
  // Forbidden capabilities must not be enabled
  if (isCanonicalMomentType(moment.momentType)) {
    // checked at configure time; activation re-checks via DB rows in activate command
  }
  return { valid: errors.length === 0, errors };
}

export async function activateMomentCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  body: ActivateMomentInput
) {
  rejectClientActorSpoof(body, ctx);
  const existing = await loadBusinessMoment(client, companyId, momentId, true);
  if (!existing) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (body.expectedVersion !== undefined && existing.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }

  await assertMomentWriteActor(client, ctx, companyId, existing);

  if (existing.lifecycleStatus === 'ACTIVE' && existing.setupStatus === 'ACTIVATED') {
    // Idempotent activation replay
    return {
      commandId: 'ActivateMoment' as const,
      status: 'COMMITTED' as const,
      committedRecordIds: [momentId],
      ...toProjection(existing),
      warnings: [] as unknown[],
      eventIds: [] as string[],
      idempotentReplay: true,
    };
  }

  const completeness = validateMomentSetupCompleteness(existing);
  if (!completeness.valid) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Incomplete setup: ${completeness.errors.join(' ')}`,
      400
    );
  }

  // Reject forbidden capabilities if somehow present
  if (isCanonicalMomentType(existing.momentType)) {
    const caps = await client.query<{ capability_code: string }>(
      `SELECT capability_code FROM biz.moment_capability
       WHERE company_id = $1 AND moment_id = $2 AND enabled = TRUE`,
      [companyId, momentId]
    );
    const forbidden = new Set(forbiddenCapabilitiesForType(existing.momentType));
    for (const row of caps.rows) {
      if (forbidden.has(row.capability_code)) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          `Forbidden capability enabled: ${row.capability_code}`,
          400
        );
      }
    }
  }

  // Mark activating then activated atomically in one update (no partial financial posts).
  const updated = await client.query(
    `UPDATE biz.business_moment
     SET lifecycle_status = 'ACTIVE',
         setup_status = 'ACTIVATED',
         activated_at = COALESCE(activated_at, now()),
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $3
     WHERE company_id = $1 AND moment_id = $2
       AND lifecycle_status = 'DRAFT'
       AND setup_status IN ('DRAFT', 'READY_FOR_REVIEW', 'ACTIVATING')
     RETURNING moment_id, company_id, moment_type, display_name, description, operating_model,
               access_mode, lifecycle_status, setup_status, setup_config_json,
               starts_at, ends_at, activated_at, version`,
    [companyId, momentId, ctx.userId]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Activation conflict or invalid state.', 409);
  }
  const moment = mapMoment(updated.rows[0]);

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'MomentActivated',
    commandId: 'ActivateMoment',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, momentId, lifecycleStatus: 'ACTIVE' },
    auditActionCode: 'BIZ_MOMENT_ACTIVATE',
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: toProjection(moment),
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'ActivateMoment' as const,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    warnings: [] as unknown[],
    eventIds: [domainEventId],
    idempotentReplay: false,
  };
}

export async function updateAuthorizedMomentSettingsCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  body: UpdateAuthorizedMomentSettingsInput
) {
  rejectClientActorSpoof(body, ctx);
  const existing = await loadBusinessMoment(client, companyId, momentId, true);
  if (!existing) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (existing.lifecycleStatus !== 'ACTIVE' && existing.lifecycleStatus !== 'REOPENED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settings require an active Moment.', 400);
  }
  if (body.expectedVersion !== undefined && existing.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }

  await assertMomentWriteActor(client, ctx, companyId, existing);

  const updated = await client.query(
    `UPDATE biz.business_moment
     SET display_name = COALESCE($3, display_name),
         description = COALESCE($4, description),
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $5
     WHERE company_id = $1 AND moment_id = $2 AND version = $6
     RETURNING moment_id, company_id, moment_type, display_name, description, operating_model,
               access_mode, lifecycle_status, setup_status, setup_config_json,
               starts_at, ends_at, activated_at, version`,
    [
      companyId,
      momentId,
      body.displayName ?? null,
      body.description === undefined ? null : body.description,
      ctx.userId,
      existing.version,
    ]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }
  const moment = mapMoment(updated.rows[0]);

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'MomentSettingsUpdated',
    commandId: 'UpdateAuthorizedMomentSettings',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, momentId },
    auditActionCode: 'BIZ_MOMENT_SETTINGS_UPDATE',
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: toProjection(moment),
  });

  return {
    commandId: 'UpdateAuthorizedMomentSettings' as const,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    warnings: [] as unknown[],
    eventIds: [domainEventId],
  };
}

/** Frozen MomentLifecycle transitions only (state-machines.json). */
const LIFECYCLE_TRANSITIONS: Record<
  string,
  Partial<Record<LifecycleStatus, LifecycleStatus>>
> = {
  CloseMoment: { ACTIVE: 'CLOSED' },
  ArchiveMoment: { ACTIVE: 'ARCHIVED', CLOSED: 'ARCHIVED' },
  ReopenMoment: { CLOSED: 'REOPENED' },
};

export async function transitionMomentLifecycleCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  body: TransitionMomentLifecycleInput
) {
  rejectClientActorSpoof(body, ctx);
  const existing = await loadBusinessMoment(client, companyId, momentId, true);
  if (!existing) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (body.expectedVersion !== undefined && existing.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Moment version conflict.', 409);
  }

  await assertMomentWriteActor(client, ctx, companyId, existing);

  const next = LIFECYCLE_TRANSITIONS[body.command]?.[existing.lifecycleStatus];
  if (!next) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Invalid transition ${body.command} from ${existing.lifecycleStatus}.`,
      400
    );
  }

  const updated = await client.query(
    `UPDATE biz.business_moment
     SET lifecycle_status = $3,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
     WHERE company_id = $1 AND moment_id = $2 AND lifecycle_status = $5
     RETURNING moment_id, company_id, moment_type, display_name, description, operating_model,
               access_mode, lifecycle_status, setup_status, setup_config_json,
               starts_at, ends_at, activated_at, version`,
    [companyId, momentId, next, ctx.userId, existing.lifecycleStatus]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Lifecycle transition conflict.', 409);
  }
  const moment = mapMoment(updated.rows[0]);

  const eventByCommand: Record<string, string> = {
    CloseMoment: 'MomentClosed',
    ArchiveMoment: 'MomentArchived',
    ReopenMoment: 'MomentReopened',
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: eventByCommand[body.command]!,
    commandId: body.command,
    companyId,
    momentId,
    domainCode: DOMAIN,
    aggregateType: 'BUSINESS_MOMENT',
    aggregateId: momentId,
    aggregateVersion: moment.version,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: {
      companyId,
      momentId,
      from: existing.lifecycleStatus,
      to: next,
      command: body.command,
      version: moment.version,
    },
    auditActionCode: `BIZ_MOMENT_${body.command.replace(/Moment$/, '').toUpperCase()}`,
    auditResourceType: 'BUSINESS_MOMENT',
    auditResourceId: momentId,
    afterSnapshot: toProjection(moment),
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: body.command,
    status: 'COMMITTED' as const,
    committedRecordIds: [momentId],
    ...toProjection(moment),
    warnings: [] as unknown[],
    eventIds: [domainEventId],
  };
}

export { toProjection, P25_IMPLEMENTED_CAPABILITIES };
