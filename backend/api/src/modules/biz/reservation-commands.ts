/**
 * AMD-INV-001 / WP-P4.4 — ReserveStock / ReleaseReservation.
 * Availability only: no COGS, revenue, ownership transfer, or physical reduction.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { parseQuantityDecimal } from './decimal';
import { recordBizCommandSideEffects } from './events';

const DOMAIN = 'BUSINESS';

export const P44_RESERVATION_COMMANDS = ['ReserveStock', 'ReleaseReservation'] as const;

export interface ReserveStockInput {
  companyId: string;
  momentId: string;
  productId: string;
  locationId: string;
  quantity: string | number;
  uomId: string;
  sourceDocumentType: string;
  sourceDocumentId: string;
  idempotencyKey?: string | null;
}

export interface ReleaseReservationInput {
  companyId: string;
  reservationId: string;
  quantity?: string | number | null;
  idempotencyKey?: string | null;
}

async function lockUsableCompanyBalance(
  client: PoolClient,
  input: { companyId: string; productId: string; locationId: string }
) {
  const r = await client.query<{
    balance_id: string;
    on_hand_qty: string;
    reserved_qty: string;
    available_qty: string;
    version: string;
  }>(
    `SELECT balance_id, on_hand_qty::text, reserved_qty::text, available_qty::text, version::text
     FROM biz.inventory_balance
     WHERE company_id = $1
       AND product_id = $2
       AND location_id = $3
       AND owner_kind = 'COMPANY'
       AND owner_party_id IS NULL
       AND condition_code = 'USABLE'
       AND COALESCE(lot_code, '') = ''
     FOR UPDATE`,
    [input.companyId, input.productId, input.locationId]
  );
  return r.rows[0] ?? null;
}

export async function reserveStockCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: ReserveStockInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'ReserveStock',
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      momentId: body.momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  if (!body.sourceDocumentType?.trim() || !body.sourceDocumentId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reservation source is required.', 400, {
      reasonCode: 'RESERVATION_SOURCE_REQUIRED',
    });
  }

  const product = await client.query<{ company_id: string; status: string; base_uom_id: string }>(
    `SELECT company_id, status, base_uom_id::text FROM biz.product WHERE product_id = $1`,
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
  if (body.uomId !== prod.base_uom_id) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reservation requires product base UOM.', 400, {
      reasonCode: 'UOM_MUST_MATCH_PRODUCT_BASE',
    });
  }

  const loc = await client.query<{ company_id: string; status: string }>(
    `SELECT company_id, status FROM biz.location WHERE location_id = $1`,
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

  const idem =
    body.idempotencyKey ??
    `reserve:${body.companyId}:${body.sourceDocumentType}:${body.sourceDocumentId}:${qty}`;

  if (body.idempotencyKey || idem) {
    const prior = await client.query<{ reservation_id: string; status: string }>(
      `SELECT reservation_id, status FROM biz.stock_reservation
       WHERE company_id = $1 AND idempotency_key = $2`,
      [body.companyId, idem]
    );
    if (prior.rows[0]) {
      return {
        commandId: 'ReserveStock',
        reservationId: prior.rows[0].reservation_id,
        status: prior.rows[0].status,
        postsFinancial: false,
        postsInventory: false,
        replayed: true,
      };
    }
  }

  const bal = await lockUsableCompanyBalance(client, {
    companyId: body.companyId,
    productId: body.productId,
    locationId: body.locationId,
  });
  if (!bal) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'No usable company stock at location.', 400, {
      reasonCode: 'NO_AVAILABLE_STOCK',
    });
  }

  const nextReserved = await client.query<{ v: string }>(
    `SELECT ($1::numeric + $2::numeric)::text AS v`,
    [bal.reserved_qty, qty]
  );
  const nextAvailable = await client.query<{ v: string }>(
    `SELECT ($1::numeric - $2::numeric)::text AS v`,
    [bal.available_qty, qty]
  );
  if (Number(nextAvailable.rows[0]!.v) < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Insufficient available stock to reserve.', 400, {
      reasonCode: 'INSUFFICIENT_AVAILABLE_STOCK',
      availableQty: bal.available_qty,
      requestedQty: qty,
    });
  }

  const reservationId = randomUUID();
  await client.query(
    `INSERT INTO biz.stock_reservation (
       reservation_id, company_id, moment_id, product_id, location_id, uom_id,
       owner_kind, condition_code, quantity, consumed_qty, released_qty, status,
       source_document_type, source_document_id, idempotency_key,
       created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,$5,$6,'COMPANY','USABLE',$7::numeric,0,0,'ACTIVE',$8,$9,$10,$11,$11
     )`,
    [
      reservationId,
      body.companyId,
      body.momentId,
      body.productId,
      body.locationId,
      body.uomId,
      qty,
      body.sourceDocumentType,
      body.sourceDocumentId,
      idem,
      ctx.userId,
    ]
  );

  await client.query(
    `UPDATE biz.inventory_balance
     SET reserved_qty = $2::numeric,
         available_qty = $3::numeric,
         version = version + 1,
         updated_at = now()
     WHERE balance_id = $1`,
    [bal.balance_id, nextReserved.rows[0]!.v, nextAvailable.rows[0]!.v]
  );

  const snapshot = {
    reservationId,
    companyId: body.companyId,
    momentId: body.momentId,
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    status: 'ACTIVE' as const,
    reservedQty: nextReserved.rows[0]!.v,
    availableQty: nextAvailable.rows[0]!.v,
    onHandQty: bal.on_hand_qty,
    sourceDocumentType: body.sourceDocumentType,
    sourceDocumentId: body.sourceDocumentId,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ReserveStock',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'StockReserved',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_RESERVATION',
    aggregateId: reservationId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RESERVE_STOCK',
    auditResourceType: 'STOCK_RESERVATION',
    auditResourceId: reservationId,
    afterSnapshot: snapshot,
  });

  return {
    commandId: 'ReserveStock',
    ...snapshot,
    domainEventId,
    postsFinancial: false,
    postsInventory: false,
  };
}

export async function releaseReservationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: ReleaseReservationInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'ReleaseReservation',
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const res = await client.query<{
    reservation_id: string;
    company_id: string;
    moment_id: string;
    product_id: string;
    location_id: string;
    quantity: string;
    consumed_qty: string;
    released_qty: string;
    status: string;
    version: string;
  }>(
    `SELECT reservation_id, company_id, moment_id, product_id, location_id,
            quantity::text, consumed_qty::text, released_qty::text, status, version::text
     FROM biz.stock_reservation
     WHERE reservation_id = $1
     FOR UPDATE`,
    [body.reservationId]
  );
  const row = res.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Reservation not found in company.', 404, {
      reasonCode: 'RESERVATION_NOT_FOUND',
    });
  }
  if (row.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reservation is not active.', 400, {
      reasonCode: 'RESERVATION_NOT_ACTIVE',
      status: row.status,
    });
  }

  const remaining = await client.query<{ v: string }>(
    `SELECT ($1::numeric - $2::numeric - $3::numeric)::text AS v`,
    [row.quantity, row.consumed_qty, row.released_qty]
  );
  const remainingQty = remaining.rows[0]!.v;
  const releaseQty = body.quantity == null || body.quantity === ''
    ? remainingQty
    : parseQuantityDecimal(body.quantity, { field: 'quantity' });

  if (Number(releaseQty) <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Release quantity must be positive.', 400, {
      reasonCode: 'INVALID_RELEASE_QUANTITY',
    });
  }
  if (Number(releaseQty) - Number(remainingQty) > 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cannot release more than remaining reserved quantity.', 400, {
      reasonCode: 'OVER_RELEASE_FORBIDDEN',
      remainingQty,
      releaseQty,
    });
  }

  const bal = await lockUsableCompanyBalance(client, {
    companyId: body.companyId,
    productId: row.product_id,
    locationId: row.location_id,
  });
  if (!bal) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Balance missing for reservation release.', 400, {
      reasonCode: 'BALANCE_MISSING',
    });
  }

  const nextReleased = await client.query<{ v: string }>(
    `SELECT ($1::numeric + $2::numeric)::text AS v`,
    [row.released_qty, releaseQty]
  );
  const nextReserved = await client.query<{ v: string }>(
    `SELECT ($1::numeric - $2::numeric)::text AS v`,
    [bal.reserved_qty, releaseQty]
  );
  const nextAvailable = await client.query<{ v: string }>(
    `SELECT ($1::numeric + $2::numeric)::text AS v`,
    [bal.available_qty, releaseQty]
  );
  if (Number(nextReserved.rows[0]!.v) < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reserved quantity cannot become negative.', 400, {
      reasonCode: 'NEGATIVE_RESERVED_FORBIDDEN',
    });
  }

  const fullyReleased =
    Number(nextReleased.rows[0]!.v) + Number(row.consumed_qty) >= Number(row.quantity) - 1e-12;
  const nextStatus = fullyReleased ? 'RELEASED' : 'ACTIVE';

  await client.query(
    `UPDATE biz.stock_reservation
     SET released_qty = $2::numeric,
         status = $3,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
     WHERE reservation_id = $1`,
    [row.reservation_id, nextReleased.rows[0]!.v, nextStatus, ctx.userId]
  );

  await client.query(
    `UPDATE biz.inventory_balance
     SET reserved_qty = $2::numeric,
         available_qty = $3::numeric,
         version = version + 1,
         updated_at = now()
     WHERE balance_id = $1`,
    [bal.balance_id, nextReserved.rows[0]!.v, nextAvailable.rows[0]!.v]
  );

  const snapshot = {
    reservationId: row.reservation_id,
    companyId: body.companyId,
    momentId: row.moment_id,
    productId: row.product_id,
    locationId: row.location_id,
    releaseQty,
    status: nextStatus,
    releasedQty: nextReleased.rows[0]!.v,
    reservedQty: nextReserved.rows[0]!.v,
    availableQty: nextAvailable.rows[0]!.v,
    onHandQty: bal.on_hand_qty,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ReleaseReservation',
    companyId: body.companyId,
    momentId: row.moment_id,
    eventName: 'ReservationReleased',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_RESERVATION',
    aggregateId: row.reservation_id,
    aggregateVersion: Number(row.version) + 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RELEASE_RESERVATION',
    auditResourceType: 'STOCK_RESERVATION',
    auditResourceId: row.reservation_id,
    afterSnapshot: snapshot,
  });

  return {
    commandId: 'ReleaseReservation',
    ...snapshot,
    domainEventId,
    postsFinancial: false,
    postsInventory: false,
  };
}
