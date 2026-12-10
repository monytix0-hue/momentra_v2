/**
 * AUTHZ-EVAL-01 — deterministic effective authorization (deny by default).
 */
import { AppError, ErrorCode } from '../../../platform/errors/errors';
import { canViewProfit, ROLE_FINANCIAL_VISIBILITY } from './financial-visibility';
import { isEmergencyPermission, EMERGENCY_ACCESS } from './emergency';
import {
  AUTHZ_POLICY_ID,
  AUTHZ_POLICY_VERSION,
  isCanonicalPermissionId,
  type CanonicalPermissionId,
} from './permissions';
import { permissionsForRole, roleHasPermission } from './role-permissions';
import {
  isOwnerOrAdminTemplate,
  normalizeRoleTemplateId,
  type CanonicalRoleTemplateId,
} from './role-templates';

export type AuthzDecision = 'Allow' | 'Deny' | 'ApprovalRequired';

export type MomentAccessMode = 'COMPANY' | 'RESTRICTED';

export interface AuthzResource {
  companyId: string;
  momentId?: string;
  accessMode?: MomentAccessMode;
  locationIds?: string[];
  requiredLocationIds?: { source?: string; destination?: string };
  ownershipUserId?: string;
  state?: string;
  financialSensitivity?: 'none' | 'operational' | 'profit' | 'governance';
  capabilityAvailable?: boolean;
}

export interface AuthzRequest {
  actorUserId: string | null | undefined;
  actorKind?: 'user' | 'service';
  companyId: string;
  membershipStatus?: 'ACTIVE' | 'INVITED' | 'REVOKED' | 'SUSPENDED' | 'MISSING' | null;
  roleId?: string | null;
  /** Explicit moment grants (permission ids) when evaluating restricted Moments. */
  momentGrantPermissions?: readonly string[] | null;
  action: string;
  requiredPermissions: readonly string[];
  resource: AuthzResource;
  approvalRequired?: boolean;
  policyVersion?: string;
  /** Client-supplied role/permission claims — never trusted; recorded for deny reasons. */
  clientClaimedRoleId?: string;
  clientClaimedPermissions?: readonly string[];
}

export interface AuthzResult {
  decision: AuthzDecision;
  policyId: typeof AUTHZ_POLICY_ID;
  policyVersion: string;
  effectiveRoleId: CanonicalRoleTemplateId | null;
  effectivePermissions: CanonicalPermissionId[];
  fieldVisibility: {
    financialLevel: string | null;
    profitVisible: boolean;
  };
  userSafeReason: string;
  auditReason: string;
  privilegedBypassUsed: boolean;
}

function deny(partial: Omit<AuthzResult, 'decision' | 'policyId' | 'policyVersion'> & {
  userSafeReason: string;
  auditReason: string;
}): AuthzResult {
  return {
    decision: 'Deny',
    policyId: AUTHZ_POLICY_ID,
    policyVersion: AUTHZ_POLICY_VERSION,
    effectivePermissions: partial.effectivePermissions,
    effectiveRoleId: partial.effectiveRoleId,
    fieldVisibility: partial.fieldVisibility,
    userSafeReason: partial.userSafeReason,
    auditReason: partial.auditReason,
    privilegedBypassUsed: partial.privilegedBypassUsed,
  };
}

/**
 * Evaluate authorization. Does not throw — callers may throw via assertAuthorized.
 */
export function evaluateAuthorization(req: AuthzRequest): AuthzResult {
  const emptyVis = { financialLevel: null, profitVisible: false };
  const base = {
    effectiveRoleId: null as CanonicalRoleTemplateId | null,
    effectivePermissions: [] as CanonicalPermissionId[],
    fieldVisibility: emptyVis,
    privilegedBypassUsed: false,
  };

  // 1 — unauthenticated
  if (!req.actorUserId) {
    return deny({
      ...base,
      userSafeReason: 'Authentication required.',
      auditReason: 'unauthenticated',
    });
  }
  if (req.actorKind === 'service') {
    return deny({
      ...base,
      userSafeReason: 'Service identities cannot perform company user authorization.',
      auditReason: 'service_identity_forbidden',
    });
  }

  // Client claims never authorize
  if (req.clientClaimedRoleId || (req.clientClaimedPermissions && req.clientClaimedPermissions.length)) {
    // Continue evaluation on server facts only; claim presence does not grant.
  }

  // Policy version freshness
  if (req.policyVersion && req.policyVersion !== AUTHZ_POLICY_VERSION) {
    return deny({
      ...base,
      userSafeReason: 'Authorization policy is stale.',
      auditReason: 'stale_policy_version',
    });
  }

  // Emergency never active for ordinary evaluation
  if (!EMERGENCY_ACCESS.activationEnabled) {
    for (const p of req.requiredPermissions) {
      if (isEmergencyPermission(p)) {
        return deny({
          ...base,
          userSafeReason: 'Emergency access is not available.',
          auditReason: 'emergency_activation_disabled',
        });
      }
    }
  }

  // 2 — active membership (CreateCompany / RedeemInvite callers skip via membershipStatus omission + empty company checks elsewhere)
  const membership = req.membershipStatus ?? 'MISSING';
  if (membership !== 'ACTIVE') {
    return deny({
      ...base,
      userSafeReason: 'Company not found.',
      auditReason: `membership_${membership.toLowerCase()}`,
    });
  }

  // 3 — company scope
  if (!req.companyId || req.resource.companyId !== req.companyId) {
    return deny({
      ...base,
      userSafeReason: 'Company not found.',
      auditReason: 'cross_company_scope_mismatch',
    });
  }

  const roleId = req.roleId ? normalizeRoleTemplateId(req.roleId) : null;
  if (!roleId) {
    return deny({
      ...base,
      userSafeReason: 'Invalid role.',
      auditReason: 'unknown_or_missing_role',
    });
  }

  const effectivePermissions = [...permissionsForRole(roleId)];
  const fieldVisibility = {
    financialLevel: ROLE_FINANCIAL_VISIBILITY[roleId].level as string | null,
    profitVisible: canViewProfit(roleId, roleHasPermission(roleId, 'PERM-FIN-PROFIT-READ')),
  };

  const withRole = {
    effectiveRoleId: roleId,
    effectivePermissions,
    fieldVisibility,
    privilegedBypassUsed: false,
  };

  // 4 — capability unavailable
  if (req.resource.capabilityAvailable === false) {
    return deny({
      ...withRole,
      userSafeReason: 'Capability is not available for this Moment.',
      auditReason: 'capability_unavailable',
    });
  }

  // 5 — restricted Moment gate (SEC-P16-01)
  // Explicit grant satisfies the gate. Owner/Admin without a grant use the audited bypass.
  // Other roles may satisfy via PERM-MOMENT-RESTRICTED on the role template.
  let privilegedBypassUsed = false;
  if (req.resource.accessMode === 'RESTRICTED' && req.resource.momentId) {
    const grant = req.momentGrantPermissions ?? [];
    const grantHasRestricted = grant.includes('PERM-MOMENT-RESTRICTED');
    if (!grantHasRestricted) {
      if (isOwnerOrAdminTemplate(roleId)) {
        privilegedBypassUsed = true;
        // Access-gate only — still must satisfy action permissions below.
      } else if (!roleHasPermission(roleId, 'PERM-MOMENT-RESTRICTED')) {
        return deny({
          ...withRole,
          userSafeReason: 'Restricted resource.',
          auditReason: 'restricted_moment_without_grant',
        });
      }
    }
  }

  // 6 — location scope (grant list and/or role location permissions)
  const loc = req.resource.requiredLocationIds;
  if (loc?.source || loc?.destination) {
    const grantedLocations = new Set(req.resource.locationIds ?? []);
    if (loc.source) {
      const ok =
        grantedLocations.has(loc.source) || roleHasPermission(roleId, 'PERM-LOC-SOURCE');
      if (!ok) {
        return deny({
          ...withRole,
          privilegedBypassUsed,
          userSafeReason: 'Location authority required.',
          auditReason: 'location_source_denied',
        });
      }
    }
    if (loc.destination) {
      const ok =
        grantedLocations.has(loc.destination) || roleHasPermission(roleId, 'PERM-LOC-DEST');
      if (!ok) {
        return deny({
          ...withRole,
          privilegedBypassUsed,
          userSafeReason: 'Location authority required.',
          auditReason: 'location_destination_denied',
        });
      }
    }
  }

  // 7 — resource state / explicit restrictions
  if (req.resource.state === 'ARCHIVED' || req.resource.state === 'CLOSED') {
    const writes = req.requiredPermissions.some((p) => p.includes('WRITE') || p.includes('POST') || p.includes('MOVE'));
    if (writes) {
      return deny({
        ...withRole,
        privilegedBypassUsed,
        userSafeReason: 'Resource state does not allow this action.',
        auditReason: `resource_state_${req.resource.state.toLowerCase()}`,
      });
    }
  }

  // Financial sensitivity
  if (req.resource.financialSensitivity === 'profit' || req.requiredPermissions.includes('PERM-FIN-PROFIT-READ')) {
    if (!canViewProfit(roleId, roleHasPermission(roleId, 'PERM-FIN-PROFIT-READ'))) {
      return deny({
        ...withRole,
        privilegedBypassUsed,
        userSafeReason: 'Financial information is not available.',
        auditReason: 'financial_profit_denied',
      });
    }
  }

  // 8 — approval required (do not auto-approve)
  if (req.approvalRequired) {
    return {
      decision: 'ApprovalRequired',
      policyId: AUTHZ_POLICY_ID,
      policyVersion: AUTHZ_POLICY_VERSION,
      effectiveRoleId: roleId,
      effectivePermissions,
      fieldVisibility,
      userSafeReason: 'Independent approval is required.',
      auditReason: 'approval_required',
      privilegedBypassUsed,
    };
  }

  // 9 — required permissions (unknown → fail closed)
  for (const perm of req.requiredPermissions) {
    if (!isCanonicalPermissionId(perm)) {
      return deny({
        ...withRole,
        privilegedBypassUsed,
        userSafeReason: 'Unknown permission.',
        auditReason: `unknown_permission:${perm}`,
      });
    }
    if (isEmergencyPermission(perm)) {
      return deny({
        ...withRole,
        privilegedBypassUsed,
        userSafeReason: 'Emergency access is not available.',
        auditReason: 'emergency_permission_denied',
      });
    }
    if (!roleHasPermission(roleId, perm)) {
      return deny({
        ...withRole,
        privilegedBypassUsed,
        userSafeReason: 'Insufficient authority.',
        auditReason: `missing_permission:${perm}`,
      });
    }
  }

  return {
    decision: 'Allow',
    policyId: AUTHZ_POLICY_ID,
    policyVersion: AUTHZ_POLICY_VERSION,
    effectiveRoleId: roleId,
    effectivePermissions,
    fieldVisibility,
    userSafeReason: 'Allowed.',
    auditReason: privilegedBypassUsed
      ? 'RESTRICTED_MOMENT_OWNER_ADMIN_BYPASS'
      : 'allow',
    privilegedBypassUsed,
  };
}

export function assertAuthorized(req: AuthzRequest): AuthzResult {
  const result = evaluateAuthorization(req);
  if (result.decision === 'Allow') return result;
  if (result.decision === 'ApprovalRequired') {
    throw new AppError(ErrorCode.APPROVAL_REQUIRED, result.userSafeReason, 403);
  }
  // Mask existence for membership/company denials
  if (
    result.auditReason.startsWith('membership_') ||
    result.auditReason === 'cross_company_scope_mismatch'
  ) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
  }
  if (result.auditReason === 'unauthenticated') {
    throw new AppError(ErrorCode.UNAUTHORIZED, result.userSafeReason, 401);
  }
  if (result.auditReason.startsWith('unknown_permission')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, result.userSafeReason, 400);
  }
  if (result.auditReason === 'stale_policy_version') {
    throw new AppError(ErrorCode.VERSION_CONFLICT, result.userSafeReason, 409);
  }
  throw new AppError(ErrorCode.GOVERNANCE_DENIED, result.userSafeReason, 403);
}

/** Delegation: actor may assign target role only if actor permissions ⊇ target permissions, Owner-assign requires Owner. */
export function canDelegateRole(
  actorRoleId: CanonicalRoleTemplateId,
  targetRoleId: CanonicalRoleTemplateId
): boolean {
  if (targetRoleId === 'ROLE-TPL-OWNER' && actorRoleId !== 'ROLE-TPL-OWNER') {
    return false;
  }
  if (actorRoleId === 'ROLE-TPL-OWNER') return true;
  const actorPerms = permissionsForRole(actorRoleId);
  const targetPerms = permissionsForRole(targetRoleId);
  for (const p of targetPerms) {
    if (!actorPerms.has(p)) return false;
  }
  return roleHasPermission(actorRoleId, 'PERM-GOV-MEMBER-WRITE');
}
