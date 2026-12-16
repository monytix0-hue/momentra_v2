/**
 * WP-P2.3 — Company Workspace read queries (membership-filtered).
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import {
  assertActiveCompanyMember,
  loadCompany,
  throwUnauthorizedCompanyAccess,
} from './membership-authz';
import { toCompanyProjection } from './company-commands';

export async function listCompaniesForUser(client: PoolClient, ctx: RequestContext) {
  const r = await client.query<{
    company_id: string;
    display_name: string;
    base_currency_code: string;
    status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
    settings_json: Record<string, unknown>;
    version: string;
    created_at: Date;
    updated_at: Date;
    role_code: string;
    membership_id: string;
  }>(
    `SELECT c.company_id, c.display_name, c.base_currency_code, c.status, c.settings_json,
            c.version, c.created_at, c.updated_at,
            m.role_code, m.membership_id
     FROM biz.company_membership m
     INNER JOIN biz.company c ON c.company_id = m.company_id
     WHERE m.user_id = $1
       AND m.status = 'ACTIVE'
       AND c.status <> 'CLOSED'
     ORDER BY c.display_name ASC, c.company_id ASC`,
    [ctx.userId]
  );

  return {
    items: r.rows.map((row) => ({
      companyId: row.company_id,
      displayName: row.display_name,
      baseCurrencyCode: row.base_currency_code,
      status: row.status,
      version: Number(row.version),
      viewerRoleCode: row.role_code,
      membershipId: row.membership_id,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    })),
    count: r.rows.length,
  };
}

export async function getCompanyForUser(client: PoolClient, ctx: RequestContext, companyId: string) {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, companyId);
  return toCompanyProjection(company, membership.roleCode);
}

export async function listMembershipsForCompany(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
) {
  await assertActiveCompanyMember(client, ctx, companyId);

  const r = await client.query<{
    membership_id: string;
    company_id: string;
    user_id: string;
    role_code: string;
    status: string;
    version: string;
    created_at: Date;
    updated_at: Date;
  }>(
    `SELECT membership_id, company_id, user_id, role_code, status, version, created_at, updated_at
     FROM biz.company_membership
     WHERE company_id = $1
     ORDER BY created_at ASC, membership_id ASC`,
    [companyId]
  );

  return {
    companyId,
    items: r.rows.map((row) => ({
      membershipId: row.membership_id,
      companyId: row.company_id,
      userId: row.user_id,
      roleCode: row.role_code,
      status: row.status,
      version: Number(row.version),
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    })),
    count: r.rows.length,
  };
}

/** Explicit company context selection — revalidates membership every time. */
export async function selectCompanyContext(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
) {
  const company = await loadCompany(client, companyId);
  if (!company) throwUnauthorizedCompanyAccess();
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  return {
    companyId: access.company.companyId,
    status: access.company.status,
    viewerRoleCode: access.membership.roleCode,
    membershipId: access.membership.membershipId,
    membershipStatus: access.membership.status,
  };
}
