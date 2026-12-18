/**
 * AMD-INV-001 / WP-P4.7 — Same-company Connected Moment stock transfers.
 * No artificial revenue/COGS/purchase. FIFO cost continuity.
 * Statutory exemption is NOT established (REL-STAT-01 remains OPEN).
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { parseQuantityDecimal } from './decimal';
import { appendInventoryMovement } from './inventory-ledger';
import { consumeFifoLayers } from './fifo-allocation';
import { recordBizCommandSideEffects } from './events';

const DOMAIN = 'BUSINESS';

export const P47_TRANSFER_COMMANDS = [
  'RequestStockTransfer',
  'ApproveStockRequest',
  'DispatchTransfer',
  'ReceiveTransfer',
] as const;

function authz(
  ctx: RequestContext,
  companyId: string,
  roleId: string,
  action: string,
  momentId?: string
) {
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId,
      momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });
}

async function assertMomentInCompany(
  client: PoolClient,
  companyId: string,
  momentId: string
): Promise<void> {
  const r = await client.query<{ company_id: string }>(
    `SELECT company_id FROM biz.business_moment WHERE moment_id=$1`,
    [momentId]
  );
  if (!r.rows[0] || r.rows[0].company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not in company.', 404, {
      reasonCode: 'MOMENT_NOT_FOUND',
    });
  }
}

async function assertLocationInCompany(
  client: PoolClient,
  companyId: string,
  locationId: string
): Promise<{ taxRegistrationId: string | null }> {
  const r = await client.query<{ company_id: string; status: string; tax_registration_id: string | null }>(
    `SELECT company_id, status, tax_registration_id::text FROM biz.location WHERE location_id=$1`,
    [locationId]
  );
  if (!r.rows[0] || r.rows[0].company_id !== companyId || r.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not eligible.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }
  return { taxRegistrationId: r.rows[0].tax_registration_id };
}

export async function requestStockTransferCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    sourceMomentId: string;
    destinationMomentId: string;
    productId: string;
    sourceLocationId: string;
    destinationLocationId: string;
    quantity: string | number;
    uomId: string;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'RequestStockTransfer', body.sourceMomentId);

  if (body.sourceMomentId === body.destinationMomentId && body.sourceLocationId === body.destinationLocationId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Transfer source and destination must differ.', 400, {
      reasonCode: 'TRANSFER_SAME_ENDPOINT',
    });
  }
  await assertMomentInCompany(client, body.companyId, body.sourceMomentId);
  await assertMomentInCompany(client, body.companyId, body.destinationMomentId);
  const srcLoc = await assertLocationInCompany(client, body.companyId, body.sourceLocationId);
  const dstLoc = await assertLocationInCompany(client, body.companyId, body.destinationLocationId);

  // C7 / REL-STAT-01: registration-sensitive transfers (distinct tax registrations across branches/states)
  // fail closed while statutory treatment is not verified.
  if (srcLoc.taxRegistrationId !== dstLoc.taxRegistrationId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Registration-sensitive stock transfer between differing tax registrations remains fail-closed while REL-STAT-01 is OPEN.',
      400,
      {
        reasonCode: 'REGISTRATION_SENSITIVE_TRANSFER_BLOCKED',
        sourceTaxRegistrationId: srcLoc.taxRegistrationId,
        destinationTaxRegistrationId: dstLoc.taxRegistrationId,
      }
    );
  }

  // Destination authorization cannot be inferred from source access alone —
  // re-evaluate with destination moment resource binding.
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'RequestStockTransfer',
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      momentId: body.destinationMomentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  const transferId = randomUUID();
  await client.query(
    `INSERT INTO biz.stock_transfer (
       transfer_id, company_id, source_moment_id, destination_moment_id, product_id,
       source_location_id, destination_location_id, uom_id, quantity, status,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::numeric,'REQUESTED',$10,$10)`,
    [
      transferId,
      body.companyId,
      body.sourceMomentId,
      body.destinationMomentId,
      body.productId,
      body.sourceLocationId,
      body.destinationLocationId,
      body.uomId,
      qty,
      ctx.userId,
    ]
  );

  const snapshot = {
    transferId,
    companyId: body.companyId,
    status: 'REQUESTED',
    quantity: qty,
    sourceMomentId: body.sourceMomentId,
    destinationMomentId: body.destinationMomentId,
    statutoryNote: 'REL-STAT-01_OPEN',
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RequestStockTransfer',
    companyId: body.companyId,
    momentId: body.sourceMomentId,
    eventName: 'StockTransferRequested',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_TRANSFER',
    aggregateId: transferId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_REQUEST_STOCK_TRANSFER',
    auditResourceType: 'STOCK_TRANSFER',
    auditResourceId: transferId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'RequestStockTransfer', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function approveStockRequestCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: { companyId: string; transferId: string }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);

  const t = await client.query<{
    transfer_id: string;
    company_id: string;
    status: string;
    source_moment_id: string;
    destination_moment_id: string;
  }>(
    `SELECT transfer_id, company_id, status, source_moment_id, destination_moment_id
     FROM biz.stock_transfer WHERE transfer_id=$1 FOR UPDATE`,
    [body.transferId]
  );
  const row = t.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Transfer not found.', 404, {
      reasonCode: 'TRANSFER_NOT_FOUND',
    });
  }
  if (row.status !== 'REQUESTED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only REQUESTED transfers can be approved.', 400, {
      reasonCode: 'TRANSFER_NOT_REQUESTED',
      status: row.status,
    });
  }
  // Approval does not authorize unrestricted mutation — dispatch/receipt remain separate.
  authz(ctx, body.companyId, roleId, 'ApproveStockRequest', row.destination_moment_id);
  await client.query(
    `UPDATE biz.stock_transfer SET status='APPROVED', updated_at=now(), updated_by_user_id=$2 WHERE transfer_id=$1`,
    [body.transferId, ctx.userId]
  );
  const snapshot = {
    transferId: body.transferId,
    companyId: body.companyId,
    status: 'APPROVED',
    unrestrictedMutationAuthorized: false,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ApproveStockRequest',
    companyId: body.companyId,
    momentId: row.source_moment_id,
    eventName: 'StockTransferApproved',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_TRANSFER',
    aggregateId: body.transferId,
    aggregateVersion: 2,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_APPROVE_STOCK_REQUEST',
    auditResourceType: 'STOCK_TRANSFER',
    auditResourceId: body.transferId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'ApproveStockRequest', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function dispatchTransferCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    transferId: string;
    quantity?: string | number | null;
    unknownCostAcknowledged?: boolean;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);

  const t = await client.query<{
    transfer_id: string;
    company_id: string;
    status: string;
    source_moment_id: string;
    destination_moment_id: string;
    product_id: string;
    source_location_id: string;
    destination_location_id: string;
    uom_id: string;
    quantity: string;
    dispatched_qty: string;
  }>(
    `SELECT * FROM biz.stock_transfer WHERE transfer_id=$1 FOR UPDATE`,
    [body.transferId]
  );
  const row = t.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Transfer not found.', 404, {
      reasonCode: 'TRANSFER_NOT_FOUND',
    });
  }
  if (row.status !== 'APPROVED' && row.status !== 'DISPATCHED' && row.status !== 'PART_RECEIVED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Transfer not approved for dispatch.', 400, {
      reasonCode: 'TRANSFER_NOT_APPROVED',
      status: row.status,
    });
  }
  authz(ctx, body.companyId, roleId, 'DispatchTransfer', row.source_moment_id);

  const remaining = Number(row.quantity) - Number(row.dispatched_qty);
  const qty = body.quantity == null || body.quantity === ''
    ? String(remaining)
    : parseQuantityDecimal(body.quantity, { field: 'quantity' });
  if (Number(qty) <= 0 || Number(qty) > remaining + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid transfer dispatch quantity.', 400, {
      reasonCode: 'INVALID_TRANSFER_DISPATCH_QTY',
    });
  }

  const effectiveOn = new Date().toISOString().slice(0, 10);
  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: row.source_moment_id,
    movementType: 'TRANSFER_OUT',
    productId: row.product_id,
    locationId: row.source_location_id,
    quantity: `-${qty}`,
    uomId: row.uom_id,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    sourceDocumentType: 'STOCK_TRANSFER',
    sourceDocumentId: body.transferId,
    sourceLineId: randomUUID(),
    valuationStatus: 'KNOWN_COST_PENDING',
    idempotencyKey: `xfer-out:${body.transferId}:${qty}:${randomUUID()}`,
  });

  // Increase in_transit on source balance key
  await client.query(
    `UPDATE biz.inventory_balance
     SET in_transit_qty = in_transit_qty + $2::numeric, version = version + 1, updated_at = now()
     WHERE company_id=$1 AND product_id=$3 AND location_id=$4
       AND owner_kind='COMPANY' AND owner_party_id IS NULL AND condition_code='USABLE'
       AND COALESCE(lot_code,'')=''`,
    [body.companyId, qty, row.product_id, row.source_location_id]
  );

  const fifo = await consumeFifoLayers(client, {
    companyId: body.companyId,
    productId: row.product_id,
    locationId: row.source_location_id,
    quantity: qty,
    movementId: moved.movementId,
    actorUserId: ctx.userId,
    unknownCostAcknowledged: body.unknownCostAcknowledged === true,
  });

  await client.query(
    `UPDATE biz.stock_transfer
     SET dispatched_qty = dispatched_qty + $2::numeric,
         status = 'DISPATCHED',
         updated_at = now(),
         updated_by_user_id = $3
     WHERE transfer_id = $1`,
    [body.transferId, qty, ctx.userId]
  );

  const snapshot = {
    transferId: body.transferId,
    movementId: moved.movementId,
    quantity: qty,
    status: 'DISPATCHED',
    fifoAllocations: fifo.allocations,
    totalCostBase: fifo.totalCostBase,
    currencyCode: fifo.currencyCode,
    artificialRevenue: false,
    artificialCogs: false,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'DispatchTransfer',
    companyId: body.companyId,
    momentId: row.source_moment_id,
    eventName: 'StockTransferDispatched',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_TRANSFER',
    aggregateId: body.transferId,
    aggregateVersion: 3,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_DISPATCH_TRANSFER',
    auditResourceType: 'STOCK_TRANSFER',
    auditResourceId: body.transferId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'DispatchTransfer', ...snapshot, domainEventId, postsFinancial: false, postsInventory: true };
}

export async function receiveTransferCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    transferId: string;
    quantity?: string | number | null;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);

  const t = await client.query<{
    transfer_id: string;
    company_id: string;
    status: string;
    source_moment_id: string;
    destination_moment_id: string;
    product_id: string;
    source_location_id: string;
    destination_location_id: string;
    uom_id: string;
    quantity: string;
    dispatched_qty: string;
    received_qty: string;
  }>(
    `SELECT * FROM biz.stock_transfer WHERE transfer_id=$1 FOR UPDATE`,
    [body.transferId]
  );
  const row = t.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Transfer not found.', 404, {
      reasonCode: 'TRANSFER_NOT_FOUND',
    });
  }
  if (row.status !== 'DISPATCHED' && row.status !== 'PART_RECEIVED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Transfer not dispatch-ready for receipt.', 400, {
      reasonCode: 'TRANSFER_NOT_DISPATCHED',
      status: row.status,
    });
  }
  // Destination authorization independent of source moment binding.
  authz(ctx, body.companyId, roleId, 'ReceiveTransfer', row.destination_moment_id);

  const inTransit = Number(row.dispatched_qty) - Number(row.received_qty);
  const qty = body.quantity == null || body.quantity === ''
    ? String(inTransit)
    : parseQuantityDecimal(body.quantity, { field: 'quantity' });
  if (Number(qty) <= 0 || Number(qty) > inTransit + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid transfer receive quantity.', 400, {
      reasonCode: 'INVALID_TRANSFER_RECEIVE_QTY',
    });
  }

  const effectiveOn = new Date().toISOString().slice(0, 10);

  // Reduce in_transit at source before destination receipt layers.
  await client.query(
    `UPDATE biz.inventory_balance
     SET in_transit_qty = GREATEST(in_transit_qty - $2::numeric, 0),
         version = version + 1, updated_at = now()
     WHERE company_id=$1 AND product_id=$3 AND location_id=$4
       AND owner_kind='COMPANY' AND owner_party_id IS NULL AND condition_code='USABLE'
       AND COALESCE(lot_code,'')=''`,
    [body.companyId, qty, row.product_id, row.source_location_id]
  );

  // Destination layers: one TRANSFER_IN movement per layer (uq_cost_layer__source_movement).
  const alreadyLayered = await client.query<{ n: string }>(
    `SELECT COALESCE(SUM(original_qty),0)::text AS n
     FROM biz.cost_layer
     WHERE source_transfer_id=$1 AND location_id=$2 AND company_id=$3`,
    [body.transferId, row.destination_location_id, body.companyId]
  );
  let skipQty = Number(alreadyLayered.rows[0]?.n ?? '0');

  const cons = await client.query<{
    quantity: string;
    unit_cost_base: string | null;
    currency_code: string | null;
    cost_status: string;
  }>(
    `SELECT cc.quantity::text, cl.unit_cost_base::text, cl.currency_code, cl.cost_status
     FROM biz.cost_consumption cc
     JOIN biz.cost_layer cl ON cl.cost_layer_id = cc.cost_layer_id
     JOIN biz.inventory_movement m ON m.movement_id = cc.movement_id
     WHERE m.source_document_type='STOCK_TRANSFER' AND m.source_document_id=$1
       AND m.movement_type='TRANSFER_OUT'
     ORDER BY cc.created_at ASC, cc.cost_consumption_id ASC`,
    [body.transferId]
  );

  let remainingRecv = Number(qty);
  const movementIds: string[] = [];
  let fifoSeq = Date.now();
  for (const c of cons.rows) {
    if (remainingRecv <= 0) break;
    let layerQty = Number(c.quantity);
    if (skipQty > 0) {
      const skip = Math.min(skipQty, layerQty);
      layerQty -= skip;
      skipQty -= skip;
    }
    if (layerQty <= 0) continue;
    const take = Math.min(remainingRecv, layerQty);
    if (take <= 0) continue;

    const moved = await appendInventoryMovement(client, {
      companyId: body.companyId,
      momentId: row.destination_moment_id,
      movementType: 'TRANSFER_IN',
      productId: row.product_id,
      locationId: row.destination_location_id,
      quantity: String(take),
      uomId: row.uom_id,
      businessEffectiveOn: effectiveOn,
      actorUserId: ctx.userId,
      sourceDocumentType: 'STOCK_TRANSFER',
      sourceDocumentId: body.transferId,
      sourceLineId: randomUUID(),
      valuationStatus: c.cost_status === 'KNOWN' ? 'KNOWN_COST_PENDING' : 'UNKNOWN_COST',
      idempotencyKey: `xfer-in:${body.transferId}:${fifoSeq}:${take}`,
    });
    movementIds.push(moved.movementId);

    const layerId = randomUUID();
    if (c.cost_status === 'KNOWN' && c.unit_cost_base) {
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, source_transfer_id,
           created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,'KNOWN',
           $8, now(), $9, $10, $11, $11
         )`,
        [
          layerId,
          body.companyId,
          row.product_id,
          row.destination_location_id,
          String(take),
          c.unit_cost_base,
          c.currency_code,
          moved.movementId,
          fifoSeq++,
          body.transferId,
          ctx.userId,
        ]
      );
    } else {
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, source_transfer_id,
           created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
           $6, now(), $7, $8, $9, $9
         )`,
        [
          layerId,
          body.companyId,
          row.product_id,
          row.destination_location_id,
          String(take),
          moved.movementId,
          fifoSeq++,
          body.transferId,
          ctx.userId,
        ]
      );
    }
    remainingRecv -= take;
  }

  if (remainingRecv > 1e-9) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Transfer cost continuity evidence incomplete for receive quantity.',
      400,
      { reasonCode: 'TRANSFER_COST_CONTINUITY_GAP', remainingRecv }
    );
  }

  const nextReceived = Number(row.received_qty) + Number(qty);
  const nextStatus =
    nextReceived + 1e-9 >= Number(row.dispatched_qty) ? 'RECEIVED' : 'PART_RECEIVED';
  await client.query(
    `UPDATE biz.stock_transfer
     SET received_qty = $2::numeric, status=$3, updated_at=now(), updated_by_user_id=$4
     WHERE transfer_id=$1`,
    [body.transferId, String(nextReceived), nextStatus, ctx.userId]
  );

  const snapshot = {
    transferId: body.transferId,
    movementId: movementIds[0] ?? null,
    movementIds,
    quantity: qty,
    status: nextStatus,
    artificialRevenue: false,
    artificialPurchase: false,
    artificialCogs: false,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ReceiveTransfer',
    companyId: body.companyId,
    momentId: row.destination_moment_id,
    eventName: 'StockTransferReceived',
    domainCode: DOMAIN,
    aggregateType: 'STOCK_TRANSFER',
    aggregateId: body.transferId,
    aggregateVersion: 4,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECEIVE_TRANSFER',
    auditResourceType: 'STOCK_TRANSFER',
    auditResourceId: body.transferId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'ReceiveTransfer', ...snapshot, domainEventId, postsFinancial: false, postsInventory: true };
}
