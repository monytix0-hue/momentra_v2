/**
 * Moment access foundations (PRIV-MOMENT-ACCESS-01 / SEC-P16-01).
 * Moment create/activation remain WP-P2.5 — this module only evaluates access gates.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../../platform/errors/errors';
import { recordBizCommandSideEffects } from '../events';
import type { RequestContext } from '../../../platform/request-context/context';
import { evaluateAuthorization, type AuthzResult, type MomentAccessMode } from './authorize';
import { AUTHZ_POLICY_VERSION } from './permissions';

export interface MomentAccessFixture {
  companyId: string;
  momentId: string;
  accessMode: MomentAccessMode;
  lifecycleStatus?: string;
  locationIds?: string[];
}

export async function loadMomentGrantPermissions(
  client: PoolClient,
  companyId: string,
  momentId: string,
  userId: string
): Promise<{ permissions: string[]; locationIds: string[] } | null> {
  const r = await client.query<{ permission_set: string[]; location_ids: string[] | null; status: string }>(
    `SELECT permission_set, location_ids, status
     FROM biz.moment_grant
     WHERE company_id = $1 AND moment_id = $2 AND user_id = $3`,
    [companyId, momentId, userId]
  );
  const row = r.rows[0];
  if (!row || row.status !== 'ACTIVE') return null;
  return {
    permissions: row.permission_set ?? [],
    locationIds: row.location_ids ?? [],
  };
}

/**
 * Evaluate Moment access for an already-authorized company member.
 * Does not create Moments — fixtures or future WP-P2.5 loaders supply accessMode.
 */
export async function evaluateMomentAccess(params: {
  client: PoolClient;
  ctx: RequestContext;
  membershipStatus: 'ACTIVE' | 'INVITED' | 'REVOKED' | 'MISSING';
  roleId: string;
  fixture: MomentAccessFixture;
  action: string;
  requiredPermissions: readonly string[];
  requiredLocationIds?: { source?: string; destination?: string };
  approvalRequired?: boolean;
  auditBypass?: boolean;
}): Promise<AuthzResult> {
  const grant = await loadMomentGrantPermissions(
    params.client,
    params.fixture.companyId,
    params.fixture.momentId,
    params.ctx.userId
  );

  const result = evaluateAuthorization({
    actorUserId: params.ctx.userId,
    companyId: params.fixture.companyId,
    membershipStatus: params.membershipStatus,
    roleId: params.roleId,
    momentGrantPermissions: grant?.permissions ?? [],
    action: params.action,
    requiredPermissions: params.requiredPermissions,
    approvalRequired: params.approvalRequired,
    resource: {
      companyId: params.fixture.companyId,
      momentId: params.fixture.momentId,
      accessMode: params.fixture.accessMode,
      state: params.fixture.lifecycleStatus,
      locationIds: grant?.locationIds ?? params.fixture.locationIds,
      requiredLocationIds: params.requiredLocationIds,
    },
  });

  if (
    params.auditBypass !== false &&
    result.privilegedBypassUsed &&
    result.decision === 'Allow'
  ) {
    await recordBizCommandSideEffects(params.client, params.ctx, {
      eventName: 'RestrictedMomentOwnerAdminBypass',
      commandId: 'RestrictedMomentAccess',
      companyId: params.fixture.companyId,
      domainCode: 'BUSINESS',
      aggregateType: 'BUSINESS_MOMENT',
      aggregateId: params.fixture.momentId,
      scopeType: 'COMPANY',
      scopeId: params.fixture.companyId,
      payload: {
        momentId: params.fixture.momentId,
        companyId: params.fixture.companyId,
        action: params.action,
        bypassReasonCode: 'RESTRICTED_MOMENT_OWNER_ADMIN_BYPASS',
        authorizationPolicyVersion: AUTHZ_POLICY_VERSION,
      },
      auditActionCode: 'BIZ_RESTRICTED_MOMENT_BYPASS',
      auditResourceType: 'BUSINESS_MOMENT',
      auditResourceId: params.fixture.momentId,
      afterSnapshot: {
        momentId: params.fixture.momentId,
        companyId: params.fixture.companyId,
        effectiveRoleId: result.effectiveRoleId,
        outcome: 'SUCCEEDED',
      },
    });
  }

  return result;
}

export async function assertMomentAccess(
  params: Parameters<typeof evaluateMomentAccess>[0]
): Promise<AuthzResult> {
  const result = await evaluateMomentAccess(params);
  if (result.decision === 'Allow') return result;
  if (result.decision === 'ApprovalRequired') {
    throw new AppError(ErrorCode.APPROVAL_REQUIRED, result.userSafeReason, 403);
  }
  if (result.auditReason === 'restricted_moment_without_grant') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Restricted resource.', 403);
  }
  if (
    result.auditReason.startsWith('membership_') ||
    result.auditReason === 'cross_company_scope_mismatch'
  ) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
  }
  throw new AppError(ErrorCode.GOVERNANCE_DENIED, result.userSafeReason, 403);
}
