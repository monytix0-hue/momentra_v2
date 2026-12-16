/**
 * AMD-INV-001 / WP-P4.6 — ReceiveGoods / DispatchGoods / CompleteHandover.
 * Physical fulfilment independent of commercial recognition.
 * Known-cost receipt posts JT_GRNI_RECEIPT (Dr INVENTORY / Cr GRNI) or JT_IBR_RECEIVE.
 * Dispatch/handover: stock issue + FIFO + JT_COGS_FIFO when fully known-cost.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { assertIsoCurrencyCode, parseMoneyDecimal, parseQuantityDecimal } from './decimal';
import { appendInventoryMovement } from './inventory-ledger';
import { consumeFifoLayers } from './fifo-allocation';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { postGrniReceipt, receiveAgainstPendingRecognition } from './acquisition-commands';

const DOMAIN = 'BUSINESS';
export const JT_COGS_FIFO = 'JT_COGS_FIFO' as const;

export const P46_FULFILMENT_COMMANDS = [
  'ReceiveGoods',
  'DispatchGoods',
  'CompleteHandover',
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

async function loadOrderLine(
  client: PoolClient,
  companyId: string,
  orderLineId: string,
  expectedSide: 'CUSTOMER' | 'SUPPLIER'
) {
  const r = await client.query<{
    order_line_id: string;
    order_id: string;
    company_id: string;
    moment_id: string;
    order_side: string;
    party_id: string;
    product_id: string;
    uom_id: string;
    ordered_qty: string;
    received_qty: string;
    dispatched_qty: string;
    delivered_qty: string;
    cancelled_qty: string;
    status: string;
  }>(
    `SELECT ol.order_line_id, ol.order_id, ol.company_id, o.moment_id, o.order_side, o.party_id::text,
            ol.product_id, ol.uom_id::text, ol.ordered_qty::text, ol.received_qty::text,
            ol.dispatched_qty::text, ol.delivered_qty::text, ol.cancelled_qty::text, o.status
     FROM biz.order_line ol
     JOIN biz.commercial_order o ON o.order_id = ol.order_id
     WHERE ol.order_line_id = $1
     FOR UPDATE OF ol, o`,
    [orderLineId]
  );
  const row = r.rows[0];
  if (!row || row.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Order line not found in company.', 404, {
      reasonCode: 'ORDER_LINE_NOT_FOUND',
    });
  }
  if (row.order_side !== expectedSide) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Order side must be ${expectedSide}.`, 400, {
      reasonCode: 'ORDER_SIDE_MISMATCH',
    });
  }
  if (row.status === 'CANCELLED' || row.status === 'CLOSED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Order is not open for fulfilment.', 400, {
      reasonCode: 'ORDER_NOT_OPEN',
      status: row.status,
    });
  }
  return row;
}

export async function receiveGoodsCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    orderLineId: string;
    locationId: string;
    quantity: string | number;
    costStatus?: 'KNOWN' | 'UNKNOWN';
    amount?: string | number | null;
    currencyCode?: string | null;
    pendingRecognitionId?: string | null;
    businessEffectiveOn?: string | null;
    idempotencyKey?: string | null;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);

  const line = await loadOrderLine(client, body.companyId, body.orderLineId, 'SUPPLIER');
  const costStatus = body.costStatus ?? 'UNKNOWN';
  const isKnown = costStatus === 'KNOWN';
  const postsValue = isKnown || Boolean(body.pendingRecognitionId);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'ReceiveGoods',
    requiredPermissions: postsValue ? ['PERM-INV-MOVE', 'PERM-FIN-POST'] : ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      momentId: line.moment_id,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  const remaining =
    Number(line.ordered_qty) - Number(line.received_qty) - Number(line.cancelled_qty);
  if (Number(qty) > remaining + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Over-receipt rejected.', 400, {
      reasonCode: 'OVER_RECEIPT_FORBIDDEN',
      remaining,
    });
  }

  const loc = await client.query<{ company_id: string; status: string }>(
    `SELECT company_id, status FROM biz.location WHERE location_id=$1`,
    [body.locationId]
  );
  if (!loc.rows[0] || loc.rows[0].company_id !== body.companyId || loc.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not eligible.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }

  let inventoryValue: string | null = null;
  let currencyCode: string | null = null;
  if (isKnown) {
    currencyCode = assertIsoCurrencyCode(body.currencyCode ?? access.company.baseCurrencyCode);
    if (body.amount == null) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Known-cost receipt requires amount.', 400, {
        reasonCode: 'RECEIPT_AMOUNT_REQUIRED',
      });
    }
    inventoryValue = parseMoneyDecimal(body.amount, currencyCode, {
      allowZero: false,
      field: 'amount',
    });
  }

  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const sourceId = randomUUID();
  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: line.moment_id,
    movementType: 'PURCHASE_RECEIPT',
    productId: line.product_id,
    locationId: body.locationId,
    quantity: qty,
    uomId: line.uom_id,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    sourceDocumentType: 'SUPPLIER_ORDER_LINE',
    sourceDocumentId: body.orderLineId,
    sourceLineId: sourceId,
    valuationStatus: isKnown ? 'JOURNAL_BACKED' : 'UNKNOWN_COST',
    idempotencyKey: body.idempotencyKey ?? `recv:${body.orderLineId}:${qty}:${sourceId}`,
  });

  const costLayerId = randomUUID();
  if (isKnown && inventoryValue && currencyCode) {
    const unit = await client.query<{ unit_cost: string }>(
      `SELECT round(($1::numeric / $2::numeric), 4)::text AS unit_cost`,
      [inventoryValue, qty]
    );
    await client.query(
      `INSERT INTO biz.cost_layer (
         cost_layer_id, company_id, product_id, location_id, owner_kind,
         original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
         source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,'KNOWN',
         $8, now(), $9, $10, $10
       )`,
      [
        costLayerId,
        body.companyId,
        line.product_id,
        body.locationId,
        qty,
        unit.rows[0]!.unit_cost,
        currencyCode,
        moved.movementId,
        Date.now(),
        ctx.userId,
      ]
    );
  } else {
    await client.query(
      `INSERT INTO biz.cost_layer (
         cost_layer_id, company_id, product_id, location_id, owner_kind,
         original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
         source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
         $6, now(), $7, $8, $8
       )`,
      [
        costLayerId,
        body.companyId,
        line.product_id,
        body.locationId,
        qty,
        moved.movementId,
        Date.now(),
        ctx.userId,
      ]
    );
  }

  await client.query(
    `UPDATE biz.order_line SET received_qty = received_qty + $2::numeric, version = version + 1
     WHERE order_line_id = $1`,
    [body.orderLineId, qty]
  );
  await client.query(
    `UPDATE biz.commercial_order SET status='PARTIALLY_RECEIVED', updated_at=now(), updated_by_user_id=$2
     WHERE order_id=$1 AND status='OPEN'`,
    [line.order_id, ctx.userId]
  );

  let journalEntryId: string | null = null;
  let recognitionId: string | null = body.pendingRecognitionId ?? null;
  let postingTemplateId: string | null = null;
  if (body.pendingRecognitionId) {
    if (!isKnown || !inventoryValue || !currencyCode) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Clearing a pending receipt requires a known amount.',
        400,
        { reasonCode: 'IBR_RECEIPT_REQUIRES_KNOWN_COST' }
      );
    }
    const cleared = await receiveAgainstPendingRecognition(client, {
      companyId: body.companyId,
      momentId: line.moment_id,
      movementId: moved.movementId,
      recognitionId: body.pendingRecognitionId,
      productId: line.product_id,
      quantity: qty,
      amount: inventoryValue,
      currencyCode,
      businessEffectiveOn: effectiveOn,
      actorUserId: ctx.userId,
    });
    journalEntryId = cleared.journalEntryId;
    postingTemplateId = cleared.postingTemplateId;
  } else if (isKnown && inventoryValue && currencyCode) {
    const grni = await postGrniReceipt(client, {
      companyId: body.companyId,
      momentId: line.moment_id,
      movementId: moved.movementId,
      supplierPartyId: line.party_id,
      productId: line.product_id,
      uomId: line.uom_id,
      quantity: qty,
      amount: inventoryValue,
      currencyCode,
      businessEffectiveOn: effectiveOn,
      costLayerId,
      actorUserId: ctx.userId,
    });
    journalEntryId = grni.journalEntryId;
    recognitionId = grni.recognitionId;
    postingTemplateId = grni.postingTemplateId;
  }

  const snapshot = {
    movementId: moved.movementId,
    costLayerId,
    orderLineId: body.orderLineId,
    orderId: line.order_id,
    companyId: body.companyId,
    momentId: line.moment_id,
    productId: line.product_id,
    locationId: body.locationId,
    quantity: qty,
    costStatus: isKnown ? 'KNOWN' : 'UNKNOWN',
    amount: inventoryValue,
    currencyCode,
    journalEntryId,
    recognitionId,
    postingTemplateId,
    apJournal: postingTemplateId ?? ('NONE' as const),
    postsFinancial: Boolean(journalEntryId),
    postsInventory: true,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ReceiveGoods',
    companyId: body.companyId,
    momentId: line.moment_id,
    eventName: 'GoodsReceived',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECEIVE_GOODS',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'ReceiveGoods', ...snapshot, domainEventId };
}

async function issueOwnedStock(
  client: PoolClient,
  ctx: RequestContext,
  input: {
    commandId: 'DispatchGoods' | 'CompleteHandover';
    companyId: string;
    momentId: string;
    productId: string;
    locationId: string;
    uomId: string;
    quantity: string;
    orderLineId: string;
    orderId: string;
    reservationId?: string | null;
    unknownCostAcknowledged?: boolean;
    businessEffectiveOn: string;
    idempotencyKey?: string | null;
  }
): Promise<Record<string, unknown>> {
  if (input.reservationId) {
    const res = await client.query<{
      reservation_id: string;
      status: string;
      quantity: string;
      consumed_qty: string;
      released_qty: string;
      product_id: string;
      location_id: string;
    }>(
      `SELECT reservation_id, status, quantity::text, consumed_qty::text, released_qty::text,
              product_id, location_id
       FROM biz.stock_reservation WHERE reservation_id=$1 FOR UPDATE`,
      [input.reservationId]
    );
    const row = res.rows[0];
    if (!row || row.status !== 'ACTIVE') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reservation not active.', 400, {
        reasonCode: 'RESERVATION_NOT_ACTIVE',
      });
    }
    if (row.product_id !== input.productId || row.location_id !== input.locationId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reservation product/location mismatch.', 400, {
        reasonCode: 'RESERVATION_MISMATCH',
      });
    }
    const remaining =
      Number(row.quantity) - Number(row.consumed_qty) - Number(row.released_qty);
    if (Number(input.quantity) > remaining + 1e-9) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Issue exceeds reservation remaining.', 400, {
        reasonCode: 'RESERVATION_QTY_EXCEEDED',
      });
    }

    // Release reserved qty into available before physical issue so available invariant holds.
    const bal = await client.query<{ balance_id: string }>(
      `SELECT balance_id FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3
         AND owner_kind='COMPANY' AND owner_party_id IS NULL AND condition_code='USABLE'
         AND COALESCE(lot_code,'')=''
       FOR UPDATE`,
      [input.companyId, input.productId, input.locationId]
    );
    if (!bal.rows[0]) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Balance missing for reservation issue.', 400, {
        reasonCode: 'BALANCE_MISSING',
      });
    }
    await client.query(
      `UPDATE biz.inventory_balance
       SET reserved_qty = reserved_qty - $2::numeric,
           available_qty = available_qty + $2::numeric,
           version = version + 1,
           updated_at = now()
       WHERE balance_id = $1 AND reserved_qty >= $2::numeric`,
      [bal.rows[0].balance_id, input.quantity]
    );
    await client.query(
      `UPDATE biz.stock_reservation
       SET consumed_qty = consumed_qty + $2::numeric,
           status = CASE
             WHEN consumed_qty + $2::numeric + released_qty >= quantity THEN 'CONSUMED'
             ELSE status
           END,
           version = version + 1,
           updated_at = now(),
           updated_by_user_id = $3
       WHERE reservation_id = $1`,
      [input.reservationId, input.quantity, ctx.userId]
    );
  }

  const sourceId = randomUUID();
  const moved = await appendInventoryMovement(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    movementType: 'SALE_ISSUE',
    productId: input.productId,
    locationId: input.locationId,
    quantity: `-${input.quantity}`,
    uomId: input.uomId,
    businessEffectiveOn: input.businessEffectiveOn,
    actorUserId: ctx.userId,
    sourceDocumentType: 'CUSTOMER_ORDER_LINE',
    sourceDocumentId: input.orderLineId,
    sourceLineId: sourceId,
    valuationStatus: 'KNOWN_COST_PENDING',
    idempotencyKey: input.idempotencyKey ?? `issue:${input.commandId}:${input.orderLineId}:${sourceId}`,
  });

  const fifo = await consumeFifoLayers(client, {
    companyId: input.companyId,
    productId: input.productId,
    locationId: input.locationId,
    quantity: input.quantity,
    movementId: moved.movementId,
    actorUserId: ctx.userId,
    unknownCostAcknowledged: input.unknownCostAcknowledged === true,
  });

  let journalEntryId: string | null = null;
  let postingTemplateId: string | null = null;
  if (fifo.fullyCosted && fifo.totalCostBase && fifo.currencyCode) {
    await enableCompanyAccounts(client, {
      companyId: input.companyId,
      accountCodes: ['COGS', 'INVENTORY'],
      actorUserId: ctx.userId,
    });
    await assertJournalAccountEligible(client, input.companyId, 'COGS');
    await assertJournalAccountEligible(client, input.companyId, 'INVENTORY');
    const journal = await persistBalancedJournalEntry(client, {
      companyId: input.companyId,
      momentId: input.momentId,
      businessEffectiveOn: input.businessEffectiveOn,
      baseCurrencyCode: fifo.currencyCode,
      sourceCommandId: `${input.commandId}:${moved.movementId}`,
      sourceDocumentType: 'CUSTOMER_ORDER_LINE',
      sourceDocumentId: input.orderLineId,
      memo: `${JT_COGS_FIFO}`,
      lines: [
        { accountCode: 'COGS', debitBase: fifo.totalCostBase, creditBase: '0', lineMemo: 'COGS FIFO' },
        {
          accountCode: 'INVENTORY',
          debitBase: '0',
          creditBase: fifo.totalCostBase,
          lineMemo: 'Inventory relief',
        },
      ],
      actorUserId: ctx.userId,
      status: 'POSTED',
    });
    journalEntryId = journal.journalEntryId;
    postingTemplateId = JT_COGS_FIFO;
    await client.query(
      `UPDATE biz.inventory_movement SET valuation_status='JOURNAL_BACKED' WHERE movement_id=$1`,
      [moved.movementId]
    );
  } else if (fifo.hasUnknownCost) {
    await client.query(
      `UPDATE biz.inventory_movement SET valuation_status='UNKNOWN_COST' WHERE movement_id=$1`,
      [moved.movementId]
    );
  }

  const qtyField = input.commandId === 'CompleteHandover' ? 'delivered_qty' : 'dispatched_qty';
  await client.query(
    `UPDATE biz.order_line SET ${qtyField} = ${qtyField} + $2::numeric, version = version + 1
     WHERE order_line_id = $1`,
    [input.orderLineId, input.quantity]
  );
  await client.query(
    `UPDATE biz.commercial_order SET status='PARTIALLY_FULFILLED', updated_at=now(), updated_by_user_id=$2
     WHERE order_id=$1 AND status IN ('OPEN','PARTIALLY_INVOICED')`,
    [input.orderId, ctx.userId]
  );

  return {
    movementId: moved.movementId,
    orderLineId: input.orderLineId,
    orderId: input.orderId,
    companyId: input.companyId,
    momentId: input.momentId,
    quantity: input.quantity,
    reservationId: input.reservationId ?? null,
    fifoAllocations: fifo.allocations,
    totalCostBase: fifo.totalCostBase,
    currencyCode: fifo.currencyCode,
    fullyCosted: fifo.fullyCosted,
    journalEntryId,
    postingTemplateId,
    postsFinancial: Boolean(journalEntryId),
    postsInventory: true,
    revenuePosted: false,
  };
}

export async function dispatchGoodsCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    orderLineId: string;
    locationId: string;
    quantity: string | number;
    reservationId?: string | null;
    unknownCostAcknowledged?: boolean;
    businessEffectiveOn?: string | null;
    idempotencyKey?: string | null;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  const line = await loadOrderLine(client, body.companyId, body.orderLineId, 'CUSTOMER');
  authz(ctx, body.companyId, roleId, 'DispatchGoods', line.moment_id);

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  const remaining =
    Number(line.ordered_qty) - Number(line.dispatched_qty) - Number(line.cancelled_qty);
  if (Number(qty) > remaining + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Over-dispatch rejected.', 400, {
      reasonCode: 'OVER_DISPATCH_FORBIDDEN',
      remaining,
    });
  }

  const result = await issueOwnedStock(client, ctx, {
    commandId: 'DispatchGoods',
    companyId: body.companyId,
    momentId: line.moment_id,
    productId: line.product_id,
    locationId: body.locationId,
    uomId: line.uom_id,
    quantity: qty,
    orderLineId: body.orderLineId,
    orderId: line.order_id,
    reservationId: body.reservationId,
    unknownCostAcknowledged: body.unknownCostAcknowledged,
    businessEffectiveOn: body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10),
    idempotencyKey: body.idempotencyKey,
  });

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'DispatchGoods',
    companyId: body.companyId,
    momentId: line.moment_id,
    eventName: 'GoodsDispatched',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: String(result.movementId),
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: result,
    auditActionCode: 'BIZ_DISPATCH_GOODS',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: String(result.movementId),
    afterSnapshot: result,
  });
  return { commandId: 'DispatchGoods', ...result, domainEventId };
}

export async function completeHandoverCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    orderLineId: string;
    locationId: string;
    quantity: string | number;
    reservationId: string;
    unknownCostAcknowledged?: boolean;
    businessEffectiveOn?: string | null;
    idempotencyKey?: string | null;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  const line = await loadOrderLine(client, body.companyId, body.orderLineId, 'CUSTOMER');
  authz(ctx, body.companyId, roleId, 'CompleteHandover', line.moment_id);

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  const remaining =
    Number(line.ordered_qty) - Number(line.delivered_qty) - Number(line.cancelled_qty);
  if (Number(qty) > remaining + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Over-handover rejected.', 400, {
      reasonCode: 'OVER_HANDOVER_FORBIDDEN',
      remaining,
    });
  }

  const result = await issueOwnedStock(client, ctx, {
    commandId: 'CompleteHandover',
    companyId: body.companyId,
    momentId: line.moment_id,
    productId: line.product_id,
    locationId: body.locationId,
    uomId: line.uom_id,
    quantity: qty,
    orderLineId: body.orderLineId,
    orderId: line.order_id,
    reservationId: body.reservationId,
    unknownCostAcknowledged: body.unknownCostAcknowledged,
    businessEffectiveOn: body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10),
    idempotencyKey: body.idempotencyKey,
  });

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'CompleteHandover',
    companyId: body.companyId,
    momentId: line.moment_id,
    eventName: 'HandoverCompleted',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: String(result.movementId),
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: result,
    auditActionCode: 'BIZ_COMPLETE_HANDOVER',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: String(result.movementId),
    afterSnapshot: result,
  });
  return { commandId: 'CompleteHandover', ...result, domainEventId };
}
