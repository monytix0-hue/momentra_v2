/**
 * WP-P2.5 — Moment lifecycle / capability discovery queries.
 * Restricted Moments are masked from list/get for unauthorized actors (no existence leak).
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { evaluateAuthorization } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { roleHasPermission } from './authz/role-permissions';
import {
  DEFERRED_OPERATIONAL_CAPABILITIES,
  forbiddenCapabilitiesForType,
  P25_IMPLEMENTED_CAPABILITIES,
  resolveCapability,
} from './capability-catalog';
import { assertActiveCompanyMember, throwUnauthorizedCompanyAccess } from './membership-authz';
import {
  loadBusinessMoment,
  toProjection,
  type BusinessMomentRow,
  validateMomentSetupCompleteness,
} from './moment-commands';
import { isCanonicalMomentType, listSupportedMomentTypes } from './moment-types';
import type { BizCanonicalMomentType } from './module';

function throwMomentNotFound(): never {
  throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
}

async function authorizeMomentRead(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  moment: BusinessMomentRow
) {
  const { membership } = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throwUnauthorizedCompanyAccess();

  const grant = await loadMomentGrantPermissions(client, companyId, moment.momentId, ctx.userId);
  const result = evaluateAuthorization({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: grant?.permissions ?? [],
    action: 'moment.read',
    requiredPermissions: ['PERM-MOMENT-READ'],
    resource: {
      companyId,
      momentId: moment.momentId,
      accessMode: moment.accessMode,
      state: moment.lifecycleStatus,
      locationIds: grant?.locationIds,
    },
  });

  if (result.decision !== 'Allow') {
    // Restricted without grant → same as not found (no existence leak).
    if (result.auditReason === 'restricted_moment_without_grant') {
      throwMomentNotFound();
    }
    if (
      result.auditReason.startsWith('membership_') ||
      result.auditReason === 'cross_company_scope_mismatch'
    ) {
      throwUnauthorizedCompanyAccess();
    }
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, result.userSafeReason, 403);
  }

  return { membership, roleId, grant, authz: result };
}

export async function listMomentTypesQuery(_client: PoolClient, _ctx: RequestContext) {
  return {
    canonicalCount: 5,
    types: listSupportedMomentTypes(),
    industryWorkflowsImplemented: false,
    note: 'Registry describes approved architecture; runtime workflows remain deferred.',
  };
}

export async function listCompanyMomentsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { limit?: number; cursor?: string }
) {
  const { membership } = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throwUnauthorizedCompanyAccess();

  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);
  const rows = await client.query<{
    moment_id: string;
    company_id: string;
    moment_type: string;
    display_name: string;
    description: string | null;
    operating_model: string | null;
    access_mode: 'COMPANY' | 'RESTRICTED';
    lifecycle_status: BusinessMomentRow['lifecycleStatus'];
    setup_status: BusinessMomentRow['setupStatus'];
    setup_config_json: Record<string, unknown>;
    starts_at: Date | null;
    ends_at: Date | null;
    activated_at: Date | null;
    version: string | number;
  }>(
    `SELECT moment_id, company_id, moment_type, display_name, description, operating_model,
            access_mode, lifecycle_status, setup_status, setup_config_json,
            starts_at, ends_at, activated_at, version
     FROM biz.business_moment
     WHERE company_id = $1
     ORDER BY created_at DESC, moment_id DESC
     LIMIT $2`,
    [companyId, limit + 1]
  );

  const visible: ReturnType<typeof toProjection>[] = [];
  for (const row of rows.rows.slice(0, limit)) {
    const moment = {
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

    if (moment.accessMode === 'RESTRICTED') {
      const grant = await loadMomentGrantPermissions(
        client,
        companyId,
        moment.momentId,
        ctx.userId
      );
      const decision = evaluateAuthorization({
        actorUserId: ctx.userId,
        companyId,
        membershipStatus: 'ACTIVE',
        roleId,
        momentGrantPermissions: grant?.permissions ?? [],
        action: 'moment.read',
        requiredPermissions: ['PERM-MOMENT-READ'],
        resource: {
          companyId,
          momentId: moment.momentId,
          accessMode: 'RESTRICTED',
          state: moment.lifecycleStatus,
        },
      });
      if (decision.decision !== 'Allow') {
        continue; // mask existence
      }
    } else if (!roleHasPermission(roleId, 'PERM-MOMENT-READ')) {
      continue;
    }

    visible.push(toProjection(moment));
  }

  return {
    companyId,
    items: visible,
    // Count is of authorized visible items only — never total restricted inventory.
    count: visible.length,
    hasMore: rows.rows.length > limit,
  };
}

export async function getCompanyMomentQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const moment = await loadBusinessMoment(client, companyId, momentId);
  if (!moment) throwMomentNotFound();
  await authorizeMomentRead(client, ctx, companyId, moment);
  return toProjection(moment);
}

export async function validateMomentSetupQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const moment = await loadBusinessMoment(client, companyId, momentId);
  if (!moment) throwMomentNotFound();
  await authorizeMomentRead(client, ctx, companyId, moment);
  const completeness = validateMomentSetupCompleteness(moment);
  return {
    momentId,
    companyId,
    valid: completeness.valid,
    errors: completeness.errors,
    lifecycleStatus: moment.lifecycleStatus,
    setupStatus: moment.setupStatus,
    version: moment.version,
  };
}

export async function getMomentCapabilitiesQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const moment = await loadBusinessMoment(client, companyId, momentId);
  if (!moment) throwMomentNotFound();
  const { roleId } = await authorizeMomentRead(client, ctx, companyId, moment);
  if (!isCanonicalMomentType(moment.momentType)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unsupported Moment type.', 400);
  }

  const configured = await client.query<{ capability_code: string; enabled: boolean }>(
    `SELECT capability_code, enabled FROM biz.moment_capability
     WHERE company_id = $1 AND moment_id = $2`,
    [companyId, momentId]
  );
  const configuredMap = new Map(configured.rows.map((r) => [r.capability_code, r.enabled]));

  const actorHasMomentWrite = roleHasPermission(roleId, 'PERM-MOMENT-WRITE');
  const momentType = moment.momentType as BizCanonicalMomentType;

  const candidateCodes = new Set<string>([
    ...P25_IMPLEMENTED_CAPABILITIES,
    ...configuredMap.keys(),
    ...forbiddenCapabilitiesForType(momentType),
    ...DEFERRED_OPERATIONAL_CAPABILITIES,
  ]);

  const capabilities = [...candidateCodes].map((code) =>
    resolveCapability({
      capabilityCode: code,
      momentType,
      configuredEnabled: configuredMap.get(code) === true,
      actorHasMomentWrite,
    })
  );

  const enabledCapabilities = capabilities
    .filter((c) => c.enabled && c.implemented)
    .map((c) => c.capabilityCode);

  const availableActions = capabilities
    .filter((c) => c.executable)
    .map((c) => c.capabilityCode);

  const permittedActions = actorHasMomentWrite ? [...availableActions] : [];

  return {
    momentId,
    companyId,
    momentType,
    enabledCapabilities,
    availableActions,
    permittedActions,
    capabilities,
    architectureCapabilityCount: 76,
    implementedInThisPackage: [...P25_IMPLEMENTED_CAPABILITIES],
    deferredOperational: [...DEFERRED_OPERATIONAL_CAPABILITIES],
    forbiddenForType: [...forbiddenCapabilitiesForType(momentType)],
  };
}

export async function getAvailableActionsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const caps = await getMomentCapabilitiesQuery(client, ctx, companyId, momentId);
  const moment = await loadBusinessMoment(client, companyId, momentId);
  if (!moment) throwMomentNotFound();

  const lifecycleActions: string[] = [];
  if (moment.lifecycleStatus === 'DRAFT' && moment.setupStatus !== 'ACTIVATED') {
    lifecycleActions.push('UpdateMomentSetup', 'ConfigureMomentCapabilities', 'ActivateMoment');
  }
  if (moment.lifecycleStatus === 'ACTIVE') {
    lifecycleActions.push('UpdateAuthorizedMomentSettings', 'CloseMoment', 'ArchiveMoment');
  }
  if (moment.lifecycleStatus === 'CLOSED') {
    lifecycleActions.push('ReopenMoment', 'ArchiveMoment');
  }
  if (moment.lifecycleStatus === 'REOPENED') {
    lifecycleActions.push('UpdateAuthorizedMomentSettings');
  }

  const writeAuthorized = roleHasPermission(
    normalizeRoleTemplateId(
      (await assertActiveCompanyMember(client, ctx, companyId)).membership.roleCode
    ) ?? 'ROLE-TPL-VIEWER',
    'PERM-MOMENT-WRITE'
  );

  return {
    momentId,
    companyId,
    lifecycleStatus: moment.lifecycleStatus,
    setupStatus: moment.setupStatus,
    permittedCapabilityActions: writeAuthorized ? caps.permittedActions : [],
    permittedLifecycleActions: writeAuthorized ? lifecycleActions : [],
    writeAuthorized,
  };
}
