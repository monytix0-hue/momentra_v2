/**
 * WP-P2.3 — Minimum company membership authorization (not the full WP-P2.4 engine).
 * CompanyId from the client is a resource selector only — never proof of access.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { canManageMembers, canUpdateCompanySettings, isOwnerRole } from './roles';

export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'REVOKED';
export type CompanyStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED';

export interface CompanyMembershipRow {
  membershipId: string;
  companyId: string;
  userId: string;
  roleCode: string;
  status: MembershipStatus;
  version: number;
}

export interface CompanyRow {
  companyId: string;
  displayName: string;
  baseCurrencyCode: string;
  status: CompanyStatus;
  settingsJson: Record<string, unknown>;
  accountingCutoverOn: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** Same response for missing company and unauthorized access — no existence leak. */
export function throwUnauthorizedCompanyAccess(): never {
  throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
}

export async function loadCompany(
  client: PoolClient,
  companyId: string
): Promise<CompanyRow | null> {
  const r = await client.query<{
    company_id: string;
    display_name: string;
    base_currency_code: string;
    status: CompanyStatus;
    settings_json: Record<string, unknown>;
    accounting_cutover_on: string | null;
    version: string;
    created_at: Date;
    updated_at: Date;
  }>(
    `SELECT company_id, display_name, base_currency_code, status, settings_json,
            accounting_cutover_on::text AS accounting_cutover_on, version,
            created_at, updated_at
     FROM biz.company
     WHERE company_id = $1`,
    [companyId]
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    companyId: row.company_id,
    displayName: row.display_name,
    baseCurrencyCode: row.base_currency_code,
    status: row.status,
    settingsJson: row.settings_json ?? {},
    accountingCutoverOn: row.accounting_cutover_on ?? null,
    version: Number(row.version),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function loadActiveMembership(
  client: PoolClient,
  companyId: string,
  userId: string
): Promise<CompanyMembershipRow | null> {
  const r = await client.query<{
    membership_id: string;
    company_id: string;
    user_id: string;
    role_code: string;
    status: MembershipStatus;
    version: string;
  }>(
    `SELECT membership_id, company_id, user_id, role_code, status, version
     FROM biz.company_membership
     WHERE company_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
    [companyId, userId]
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    membershipId: row.membership_id,
    companyId: row.company_id,
    userId: row.user_id,
    roleCode: row.role_code,
    status: row.status,
    version: Number(row.version),
  };
}

/**
 * Revalidate company access on every request. Does not trust prior selection.
 */
export async function assertActiveCompanyMember(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
): Promise<{ company: CompanyRow; membership: CompanyMembershipRow }> {
  const company = await loadCompany(client, companyId);
  if (!company || company.status === 'CLOSED') {
    throwUnauthorizedCompanyAccess();
  }
  const membership = await loadActiveMembership(client, companyId, ctx.userId);
  if (!membership) {
    throwUnauthorizedCompanyAccess();
  }
  if (company.status === 'SUSPENDED' && !isOwnerRole(membership.roleCode)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is suspended.', 403);
  }
  return { company, membership };
}

export async function assertCanManageMembers(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
): Promise<{ company: CompanyRow; membership: CompanyMembershipRow }> {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  if (!canManageMembers(access.membership.roleCode)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Insufficient membership authority.', 403);
  }
  return access;
}

export async function assertCanUpdateSettings(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
): Promise<{ company: CompanyRow; membership: CompanyMembershipRow }> {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  if (!canUpdateCompanySettings(access.membership.roleCode)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Insufficient membership authority.', 403);
  }
  return access;
}

/**
 * Re-check actor authority from rows already locked with FOR UPDATE.
 * Prevents revoked actors from completing in-flight manage/settings mutations.
 */
export function assertLockedActorCanManageMembers(
  locked: CompanyMembershipRow[],
  ctx: RequestContext
): CompanyMembershipRow {
  const actor = locked.find((m) => m.userId === ctx.userId);
  if (!actor || actor.status !== 'ACTIVE' || !canManageMembers(actor.roleCode)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Insufficient membership authority.', 403);
  }
  return actor;
}

export function assertLockedActorCanUpdateSettings(
  locked: CompanyMembershipRow[],
  ctx: RequestContext
): CompanyMembershipRow {
  const actor = locked.find((m) => m.userId === ctx.userId);
  if (!actor || actor.status !== 'ACTIVE' || !canUpdateCompanySettings(actor.roleCode)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Insufficient membership authority.', 403);
  }
  return actor;
}

/**
 * Lock all memberships for a company (Owner-protection concurrency).
 */
export async function lockCompanyMemberships(
  client: PoolClient,
  companyId: string
): Promise<CompanyMembershipRow[]> {
  const r = await client.query<{
    membership_id: string;
    company_id: string;
    user_id: string;
    role_code: string;
    status: MembershipStatus;
    version: string;
  }>(
    `SELECT membership_id, company_id, user_id, role_code, status, version
     FROM biz.company_membership
     WHERE company_id = $1
     ORDER BY membership_id
     FOR UPDATE`,
    [companyId]
  );
  return r.rows.map((row) => ({
    membershipId: row.membership_id,
    companyId: row.company_id,
    userId: row.user_id,
    roleCode: row.role_code,
    status: row.status,
    version: Number(row.version),
  }));
}

export function countActiveOwners(rows: CompanyMembershipRow[]): number {
  return rows.filter((m) => m.status === 'ACTIVE' && isOwnerRole(m.roleCode)).length;
}
