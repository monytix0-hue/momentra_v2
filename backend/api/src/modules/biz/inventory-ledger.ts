/**
 * AMD-INV-001 / WP-P4.2 — Inventory movement append + balance projection.
 * Single stock authority: balance is transactionally maintained from movements.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

export const INVENTORY_MOVEMENT_TYPES = [
  'OPENING',
  'PURCHASE_RECEIPT',
  'SALE_ISSUE',
  'PRODUCTION_CONSUME',
  'PRODUCTION_OUTPUT',
  'PACK_CONVERSION_OUT',
  'PACK_CONVERSION_IN',
  'REWORK',
  'RETURN_IN',
  'RETURN_OUT',
  'ADJUSTMENT',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'IN_TRANSIT',
  'CUSTODY_DISPATCH',
  'CUSTODY_RECEIPT',
  'CORRECTION',
  'UNUSED_RETURN',
] as const;

export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number];

export type StockCondition = 'USABLE' | 'DAMAGED' | 'REJECTED';
export type OwnerKind = 'COMPANY' | 'CUSTOMER' | 'SUPPLIER' | 'OTHER';
export type ValuationStatus = 'QUANTITY_ONLY' | 'UNKNOWN_COST' | 'KNOWN_COST_PENDING' | 'JOURNAL_BACKED';

export interface AppendInventoryMovementInput {
  companyId: string;
  momentId: string;
  movementType: InventoryMovementType;
  productId: string;
  locationId: string;
  quantity: string; // signed: +receipt -issue
  uomId: string;
  businessEffectiveOn: string;
  actorUserId: string;
  ownerKind?: OwnerKind;
  ownerPartyId?: string | null;
  custodianKind?: OwnerKind;
  custodianPartyId?: string | null;
  conditionCode?: StockCondition;
  lotCode?: string | null;
  sourceDocumentType?: string | null;
  sourceDocumentId?: string | null;
  sourceLineId?: string | null;
  valuationStatus?: ValuationStatus;
  idempotencyKey?: string | null;
  conversionSnapshotJson?: Record<string, unknown> | null;
  correctionOfMovementId?: string | null;
}

function compareQty(a: string, b: string): number {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 6);
  const toInt = (v: string) => {
    const neg = v.startsWith('-');
    const raw = neg ? v.slice(1) : v;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const d = toInt(a) - toInt(b);
  return d === 0n ? 0 : d > 0n ? 1 : -1;
}

function addQty(a: string, b: string): string {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 6);
  const toInt = (v: string) => {
    const neg = v.startsWith('-');
    const raw = neg ? v.slice(1) : v;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const sum = toInt(a) + toInt(b);
  const neg = sum < 0n;
  const abs = neg ? -sum : sum;
  const s = abs.toString().padStart(scale + 1, '0');
  const out = `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg ? `-${out}` : out;
}

async function lockBalanceRow(
  client: PoolClient,
  input: {
    companyId: string;
    productId: string;
    locationId: string;
    ownerKind: OwnerKind;
    ownerPartyId: string | null;
    conditionCode: StockCondition;
    lotCode: string | null;
  }
): Promise<{
  balanceId: string;
  onHand: string;
  reserved: string;
  held: string;
  inTransit: string;
  available: string;
  version: number;
} | null> {
  const r = await client.query<{
    balance_id: string;
    on_hand_qty: string;
    reserved_qty: string;
    held_qty: string;
    in_transit_qty: string;
    available_qty: string;
    version: string;
  }>(
    `SELECT balance_id, on_hand_qty::text, reserved_qty::text, held_qty::text,
            in_transit_qty::text, available_qty::text, version::text
     FROM biz.inventory_balance
     WHERE company_id = $1
       AND product_id = $2
       AND location_id = $3
       AND owner_kind = $4
       AND COALESCE(owner_party_id, '00000000-0000-0000-0000-000000000000'::uuid)
           = COALESCE($5::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
       AND condition_code = $6
       AND COALESCE(lot_code, '') = COALESCE($7, '')
     FOR UPDATE`,
    [
      input.companyId,
      input.productId,
      input.locationId,
      input.ownerKind,
      input.ownerPartyId,
      input.conditionCode,
      input.lotCode,
    ]
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    balanceId: row.balance_id,
    onHand: row.on_hand_qty,
    reserved: row.reserved_qty,
    held: row.held_qty,
    inTransit: row.in_transit_qty,
    available: row.available_qty,
    version: Number(row.version),
  };
}

/**
 * Append immutable movement and update balance projection atomically.
 * Deterministic lock key: company/product/location/owner/condition/lot.
 */
export async function appendInventoryMovement(
  client: PoolClient,
  input: AppendInventoryMovementInput
): Promise<{ movementId: string; balanceId: string; onHandQty: string; availableQty: string }> {
  if (!INVENTORY_MOVEMENT_TYPES.includes(input.movementType)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid inventory movement type.', 400, {
      reasonCode: 'INVALID_MOVEMENT_TYPE',
    });
  }
  if (compareQty(input.quantity, '0') === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Movement quantity cannot be zero.', 400, {
      reasonCode: 'ZERO_MOVEMENT_QUANTITY',
    });
  }

  if (input.idempotencyKey) {
    const prior = await client.query<{ movement_id: string }>(
      `SELECT movement_id FROM biz.inventory_movement
       WHERE company_id = $1 AND idempotency_key = $2`,
      [input.companyId, input.idempotencyKey]
    );
    if (prior.rows[0]) {
      const bal = await lockBalanceRow(client, {
        companyId: input.companyId,
        productId: input.productId,
        locationId: input.locationId,
        ownerKind: input.ownerKind ?? 'COMPANY',
        ownerPartyId: input.ownerPartyId ?? null,
        conditionCode: input.conditionCode ?? 'USABLE',
        lotCode: input.lotCode ?? null,
      });
      return {
        movementId: prior.rows[0].movement_id,
        balanceId: bal?.balanceId ?? '',
        onHandQty: bal?.onHand ?? '0',
        availableQty: bal?.available ?? '0',
      };
    }
  }

  const ownerKind = input.ownerKind ?? 'COMPANY';
  const ownerPartyId = input.ownerPartyId ?? null;
  const conditionCode = input.conditionCode ?? 'USABLE';
  const lotCode = input.lotCode ?? null;

  // Lock order: balance key first, then insert movement.
  let bal = await lockBalanceRow(client, {
    companyId: input.companyId,
    productId: input.productId,
    locationId: input.locationId,
    ownerKind,
    ownerPartyId,
    conditionCode,
    lotCode,
  });

  if (!bal) {
    const balanceId = randomUUID();
    await client.query(
      `INSERT INTO biz.inventory_balance (
         balance_id, company_id, moment_id, product_id, location_id,
         owner_kind, owner_party_id, condition_code, lot_code,
         on_hand_qty, reserved_qty, held_qty, in_transit_qty, available_qty, version
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,0,0,0,0,1)`,
      [
        balanceId,
        input.companyId,
        input.momentId,
        input.productId,
        input.locationId,
        ownerKind,
        ownerPartyId,
        conditionCode,
        lotCode,
      ]
    );
    bal = await lockBalanceRow(client, {
      companyId: input.companyId,
      productId: input.productId,
      locationId: input.locationId,
      ownerKind,
      ownerPartyId,
      conditionCode,
      lotCode,
    });
    if (!bal) {
      throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, 'Failed to lock inventory balance.', 500);
    }
  }

  const nextOnHand = addQty(bal.onHand, input.quantity);
  if (compareQty(nextOnHand, '0') < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Physical stock cannot become negative.', 400, {
      reasonCode: 'NEGATIVE_STOCK_FORBIDDEN',
      onHand: bal.onHand,
      movementQuantity: input.quantity,
    });
  }

  // Available = on_hand - reserved for usable owned stock (held/damaged excluded later by condition).
  const nextAvailable =
    conditionCode === 'USABLE' ? addQty(nextOnHand, `-${bal.reserved}`) : '0';
  if (compareQty(nextAvailable, '0') < 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Available stock cannot become negative.', 400, {
      reasonCode: 'NEGATIVE_AVAILABLE_FORBIDDEN',
    });
  }

  const movementId = randomUUID();
  try {
    await client.query(
      `INSERT INTO biz.inventory_movement (
         movement_id, company_id, moment_id, movement_type, product_id, location_id,
         owner_kind, owner_party_id, custodian_kind, custodian_party_id, condition_code,
         lot_code, quantity, uom_id, conversion_snapshot_json,
         source_document_type, source_document_id, source_line_id,
         valuation_status, idempotency_key, business_effective_on, created_by_user_id,
         correction_of_movement_id
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::numeric,$14,$15::jsonb,
         $16,$17,$18,$19,$20,$21::date,$22,$23
       )`,
      [
        movementId,
        input.companyId,
        input.momentId,
        input.movementType,
        input.productId,
        input.locationId,
        ownerKind,
        ownerPartyId,
        input.custodianKind ?? 'COMPANY',
        input.custodianPartyId ?? null,
        conditionCode,
        lotCode,
        input.quantity,
        input.uomId,
        input.conversionSnapshotJson ? JSON.stringify(input.conversionSnapshotJson) : null,
        input.sourceDocumentType ?? null,
        input.sourceDocumentId ?? null,
        input.sourceLineId ?? null,
        input.valuationStatus ?? 'QUANTITY_ONLY',
        input.idempotencyKey ?? null,
        input.businessEffectiveOn,
        input.actorUserId,
        input.correctionOfMovementId ?? null,
      ]
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('uq_inv_move__idempotency') || msg.includes('duplicate key')) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Duplicate inventory movement source.', 409, {
        reasonCode: 'DUPLICATE_INVENTORY_MOVEMENT',
      });
    }
    throw err;
  }

  await client.query(
    `UPDATE biz.inventory_balance
     SET on_hand_qty = $2::numeric,
         available_qty = $3::numeric,
         version = version + 1,
         updated_at = now()
     WHERE balance_id = $1`,
    [bal.balanceId, nextOnHand, nextAvailable]
  );

  return {
    movementId,
    balanceId: bal.balanceId,
    onHandQty: nextOnHand,
    availableQty: nextAvailable,
  };
}
