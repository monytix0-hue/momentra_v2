/**
 * AMD-INV-001 / WP-P4.8 — ReturnGoods + AdjustStock.
 * Quantity/ownership integrity only. Financial write-off mapping blocked
 * (DEC-INV / unresolved: no invented shrinkage/impairment accounts).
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

export const P48_RETURN_ADJUST_COMMANDS = ['ReturnGoods', 'AdjustStock'] as const;

function authz(
  ctx: RequestContext,
  companyId: string,
  roleId: string,
  action: string,
  momentId: string | undefined,
  perms: readonly string[]
) {
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: perms,
    resource: {
      companyId,
      momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });
}

export async function returnGoodsCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    momentId: string;
    sourceMovementId: string;
    quantity: string | number;
    conditionCode?: 'USABLE' | 'DAMAGED' | 'REJECTED';
    locationId?: string;
    unknownCostAcknowledged?: boolean;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'ReturnGoods', body.momentId, ['PERM-INV-MOVE']);

  const src = await client.query<{
    movement_id: string;
    company_id: string;
    moment_id: string;
    movement_type: string;
    product_id: string;
    location_id: string;
    quantity: string;
    uom_id: string;
    owner_kind: string;
  }>(
    `SELECT movement_id, company_id, moment_id, movement_type, product_id, location_id,
            quantity::text, uom_id, owner_kind
     FROM biz.inventory_movement WHERE movement_id=$1`,
    [body.sourceMovementId]
  );
  const move = src.rows[0];
  if (!move || move.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Source movement not found.', 404, {
      reasonCode: 'SOURCE_MOVEMENT_NOT_FOUND',
    });
  }

  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  const absSource = Math.abs(Number(move.quantity));
  const already = await client.query<{ n: string }>(
    `SELECT COALESCE(SUM(ABS(quantity)),0)::text AS n
     FROM biz.inventory_movement
     WHERE company_id=$1 AND source_document_type='INVENTORY_RETURN'
       AND source_document_id=$2`,
    [body.companyId, body.sourceMovementId]
  );
  const remaining = absSource - Number(already.rows[0]?.n ?? '0');
  if (Number(qty) <= 0 || Number(qty) > remaining + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Return quantity exceeds eligible original.', 400, {
      reasonCode: 'OVER_RETURN_FORBIDDEN',
      remaining,
    });
  }

  const condition = body.conditionCode ?? 'USABLE';
  const locationId = body.locationId ?? move.location_id;
  const effectiveOn = new Date().toISOString().slice(0, 10);

  if (move.movement_type === 'SALE_ISSUE' || move.movement_type === 'TRANSFER_OUT') {
    // Customer / inbound return — one RETURN_IN + layer per original consumption take.
    const cons = await client.query<{
      quantity: string;
      unit_cost_base: string | null;
      currency_code: string | null;
      cost_status: string;
    }>(
      `SELECT cc.quantity::text, cl.unit_cost_base::text, cl.currency_code, cl.cost_status
       FROM biz.cost_consumption cc
       JOIN biz.cost_layer cl ON cl.cost_layer_id = cc.cost_layer_id
       WHERE cc.movement_id=$1
       ORDER BY cc.created_at ASC, cc.cost_consumption_id ASC`,
      [body.sourceMovementId]
    );

    let need = Number(qty);
    let fifoSeq = Date.now();
    const movementIds: string[] = [];
    for (const c of cons.rows) {
      if (need <= 0) break;
      const take = Math.min(need, Number(c.quantity));
      if (take <= 0) continue;
      const restored = await appendInventoryMovement(client, {
        companyId: body.companyId,
        momentId: body.momentId,
        movementType: 'RETURN_IN',
        productId: move.product_id,
        locationId,
        quantity: String(take),
        uomId: move.uom_id,
        conditionCode: condition,
        businessEffectiveOn: effectiveOn,
        actorUserId: ctx.userId,
        sourceDocumentType: 'INVENTORY_RETURN',
        sourceDocumentId: body.sourceMovementId,
        sourceLineId: randomUUID(),
        valuationStatus: c.cost_status === 'KNOWN' ? 'KNOWN_COST_PENDING' : 'UNKNOWN_COST',
        idempotencyKey: `ret-in:${body.sourceMovementId}:${fifoSeq}:${take}`,
      });
      movementIds.push(restored.movementId);
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq,
           created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,$8,
           $9, now(), $10, $11, $11
         )`,
        [
          randomUUID(),
          body.companyId,
          move.product_id,
          locationId,
          String(take),
          c.cost_status === 'KNOWN' ? c.unit_cost_base : null,
          c.cost_status === 'KNOWN' ? c.currency_code : null,
          c.cost_status === 'KNOWN' ? 'KNOWN' : 'UNKNOWN_COST',
          restored.movementId,
          fifoSeq++,
          ctx.userId,
        ]
      );
      need -= take;
    }

    if (need > 1e-9) {
      const restored = await appendInventoryMovement(client, {
        companyId: body.companyId,
        momentId: body.momentId,
        movementType: 'RETURN_IN',
        productId: move.product_id,
        locationId,
        quantity: String(need),
        uomId: move.uom_id,
        conditionCode: condition,
        businessEffectiveOn: effectiveOn,
        actorUserId: ctx.userId,
        sourceDocumentType: 'INVENTORY_RETURN',
        sourceDocumentId: body.sourceMovementId,
        sourceLineId: randomUUID(),
        valuationStatus: 'UNKNOWN_COST',
        idempotencyKey: `ret-in-unk:${body.sourceMovementId}:${need}:${randomUUID()}`,
      });
      movementIds.push(restored.movementId);
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq,
           created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
           $6, now(), $7, $8, $8
         )`,
        [
          randomUUID(),
          body.companyId,
          move.product_id,
          locationId,
          String(need),
          restored.movementId,
          fifoSeq++,
          ctx.userId,
        ]
      );
    }

    const primaryId = movementIds[0];
    if (!primaryId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Return produced no movements.', 400, {
        reasonCode: 'RETURN_EMPTY',
      });
    }
    const snapshot = {
      movementId: primaryId,
      movementIds,
      sourceMovementId: body.sourceMovementId,
      quantity: qty,
      conditionCode: condition,
      returnKind: 'INBOUND',
      postsFinancial: false,
      commercialCredit: false,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'ReturnGoods',
      companyId: body.companyId,
      momentId: body.momentId,
      eventName: 'GoodsReturned',
      domainCode: DOMAIN,
      aggregateType: 'INVENTORY_MOVEMENT',
      aggregateId: primaryId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RETURN_GOODS',
      auditResourceType: 'INVENTORY_MOVEMENT',
      auditResourceId: primaryId,
      afterSnapshot: snapshot,
    });
    return { commandId: 'ReturnGoods', ...snapshot, domainEventId };
  }

  if (move.movement_type === 'PURCHASE_RECEIPT' || move.movement_type === 'OPENING' || move.movement_type === 'TRANSFER_IN') {
    // Supplier / outbound return — must have stock available; preserve original acquisition evidence via FIFO.
    const out = await appendInventoryMovement(client, {
      companyId: body.companyId,
      momentId: body.momentId,
      movementType: 'RETURN_OUT',
      productId: move.product_id,
      locationId,
      quantity: `-${qty}`,
      uomId: move.uom_id,
      conditionCode: condition,
      businessEffectiveOn: effectiveOn,
      actorUserId: ctx.userId,
      sourceDocumentType: 'INVENTORY_RETURN',
      sourceDocumentId: body.sourceMovementId,
      sourceLineId: randomUUID(),
      valuationStatus: 'KNOWN_COST_PENDING',
      idempotencyKey: `ret-out:${body.sourceMovementId}:${qty}:${randomUUID()}`,
    });
    await consumeFifoLayers(client, {
      companyId: body.companyId,
      productId: move.product_id,
      locationId,
      quantity: qty,
      movementId: out.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: body.unknownCostAcknowledged === true,
    });
    const snapshot = {
      movementId: out.movementId,
      sourceMovementId: body.sourceMovementId,
      quantity: qty,
      conditionCode: condition,
      returnKind: 'OUTBOUND',
      postsFinancial: false,
      artificialCogs: false,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'ReturnGoods',
      companyId: body.companyId,
      momentId: body.momentId,
      eventName: 'GoodsReturned',
      domainCode: DOMAIN,
      aggregateType: 'INVENTORY_MOVEMENT',
      aggregateId: out.movementId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RETURN_GOODS',
      auditResourceType: 'INVENTORY_MOVEMENT',
      auditResourceId: out.movementId,
      afterSnapshot: snapshot,
    });
    return { commandId: 'ReturnGoods', ...snapshot, domainEventId };
  }

  throw new AppError(ErrorCode.VALIDATION_FAILED, 'Source movement type not returnable.', 400, {
    reasonCode: 'SOURCE_NOT_RETURNABLE',
    movementType: move.movement_type,
  });
}

export async function adjustStockCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    momentId: string;
    productId: string;
    locationId: string;
    quantityDelta: string | number;
    uomId: string;
    reasonCode: string;
    conditionCode?: 'USABLE' | 'DAMAGED' | 'REJECTED';
    unknownCostAcknowledged?: boolean;
    postFinancialWriteOff?: boolean;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'AdjustStock', body.momentId, ['PERM-INV-CORRECT']);

  if (!body.reasonCode || !String(body.reasonCode).trim()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'AdjustStock requires explicit reason.', 400, {
      reasonCode: 'ADJUST_REASON_REQUIRED',
    });
  }
  if (body.postFinancialWriteOff === true) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Financial AdjustStock write-off mapping is not authorized.',
      400,
      { reasonCode: 'BLOCKED_NO_WRITEOFF_ACCOUNT_MAPPING', decisionRequired: 'DEC-INV-ADJUST-WRITEOFF-01' }
    );
  }

  const rawDelta = String(body.quantityDelta).trim();
  const negative = rawDelta.startsWith('-');
  const absRaw = negative ? rawDelta.slice(1) : rawDelta;
  const absQty = parseQuantityDecimal(absRaw, { field: 'quantityDelta' });
  const delta = negative ? `-${absQty}` : absQty;
  if (Number(delta) === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Adjustment quantity cannot be zero.', 400, {
      reasonCode: 'ZERO_ADJUSTMENT',
    });
  }

  const condition = body.conditionCode ?? 'USABLE';
  const effectiveOn = new Date().toISOString().slice(0, 10);
  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'ADJUSTMENT',
    productId: body.productId,
    locationId: body.locationId,
    quantity: delta,
    uomId: body.uomId,
    conditionCode: condition,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    sourceDocumentType: 'STOCK_ADJUSTMENT',
    sourceDocumentId: randomUUID(),
    sourceLineId: randomUUID(),
    valuationStatus: Number(delta) > 0 ? 'UNKNOWN_COST' : 'KNOWN_COST_PENDING',
    idempotencyKey: `adj:${body.productId}:${body.locationId}:${delta}:${body.reasonCode}:${randomUUID()}`,
  });

  if (Number(delta) < 0) {
    await consumeFifoLayers(client, {
      companyId: body.companyId,
      productId: body.productId,
      locationId: body.locationId,
      quantity: String(Math.abs(Number(delta))),
      movementId: moved.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: body.unknownCostAcknowledged === true,
    });
  } else {
    // Positive quantity evidence without inventing zero/known cost.
    await client.query(
      `INSERT INTO biz.cost_layer (
         cost_layer_id, company_id, product_id, location_id, owner_kind,
         original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
         source_movement_id, received_at, fifo_seq,
         created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
         $6, now(), $7, $8, $8
       )`,
      [
        randomUUID(),
        body.companyId,
        body.productId,
        body.locationId,
        delta,
        moved.movementId,
        Date.now(),
        ctx.userId,
      ]
    );
  }

  const snapshot = {
    movementId: moved.movementId,
    quantityDelta: delta,
    reasonCode: body.reasonCode,
    conditionCode: condition,
    postsFinancial: false,
    financialWriteOffBlocked: true,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'AdjustStock',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'StockAdjusted',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_ADJUST_STOCK',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'AdjustStock', ...snapshot, domainEventId };
}
