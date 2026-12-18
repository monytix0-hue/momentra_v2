/**
 * WP-P2.6 — Shared master-data search / selection queries.
 * Authorization runs before filter, count, and pagination.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { evaluateAuthorization } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { roleHasPermission } from './authz/role-permissions';
import { assertActiveCompanyMember, throwUnauthorizedCompanyAccess } from './membership-authz';
import { loadBusinessMoment, type BusinessMomentRow } from './moment-commands';

function throwMomentNotFound(): never {
  throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
}

async function authorizeMomentMasterRead(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const moment = await loadBusinessMoment(client, companyId, momentId);
  if (!moment) throwMomentNotFound();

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
      financialSensitivity: 'none',
    },
  });

  if (result.decision !== 'Allow') {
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

  const canSeeContacts =
    roleHasPermission(roleId, 'PERM-MASTER-WRITE') ||
    roleHasPermission(roleId, 'PERM-GOV-MEMBER-READ');

  return { moment, membership, roleId, grant, canSeeContacts };
}

function parsePaging(opts?: { limit?: number; cursor?: string; status?: string }) {
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);
  const status = opts?.status?.toUpperCase();
  return { limit, status: status === 'ACTIVE' || status === 'ARCHIVED' ? status : undefined };
}

export async function searchProductsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  opts?: {
    limit?: number;
    cursor?: string;
    status?: string;
    q?: string;
    categoryId?: string;
    productKind?: string;
    eligibleOnly?: boolean;
  }
) {
  await authorizeMomentMasterRead(client, ctx, companyId, momentId);
  const { limit, status } = parsePaging(opts);
  const eligibleOnly = opts?.eligibleOnly !== false;
  const effectiveStatus = status ?? (eligibleOnly ? 'ACTIVE' : undefined);

  const params: unknown[] = [companyId];
  const where: string[] = ['company_id = $1'];
  if (effectiveStatus) {
    params.push(effectiveStatus);
    where.push(`status = $${params.length}`);
  }
  if (opts?.categoryId) {
    params.push(opts.categoryId);
    where.push(`category_id = $${params.length}`);
  }
  if (opts?.productKind) {
    params.push(opts.productKind);
    where.push(`product_kind = $${params.length}`);
  }
  if (opts?.q?.trim()) {
    params.push(`%${opts.q.trim().toLowerCase()}%`);
    where.push(`(lower(display_name) LIKE $${params.length} OR lower(coalesce(sku_code,'')) LIKE $${params.length})`);
  }

  const countR = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM biz.product WHERE ${where.join(' AND ')}`,
    params
  );
  const totalCount = Number(countR.rows[0]?.n ?? 0);

  params.push(limit + 1);
  const rows = await client.query<{
    product_id: string;
    company_id: string;
    sku_code: string | null;
    display_name: string;
    product_kind: string;
    category_id: string | null;
    base_uom_id: string;
    status: string;
    attributes_json: Record<string, unknown>;
    version: string;
  }>(
    `SELECT product_id, company_id, sku_code, display_name, product_kind, category_id,
            base_uom_id, status, attributes_json, version
     FROM biz.product
     WHERE ${where.join(' AND ')}
     ORDER BY display_name ASC, product_id ASC
     LIMIT $${params.length}`,
    params
  );

  const hasMore = rows.rows.length > limit;
  const page = hasMore ? rows.rows.slice(0, limit) : rows.rows;
  return {
    queryId: 'searchProducts',
    companyId,
    momentId,
    totalCount,
    items: page.map((r) => ({
      productId: r.product_id,
      companyId: r.company_id,
      skuCode: r.sku_code,
      displayName: r.display_name,
      productKind: r.product_kind,
      categoryId: r.category_id,
      baseUomId: r.base_uom_id,
      status: r.status,
      version: Number(r.version),
      attributes: r.attributes_json ?? {},
    })),
    nextCursor: hasMore ? page[page.length - 1]?.product_id ?? null : null,
  };
}

export async function searchCategoriesQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  opts?: { limit?: number; status?: string; parentCategoryId?: string | null; q?: string }
) {
  await authorizeMomentMasterRead(client, ctx, companyId, momentId);
  const { limit, status } = parsePaging(opts);
  const params: unknown[] = [companyId];
  const where: string[] = ['company_id = $1'];
  if (status) {
    params.push(status);
    where.push(`status = $${params.length}`);
  }
  if (opts?.parentCategoryId === null) {
    where.push('parent_category_id IS NULL');
  } else if (opts?.parentCategoryId) {
    params.push(opts.parentCategoryId);
    where.push(`parent_category_id = $${params.length}`);
  }
  if (opts?.q?.trim()) {
    params.push(`%${opts.q.trim().toLowerCase()}%`);
    where.push(`lower(display_name) LIKE $${params.length}`);
  }

  const countR = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM biz.category WHERE ${where.join(' AND ')}`,
    params
  );
  params.push(limit + 1);
  const rows = await client.query(
    `SELECT category_id, company_id, parent_category_id, display_name, status
     FROM biz.category
     WHERE ${where.join(' AND ')}
     ORDER BY display_name ASC, category_id ASC
     LIMIT $${params.length}`,
    params
  );
  const hasMore = rows.rows.length > limit;
  const page = hasMore ? rows.rows.slice(0, limit) : rows.rows;
  return {
    queryId: 'searchCategories',
    companyId,
    momentId,
    totalCount: Number(countR.rows[0]?.n ?? 0),
    items: page.map((r: {
      category_id: string;
      company_id: string;
      parent_category_id: string | null;
      display_name: string;
      status: string;
    }) => ({
      categoryId: r.category_id,
      companyId: r.company_id,
      parentCategoryId: r.parent_category_id,
      displayName: r.display_name,
      status: r.status,
    })),
    nextCursor: hasMore ? page[page.length - 1]?.category_id ?? null : null,
  };
}

export async function searchPartiesQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  opts?: { limit?: number; status?: string; partyKind?: string; role?: string; q?: string }
) {
  const { canSeeContacts } = await authorizeMomentMasterRead(client, ctx, companyId, momentId);
  const { limit, status } = parsePaging(opts);
  const params: unknown[] = [companyId];
  const where: string[] = ['company_id = $1'];
  if (status) {
    params.push(status);
    where.push(`status = $${params.length}`);
  }
  const roleFilter = opts?.role ?? opts?.partyKind;
  if (roleFilter) {
    params.push(roleFilter);
    where.push(
      `(party_kind = $${params.length} OR tax_ids_json->'additionalRoles' ? $${params.length})`
    );
  }
  if (opts?.q?.trim()) {
    params.push(`%${opts.q.trim().toLowerCase()}%`);
    where.push(`lower(display_name) LIKE $${params.length}`);
  }

  const countR = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM biz.party WHERE ${where.join(' AND ')}`,
    params
  );
  params.push(limit + 1);
  const rows = await client.query<{
    party_id: string;
    company_id: string;
    party_kind: string;
    display_name: string;
    status: string;
    tax_ids_json: Record<string, unknown>;
    version: string;
  }>(
    `SELECT party_id, company_id, party_kind, display_name, status, tax_ids_json, version
     FROM biz.party
     WHERE ${where.join(' AND ')}
     ORDER BY display_name ASC, party_id ASC
     LIMIT $${params.length}`,
    params
  );
  const hasMore = rows.rows.length > limit;
  const page = hasMore ? rows.rows.slice(0, limit) : rows.rows;
  return {
    queryId: 'searchParties',
    companyId,
    momentId,
    totalCount: Number(countR.rows[0]?.n ?? 0),
    items: page.map((r) => {
      const tax = r.tax_ids_json ?? {};
      const additionalRoles = Array.isArray(tax.additionalRoles)
        ? tax.additionalRoles.filter((x): x is string => typeof x === 'string')
        : [];
      const contact = canSeeContacts ? (tax.contact ?? null) : undefined;
      const taxPublic = canSeeContacts
        ? Object.fromEntries(Object.entries(tax).filter(([k]) => k !== 'contact' && k !== 'additionalRoles'))
        : undefined;
      return {
        partyId: r.party_id,
        companyId: r.company_id,
        partyKind: r.party_kind,
        additionalRoles,
        displayName: r.display_name,
        status: r.status,
        version: Number(r.version),
        ...(canSeeContacts ? { contact, taxIds: taxPublic } : {}),
      };
    }),
    nextCursor: hasMore ? page[page.length - 1]?.party_id ?? null : null,
  };
}

export async function searchLocationsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  opts?: { limit?: number; status?: string; locationKind?: string; q?: string; eligibleOnly?: boolean }
) {
  const { grant, moment } = await authorizeMomentMasterRead(client, ctx, companyId, momentId);
  const { limit, status } = parsePaging(opts);
  const eligibleOnly = opts?.eligibleOnly !== false;
  const effectiveStatus = status ?? (eligibleOnly ? 'ACTIVE' : undefined);

  const params: unknown[] = [companyId];
  const where: string[] = ['company_id = $1'];
  if (effectiveStatus) {
    params.push(effectiveStatus);
    where.push(`status = $${params.length}`);
  }
  if (opts?.locationKind) {
    params.push(opts.locationKind);
    where.push(`location_kind = $${params.length}`);
  }
  if (opts?.q?.trim()) {
    params.push(`%${opts.q.trim().toLowerCase()}%`);
    where.push(`lower(display_name) LIKE $${params.length}`);
  }
  // Restricted Moment location grants: when grant lists locations, filter to those ids.
  if (moment.accessMode === 'RESTRICTED' && grant?.locationIds && grant.locationIds.length > 0) {
    params.push(grant.locationIds);
    where.push(`location_id = ANY($${params.length}::uuid[])`);
  }

  const countR = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM biz.location WHERE ${where.join(' AND ')}`,
    params
  );
  params.push(limit + 1);
  const rows = await client.query<{
    location_id: string;
    company_id: string;
    moment_id: string | null;
    display_name: string;
    location_kind: string;
    status: string;
    version: string;
  }>(
    `SELECT location_id, company_id, moment_id, display_name, location_kind, status, version
     FROM biz.location
     WHERE ${where.join(' AND ')}
     ORDER BY display_name ASC, location_id ASC
     LIMIT $${params.length}`,
    params
  );
  const hasMore = rows.rows.length > limit;
  const page = hasMore ? rows.rows.slice(0, limit) : rows.rows;
  return {
    queryId: 'searchLocations',
    companyId,
    momentId,
    totalCount: Number(countR.rows[0]?.n ?? 0),
    items: page.map((r) => ({
      locationId: r.location_id,
      companyId: r.company_id,
      momentId: r.moment_id,
      displayName: r.display_name,
      locationKind: r.location_kind,
      status: r.status,
      version: Number(r.version),
    })),
    nextCursor: hasMore ? page[page.length - 1]?.location_id ?? null : null,
  };
}

export async function listUomsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { limit?: number }
) {
  await assertActiveCompanyMember(client, ctx, companyId);
  const limit = Math.min(Math.max(opts?.limit ?? 100, 1), 200);
  const rows = await client.query<{
    uom_id: string;
    company_id: string | null;
    code: string;
    display_name: string;
    decimal_scale: number;
  }>(
    `SELECT uom_id, company_id, code, display_name, decimal_scale
     FROM biz.unit_of_measure
     WHERE company_id IS NULL OR company_id = $1
     ORDER BY company_id NULLS FIRST, code ASC
     LIMIT $2`,
    [companyId, limit]
  );
  return {
    queryId: 'listUoms',
    companyId,
    totalCount: rows.rows.length,
    items: rows.rows.map((r) => ({
      uomId: r.uom_id,
      companyId: r.company_id,
      code: r.code,
      displayName: r.display_name,
      decimalScale: r.decimal_scale,
      system: r.company_id == null,
    })),
  };
}

export async function listChannelsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  opts?: { limit?: number; status?: string }
) {
  await authorizeMomentMasterRead(client, ctx, companyId, momentId);
  const { limit, status } = parsePaging(opts);
  const params: unknown[] = [companyId];
  const where: string[] = ['company_id = $1'];
  if (status) {
    params.push(status);
    where.push(`status = $${params.length}`);
  }
  params.push(limit + 1);
  const rows = await client.query(
    `SELECT channel_id, company_id, moment_id, display_name, status
     FROM biz.channel
     WHERE ${where.join(' AND ')}
     ORDER BY display_name ASC, channel_id ASC
     LIMIT $${params.length}`,
    params
  );
  const hasMore = rows.rows.length > limit;
  const page = hasMore ? rows.rows.slice(0, limit) : rows.rows;
  return {
    queryId: 'listChannels',
    companyId,
    momentId,
    items: page.map((r: {
      channel_id: string;
      company_id: string;
      moment_id: string | null;
      display_name: string;
      status: string;
    }) => ({
      channelId: r.channel_id,
      companyId: r.company_id,
      momentId: r.moment_id,
      displayName: r.display_name,
      status: r.status,
    })),
    nextCursor: hasMore ? page[page.length - 1]?.channel_id ?? null : null,
  };
}

export type { BusinessMomentRow };
