/**
 * WP-P2.6 — Shared master-data commands (M3).
 * Company-owned identities; no finance/inventory posting side effects.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordBizCommandSideEffects } from './events';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';
import { loadBusinessMoment, type BusinessMomentRow } from './moment-commands';
import type {
  CreateCategoryInput,
  CreateChannelInput,
  CreateCustomerInput,
  CreateLocationInput,
  CreateMaterialInput,
  CreateProductInput,
  CreateSubcategoryInput,
  CreateSupplierInput,
  CreateUnitConversionInput,
  UpdateProductInput,
} from './schemas';

const DOMAIN = 'BUSINESS';

const PRODUCT_KINDS = ['FINISHED', 'MATERIAL', 'SERVICE', 'SEMI_FINISHED', 'OTHER'] as const;
const LOCATION_KINDS = ['STORE', 'WAREHOUSE', 'FACTORY', 'OFFICE', 'YARD', 'OTHER'] as const;
const PARTY_KINDS = [
  'CUSTOMER',
  'SUPPLIER',
  'BUYER',
  'VENDOR',
  'CLIENT',
  'AGENCY',
  'PRINCIPAL',
  'JOB_WORKER',
  'OTHER',
] as const;

type PartyKind = (typeof PARTY_KINDS)[number];

function rejectClientActorSpoof(
  body: { ownerUserId?: string; actorUserId?: string },
  ctx: RequestContext
): void {
  if (body.ownerUserId && body.ownerUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied owner identity is not authoritative.', 403);
  }
  if (body.actorUserId && body.actorUserId !== ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Client-supplied actor identity is not authoritative.', 403);
  }
}

async function assertMasterWriteActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts: {
    momentId?: string | null;
    requiredPermissions?: string[];
    action?: string;
    locationIds?: string[];
  } = {}
) {
  const { company } = await assertActiveCompanyMember(client, ctx, companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }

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
  const roleId = normalizeRoleTemplateId(row.role_code);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  let moment: BusinessMomentRow | null = null;
  let momentGrantPermissions: string[] | undefined;
  let grantLocationIds: string[] | undefined;
  if (opts.momentId) {
    moment = await loadBusinessMoment(client, companyId, opts.momentId, true);
    if (!moment) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
    if (moment.companyId !== companyId) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
    const grant = await loadMomentGrantPermissions(client, companyId, moment.momentId, ctx.userId);
    momentGrantPermissions = grant?.permissions ?? [];
    grantLocationIds = grant?.locationIds;
  }

  const requiredPermissions = opts.requiredPermissions ?? ['PERM-MASTER-WRITE'];
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions,
    action: opts.action ?? 'master.write',
    requiredPermissions,
    resource: {
      companyId,
      momentId: moment?.momentId,
      accessMode: moment?.accessMode ?? 'COMPANY',
      locationIds: opts.locationIds ?? grantLocationIds,
      financialSensitivity: 'none',
    },
  });

  return {
    company,
    membership: {
      membershipId: row.membership_id,
      companyId: row.company_id,
      userId: row.user_id,
      roleCode: row.role_code,
      status: row.status,
      version: Number(row.version),
    },
    roleId,
    moment,
  };
}

async function assertUomUsable(
  client: PoolClient,
  companyId: string,
  uomId: string
): Promise<void> {
  const r = await client.query<{ uom_id: string; company_id: string | null }>(
    `SELECT uom_id, company_id FROM biz.unit_of_measure
     WHERE uom_id = $1 AND (company_id IS NULL OR company_id = $2)`,
    [uomId, companyId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unit of measure is invalid for this company.', 400);
  }
}

async function assertCategoryUsable(
  client: PoolClient,
  companyId: string,
  categoryId: string,
  opts: { requireActive?: boolean } = {}
): Promise<{ categoryId: string; status: string; parentCategoryId: string | null }> {
  const r = await client.query<{
    category_id: string;
    company_id: string;
    parent_category_id: string | null;
    status: string;
  }>(
    `SELECT category_id, company_id, parent_category_id, status
     FROM biz.category WHERE company_id = $1 AND category_id = $2`,
    [companyId, categoryId]
  );
  const row = r.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Category not found in this company.', 400);
  }
  if (opts.requireActive !== false && row.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Archived categories cannot be used for new associations.', 400);
  }
  return {
    categoryId: row.category_id,
    status: row.status,
    parentCategoryId: row.parent_category_id,
  };
}

function normalizeSku(sku: string | null | undefined): string | null {
  if (sku == null) return null;
  const trimmed = sku.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function partyRolesFromTax(tax: Record<string, unknown>): string[] {
  const raw = tax.additionalRoles;
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === 'string');
}

function committedResponse(params: {
  commandId: string;
  ids: string[];
  eventIds: string[];
  resource: Record<string, unknown>;
  version?: number;
}) {
  return {
    commandId: params.commandId,
    status: 'COMMITTED' as const,
    committedRecordIds: params.ids,
    warnings: [] as unknown[],
    eventIds: params.eventIds,
    resource: params.resource,
    version: params.version ?? 1,
    postsFinancial: false,
    postsInventory: false,
  };
}

export async function createProductCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateProductInput,
  opts?: { producerCommandId?: 'CreateProduct' | 'CreateMaterial' }
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  const productKind = body.productKind ?? 'FINISHED';
  if (!(PRODUCT_KINDS as readonly string[]).includes(productKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid product kind.', 400);
  }
  await assertUomUsable(client, body.companyId, body.baseUomId);
  if (body.categoryId) {
    await assertCategoryUsable(client, body.companyId, body.categoryId);
  }

  const sku = normalizeSku(body.skuCode);
  const productId = randomUUID();
  const attributes: Record<string, unknown> = { ...(body.attributesJson ?? {}) };
  if (body.defaultPrice != null) {
    attributes.defaultPrice = body.defaultPrice;
    attributes.defaultCurrencyCode = body.defaultCurrencyCode ?? null;
  }
  if (body.hsnSacCode) attributes.hsnSacCode = body.hsnSacCode;
  if (body.taxClassificationCode) attributes.taxClassificationCode = body.taxClassificationCode;

  try {
    await client.query(
      `INSERT INTO biz.product (
         product_id, company_id, sku_code, display_name, product_kind, category_id,
         base_uom_id, tax_classification_id, status, attributes_json, version,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,NULL,'ACTIVE',$8::jsonb,1,$9,$9)`,
      [
        productId,
        body.companyId,
        sku,
        body.displayName.trim(),
        productKind,
        body.categoryId ?? null,
        body.baseUomId,
        JSON.stringify(attributes),
        ctx.userId,
      ]
    );
  } catch (e: unknown) {
    const err = e as { code?: string; constraint?: string };
    if (err.code === '23505' && String(err.constraint ?? '').includes('sku')) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Active SKU already exists for this company.', 409);
    }
    throw e;
  }

  // Material kind uses freeze MaterialUpserted; CreateProduct may still create MATERIAL SKUs.
  const isMaterial = productKind === 'MATERIAL';
  const producerCommandId = opts?.producerCommandId ?? 'CreateProduct';
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: isMaterial ? 'MaterialUpserted' : 'ProductUpserted',
    commandId: producerCommandId,
    companyId: body.companyId,
    momentId: body.momentId ?? null,
    domainCode: DOMAIN,
    aggregateType: 'PRODUCT',
    aggregateId: productId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      companyId: body.companyId,
      momentId: body.momentId ?? null,
      productId,
      skuCode: sku,
      productKind,
      version: 1,
    },
    auditActionCode: isMaterial ? 'BIZ_MATERIAL_CREATE' : 'BIZ_PRODUCT_CREATE',
    auditResourceType: 'PRODUCT',
    auditResourceId: productId,
    afterSnapshot: { productId, companyId: body.companyId, skuCode: sku, productKind, version: 1 },
  });

  return committedResponse({
    commandId: producerCommandId,
    ids: [productId],
    eventIds: [domainEventId],
    version: 1,
    resource: {
      productId,
      companyId: body.companyId,
      skuCode: sku,
      displayName: body.displayName.trim(),
      productKind,
      categoryId: body.categoryId ?? null,
      baseUomId: body.baseUomId,
      status: 'ACTIVE',
      version: 1,
    },
  });
}

export async function createMaterialCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateMaterialInput
) {
  return createProductCommand(
    client,
    ctx,
    {
      ...body,
      productKind: 'MATERIAL',
    },
    { producerCommandId: 'CreateMaterial' }
  );
}

export async function updateProductCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: UpdateProductInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  const existing = await client.query<{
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
     FROM biz.product WHERE company_id = $1 AND product_id = $2 FOR UPDATE`,
    [body.companyId, body.productId]
  );
  const row = existing.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Product not found.', 404);
  }
  if (body.expectedVersion !== undefined && Number(row.version) !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Product version conflict.', 409);
  }

  const nextName = body.displayName?.trim() ?? row.display_name;
  const nextSku = body.skuCode !== undefined ? normalizeSku(body.skuCode) : row.sku_code;
  const nextKind = body.productKind ?? row.product_kind;
  const nextCategory = body.categoryId !== undefined ? body.categoryId : row.category_id;
  const nextUom = body.baseUomId ?? row.base_uom_id;
  const nextStatus = body.status ?? row.status;
  if (!(PRODUCT_KINDS as readonly string[]).includes(nextKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid product kind.', 400);
  }
  if (nextStatus !== 'ACTIVE' && nextStatus !== 'ARCHIVED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid product status.', 400);
  }
  await assertUomUsable(client, body.companyId, nextUom);
  if (nextCategory) {
    await assertCategoryUsable(client, body.companyId, nextCategory, {
      requireActive: nextStatus === 'ACTIVE',
    });
  }

  const attributes = { ...(row.attributes_json ?? {}) };
  if (body.defaultPrice !== undefined) {
    attributes.defaultPrice = body.defaultPrice;
    attributes.defaultCurrencyCode = body.defaultCurrencyCode ?? attributes.defaultCurrencyCode ?? null;
  }
  if (body.hsnSacCode !== undefined) attributes.hsnSacCode = body.hsnSacCode;
  if (body.attributesJson) Object.assign(attributes, body.attributesJson);

  let updated;
  try {
    updated = await client.query(
      `UPDATE biz.product SET
         display_name = $3,
         sku_code = $4,
         product_kind = $5,
         category_id = $6,
         base_uom_id = $7,
         status = $8,
         attributes_json = $9::jsonb,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $10
       WHERE company_id = $1 AND product_id = $2 AND version = $11
       RETURNING version`,
      [
        body.companyId,
        body.productId,
        nextName,
        nextSku,
        nextKind,
        nextCategory,
        nextUom,
        nextStatus,
        JSON.stringify(attributes),
        ctx.userId,
        row.version,
      ]
    );
  } catch (e: unknown) {
    const err = e as { code?: string; constraint?: string };
    if (err.code === '23505') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Active SKU already exists for this company.', 409);
    }
    throw e;
  }
  if (!updated.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Product version conflict.', 409);
  }
  const version = Number(updated.rows[0].version);

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ProductUpserted',
    commandId: 'UpdateProduct',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'PRODUCT',
    aggregateId: body.productId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      companyId: body.companyId,
      productId: body.productId,
      status: nextStatus,
      version,
    },
    auditActionCode: 'BIZ_PRODUCT_UPDATE',
    auditResourceType: 'PRODUCT',
    auditResourceId: body.productId,
    afterSnapshot: {
      productId: body.productId,
      beforeStatus: row.status,
      beforeVersion: Number(row.version),
      status: nextStatus,
      version,
    },
  });

  return committedResponse({
    commandId: 'UpdateProduct',
    ids: [body.productId],
    eventIds: [domainEventId],
    version,
    resource: {
      productId: body.productId,
      companyId: body.companyId,
      skuCode: nextSku,
      displayName: nextName,
      productKind: nextKind,
      categoryId: nextCategory,
      baseUomId: nextUom,
      status: nextStatus,
      version,
    },
  });
}

export async function createCategoryCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateCategoryInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  if (body.parentCategoryId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Use CreateSubcategory to attach a parent category.',
      400
    );
  }

  const categoryId = randomUUID();
  await client.query(
    `INSERT INTO biz.category (
       category_id, company_id, parent_category_id, display_name, status,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,NULL,$3,'ACTIVE',$4,$4)`,
    [categoryId, body.companyId, body.displayName.trim(), ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CategoryUpserted',
    commandId: 'CreateCategory',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'CATEGORY',
    aggregateId: categoryId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: { companyId: body.companyId, categoryId, displayName: body.displayName.trim() },
    auditActionCode: 'BIZ_CATEGORY_CREATE',
    auditResourceType: 'CATEGORY',
    auditResourceId: categoryId,
    afterSnapshot: { categoryId, companyId: body.companyId, parentCategoryId: null },
  });

  return committedResponse({
    commandId: 'CreateCategory',
    ids: [categoryId],
    eventIds: [domainEventId],
    resource: {
      categoryId,
      companyId: body.companyId,
      parentCategoryId: null,
      displayName: body.displayName.trim(),
      status: 'ACTIVE',
    },
  });
}

export async function createSubcategoryCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateSubcategoryInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  const parent = await assertCategoryUsable(client, body.companyId, body.parentCategoryId);
  if (parent.parentCategoryId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Category hierarchy depth is limited to one parent level.',
      400
    );
  }

  const categoryId = randomUUID();
  try {
    await client.query(
      `INSERT INTO biz.category (
         category_id, company_id, parent_category_id, display_name, status,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,'ACTIVE',$5,$5)`,
      [categoryId, body.companyId, body.parentCategoryId, body.displayName.trim(), ctx.userId]
    );
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === '23503') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Parent category must belong to the same company.', 400);
    }
    throw e;
  }

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'CategoryUpserted',
    commandId: 'CreateSubcategory',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'CATEGORY',
    aggregateId: categoryId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      companyId: body.companyId,
      categoryId,
      parentCategoryId: body.parentCategoryId,
    },
    auditActionCode: 'BIZ_SUBCATEGORY_CREATE',
    auditResourceType: 'CATEGORY',
    auditResourceId: categoryId,
    afterSnapshot: {
      categoryId,
      companyId: body.companyId,
      parentCategoryId: body.parentCategoryId,
    },
  });

  return committedResponse({
    commandId: 'CreateSubcategory',
    ids: [categoryId],
    eventIds: [domainEventId],
    resource: {
      categoryId,
      companyId: body.companyId,
      parentCategoryId: body.parentCategoryId,
      displayName: body.displayName.trim(),
      status: 'ACTIVE',
    },
  });
}

async function createOrExtendParty(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateCustomerInput | CreateSupplierInput,
  role: PartyKind,
  commandId: 'CreateCustomer' | 'CreateSupplier'
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  if (body.existingPartyId) {
    const existing = await client.query<{
      party_id: string;
      company_id: string;
      party_kind: string;
      display_name: string;
      status: string;
      tax_ids_json: Record<string, unknown>;
      version: string;
    }>(
      `SELECT party_id, company_id, party_kind, display_name, status, tax_ids_json, version
       FROM biz.party WHERE company_id = $1 AND party_id = $2 FOR UPDATE`,
      [body.companyId, body.existingPartyId]
    );
    const row = existing.rows[0];
    if (!row) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Party not found.', 404);
    }
    if (row.status !== 'ACTIVE') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Archived parties cannot receive new roles.', 400);
    }
    const roles = new Set<string>([row.party_kind, ...partyRolesFromTax(row.tax_ids_json ?? {})]);
    if (roles.has(role)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `Party already has role ${role}.`, 409);
    }
    roles.add(role);
    const tax = { ...(row.tax_ids_json ?? {}) };
    if (body.contact) tax.contact = body.contact;
    if (body.taxIds) Object.assign(tax, body.taxIds);
    const additionalRoles = [...roles].filter((r) => r !== row.party_kind);
    tax.additionalRoles = additionalRoles;

    const upd = await client.query(
      `UPDATE biz.party SET
         tax_ids_json = $3::jsonb,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
       WHERE company_id = $1 AND party_id = $2 AND version = $5
       RETURNING version`,
      [body.companyId, body.existingPartyId, JSON.stringify(tax), ctx.userId, row.version]
    );
    if (!upd.rows[0]) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Party version conflict.', 409);
    }
    const version = Number(upd.rows[0].version);

    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      eventName: 'PartyUpserted',
      commandId,
      companyId: body.companyId,
      domainCode: DOMAIN,
      aggregateType: 'PARTY',
      aggregateId: body.existingPartyId,
      aggregateVersion: version,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: {
        companyId: body.companyId,
        partyId: body.existingPartyId,
        addedRole: role,
        version,
      },
      auditActionCode: `BIZ_PARTY_ADD_ROLE_${role}`,
      auditResourceType: 'PARTY',
      auditResourceId: body.existingPartyId,
      afterSnapshot: {
        partyId: body.existingPartyId,
        partyKind: row.party_kind,
        additionalRoles,
        version,
      },
    });

    return committedResponse({
      commandId,
      ids: [body.existingPartyId],
      eventIds: [domainEventId],
      version,
      resource: {
        partyId: body.existingPartyId,
        companyId: body.companyId,
        partyKind: row.party_kind,
        additionalRoles,
        displayName: row.display_name,
        status: row.status,
        version,
      },
    });
  }

  const partyId = randomUUID();
  const tax: Record<string, unknown> = { ...(body.taxIds ?? {}) };
  if (body.contact) tax.contact = body.contact;
  tax.additionalRoles = [];

  await client.query(
    `INSERT INTO biz.party (
       party_id, company_id, party_kind, display_name, status, tax_ids_json, version,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,'ACTIVE',$5::jsonb,1,$6,$6)`,
    [partyId, body.companyId, role, body.displayName.trim(), JSON.stringify(tax), ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'PartyUpserted',
    commandId,
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'PARTY',
    aggregateId: partyId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: { companyId: body.companyId, partyId, partyKind: role, version: 1 },
    auditActionCode: commandId === 'CreateCustomer' ? 'BIZ_CUSTOMER_CREATE' : 'BIZ_SUPPLIER_CREATE',
    auditResourceType: 'PARTY',
    auditResourceId: partyId,
    afterSnapshot: { partyId, companyId: body.companyId, partyKind: role, version: 1 },
  });

  return committedResponse({
    commandId,
    ids: [partyId],
    eventIds: [domainEventId],
    version: 1,
    resource: {
      partyId,
      companyId: body.companyId,
      partyKind: role,
      additionalRoles: [],
      displayName: body.displayName.trim(),
      status: 'ACTIVE',
      version: 1,
    },
  });
}

export async function createCustomerCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateCustomerInput
) {
  return createOrExtendParty(client, ctx, body, 'CUSTOMER', 'CreateCustomer');
}

export async function createSupplierCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateSupplierInput
) {
  return createOrExtendParty(client, ctx, body, 'SUPPLIER', 'CreateSupplier');
}

export async function createLocationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateLocationInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, {
    momentId: body.momentId,
    requiredPermissions: ['PERM-MASTER-WRITE', 'PERM-LOC-WRITE'],
    action: 'location.write',
  });

  if (!(LOCATION_KINDS as readonly string[]).includes(body.locationKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid location type.', 400);
  }

  if (body.momentId) {
    const moment = await loadBusinessMoment(client, body.companyId, body.momentId);
    if (!moment) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
  }

  const locationId = randomUUID();
  // Address / country stored only when provided — frozen columns lack address_json;
  // persist under a companion note via tax_registration association only when UUID given.
  await client.query(
    `INSERT INTO biz.location (
       location_id, company_id, moment_id, display_name, location_kind,
       tax_registration_id, status, version, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,'ACTIVE',1,$7,$7)`,
    [
      locationId,
      body.companyId,
      body.momentId ?? null,
      body.displayName.trim(),
      body.locationKind,
      body.taxRegistrationId ?? null,
      ctx.userId,
    ]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'LocationUpserted',
    commandId: 'CreateLocation',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'LOCATION',
    aggregateId: locationId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      companyId: body.companyId,
      locationId,
      locationKind: body.locationKind,
      momentId: body.momentId ?? null,
      address: body.address ?? null,
      version: 1,
    },
    auditActionCode: 'BIZ_LOCATION_CREATE',
    auditResourceType: 'LOCATION',
    auditResourceId: locationId,
    afterSnapshot: {
      locationId,
      companyId: body.companyId,
      locationKind: body.locationKind,
      version: 1,
    },
  });

  return committedResponse({
    commandId: 'CreateLocation',
    ids: [locationId],
    eventIds: [domainEventId],
    version: 1,
    resource: {
      locationId,
      companyId: body.companyId,
      momentId: body.momentId ?? null,
      displayName: body.displayName.trim(),
      locationKind: body.locationKind,
      status: 'ACTIVE',
      version: 1,
      address: body.address ?? null,
    },
  });
}

export async function createChannelCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateChannelInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  if (body.momentId) {
    const moment = await loadBusinessMoment(client, body.companyId, body.momentId);
    if (!moment) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
  }

  const channelId = randomUUID();
  await client.query(
    `INSERT INTO biz.channel (
       channel_id, company_id, moment_id, display_name, status,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,'ACTIVE',$5,$5)`,
    [channelId, body.companyId, body.momentId ?? null, body.displayName.trim(), ctx.userId]
  );

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'ChannelUpserted',
    commandId: 'CreateChannel',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'CHANNEL',
    aggregateId: channelId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: { companyId: body.companyId, channelId, momentId: body.momentId ?? null },
    auditActionCode: 'BIZ_CHANNEL_CREATE',
    auditResourceType: 'CHANNEL',
    auditResourceId: channelId,
    afterSnapshot: { channelId, companyId: body.companyId },
  });

  return committedResponse({
    commandId: 'CreateChannel',
    ids: [channelId],
    eventIds: [domainEventId],
    resource: {
      channelId,
      companyId: body.companyId,
      momentId: body.momentId ?? null,
      displayName: body.displayName.trim(),
      status: 'ACTIVE',
    },
  });
}

/** System UOM measurement dimensions (frozen columns omit dimension; catalogue is authoritative). */
export const SYSTEM_UOM_DIMENSION: Record<string, string> = {
  '11111111-1111-4111-8111-111111111101': 'COUNT', // PCS
  '11111111-1111-4111-8111-111111111102': 'MASS', // KG
  '11111111-1111-4111-8111-111111111103': 'MASS', // G
  '11111111-1111-4111-8111-111111111104': 'VOLUME', // L
  '11111111-1111-4111-8111-111111111105': 'VOLUME', // ML
  '11111111-1111-4111-8111-111111111106': 'LENGTH', // M
  '11111111-1111-4111-8111-111111111107': 'LENGTH', // CM
  '11111111-1111-4111-8111-111111111108': 'COUNT', // BOX
  '11111111-1111-4111-8111-111111111109': 'TIME', // HR
};

export async function createUnitConversionCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CreateUnitConversionInput
) {
  rejectClientActorSpoof(body, ctx);
  await assertMasterWriteActor(client, ctx, body.companyId, { momentId: body.momentId });

  if (body.fromUomId === body.toUomId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Conversion units must be distinct.', 400);
  }
  await assertUomUsable(client, body.companyId, body.fromUomId);
  await assertUomUsable(client, body.companyId, body.toUomId);

  const fromDim = SYSTEM_UOM_DIMENSION[body.fromUomId];
  const toDim = SYSTEM_UOM_DIMENSION[body.toUomId];
  if (fromDim && toDim && fromDim !== toDim) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Incompatible measurement dimensions (${fromDim} → ${toDim}).`,
      400
    );
  }

  const factor = body.factor;
  if (!(typeof factor === 'string' || typeof factor === 'number') || Number(factor) <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Conversion factor must be a positive decimal.', 400);
  }
  // Reject float-looking binary noise: require decimal string or integer/finite number without sci notation abuse
  const factorStr = typeof factor === 'number' ? factor.toFixed(8).replace(/\.?0+$/, '') : String(factor).trim();
  if (!/^\d+(\.\d+)?$/.test(factorStr)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Conversion factor must be a decimal-safe value.', 400);
  }

  const conversionId = randomUUID();
  try {
    await client.query(
      `INSERT INTO biz.unit_conversion (
         conversion_id, company_id, from_uom_id, to_uom_id, factor,
         effective_from, effective_to, created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4,$5::numeric,$6::date,$7::date,$8,$8)`,
      [
        conversionId,
        body.companyId,
        body.fromUomId,
        body.toUomId,
        factorStr,
        body.effectiveFrom,
        body.effectiveTo ?? null,
        ctx.userId,
      ]
    );
  } catch (e: unknown) {
    const err = e as { code?: string; constraint?: string };
    if (err.code === '23505') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Conversion already exists for this unit pair in the company.',
        409
      );
    }
    throw e;
  }

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    eventName: 'UnitConversionConfigured',
    commandId: 'CreateUnitConversion',
    companyId: body.companyId,
    domainCode: DOMAIN,
    aggregateType: 'UNIT_CONVERSION',
    aggregateId: conversionId,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: {
      companyId: body.companyId,
      conversionId,
      fromUomId: body.fromUomId,
      toUomId: body.toUomId,
      factor: factorStr,
    },
    auditActionCode: 'BIZ_UNIT_CONVERSION_CREATE',
    auditResourceType: 'UNIT_CONVERSION',
    auditResourceId: conversionId,
    afterSnapshot: { conversionId, factor: factorStr },
  });

  return committedResponse({
    commandId: 'CreateUnitConversion',
    ids: [conversionId],
    eventIds: [domainEventId],
    resource: {
      conversionId,
      companyId: body.companyId,
      fromUomId: body.fromUomId,
      toUomId: body.toUomId,
      factor: factorStr,
      effectiveFrom: body.effectiveFrom,
      effectiveTo: body.effectiveTo ?? null,
    },
  });
}

/** Dispatch table for POST /v1/biz/commands (WP-P2.6 master subset). */
export const P26_MASTER_COMMANDS = [
  'CreateProduct',
  'UpdateProduct',
  'CreateMaterial',
  'CreateCategory',
  'CreateSubcategory',
  'CreateCustomer',
  'CreateSupplier',
  'CreateLocation',
  'CreateChannel',
  'CreateUnitConversion',
] as const;

export type P26MasterCommand = (typeof P26_MASTER_COMMANDS)[number];

export function isP26MasterCommand(value: string): value is P26MasterCommand {
  return (P26_MASTER_COMMANDS as readonly string[]).includes(value);
}
