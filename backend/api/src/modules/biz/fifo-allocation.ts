/**
 * AMD-INV-001 / WP-P4.3 — Perpetual FIFO layer consumption primitives.
 * Owned COMPANY layers only. No fabricated zero cost. No silent reallocation.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { allocateLargestRemainder, minorUnitsForCurrency, parseQuantityDecimal } from './decimal';

export type FifoCostStatus = 'KNOWN' | 'UNKNOWN_COST';

export interface FifoConsumeInput {
  companyId: string;
  productId: string;
  locationId: string;
  quantity: string | number;
  movementId: string;
  /** Required when any consumed layer is UNKNOWN_COST. */
  unknownCostAcknowledged?: boolean;
  actorUserId: string;
}

export interface FifoConsumeAllocation {
  costLayerId: string;
  quantity: string;
  costBase: string | null;
  costStatus: FifoCostStatus;
  currencyCode: string | null;
}

export interface FifoConsumeResult {
  allocations: FifoConsumeAllocation[];
  totalCostBase: string | null;
  currencyCode: string | null;
  hasUnknownCost: boolean;
  fullyCosted: boolean;
}

function toMinor(amount: string, currencyCode: string): bigint {
  const scale = minorUnitsForCurrency(currencyCode);
  const [w, f = ''] = amount.split('.');
  const frac = (f + '0'.repeat(scale)).slice(0, scale);
  return BigInt(w || '0') * 10n ** BigInt(scale) + BigInt(frac || '0');
}

function fromMinor(minor: bigint, currencyCode: string): string {
  const scale = minorUnitsForCurrency(currencyCode);
  if (scale === 0) return minor.toString();
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  const base = 10n ** BigInt(scale);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(scale, '0');
  const s = `${whole.toString()}.${frac}`;
  return neg ? `-${s}` : s;
}

/**
 * Lock and consume FIFO layers for company-owned stock at a location.
 * Ordering: received_at ASC, fifo_seq ASC NULLS LAST, cost_layer_id ASC.
 */
export async function consumeFifoLayers(
  client: PoolClient,
  input: FifoConsumeInput
): Promise<FifoConsumeResult> {
  const qty = parseQuantityDecimal(input.quantity, { field: 'quantity' });

  const layers = await client.query<{
    cost_layer_id: string;
    remaining_qty: string;
    unit_cost_base: string | null;
    currency_code: string | null;
    cost_status: FifoCostStatus;
  }>(
    `SELECT cost_layer_id, remaining_qty::text, unit_cost_base::text, currency_code, cost_status
     FROM biz.cost_layer
     WHERE company_id = $1
       AND product_id = $2
       AND location_id = $3
       AND owner_kind = 'COMPANY'
       AND remaining_qty > 0
     ORDER BY received_at ASC, fifo_seq ASC NULLS LAST, cost_layer_id ASC
     FOR UPDATE`,
    [input.companyId, input.productId, input.locationId]
  );

  let remainingNeed = qty;
  const planned: Array<{
    costLayerId: string;
    takeQty: string;
    unitCost: string | null;
    currencyCode: string | null;
    costStatus: FifoCostStatus;
  }> = [];

  for (const layer of layers.rows) {
    if (Number(remainingNeed) <= 0) break;
    const take = await client.query<{ take_qty: string }>(
      `SELECT LEAST($1::numeric, $2::numeric)::text AS take_qty`,
      [remainingNeed, layer.remaining_qty]
    );
    const takeQty = take.rows[0]!.take_qty;
    if (Number(takeQty) <= 0) continue;
    planned.push({
      costLayerId: layer.cost_layer_id,
      takeQty,
      unitCost: layer.unit_cost_base,
      currencyCode: layer.currency_code,
      costStatus: layer.cost_status,
    });
    const next = await client.query<{ left: string }>(
      `SELECT ($1::numeric - $2::numeric)::text AS left`,
      [remainingNeed, takeQty]
    );
    remainingNeed = next.rows[0]!.left;
  }

  if (Number(remainingNeed) > 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Insufficient FIFO cost layers for requested quantity.',
      400,
      { reasonCode: 'INSUFFICIENT_FIFO_LAYERS', remainingNeed }
    );
  }

  const hasUnknown = planned.some((p) => p.costStatus === 'UNKNOWN_COST');
  if (hasUnknown && !input.unknownCostAcknowledged) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Unknown-cost layer consumption requires explicit acknowledgement.',
      400,
      { reasonCode: 'UNKNOWN_COST_ACK_REQUIRED' }
    );
  }

  const known = planned.filter((p) => p.costStatus === 'KNOWN');
  const unknown = planned.filter((p) => p.costStatus === 'UNKNOWN_COST');
  if (known.length > 0 && unknown.length > 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Mixed known/unknown FIFO consumption financial posting is not authorized.',
      400,
      { reasonCode: 'MIXED_KNOWN_UNKNOWN_FIFO_BLOCKED' }
    );
  }

  let currencyCode: string | null = null;
  for (const p of known) {
    if (!p.currencyCode || p.unitCost == null) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Known layer missing cost evidence.', 400, {
        reasonCode: 'FIFO_LAYER_COST_INCOMPLETE',
      });
    }
    if (currencyCode && currencyCode !== p.currencyCode) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'FIFO layers mix currencies.', 400, {
        reasonCode: 'FIFO_CURRENCY_MISMATCH',
      });
    }
    currencyCode = p.currencyCode;
  }

  const allocations: FifoConsumeAllocation[] = [];
  let totalCostMinor: bigint | null = currencyCode ? 0n : null;

  for (const p of planned) {
    let costBase: string | null = null;
    if (p.costStatus === 'KNOWN' && p.unitCost != null && p.currencyCode) {
      // cost = unit_cost * qty via numeric, then canonicalize to currency minor units
      const raw = await client.query<{ cost: string }>(
        `SELECT round(($1::numeric * $2::numeric), $3)::text AS cost`,
        [p.unitCost, p.takeQty, minorUnitsForCurrency(p.currencyCode)]
      );
      costBase = raw.rows[0]!.cost;
      totalCostMinor = (totalCostMinor ?? 0n) + toMinor(costBase, p.currencyCode);
    }

    const updated = await client.query(
      `UPDATE biz.cost_layer
       SET remaining_qty = remaining_qty - $2::numeric,
           consumed_qty = consumed_qty + $2::numeric,
           version = version + 1,
           updated_at = now(),
           updated_by_user_id = $3
       WHERE cost_layer_id = $1
         AND remaining_qty >= $2::numeric
       RETURNING cost_layer_id`,
      [p.costLayerId, p.takeQty, input.actorUserId]
    );
    if (!updated.rows[0]) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'FIFO layer concurrently consumed.', 409, {
        reasonCode: 'FIFO_LAYER_CONCURRENT',
        costLayerId: p.costLayerId,
      });
    }

    const consumptionId = randomUUID();
    await client.query(
      `INSERT INTO biz.cost_consumption (
         cost_consumption_id, company_id, cost_layer_id, movement_id, quantity, cost_base
       ) VALUES ($1,$2,$3,$4,$5::numeric,$6::numeric)`,
      [consumptionId, input.companyId, p.costLayerId, input.movementId, p.takeQty, costBase]
    );

    allocations.push({
      costLayerId: p.costLayerId,
      quantity: p.takeQty,
      costBase,
      costStatus: p.costStatus,
      currencyCode: p.currencyCode,
    });
  }

  // Optional: if multi-layer known costs need remainder redistribution, use allocateLargestRemainder
  // on total layer costs weighted by consumed qty — already computed per-layer via round(unit*qty).
  void allocateLargestRemainder;

  return {
    allocations,
    totalCostBase: currencyCode && totalCostMinor != null ? fromMinor(totalCostMinor, currencyCode) : null,
    currencyCode,
    hasUnknownCost: hasUnknown,
    fullyCosted: !hasUnknown && known.length === planned.length,
  };
}
