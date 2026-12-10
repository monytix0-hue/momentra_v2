/**
 * AMD-INV-001 — RecordOpeningStock (quantity / unknown-cost path for INV-B).
 * Known-cost journal-backed opening blocked until WP-P4.3 + JT_OPENING_STOCK.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { requireAccountingCutoverOn } from './accounting-cutover';
import { recordBizCommandSideEffects } from './events';
import { appendInventoryMovement } from './inventory-ledger';

const DOMAIN = 'BUSINESS';

export const P42_OPENING_STOCK_COMMANDS = ['RecordOpeningStock'] as const;

export interface RecordOpeningStockInput {
  companyId: string;
  momentId: string;
  productId: string;
  locationId: string;
  quantity: string | number;
  uomId: string;
  costStatus: 'UNKNOWN' | 'KNOWN' | 'ZERO';
  amount?: string | number | null;
  currencyCode?: string | null;
  ownerKind?: 'COMPANY' | 'CUSTOMER' | 'SUPPLIER' | 'OTHER';
  ownerPartyId?: string | null;
  conditionCode?: 'USABLE' | 'DAMAGED' | 'REJECTED';
  businessEffectiveOn?: string | null;
  memo?: string | null;
  idempotencyKey?: string | null;
}

function qtyPositive(q: string): boolean {
  const n = Number(q);
  return Number.isFinite(n) && n > 0;
}

export async function recordOpeningStockCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningStockInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  const cap = await client.query<{ enabled: boolean }>(
    `SELECT enabled FROM biz.moment_capability
     WHERE company_id = $1 AND moment_id = $2 AND capability_code = 'SETUP_OPENING_BALANCES'`,
    [body.companyId, body.momentId]
  );
  if (!cap.rows[0]?.enabled) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'SETUP_OPENING_BALANCES is not enabled on this Moment.',
      400,
      { reasonCode: 'CAPABILITY_NOT_AVAILABLE', capabilityCode: 'SETUP_OPENING_BALANCES' }
    );
  }

  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'RecordOpeningStock',
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      momentId: body.momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const cutoverOn = await requireAccountingCutoverOn(client, body.companyId);
  const qty = String(body.quantity);
  if (!qtyPositive(qty)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Opening quantity must be positive.', 400, {
      reasonCode: 'INVALID_OPENING_QUANTITY',
    });
  }

  const product = await client.query<{ product_id: string; company_id: string; status: string; base_uom_id: string }>(
    `SELECT product_id, company_id, status, base_uom_id::text
     FROM biz.product WHERE product_id = $1`,
    [body.productId]
  );
  const prod = product.rows[0];
  if (!prod || prod.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Product not found in company.', 404, {
      reasonCode: 'PRODUCT_NOT_FOUND',
    });
  }
  if (prod.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product is not active.', 400, {
      reasonCode: 'PRODUCT_INACTIVE',
    });
  }

  const loc = await client.query<{ location_id: string; company_id: string; status: string }>(
    `SELECT location_id, company_id, status FROM biz.location WHERE location_id = $1`,
    [body.locationId]
  );
  const location = loc.rows[0];
  if (!location || location.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not found in company.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }
  if (location.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Location is not active.', 400, {
      reasonCode: 'LOCATION_INACTIVE',
    });
  }

  if (body.uomId !== prod.base_uom_id) {
    // Compatible conversion required — for INV-B require canonical base UOM only.
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Opening stock requires product base UOM (conversion path deferred).',
      400,
      { reasonCode: 'UOM_MUST_MATCH_PRODUCT_BASE' }
    );
  }

  const ownerKind = body.ownerKind ?? 'COMPANY';
  if (ownerKind !== 'COMPANY') {
    // Third-party custody opening: quantity only, never company asset/equity.
    if (body.costStatus === 'KNOWN') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Custody opening cannot create company inventory valuation.',
        400,
        { reasonCode: 'CUSTODY_NO_COMPANY_ASSET' }
      );
    }
  }

  if (body.costStatus === 'KNOWN') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Known-cost opening stock requires WP-P4.3 FIFO layers and JT_OPENING_STOCK; path blocked.',
      400,
      { reasonCode: 'VALUED_OPENING_BLOCKED_UNTIL_P43' }
    );
  }

  if (body.costStatus === 'ZERO') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Zero-value opening journal/layer contract incomplete; path blocked.',
      400,
      { reasonCode: 'ZERO_VALUE_OPENING_BLOCKED' }
    );
  }

  // UNKNOWN cost: quantity + durable incompleteness; no fabricated value/journal.
  const openingSourceId = randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? cutoverOn;
  const idem =
    body.idempotencyKey ??
    `opening:${body.companyId}:${body.productId}:${body.locationId}:${ownerKind}:${qty}:${effectiveOn}`;

  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'OPENING',
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    ownerKind,
    ownerPartyId: body.ownerPartyId ?? null,
    conditionCode: body.conditionCode ?? 'USABLE',
    sourceDocumentType: 'OPENING_STOCK',
    sourceDocumentId: openingSourceId,
    sourceLineId: openingSourceId,
    valuationStatus: 'UNKNOWN_COST',
    idempotencyKey: idem,
  });

  const snapshot = {
    openingSourceId,
    movementId: moved.movementId,
    balanceId: moved.balanceId,
    companyId: body.companyId,
    momentId: body.momentId,
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    costStatus: 'UNKNOWN' as const,
    valuationStatus: 'UNKNOWN_COST' as const,
    journalPosting: 'NONE' as const,
    onHandQty: moved.onHandQty,
    availableQty: moved.availableQty,
    accountingCutoverOn: cutoverOn,
    businessEffectiveOn: effectiveOn,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordOpeningStock',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'OpeningStockRecorded',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORD_OPENING_STOCK',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });

  return {
    commandId: 'RecordOpeningStock',
    ...snapshot,
    domainEventId,
    postsFinancial: false,
    postsInventory: true,
  };
}
