/**
 * WP-P2.3 — Company Workspace commands (Create / Settings / Invite / Redeem / Revoke).
 */
import { createHash, randomBytes, randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordBizCommandSideEffects } from './events';
import type { RequestContext } from '../../platform/request-context/context';
import { canDelegateRole } from './authz/authorize';
import { invalidateCompanyAuthzCache } from './authz/cache';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertCanManageMembers,
  assertCanUpdateSettings,
  assertLockedActorCanManageMembers,
  assertLockedActorCanUpdateSettings,
  countActiveOwners,
  loadCompany,
  lockCompanyMemberships,
  throwUnauthorizedCompanyAccess,
  type CompanyRow,
} from './membership-authz';
import { assertCutoverChangeAllowed } from './accounting-cutover';
import { BIZ_ROLE_OWNER, isOwnerRole } from './roles';
import type {
  AssignRoleInput,
  CompanySettings,
  CreateCompanyInput,
  InviteMemberInput,
  RevokeAccessInput,
  UpdateCompanySettingsInput,
} from './schemas';

const DOMAIN = 'BUSINESS';
const INVITE_CODE_BYTES = 18;

export function hashInviteCode(rawCode: string): string {
  return createHash('sha256').update(rawCode, 'utf8').digest('hex');
}

function mintInviteCode(): { raw: string; hash: string } {
  const raw = randomBytes(INVITE_CODE_BYTES).toString('base64url');
  return { raw, hash: hashInviteCode(raw) };
}

function rejectClientActorSpoof(body: { ownerUserId?: string; actorUserId?: string }, ctx: RequestContext): void {
  if (body.ownerUserId && body.ownerUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied owner identity is not authoritative.', 403);
  }
  if (body.actorUserId && body.actorUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied actor identity is not authoritative.', 403);
  }
}

function mergeSettings(
  current: Record<string, unknown>,
  patch: CompanySettings | undefined
): Record<string, unknown> {
  if (!patch) return current;
  const next = { ...current };
  if (patch.countryCode !== undefined) next.countryCode = patch.countryCode;
  if (patch.timezone !== undefined) next.timezone = patch.timezone;
  if (patch.fiscalYearStartMonth !== undefined) next.fiscalYearStartMonth = patch.fiscalYearStartMonth;
  if (patch.taxRegistration !== undefined) {
    const existing = current.taxRegistration;
    if (existing && typeof existing === 'object' && Object.keys(existing as object).length > 0) {
      const same = JSON.stringify(existing) === JSON.stringify(patch.taxRegistration);
      if (!same) {
        throw new AppError(
          ErrorCode.GOVERNANCE_DENIED,
          'Tax registration changes are restricted after initial set.',
          403
        );
      }
    }
    next.taxRegistration = patch.taxRegistration;
  }
  return next;
}

export interface CreateCompanyResult {
  commandId: 'CreateCompany';
  status: 'COMMITTED';
  companyId: string;
  membershipId: string;
  displayName: string;
  baseCurrencyCode: string;
  roleCode: string;
  version: number;
  warnings: unknown[];
  eventIds: string[];
}

export async function createCompanyCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateCompanyInput
): Promise<CreateCompanyResult> {
  rejectClientActorSpoof(body, ctx);
  if (body.companyId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client-supplied company identity is not authoritative for creation.',
      403
    );
  }

  const companyId = randomUUID();
  const membershipId = randomUUID();
  const settings = body.settings ?? {};

  await client.query(
    `INSERT INTO biz.company (
       company_id, display_name, base_currency_code, status, settings_json, version,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1, $2, $3, 'ACTIVE', $4::jsonb, 1, $5, $5)`,
    [companyId, body.displayName, body.baseCurrencyCode, JSON.stringify(settings), ctx.userId]
  );

  await client.query(
    `INSERT INTO biz.company_membership (
       membership_id, company_id, user_id, role_code, status, version,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1, $2, $3, $4, 'ACTIVE', 1, $3, $3)`,
    [membershipId, companyId, ctx.userId, BIZ_ROLE_OWNER]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CompanyCreated',
    commandId: 'CreateCompany',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY',
    aggregateId: companyId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: {
      companyId,
      membershipId,
      displayName: body.displayName,
      baseCurrencyCode: body.baseCurrencyCode,
      roleCode: BIZ_ROLE_OWNER,
    },
    auditActionCode: 'BIZ_COMPANY_CREATE',
    auditResourceType: 'COMPANY',
    auditResourceId: companyId,
    afterSnapshot: {
      companyId,
      membershipId,
      displayName: body.displayName,
      status: 'ACTIVE',
      roleCode: BIZ_ROLE_OWNER,
    },
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'CreateCompany',
    status: 'COMMITTED',
    companyId,
    membershipId,
    displayName: body.displayName,
    baseCurrencyCode: body.baseCurrencyCode,
    roleCode: BIZ_ROLE_OWNER,
    version: 1,
    warnings: [],
    eventIds: [domainEventId],
  };
}

export interface UpdateCompanySettingsResult {
  commandId: 'UpdateCompanySettings';
  status: 'COMMITTED';
  companyId: string;
  version: number;
  displayName: string;
  settings: Record<string, unknown>;
  accountingCutoverOn: string | null;
  warnings: unknown[];
  eventIds: string[];
}

export async function updateCompanySettingsCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  body: UpdateCompanySettingsInput
): Promise<UpdateCompanySettingsResult> {
  rejectClientActorSpoof(body, ctx);
  if (body.baseCurrencyCode !== undefined) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Base currency is immutable after company creation.', 403);
  }
  if (body.status !== undefined) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company status changes are not permitted via settings.', 403);
  }
  if (body.ownerUserId !== undefined) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Ownership cannot be changed via settings.', 403);
  }

  const { company } = await assertCanUpdateSettings(client, ctx, companyId);
  if (company.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Company version conflict.', 409);
  }

  // Revalidate actor under membership locks before mutating.
  const locked = await lockCompanyMemberships(client, companyId);
  assertLockedActorCanUpdateSettings(locked, ctx);

  await assertCutoverChangeAllowed(
    client,
    companyId,
    body.accountingCutoverOn,
    company.accountingCutoverOn
  );

  const nextSettings = mergeSettings(company.settingsJson, body.settings);
  const nextName = body.displayName ?? company.displayName;
  const nextCutover =
    body.accountingCutoverOn !== undefined
      ? body.accountingCutoverOn
      : company.accountingCutoverOn;

  const updated = await client.query<{
    version: string;
    display_name: string;
    settings_json: Record<string, unknown>;
    accounting_cutover_on: string | null;
  }>(
    `UPDATE biz.company
     SET display_name = $2,
         settings_json = $3::jsonb,
         accounting_cutover_on = $4::date,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $5
     WHERE company_id = $1 AND version = $6
     RETURNING version, display_name, settings_json, accounting_cutover_on::text AS accounting_cutover_on`,
    [
      companyId,
      nextName,
      JSON.stringify(nextSettings),
      nextCutover,
      ctx.userId,
      body.expectedVersion,
    ]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Company version conflict.', 409);
  }

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CompanySettingsUpdated',
    commandId: 'UpdateCompanySettings',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY',
    aggregateId: companyId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: {
      companyId,
      version: Number(updated.rows[0].version),
      accountingCutoverOn: updated.rows[0].accounting_cutover_on,
    },
    auditActionCode: 'BIZ_COMPANY_SETTINGS_UPDATE',
    auditResourceType: 'COMPANY',
    auditResourceId: companyId,
    afterSnapshot: {
      companyId,
      displayName: updated.rows[0].display_name,
      settings: updated.rows[0].settings_json,
      accountingCutoverOn: updated.rows[0].accounting_cutover_on,
      version: Number(updated.rows[0].version),
    },
  });

  return {
    commandId: 'UpdateCompanySettings',
    status: 'COMMITTED',
    companyId,
    version: Number(updated.rows[0].version),
    displayName: updated.rows[0].display_name,
    settings: updated.rows[0].settings_json,
    accountingCutoverOn: updated.rows[0].accounting_cutover_on,
    warnings: [],
    eventIds: [domainEventId],
  };
}

export interface InviteMemberResult {
  commandId: 'InviteCompanyMember';
  status: 'COMMITTED';
  inviteId: string;
  companyId: string;
  roleCode: string;
  expiresAt: string;
  invitePath: string | null;
  /** Returned once on mint; null on idempotent replay (never persisted). */
  inviteCode: string | null;
  warnings: unknown[];
  eventIds: string[];
}

export async function inviteCompanyMemberCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  body: InviteMemberInput
): Promise<InviteMemberResult> {
  rejectClientActorSpoof(body, ctx);
  await assertCanManageMembers(client, ctx, companyId);

  // Revalidate actor under membership locks before minting (revocation race).
  const locked = await lockCompanyMemberships(client, companyId);
  const membership = assertLockedActorCanManageMembers(locked, ctx);

  const actorRole = normalizeRoleTemplateId(membership.roleCode);
  const targetRole = normalizeRoleTemplateId(body.roleCode);
  if (!actorRole || !targetRole) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid role.', 400);
  }
  if (!canDelegateRole(actorRole, targetRole)) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Insufficient delegation authority for the requested role.',
      403
    );
  }

  const inviteId = randomUUID();
  const { raw, hash } = mintInviteCode();
  const expiresAt = new Date(Date.now() + body.expiresInHours * 3600_000);

  await client.query(
    `INSERT INTO biz.company_invite (
       invite_id, company_id, code, role_code, expires_at, status,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1, $2, $3, $4, $5, 'OPEN', $6, $6)`,
    [inviteId, companyId, hash, targetRole, expiresAt.toISOString(), ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'MemberInvited',
    commandId: 'InviteCompanyMember',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY_INVITE',
    aggregateId: inviteId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { inviteId, companyId, roleCode: targetRole, expiresAt: expiresAt.toISOString() },
    auditActionCode: 'BIZ_COMPANY_INVITE_CREATE',
    auditResourceType: 'COMPANY_INVITE',
    auditResourceId: inviteId,
    afterSnapshot: {
      inviteId,
      companyId,
      roleCode: targetRole,
      status: 'OPEN',
      expiresAt: expiresAt.toISOString(),
      // raw code intentionally omitted from audit
    },
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'InviteCompanyMember',
    status: 'COMMITTED',
    inviteId,
    companyId,
    roleCode: targetRole,
    expiresAt: expiresAt.toISOString(),
    invitePath: `/c/${raw}`,
    inviteCode: raw,
    warnings: [],
    eventIds: [domainEventId],
  };
}

export interface RedeemInviteResult {
  commandId: 'RedeemCompanyInvite';
  status: 'COMMITTED';
  inviteId: string;
  companyId: string;
  membershipId: string;
  roleCode: string;
  warnings: unknown[];
  eventIds: string[];
}

export async function redeemCompanyInviteCommand(
  client: PoolClient,
  ctx: RequestContext,
  rawCode: string,
  body: { actorUserId?: string } = {}
): Promise<RedeemInviteResult> {
  rejectClientActorSpoof(body, ctx);
  const codeHash = hashInviteCode(rawCode);

  const invite = await client.query<{
    invite_id: string;
    company_id: string;
    role_code: string;
    expires_at: Date | null;
    status: string;
  }>(
    `SELECT invite_id, company_id, role_code, expires_at, status
     FROM biz.company_invite
     WHERE code = $1
     FOR UPDATE`,
    [codeHash]
  );
  const row = invite.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid invitation.', 400);
  }
  if (row.status !== 'OPEN') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invitation is not open.', 400);
  }
  if (row.expires_at && row.expires_at.getTime() < Date.now()) {
    await client.query(
      `UPDATE biz.company_invite SET status = 'EXPIRED', updated_at = now(), updated_by_user_id = $2
       WHERE invite_id = $1`,
      [row.invite_id, ctx.userId]
    );
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invitation has expired.', 400);
  }

  const company = await loadCompany(client, row.company_id);
  if (!company || company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not available for join.', 403);
  }

  await lockCompanyMemberships(client, row.company_id);

  const inviteRole = normalizeRoleTemplateId(row.role_code);
  if (!inviteRole) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invitation role is not canonical.', 403);
  }

  const existing = await client.query<{ membership_id: string; status: string; role_code: string; version: string }>(
    `SELECT membership_id, status, role_code, version
     FROM biz.company_membership
     WHERE company_id = $1 AND user_id = $2
     FOR UPDATE`,
    [row.company_id, ctx.userId]
  );

  let membershipId: string;
  let roleCode = inviteRole;

  if (existing.rows[0]) {
    const m = existing.rows[0];
    if (m.status === 'ACTIVE') {
      // Idempotent redeem for already-active member.
      membershipId = m.membership_id;
      roleCode = normalizeRoleTemplateId(m.role_code) ?? inviteRole;
    } else if (m.status === 'REVOKED') {
      throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Revoked membership cannot be restored via invite.', 403);
    } else {
      const updated = await client.query<{ membership_id: string }>(
        `UPDATE biz.company_membership
         SET status = 'ACTIVE', role_code = $3, version = version + 1,
             updated_at = now(), updated_by_user_id = $2
         WHERE membership_id = $1
         RETURNING membership_id`,
        [m.membership_id, ctx.userId, inviteRole]
      );
      membershipId = updated.rows[0]!.membership_id;
    }
  } else {
    membershipId = randomUUID();
    await client.query(
      `INSERT INTO biz.company_membership (
         membership_id, company_id, user_id, role_code, status, version,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1, $2, $3, $4, 'ACTIVE', 1, $3, $3)`,
      [membershipId, row.company_id, ctx.userId, inviteRole]
    );
  }

  await client.query(
    `UPDATE biz.company_invite
     SET status = 'ACCEPTED', updated_at = now(), updated_by_user_id = $2
     WHERE invite_id = $1 AND status = 'OPEN'`,
    [row.invite_id, ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'MemberJoined',
    commandId: 'RedeemCompanyInvite',
    companyId: row.company_id,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY_MEMBERSHIP',
    aggregateId: membershipId,
    scopeType: 'COMPANY',
    scopeId: row.company_id,
    payload: { inviteId: row.invite_id, companyId: row.company_id, membershipId, roleCode },
    auditActionCode: 'BIZ_COMPANY_INVITE_ACCEPT',
    auditResourceType: 'COMPANY_MEMBERSHIP',
    auditResourceId: membershipId,
    afterSnapshot: { membershipId, companyId: row.company_id, roleCode, status: 'ACTIVE' },
  });

  invalidateCompanyAuthzCache(row.company_id);

  return {
    commandId: 'RedeemCompanyInvite',
    status: 'COMMITTED',
    inviteId: row.invite_id,
    companyId: row.company_id,
    membershipId,
    roleCode,
    warnings: [],
    eventIds: [domainEventId],
  };
}

export interface RevokeAccessResult {
  commandId: 'RevokeAccess';
  status: 'COMMITTED';
  companyId: string;
  membershipId: string;
  version: number;
  warnings: unknown[];
  eventIds: string[];
}

export async function revokeAccessCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  body: RevokeAccessInput
): Promise<RevokeAccessResult> {
  rejectClientActorSpoof(body, ctx);
  await assertCanManageMembers(client, ctx, companyId);

  const locked = await lockCompanyMemberships(client, companyId);
  // Actor must still be ACTIVE with manage-members under the same lock set.
  assertLockedActorCanManageMembers(locked, ctx);
  const target = locked.find((m) => m.membershipId === body.membershipId);
  if (!target || target.companyId !== companyId) {
    // Do not leak whether membership exists in another company.
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Membership not found.', 404);
  }
  if (target.status === 'REVOKED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Membership is already revoked.', 400);
  }
  if (body.expectedVersion !== undefined && target.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Membership version conflict.', 409);
  }

  if (target.status === 'ACTIVE' && isOwnerRole(target.roleCode)) {
    // Count only from the locked membership set (consistent lock ordering; no unlocked recount).
    if (countActiveOwners(locked) <= 1) {
      throw new AppError(
        ErrorCode.GOVERNANCE_DENIED,
        'Cannot revoke the last eligible Owner without a valid ownership transfer.',
        403
      );
    }
  }

  const updated = await client.query<{ version: string }>(
    `UPDATE biz.company_membership
     SET status = 'REVOKED', version = version + 1, updated_at = now(), updated_by_user_id = $2
     WHERE membership_id = $1 AND company_id = $3 AND status <> 'REVOKED'
     RETURNING version`,
    [body.membershipId, ctx.userId, companyId]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Membership revoke conflict.', 409);
  }

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'AccessRevoked',
    commandId: 'RevokeAccess',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY_MEMBERSHIP',
    aggregateId: body.membershipId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: { companyId, membershipId: body.membershipId, userId: target.userId },
    auditActionCode: 'BIZ_COMPANY_ACCESS_REVOKE',
    auditResourceType: 'COMPANY_MEMBERSHIP',
    auditResourceId: body.membershipId,
    afterSnapshot: {
      membershipId: body.membershipId,
      companyId,
      status: 'REVOKED',
      version: Number(updated.rows[0].version),
    },
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'RevokeAccess',
    status: 'COMMITTED',
    companyId,
    membershipId: body.membershipId,
    version: Number(updated.rows[0].version),
    warnings: [],
    eventIds: [domainEventId],
  };
}

export interface AssignRoleResult {
  commandId: 'AssignRole';
  status: 'COMMITTED';
  companyId: string;
  membershipId: string;
  roleCode: string;
  version: number;
  warnings: unknown[];
  eventIds: string[];
}

export async function assignRoleCommand(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  body: AssignRoleInput
): Promise<AssignRoleResult> {
  rejectClientActorSpoof(body, ctx);
  if (body.permissions?.length || body.roleId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client-supplied role or permission claims are not authoritative.',
      403
    );
  }

  await assertCanManageMembers(client, ctx, companyId);

  const locked = await lockCompanyMemberships(client, companyId);
  const actorMembership = assertLockedActorCanManageMembers(locked, ctx);
  const actorRole = normalizeRoleTemplateId(actorMembership.roleCode);
  const targetRole = normalizeRoleTemplateId(String(body.roleCode));
  if (!actorRole || !targetRole) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid role.', 400);
  }
  if (!canDelegateRole(actorRole, targetRole)) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Insufficient delegation authority for the requested role.',
      403
    );
  }

  const target = locked.find((m) => m.membershipId === body.membershipId);
  if (!target || target.companyId !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Membership not found.', 404);
  }
  if (target.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Membership is not active.', 400);
  }
  if (target.userId === ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Self role assignment is not permitted.', 403);
  }
  if (body.expectedVersion !== undefined && target.version !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Membership version conflict.', 409);
  }

  const previousRole = normalizeRoleTemplateId(target.roleCode);
  if (previousRole && isOwnerRole(previousRole) && !isOwnerRole(targetRole)) {
    // Count only from the locked membership set (consistent lock ordering; no unlocked recount).
    if (countActiveOwners(locked) <= 1) {
      throw new AppError(
        ErrorCode.GOVERNANCE_DENIED,
        'Cannot revoke the last eligible Owner without a valid ownership transfer.',
        403
      );
    }
  }

  const updated = await client.query<{ version: string; role_code: string }>(
    `UPDATE biz.company_membership
     SET role_code = $2, version = version + 1, updated_at = now(), updated_by_user_id = $3
     WHERE membership_id = $1 AND company_id = $4 AND status = 'ACTIVE'
     RETURNING version, role_code`,
    [body.membershipId, targetRole, ctx.userId, companyId]
  );
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Role assignment conflict.', 409);
  }

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'RoleAssigned',
    commandId: 'AssignRole',
    companyId: companyId,
    domainCode: DOMAIN,
    aggregateType: 'COMPANY_MEMBERSHIP',
    aggregateId: body.membershipId,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: {
      companyId,
      membershipId: body.membershipId,
      previousRoleCode: previousRole,
      roleCode: targetRole,
    },
    auditActionCode: 'BIZ_COMPANY_ROLE_ASSIGN',
    auditResourceType: 'COMPANY_MEMBERSHIP',
    auditResourceId: body.membershipId,
    afterSnapshot: {
      membershipId: body.membershipId,
      companyId,
      roleCode: targetRole,
      version: Number(updated.rows[0].version),
    },
  });

  invalidateCompanyAuthzCache(companyId);

  return {
    commandId: 'AssignRole',
    status: 'COMMITTED',
    companyId,
    membershipId: body.membershipId,
    roleCode: targetRole,
    version: Number(updated.rows[0].version),
    warnings: [],
    eventIds: [domainEventId],
  };
}

export function toCompanyProjection(company: CompanyRow, roleCode?: string) {
  return {
    companyId: company.companyId,
    displayName: company.displayName,
    baseCurrencyCode: company.baseCurrencyCode,
    status: company.status,
    settings: company.settingsJson,
    version: company.version,
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
    ...(roleCode ? { viewerRoleCode: roleCode } : {}),
  };
}

export { throwUnauthorizedCompanyAccess, loadCompany };
