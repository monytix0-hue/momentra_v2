/**
 * Business V4 inventory bridge — shared movement ledger for Trading, Distribution,
 * Retail, and Manufacturing. Canonical source remains business.operating_event.
 *
 * Callers: operating-service.recordOperatingEvent (after INSERT) and approval paths.
 * Schema: business.business_inventory_movement (V104). No duplicate stock ledger.
 * User: "Connect Trading and Distribution stock movements to the shared inventory tables."
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import {
  isLiveManufacturingRow,
  manufacturingMovementsFor,
  type ManufacturingEvent,
  type ManufacturingMovement,
} from './operating-manufacturing';
import { isTradingSubtype } from './operating-trading-contract';

export type InventoryMovementKind =
  | 'RECEIPT'
  | 'ISSUE'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'ADJUSTMENT'
  | 'RETURN';

export type PlannedInventoryMovement = {
  kind: InventoryMovementKind;
  quantity: string;
  unit: string | null;
  productId: string | null;
  locationId: string | null;
  note: string;
  ambiguous?: boolean;
  reason?: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asUuid(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return UUID_RE.test(value) ? value : null;
}

function qtyOf(raw: string | null | undefined): number {
  if (raw == null || raw === '') return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

export type InventoryParentContext = {
  eventType: string;
  quantity: string | null;
  contract?: Record<string, unknown> | null;
  lines?: Array<Record<string, unknown>>;
};

/** Trading / distribution: revenue on SALE, stock on DELIVERED fulfilment only. */
export function saleIssuesInventoryOnPost(momentSubtype?: string | null): boolean {
  if (isTradingSubtype(momentSubtype)) return false;
  if (String(momentSubtype ?? '').toUpperCase() === 'RESTAURANT_FOOD') return false;
  return true;
}

function fulfillmentIsDelivered(contract: Record<string, unknown>): boolean {
  const status = String(contract.shipmentStatus ?? 'IN_TRANSIT').toUpperCase();
  return status === 'DELIVERED';
}

function fulfillmentIncoming(contract: Record<string, unknown>, parentEventType?: string | null): boolean {
  const side = String(contract.orderSide ?? '').toUpperCase();
  if (side === 'PURCHASE') return true;
  if (side === 'SALES') return false;
  return String(parentEventType ?? '').toUpperCase() === 'PURCHASE';
}

function orderedQuantityFromParent(parent: InventoryParentContext): number {
  const lines = parent.lines ?? [];
  if (lines.length > 0) {
    return lines.reduce((total, line) => total + qtyOf(String(line.quantity ?? '')), 0);
  }
  return qtyOf(parent.quantity);
}

/** Match tradingStockPositions: do not receipt again what PURCHASE already received. */
function fulfillmentStockQuantity(
  deliveryQty: number,
  parent: InventoryParentContext | null | undefined,
  contract: Record<string, unknown>
): number {
  if (!(deliveryQty > 0)) return 0;
  if (!parent || !fulfillmentIncoming(contract, parent.eventType)) return deliveryQty;
  if (String(parent.eventType).toUpperCase() !== 'PURCHASE') return deliveryQty;
  const ordered = orderedQuantityFromParent(parent);
  const rs = String(parent.contract?.receiptState ?? '').toUpperCase();
  const receivedOnPurchase =
    rs === 'RECEIVED' ? ordered : rs === 'PART_RECEIVED' ? qtyOf(String(parent.contract?.quantityReceived ?? '')) : 0;
  return Math.min(deliveryQty, Math.max(0, ordered - receivedOnPurchase));
}

function payloadLines(payload?: Record<string, unknown> | null): Array<Record<string, unknown>> {
  const lines = payload?.lines;
  return Array.isArray(lines) ? lines.filter((line) => line && typeof line === 'object') as Array<Record<string, unknown>> : [];
}

function appendFulfillmentMovements(
  out: PlannedInventoryMovement[],
  args: {
    eventType: string;
    quantity: string | null;
    unit: string | null;
    productId: string | null;
    contract: Record<string, unknown>;
    payload?: Record<string, unknown> | null;
    parent?: InventoryParentContext | null;
  }
): void {
  const type = args.eventType.toUpperCase();
  if (type !== 'SHIPMENT' && type !== 'DELIVERY') return;
  if (!fulfillmentIsDelivered(args.contract)) return;
  const incoming = fulfillmentIncoming(args.contract, args.parent?.eventType ?? null);
  const kind: InventoryMovementKind = incoming ? 'RECEIPT' : 'ISSUE';
  const headerQty = qtyOf(args.quantity);
  const stockQty = fulfillmentStockQuantity(headerQty, args.parent, args.contract);
  const lines = payloadLines(args.payload);
  if (lines.length > 0) {
    if (incoming && !(stockQty > 0)) return;
    for (const line of lines) {
      const lineQty = qtyOf(String(line.quantity ?? ''));
      if (!(lineQty > 0)) continue;
      const lineProduct =
        asUuid(line.masterId) ?? asUuid(line.productId) ?? asUuid(line.itemMasterId);
      out.push({
        kind,
        quantity: lineQty.toFixed(4),
        unit: typeof line.unit === 'string' ? line.unit : args.unit,
        productId: lineProduct ?? args.productId,
        locationId: null,
        note: `${type} ${incoming ? 'receipt' : 'issue'}`,
      });
    }
    return;
  }
  if (!(stockQty > 0)) return;
  out.push({
    kind,
    quantity: stockQty.toFixed(4),
    unit: args.unit,
    productId: args.productId,
    locationId: null,
    note: `${type} ${incoming ? 'receipt' : 'issue'}`,
  });
}

async function movementExists(
  client: PoolClient,
  sourceEventId: string,
  kind: InventoryMovementKind,
  productId: string | null,
  note: string | null
): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM business.business_inventory_movement
     WHERE source_event_id = $1
       AND movement_kind = $2
       AND COALESCE(product_id::text, '') = COALESCE($3::text, '')
       AND COALESCE(note, '') = COALESCE($4, '')
     LIMIT 1`,
    [sourceEventId, kind, productId, note]
  );
  return (r.rowCount ?? 0) > 0;
}

export async function recordInventoryMovement(
  client: PoolClient,
  args: {
    companyId: string;
    momentId: string;
    sourceEventId: string;
    kind: InventoryMovementKind;
    quantity: string;
    unit?: string | null;
    productId?: string | null;
    locationId?: string | null;
    note?: string | null;
    occurredAt?: string | null;
  }
): Promise<{ inventoryMovementId: string } | null> {
  const q = Number(args.quantity);
  if (!Number.isFinite(q) || q === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Inventory quantity must be non-zero.', 400);
  }
  if (await movementExists(client, args.sourceEventId, args.kind, args.productId ?? null, args.note ?? null)) {
    return null;
  }
  const inserted = await client.query<{ inventory_movement_id: string }>(
    `INSERT INTO business.business_inventory_movement (
       company_id, moment_id, product_id, location_id, source_event_id,
       movement_kind, quantity, unit, note, occurred_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9, COALESCE($10::timestamptz, now())
     )
     RETURNING inventory_movement_id`,
    [
      args.companyId,
      args.momentId,
      args.productId ?? null,
      args.locationId ?? null,
      args.sourceEventId,
      args.kind,
      // ADJUSTMENT keeps its sign (a stock count can lower on-hand); every other kind is directional.
      args.kind === 'ADJUSTMENT' ? q.toFixed(4) : Math.abs(q).toFixed(4),
      args.unit ?? null,
      args.note ?? null,
      args.occurredAt ?? null,
    ]
  );
  return { inventoryMovementId: inserted.rows[0]!.inventory_movement_id };
}

/**
 * Derive inventory movements from a posted operating event.
 * Transfer posts paired TRANSFER_OUT + TRANSFER_IN (net zero).
 */
export async function syncInventoryFromOperatingEvent(
  client: PoolClient,
  args: {
    companyId: string;
    momentId: string;
    eventId: string;
    eventType: string;
    quantity: string | null;
    unit?: string | null;
    occurredAt?: string | null;
    payload?: Record<string, unknown> | null;
    /** When given, a PENDING / REJECTED row never moves stock (approval posts it later). */
    approvalStatus?: string | null;
    momentSubtype?: string | null;
    parentEventId?: string | null;
    parent?: InventoryParentContext | null;
  }
): Promise<void> {
  if (!inventoryMovesFor(args)) return;
  const contract =
    args.payload?.contract && typeof args.payload.contract === 'object'
      ? (args.payload.contract as Record<string, unknown>)
      : {};
  const productId =
    asUuid(args.payload?.masterId) ??
    asUuid((args.payload?.master as Record<string, unknown> | undefined)?.masterId) ??
    null;
  const master = args.payload?.master as Record<string, unknown> | undefined;
  const unit =
    args.unit ?? (typeof master?.unit === 'string' ? String(master.unit) : null);
  const qty = qtyOf(args.quantity);
  const type = args.eventType.toUpperCase();
  // Consumer P1: a finalized SERVICE charge issues exactly the server-stamped `consumableIssues`
  // (retail add-ons + SERVICE master recipe). Nothing else on a charge infers stock.
  if (type === 'SERVICE') {
    for (const mv of serviceIssueMovements(contract)) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: mv.kind,
        quantity: mv.quantity,
        unit: mv.unit,
        productId: mv.productId,
        note: mv.note,
        occurredAt: args.occurredAt,
      });
    }
    return;
  }

  if (type === 'STOCK') {
    const action = String(contract.stockAction ?? '').toUpperCase();
    if (action === 'TRANSFER') {
      if (!(qty > 0)) return;
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'TRANSFER_OUT',
        quantity: qty.toFixed(4),
        unit,
        productId,
        locationId: asUuid(contract.transferFromMasterId),
        note: 'Stock transfer out',
        occurredAt: args.occurredAt,
      });
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'TRANSFER_IN',
        quantity: qty.toFixed(4),
        unit,
        productId,
        locationId: asUuid(contract.transferToMasterId),
        note: 'Stock transfer in',
        occurredAt: args.occurredAt,
      });
      return;
    }
    if (action === 'ADD' && qty > 0) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'RECEIPT',
        quantity: qty.toFixed(4),
        unit,
        productId,
        note: 'Stock add',
        occurredAt: args.occurredAt,
      });
      return;
    }
    if (action === 'REDUCE' && qty > 0) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'ISSUE',
        quantity: qty.toFixed(4),
        unit,
        productId,
        note: 'Stock reduce',
        occurredAt: args.occurredAt,
      });
      return;
    }
    if (action === 'SET') {
      // A stock count posts the signed delta from the on-hand before it, never |X|.
      const declared = qtyOf(typeof contract.declaredQuantity === 'string' ? contract.declaredQuantity : args.quantity);
      let prior = priorOnHand(contract);
      if (prior == null && productId) prior = (await reconcileInventoryQuantity(client, args.momentId, productId)) ?? 0;
      const delta = setStockDelta(declared, prior ?? 0);
      if (delta !== 0) {
        await recordInventoryMovement(client, {
          companyId: args.companyId,
          momentId: args.momentId,
          sourceEventId: args.eventId,
          kind: 'ADJUSTMENT',
          quantity: delta.toFixed(4),
          unit,
          productId,
          note: `Stock set to ${declared.toFixed(4)}`,
          occurredAt: args.occurredAt,
        });
      }
    }
    return;
  }

  if (type === 'PURCHASE') {
    const receiptState = String(contract.receiptState ?? '').toUpperCase();
    const received = qtyOf(
      typeof contract.quantityReceived === 'string' ? contract.quantityReceived : args.quantity
    );
    if (receiptState === 'AWAITING' || !(received > 0)) return;
    await recordInventoryMovement(client, {
      companyId: args.companyId,
      momentId: args.momentId,
      sourceEventId: args.eventId,
      kind: 'RECEIPT',
      quantity: received.toFixed(4),
      unit,
      productId,
      note: 'Purchase receipt',
      occurredAt: args.occurredAt,
    });
    return;
  }

  if (type === 'PRODUCTION') {
    // QUICK output is recorded work only — never invents finished stock or revenue.
    const entryMode = String(contract.entryMode ?? 'QUICK').toUpperCase();
    if (entryMode !== 'ITEMIZED') return;
    const acceptedRaw =
      contract.acceptedQuantity != null && String(contract.acceptedQuantity) !== ''
        ? qtyOf(String(contract.acceptedQuantity))
        : qty;
    if (acceptedRaw > 0) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'RECEIPT',
        quantity: acceptedRaw.toFixed(4),
        unit,
        productId,
        note: 'Finished goods from production',
        occurredAt: args.occurredAt,
      });
    }
    const bom = Array.isArray(contract.bomLines) ? contract.bomLines : [];
    for (const line of bom) {
      if (!line || typeof line !== 'object') continue;
      const rec = line as Record<string, unknown>;
      const bq = qtyOf(typeof rec.quantity === 'string' || typeof rec.quantity === 'number' ? String(rec.quantity) : null);
      if (!(bq > 0)) continue;
      const materialId = asUuid(rec.masterId) ?? asUuid(rec.productId);
      const materialUnit = typeof rec.unit === 'string' ? rec.unit : unit;
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'ISSUE',
        quantity: bq.toFixed(4),
        unit: materialUnit,
        productId: materialId,
        note: `BOM consume ${String(rec.itemName ?? 'material')}`,
        occurredAt: args.occurredAt,
      });
    }
    return;
  }

  if (type === 'SALE') {
    if (saleIssuesInventoryOnPost(args.momentSubtype) && qty > 0) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: 'ISSUE',
        quantity: qty.toFixed(4),
        unit,
        productId,
        note: 'SALE issue',
        occurredAt: args.occurredAt,
      });
    }
    return;
  }

  if (type === 'SHIPMENT' || type === 'DELIVERY') {
    const parent =
      args.parent ??
      (args.parentEventId ? await loadInventoryParentContext(client, args.parentEventId) : null);
    const planned: PlannedInventoryMovement[] = [];
    appendFulfillmentMovements(planned, {
      eventType: type,
      quantity: args.quantity,
      unit,
      productId,
      contract,
      payload: args.payload,
      parent,
    });
    for (const mv of planned) {
      await recordInventoryMovement(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        sourceEventId: args.eventId,
        kind: mv.kind,
        quantity: mv.quantity,
        unit: mv.unit,
        productId: mv.productId,
        locationId: mv.locationId,
        note: mv.note,
        occurredAt: args.occurredAt,
      });
    }
    return;
  }

  if (type === 'RETURN') {
    const outcome = String(contract.goodsOutcome ?? '').toUpperCase();
    if (outcome !== 'TO_STOCK' || !(qty > 0)) return;
    await recordInventoryMovement(client, {
      companyId: args.companyId,
      momentId: args.momentId,
      sourceEventId: args.eventId,
      kind: 'RETURN',
      quantity: qty.toFixed(4),
      unit,
      productId,
      note: 'Return to stock',
      occurredAt: args.occurredAt,
    });
  }
}

/** Net quantity for a product on a moment. Null when no movements exist (not zero). */
export async function reconcileInventoryQuantity(
  client: PoolClient,
  momentId: string,
  productId: string | null
): Promise<number | null> {
  const exists = await client.query(
    `SELECT 1 FROM business.business_inventory_movement
     WHERE moment_id = $1 AND ($2::uuid IS NULL OR product_id = $2::uuid)
     LIMIT 1`,
    [momentId, productId]
  );
  if ((exists.rowCount ?? 0) === 0) return null;

  const r = await client.query<{ net: string }>(
    `SELECT COALESCE(SUM(
       CASE movement_kind
         WHEN 'RECEIPT' THEN quantity
         WHEN 'TRANSFER_IN' THEN quantity
         WHEN 'RETURN' THEN quantity
         WHEN 'ADJUSTMENT' THEN quantity
         WHEN 'ISSUE' THEN -quantity
         WHEN 'TRANSFER_OUT' THEN -quantity
         ELSE 0
       END
     ), 0)::text AS net
     FROM business.business_inventory_movement
     WHERE moment_id = $1
       AND ($2::uuid IS NULL OR product_id = $2::uuid)`,
    [momentId, productId]
  );
  return Number(r.rows[0]?.net ?? 0);
}


/**
 * Consumer P1 SERVICE stock issues from `contract.consumableIssues` (one ISSUE per item; the note
 * carries the item so two lines never collapse in `movementExists`). Reversed on void / reject.
 */
export function serviceIssueMovements(contract: Record<string, unknown>): PlannedInventoryMovement[] {
  const issues = Array.isArray(contract.consumableIssues) ? contract.consumableIssues : [];
  const out: PlannedInventoryMovement[] = [];
  for (const raw of issues) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const q = qtyOf(rec.quantity == null ? null : String(rec.quantity));
    if (!(q > 0)) continue;
    const name = String(rec.itemName ?? 'item');
    out.push({
      kind: 'ISSUE',
      quantity: q.toFixed(4),
      unit: typeof rec.unit === 'string' ? rec.unit : null,
      productId: asUuid(rec.itemMasterId),
      locationId: null,
      note: `${rec.source === 'RETAIL' ? 'Retail add-on' : 'Service consumable'} · ${name}`,
    });
  }
  return out;
}

/**
 * Whether a row may move stock now: pending / rejected rows wait for approval, and a voided
 * (`activityStatus: CANCELLED`) row or its zero correction never re-posts stock.
 */
export function inventoryMovesFor(args: {
  approvalStatus?: string | null;
  payload?: Record<string, unknown> | null;
}): boolean {
  const approval = String(args.approvalStatus ?? '').toUpperCase();
  if (approval === 'PENDING' || approval === 'REJECTED') return false;
  if (String(args.payload?.activityStatus ?? '').toUpperCase() === 'CANCELLED') return false;
  return true;
}

/** Server-owned on-hand before a SET count (`contract.priorQuantity`), or null when unknown. */
function priorOnHand(contract: Record<string, unknown>): number | null {
  const raw = contract.priorQuantity;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** Signed delta a stock count posts: declared − prior (rounded to 4 dp, -0 → 0). */
export function setStockDelta(declared: number, prior: number): number {
  const delta = Number((declared - prior).toFixed(4));
  return delta === 0 ? 0 : delta;
}

/** Pure planner shared by live writes and historical backfill dry-runs. */
async function loadInventoryParentContext(
  client: PoolClient,
  parentEventId: string
): Promise<InventoryParentContext | null> {
  const r = await client.query<{
    event_type: string;
    quantity: string | null;
    payload: Record<string, unknown> | null;
  }>(
    `SELECT event_type, quantity::text, payload
     FROM business.operating_event
     WHERE operating_event_id = $1
     LIMIT 1`,
    [parentEventId]
  );
  const row = r.rows[0];
  if (!row) return null;
  const payload = row.payload ?? {};
  const contract =
    payload.contract && typeof payload.contract === 'object'
      ? (payload.contract as Record<string, unknown>)
      : {};
  const lines = payloadLines(payload);
  return {
    eventType: row.event_type,
    quantity: row.quantity,
    contract,
    lines: lines.length > 0 ? lines : undefined,
  };
}

export function planInventoryMovements(args: {
  eventId: string;
  eventType: string;
  quantity: string | null;
  unit?: string | null;
  payload?: Record<string, unknown> | null;
  title?: string | null;
  momentSubtype?: string | null;
  parent?: InventoryParentContext | null;
}): PlannedInventoryMovement[] {
  const contract =
    args.payload?.contract && typeof args.payload.contract === 'object'
      ? (args.payload.contract as Record<string, unknown>)
      : {};
  const productId =
    asUuid(args.payload?.masterId) ??
    asUuid((args.payload?.master as Record<string, unknown> | undefined)?.masterId) ??
    null;
  const master = args.payload?.master as Record<string, unknown> | undefined;
  const unit =
    args.unit ?? (typeof master?.unit === 'string' ? String(master.unit) : null);
  const qty = qtyOf(args.quantity);
  const type = args.eventType.toUpperCase();
  const out: PlannedInventoryMovement[] = [];

  if (type === 'SERVICE') return serviceIssueMovements(contract);

  if (type === 'STOCK') {
    const action = String(contract.stockAction ?? '').toUpperCase();
    if (action === 'TRANSFER') {
      if (!(qty > 0)) return [{ kind: 'ADJUSTMENT', quantity: '0', unit, productId, locationId: null, note: '', ambiguous: true, reason: 'transfer_missing_qty' }];
      out.push({
        kind: 'TRANSFER_OUT',
        quantity: qty.toFixed(4),
        unit,
        productId,
        locationId: asUuid(contract.transferFromMasterId),
        note: 'Stock transfer out',
      });
      out.push({
        kind: 'TRANSFER_IN',
        quantity: qty.toFixed(4),
        unit,
        productId,
        locationId: asUuid(contract.transferToMasterId),
        note: 'Stock transfer in',
      });
      return out;
    }
    if (action === 'ADD' && qty > 0) {
      out.push({ kind: 'RECEIPT', quantity: qty.toFixed(4), unit, productId, locationId: null, note: 'Stock add' });
      return out;
    }
    if (action === 'REDUCE' && qty > 0) {
      out.push({ kind: 'ISSUE', quantity: qty.toFixed(4), unit, productId, locationId: null, note: 'Stock reduce' });
      return out;
    }
    if (action === 'SET') {
      const declared = qtyOf(typeof contract.declaredQuantity === 'string' ? contract.declaredQuantity : args.quantity);
      const prior = priorOnHand(contract);
      const delta = prior == null ? Math.abs(declared) : setStockDelta(declared, prior);
      if (delta === 0) return [];
      out.push({
        kind: 'ADJUSTMENT',
        quantity: delta.toFixed(4),
        unit,
        productId,
        locationId: null,
        note: `Stock set to ${declared.toFixed(4)}`,
        ...(prior == null ? { ambiguous: true, reason: 'set_without_prior_quantity' } : {}),
      });
      return out;
    }
    return [];
  }

  if (type === 'PURCHASE') {
    const receiptState = String(contract.receiptState ?? '').toUpperCase();
    const received = qtyOf(
      typeof contract.quantityReceived === 'string' ? contract.quantityReceived : args.quantity
    );
    if (receiptState === 'AWAITING' || !(received > 0)) return [];
    out.push({ kind: 'RECEIPT', quantity: received.toFixed(4), unit, productId, locationId: null, note: 'Purchase receipt' });
    return out;
  }

  if (type === 'PRODUCTION') {
    const entryMode = String(contract.entryMode ?? 'QUICK').toUpperCase();
    if (entryMode !== 'ITEMIZED') return [];
    const acceptedRaw =
      contract.acceptedQuantity != null && String(contract.acceptedQuantity) !== ''
        ? qtyOf(String(contract.acceptedQuantity))
        : qty;
    if (acceptedRaw > 0) {
      out.push({
        kind: 'RECEIPT',
        quantity: acceptedRaw.toFixed(4),
        unit,
        productId,
        locationId: null,
        note: 'Finished goods from production',
      });
    }
    const bom = Array.isArray(contract.bomLines) ? contract.bomLines : [];
    for (const line of bom) {
      if (!line || typeof line !== 'object') continue;
      const rec = line as Record<string, unknown>;
      const bq = qtyOf(typeof rec.quantity === 'string' || typeof rec.quantity === 'number' ? String(rec.quantity) : null);
      if (!(bq > 0)) continue;
      out.push({
        kind: 'ISSUE',
        quantity: bq.toFixed(4),
        unit: typeof rec.unit === 'string' ? rec.unit : unit,
        productId: asUuid(rec.masterId) ?? asUuid(rec.productId),
        locationId: null,
        note: `BOM consume ${String(rec.itemName ?? 'material')}`,
      });
    }
    return out;
  }

  if (type === 'SALE') {
    if (saleIssuesInventoryOnPost(args.momentSubtype) && qty > 0) {
      out.push({ kind: 'ISSUE', quantity: qty.toFixed(4), unit, productId, locationId: null, note: 'SALE issue' });
    }
    return out;
  }

  if (type === 'SHIPMENT' || type === 'DELIVERY') {
    appendFulfillmentMovements(out, {
      eventType: type,
      quantity: args.quantity,
      unit,
      productId,
      contract,
      payload: args.payload,
      parent: args.parent,
    });
    return out;
  }

  if (type === 'RETURN') {
    const outcome = String(contract.goodsOutcome ?? '').toUpperCase();
    if (outcome !== 'TO_STOCK' || !(qty > 0)) return [];
    out.push({ kind: 'RETURN', quantity: qty.toFixed(4), unit, productId, locationId: null, note: 'Return to stock' });
    return out;
  }

  return [];
}


/**
 * Movement rows the bridge stores for one Manufacturing movement. The note carries the item so
 * two lines of one event never collapse in `movementExists`.
 */
export function manufacturingMovementRows(
  movements: ManufacturingMovement[]
): Array<{ kind: InventoryMovementKind; quantity: string; unit: string | null; productId: string | null; locationId: string | null; note: string }> {
  const seen = new Map<string, number>();
  return movements.map((mv) => {
    const base = `${mv.note} · ${mv.item}`;
    const count = (seen.get(`${mv.kind}:${base}`) ?? 0) + 1;
    seen.set(`${mv.kind}:${base}`, count);
    return {
      kind: mv.kind,
      quantity: (mv.kind === 'ADJUSTMENT' ? mv.quantity : Math.abs(mv.quantity)).toFixed(4),
      unit: mv.unit,
      productId: asUuid(mv.masterId),
      locationId: asUuid(mv.locationId),
      note: count > 1 ? `${base} #${count}` : base,
    };
  });
}

/**
 * Manufacturing inventory sync: posts exactly the movements `manufacturingStock()` replays for
 * this event (`manufacturingMovementsFor`). Pending, rejected, voided, superseded, and reversal
 * rows post nothing. `history` must be the moment's full event history (not a 200-row page).
 */
export async function syncManufacturingInventory(
  client: PoolClient,
  args: { companyId: string; momentId: string; eventId: string; history: ManufacturingEvent[] }
): Promise<number> {
  const row = args.history.find((event) => event.operatingEventId === args.eventId);
  if (!row || !isLiveManufacturingRow(row)) return 0;
  const rows = manufacturingMovementRows(manufacturingMovementsFor(row, args.history));
  let posted = 0;
  for (const mv of rows) {
    if (!(Math.abs(Number(mv.quantity)) > 0)) continue;
    const done = await recordInventoryMovement(client, {
      companyId: args.companyId,
      momentId: args.momentId,
      sourceEventId: args.eventId,
      kind: mv.kind,
      quantity: mv.quantity,
      unit: mv.unit,
      productId: mv.productId,
      locationId: mv.locationId,
      note: mv.note,
      occurredAt: row.occurredAt,
    });
    if (done) posted += 1;
  }
  return posted;
}

const REVERSE_KIND: Record<string, InventoryMovementKind> = {
  RECEIPT: 'ISSUE',
  ISSUE: 'RECEIPT',
  TRANSFER_IN: 'TRANSFER_OUT',
  TRANSFER_OUT: 'TRANSFER_IN',
  RETURN: 'ISSUE',
  ADJUSTMENT: 'ADJUSTMENT',
};

/** Opposite of one stored movement: ADJUSTMENT negates its signed quantity; others flip direction. */
export function reversedMovement(row: { movement_kind: string; quantity: string }): { kind: InventoryMovementKind; quantity: string } {
  const kind = REVERSE_KIND[row.movement_kind] ?? 'ADJUSTMENT';
  const q = Number(row.quantity);
  if (kind === 'ADJUSTMENT') {
    // A reversed RETURN/unknown kind falls back to a signed adjustment of the opposite sign.
    const signed = row.movement_kind === 'ADJUSTMENT' ? -q : -Math.abs(q);
    return { kind, quantity: signed.toFixed(4) };
  }
  return { kind, quantity: Math.abs(q).toFixed(4) };
}

/**
 * Reverse every movement a source event posted (e.g. a Manufacturing event rejected after its
 * movements were stored by an older build). Idempotent: reversal notes are unique per movement.
 */
export async function reverseInventoryForSource(
  client: PoolClient,
  args: { companyId: string; momentId: string; sourceEventId: string; reason: string }
): Promise<number> {
  const rows = await client.query<{
    movement_kind: string;
    quantity: string;
    unit: string | null;
    product_id: string | null;
    location_id: string | null;
    note: string | null;
  }>(
    `SELECT movement_kind, quantity::text, unit, product_id, location_id, note
     FROM business.business_inventory_movement
     WHERE source_event_id = $1 AND COALESCE(note, '') NOT LIKE $2
     ORDER BY created_at`,
    [args.sourceEventId, `${args.reason}:%`]
  );
  let n = 0;
  for (const row of rows.rows) {
    const opposite = reversedMovement(row);
    const done = await recordInventoryMovement(client, {
      companyId: args.companyId,
      momentId: args.momentId,
      sourceEventId: args.sourceEventId,
      kind: opposite.kind,
      quantity: opposite.quantity,
      unit: row.unit,
      productId: row.product_id,
      locationId: row.location_id,
      note: `${args.reason}: ${row.movement_kind}${row.note ? ` ${row.note}` : ''}`,
    });
    if (done) n += 1;
  }
  return n;
}
