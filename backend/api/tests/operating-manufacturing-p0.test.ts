/**
 * Manufacturing Phase 1 / Batch 1 (backend P0) — pure, DB-free coverage of:
 * 1.1 full history + hold ordering · 1.2 one live() filter · 1.3 void integrity ·
 * 1.4 one stock truth (bridge rows == board replay) · 1.5 pending / rejected ·
 * 1.6 contract merge + expectedVersion · 1.7 caps and Story accuracy · 1.9 job statuses.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clearManufacturingStockFields,
  isLiveManufacturingRow,
  manufacturingChronology,
  manufacturingHoldActive,
  manufacturingMovementsFor,
  manufacturingReceiptCompletion,
  manufacturingStock,
  manufacturingStockFieldsChanged,
  manufacturingVoidBlockMessage,
  manufacturingVoidDependents,
  validateManufacturingWrite,
  type ManufacturingEvent,
  type ManufacturingMovement,
  type ManufacturingWrite,
} from '../src/modules/business/operating-manufacturing';
import { manufacturingMovementRows, reversedMovement } from '../src/modules/business/inventory-bridge';
import { assertExpectedVersion, mergeOperatingContract } from '../src/modules/business/operating-service';
import { parseOperatingContract, type OperatingContract } from '../src/modules/business/operating-retail-contract';
import { manufacturingStoryFacts } from '../src/modules/story/manufacturing-story-v3';
import type { OperatingEventRow } from '../src/modules/business/operating-catalog';
import { AppError } from '../src/platform/errors/errors';

const day = (d: number) => `2026-10-${String(d).padStart(2, '0')}T00:00:00.000Z`;

function ev(id: string, eventType: string, fields: Partial<ManufacturingEvent> = {}): ManufacturingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: day(4),
    ...fields,
  };
}

function check(input: ManufacturingWrite, existing: ManufacturingEvent[]) {
  return validateManufacturingWrite(input, existing);
}

function failMessage(input: ManufacturingWrite, existing: ManufacturingEvent[]): string {
  const checked = check(input, existing);
  assert.equal(checked.ok, false, 'expected the write to be refused');
  return checked.ok ? '' : checked.message;
}

/** On-hand from replaying exactly the rows the bridge would post, event by event. */
function bridgeOnHand(events: ManufacturingEvent[]): Map<string, number> {
  const out = new Map<string, number>();
  const history: ManufacturingEvent[] = [];
  for (const row of events) {
    history.push(row);
    for (const mv of manufacturingMovementsFor(row, history)) {
      if (mv.kind === 'TRANSFER_IN' || mv.kind === 'TRANSFER_OUT') continue;
      const key = `${mv.item}|${mv.stockKind === 'FINISHED' ? 'FINISHED' : 'MATERIAL'}`;
      const signed = mv.kind === 'ISSUE' ? -mv.quantity : mv.quantity;
      out.set(key, (out.get(key) ?? 0) + signed);
    }
  }
  return out;
}

function boardOnHand(events: ManufacturingEvent[]): Map<string, number> {
  return new Map(manufacturingStock(events).map((p) => [`${p.item}|${p.kind}`, p.onHand]));
}

function assertParity(events: ManufacturingEvent[]) {
  const bridge = bridgeOnHand(events);
  const board = boardOnHand(events);
  for (const [key, value] of board) assert.ok(Math.abs((bridge.get(key) ?? 0) - value) < 1e-6, `${key}: bridge ${bridge.get(key)} vs board ${value}`);
  for (const [key, value] of bridge) assert.ok(Math.abs((board.get(key) ?? 0) - value) < 1e-6, `${key}: board ${board.get(key)} vs bridge ${value}`);
}

const run = (id: string, accepted: string | null, fields: Partial<ManufacturingEvent> = {}) =>
  ev(id, 'PRODUCTION', {
    title: 'Chair',
    quantity: '10',
    unit: 'pcs',
    contract: { entryMode: 'ITEMIZED', acceptedQuantity: accepted },
    ...fields,
  });

describe('1.1 full history and hold ordering', () => {
  it('replays more than 200 events without paging (stock is the full sum)', () => {
    const events: ManufacturingEvent[] = [];
    for (let i = 0; i < 260; i += 1) {
      events.push(ev(`add-${i}`, 'STOCK', { title: 'Steel', unit: 'kg', quantity: '1', occurredAt: day(1 + (i % 28)), contract: { stockAction: 'ADD', stockReason: 'purchase' } }));
    }
    const steel = manufacturingStock(events).find((p) => p.item === 'Steel');
    assert.equal(steel?.onHand, 260);
  });

  it('orders holds by server insert time, not the back-datable business date', () => {
    const order = ev('wo', 'CUSTOMER_ORDER');
    const hold = ev('hold', 'UPDATE', { parentEventId: 'wo', occurredAt: day(10), createdAt: '2026-10-10T09:00:00.000Z', contract: { holdStatus: 'HELD' } });
    // Release recorded later but back-dated before the hold.
    const release = ev('rel', 'UPDATE', { parentEventId: 'wo', occurredAt: day(2), createdAt: '2026-10-10T10:00:00.000Z', contract: { holdStatus: 'RELEASED' } });
    assert.equal(manufacturingHoldActive([order, hold, release], 'wo'), false);
    // Same insert instant → id tiebreak is deterministic.
    const a = ev('a', 'UPDATE', { createdAt: '2026-10-10T09:00:00.000Z' });
    const b = ev('b', 'UPDATE', { createdAt: '2026-10-10T09:00:00.000Z' });
    assert.ok(manufacturingChronology(a, b) < 0);
  });
});

describe('1.2 one live() filter', () => {
  it('excludes pending, rejected, superseded, reversal, cancelled and voided rows', () => {
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE')), true);
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE', { approvalStatus: 'PENDING' })), false);
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE', { approvalStatus: 'REJECTED' })), false);
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE', { ledgerStatus: 'SUPERSEDED' })), false);
    assert.equal(isLiveManufacturingRow(ev('x', 'REVERSAL')), false);
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE', { paymentStatus: 'CANCELLED' })), false);
    assert.equal(isLiveManufacturingRow(ev('x', 'SALE', { activityStatus: 'CANCELLED' })), false);
  });

  it('a superseded run and its correction are not counted twice', () => {
    const original = run('r1', '10', { ledgerStatus: 'SUPERSEDED' });
    const reversal = ev('rev', 'REVERSAL', { title: 'Chair', quantity: '10' });
    const correction = run('r1c', '8');
    const chair = manufacturingStock([original, reversal, correction]).find((p) => p.item === 'Chair');
    assert.equal(chair?.onHand, 8);
  });
});

describe('1.3 void integrity', () => {
  const order = ev('ord', 'CUSTOMER_ORDER', { amount: '1000' });
  const invoice = ev('inv', 'SALE', { parentEventId: 'ord', amount: '500' });
  const hold = ev('h', 'UPDATE', { parentEventId: 'ord', contract: { holdStatus: 'HELD' } });
  const note = ev('i', 'ISSUE', { parentEventId: 'ord' });

  it('blocks a void while live dependent children remain', () => {
    const blockers = manufacturingVoidDependents('ord', [order, invoice, hold, note]);
    assert.deepEqual(blockers.map((r) => r.operatingEventId), ['inv']);
    assert.match(manufacturingVoidBlockMessage(blockers), /Void the linked invoice first/);
  });

  it('ignores voided / superseded children and passive hold / issue rows', () => {
    const voided = { ...invoice, activityStatus: 'CANCELLED' };
    assert.equal(manufacturingVoidDependents('ord', [order, voided, hold, note]).length, 0);
    const jobStatus = ev('j', 'UPDATE', { parentEventId: 'ord', contract: { productionStatus: 'IN_PROGRESS' } });
    assert.equal(manufacturingVoidDependents('ord', [order, jobStatus]).length, 1);
  });

  it('a voided run clears its stock quantities and posts nothing', () => {
    const cleared = clearManufacturingStockFields({ entryMode: 'ITEMIZED', acceptedQuantity: '10', consumptionLines: [{ itemName: 'Wood', quantity: '5' }] });
    assert.equal(cleared.acceptedQuantity, null);
    assert.equal(cleared.consumptionLines, null);
    const voided = run('r', null, { activityStatus: 'CANCELLED', contract: cleared, lines: [] });
    assert.deepEqual(manufacturingMovementsFor(voided, [voided]), []);
    assert.equal(manufacturingStock([voided]).length, 0);
  });

  it('reversing an ADJUSTMENT negates the signed delta (never re-adds +|X|)', () => {
    assert.deepEqual(reversedMovement({ movement_kind: 'ADJUSTMENT', quantity: '-4.0000' }), { kind: 'ADJUSTMENT', quantity: '4.0000' });
    assert.deepEqual(reversedMovement({ movement_kind: 'ADJUSTMENT', quantity: '3.0000' }), { kind: 'ADJUSTMENT', quantity: '-3.0000' });
    assert.deepEqual(reversedMovement({ movement_kind: 'RECEIPT', quantity: '2.0000' }), { kind: 'ISSUE', quantity: '2.0000' });
    assert.deepEqual(reversedMovement({ movement_kind: 'RETURN', quantity: '1.0000' }), { kind: 'ISSUE', quantity: '1.0000' });
  });
});

describe('1.4 one stock truth', () => {
  it('consumption comes only from consumptionLines; finished goods need an explicit accepted quantity', () => {
    const withBom = run('r1', null, {
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: null, bomLines: [{ itemName: 'Wood', quantity: '50' }] } as OperatingContract,
    });
    assert.deepEqual(manufacturingMovementsFor(withBom, [withBom]), []);
    const explicit = run('r2', '8', {
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: '8', consumptionLines: [{ itemName: 'Wood', quantity: '16', unit: 'kg' }] },
    });
    const moves = manufacturingMovementsFor(explicit, [explicit]);
    assert.deepEqual(moves.map((m) => [m.kind, m.item, m.quantity]), [
      ['RECEIPT', 'Chair', 8],
      ['ISSUE', 'Wood', 16],
    ]);
  });

  it('a SET posts the signed delta, so a lower count reduces on-hand', () => {
    const open = ev('open', 'STOCK', { title: 'Resin', unit: 'kg', quantity: '20', occurredAt: day(1), contract: { stockAction: 'ADD', stockReason: 'opening' } });
    const count = ev('count', 'STOCK', { title: 'Resin', unit: 'kg', quantity: '15', occurredAt: day(2), contract: { stockAction: 'SET', stockReason: 'count' } });
    const [mv] = manufacturingMovementsFor(count, [open, count]);
    assert.equal(mv?.kind, 'ADJUSTMENT');
    assert.equal(mv?.quantity, -5);
    const [row] = manufacturingMovementRows([mv as ManufacturingMovement]);
    assert.equal(row?.quantity, '-5.0000');
    assert.equal(manufacturingStock([open, count])[0]?.onHand, 15);
    assertParity([open, count]);
  });

  it('scrap deducts finished goods in both the board and the bridge', () => {
    const made = run('r', '10');
    const scrap = ev('s', 'STOCK', { title: 'Chair', unit: 'pcs', quantity: '2', occurredAt: day(5), contract: { stockDisposition: 'SCRAP' } });
    const rework = ev('w', 'STOCK', { title: 'Chair', unit: 'pcs', quantity: '1', occurredAt: day(6), contract: { stockDisposition: 'REWORK' } });
    assert.equal(manufacturingStock([made, scrap, rework]).find((p) => p.item === 'Chair')?.onHand, 8);
    assertParity([made, scrap, rework]);
  });

  it('finished goods leave once: an invoice and a delivery of the same units deduct once', () => {
    const made = run('r', '10', { occurredAt: day(1) });
    const order = ev('ord', 'CUSTOMER_ORDER', { occurredAt: day(2), quantity: '6', lines: [{ itemName: 'Chair', quantity: '6', unit: 'pcs' }] });
    const sale = ev('inv', 'SALE', { occurredAt: day(3), parentEventId: 'ord', amount: '600', contract: { entryMode: 'ITEMIZED' }, lines: [{ itemName: 'Chair', quantity: '6', unit: 'pcs', unitPrice: '100' }] });
    const delivery = ev('dlv', 'DELIVERY', { occurredAt: day(4), parentEventId: 'ord', quantity: '6', unit: 'pcs', contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DELIVERED' } });
    const all = [made, order, sale, delivery];
    assert.equal(manufacturingStock(all).find((p) => p.item === 'Chair')?.onHand, 4);
    assert.deepEqual(manufacturingMovementsFor(delivery, all), []);
    assertParity(all);
    // Delivery first, then invoice: still one deduction.
    const early = { ...delivery, occurredAt: day(2) };
    const late = { ...sale, occurredAt: day(5) };
    assert.equal(manufacturingStock([made, order, early, late]).find((p) => p.item === 'Chair')?.onHand, 4);
    assertParity([made, order, early, late]);
  });

  it('bridge rows equal the board replay over a mixed history', () => {
    const events: ManufacturingEvent[] = [
      ev('p1', 'PURCHASE', { occurredAt: day(1), amount: '500', contract: { receiptState: 'RECEIVED' }, lines: [{ itemName: 'Wood', quantity: '50', unit: 'kg' }] }),
      ev('p2', 'PURCHASE', { occurredAt: day(1), amount: '500', contract: { receiptState: 'AWAITING' }, lines: [{ itemName: 'Glue', quantity: '10', unit: 'l' }] }),
      ev('p2r', 'PURCHASE', { occurredAt: day(2), parentEventId: 'p2', contract: { receiptState: 'PART_RECEIVED', quantityReceived: '4' } }),
      run('r1', '9', { occurredAt: day(3), contract: { entryMode: 'ITEMIZED', acceptedQuantity: '9', consumptionLines: [{ itemName: 'Wood', quantity: '20', unit: 'kg' }, { itemName: 'Glue', quantity: '1', unit: 'l' }] } }),
      ev('s1', 'SALE', { occurredAt: day(4), amount: '400', contract: { entryMode: 'ITEMIZED' }, lines: [{ itemName: 'Chair', quantity: '4', unit: 'pcs' }] }),
      ev('ret', 'RETURN', { occurredAt: day(5), parentEventId: 's1', amount: '100', contract: { goodsOutcome: 'TO_STOCK' }, lines: [{ itemName: 'Chair', quantity: '1', unit: 'pcs' }] }),
      ev('c1', 'STOCK', { occurredAt: day(6), title: 'Wood', unit: 'kg', quantity: '25', contract: { stockAction: 'SET', stockReason: 'count' } }),
      ev('pend', 'STOCK', { occurredAt: day(6), title: 'Wood', unit: 'kg', quantity: '99', approvalStatus: 'PENDING', contract: { stockAction: 'ADD', stockReason: 'gift' } }),
    ];
    const board = boardOnHand(events);
    assert.equal(board.get('Wood|MATERIAL'), 25);
    assert.equal(board.get('Glue|MATERIAL'), 3);
    assert.equal(board.get('Chair|FINISHED'), 6);
    assertParity(events);
  });

  it('notes carry the item so two lines of one event never collapse in the bridge dedupe', () => {
    const rows = manufacturingMovementRows([
      { kind: 'ISSUE', quantity: 2, item: 'Wood', unit: 'kg', stockKind: 'MATERIAL', masterId: null, locationId: null, note: 'Consumed in production' },
      { kind: 'ISSUE', quantity: 2, item: 'Wood', unit: 'kg', stockKind: 'MATERIAL', masterId: null, locationId: null, note: 'Consumed in production' },
      { kind: 'ISSUE', quantity: 1, item: 'Glue', unit: 'l', stockKind: 'MATERIAL', masterId: 'not-a-uuid', locationId: null, note: 'Consumed in production' },
    ]);
    assert.equal(new Set(rows.map((r) => r.note)).size, 3);
    assert.equal(rows[2]?.productId, null);
  });
});

describe('1.5 pending and rejected rows', () => {
  it('a pending or rejected row posts no movement and is not on the board', () => {
    const pending = run('r', '10', { approvalStatus: 'PENDING' });
    const rejected = run('r2', '10', { approvalStatus: 'REJECTED' });
    assert.deepEqual(manufacturingMovementsFor(pending, [pending]), []);
    assert.deepEqual(manufacturingMovementsFor(rejected, [rejected]), []);
    assert.equal(manufacturingStock([pending, rejected]).length, 0);
    const approved = { ...pending, approvalStatus: 'APPROVED' };
    assert.equal(manufacturingMovementsFor(approved, [approved])[0]?.quantity, 10);
  });
});

describe('1.6 contract merge and optimistic concurrency', () => {
  const stored: OperatingContract = {
    entryMode: 'ITEMIZED',
    acceptedQuantity: '8',
    consumptionLines: [{ itemName: 'Wood', quantity: '16' }],
    productionStatus: 'IN_PROGRESS',
  };

  it('a partial PATCH keeps every contract key it did not send', () => {
    const merged = mergeOperatingContract(stored, { productionStatus: 'COMPLETED' });
    assert.equal(merged?.productionStatus, 'COMPLETED');
    assert.equal(merged?.acceptedQuantity, '8');
    assert.equal(merged?.consumptionLines?.[0]?.itemName, 'Wood');
    assert.equal(merged?.entryMode, 'ITEMIZED');
    assert.equal(mergeOperatingContract(stored, undefined), stored);
    assert.deepEqual(mergeOperatingContract(null, { productionStatus: 'PLANNED' }), parseOperatingContract({ productionStatus: 'PLANNED' }));
  });

  it('detects stock-relevant edits so the bridge reposts', () => {
    assert.equal(manufacturingStockFieldsChanged({ contract: stored }, { contract: { ...stored, productionStatus: 'COMPLETED' } }), false);
    assert.equal(manufacturingStockFieldsChanged({ contract: stored }, { contract: { ...stored, acceptedQuantity: '7' } }), true);
    assert.equal(
      manufacturingStockFieldsChanged({ lines: [{ itemName: 'Chair', quantity: '2' }] }, { lines: [{ itemName: 'Chair', quantity: '3' }] }),
      true
    );
  });

  it('expectedVersion: stale → 409 VERSION_CONFLICT; omitted → allowed', () => {
    assert.doesNotThrow(() => assertExpectedVersion(undefined, 3));
    assert.doesNotThrow(() => assertExpectedVersion(3, 3));
    assert.throws(
      () => assertExpectedVersion(2, 3),
      (err: unknown) => err instanceof AppError && (err as AppError & { statusCode?: number; status?: number }).message.includes('changed since')
    );
  });
});

describe('1.7 caps', () => {
  it('goods receipt cannot exceed the ordered quantity and completes the purchase exactly once', () => {
    const po = ev('po', 'PURCHASE', { amount: '1000', contract: { receiptState: 'AWAITING' }, lines: [{ itemName: 'Wood', quantity: '10', unit: 'kg' }] });
    const first = ev('g1', 'PURCHASE', { parentEventId: 'po', contract: { receiptState: 'PART_RECEIVED', quantityReceived: '6' } });
    assert.equal(
      failMessage({ eventType: 'PURCHASE', title: 'Receipt', amount: null, parentEventId: 'po', quantity: '5', contract: { quantityReceived: '5' } }, [po, first]),
      'Received quantity cannot exceed the ordered quantity.'
    );
    const exact = check({ eventType: 'PURCHASE', title: 'Receipt', amount: null, parentEventId: 'po', quantity: '4', contract: { quantityReceived: '4' } }, [po, first]);
    assert.equal(exact.ok, true);
    if (exact.ok) assert.deepEqual(exact.parentPatch, { eventId: 'po', contract: { receiptComplete: true } });
    const second = ev('g2', 'PURCHASE', { parentEventId: 'po', contract: { receiptState: 'PART_RECEIVED', quantityReceived: '4' } });
    assert.deepEqual(manufacturingReceiptCompletion('g2', [po, first, second]), { eventId: 'po', contract: { receiptComplete: true } });
    assert.equal(
      failMessage({ eventType: 'PURCHASE', title: 'Receipt', amount: null, parentEventId: 'po', quantity: '1', contract: { quantityReceived: '1' } }, [po, first, second]),
      'These materials are already fully received.'
    );
    // Voiding a receipt re-opens the purchase.
    const completed = { ...po, contract: { ...po.contract, receiptComplete: true } };
    const voided = { ...second, activityStatus: 'CANCELLED' };
    assert.deepEqual(manufacturingReceiptCompletion('g2', [completed, first, voided]), { eventId: 'po', contract: { receiptComplete: null } });
  });

  it('credit notes cannot exceed the invoice value not yet credited', () => {
    const invoice = ev('inv', 'SALE', { amount: '1000', paymentStatus: 'COLLECTED', counterpartyName: 'Buyer' });
    const prior = ev('cn1', 'RETURN', { parentEventId: 'inv', amount: '700' });
    assert.equal(
      failMessage({ eventType: 'RETURN', title: 'Credit', amount: '400', parentEventId: 'inv', counterpartyName: 'Buyer' }, [invoice, prior]),
      'Credit cannot exceed the invoice value not yet credited.'
    );
    // A refund on a fully-paid invoice still works up to the uncredited value.
    assert.equal(check({ eventType: 'RETURN', title: 'Credit', amount: '300', parentEventId: 'inv', counterpartyName: 'Buyer' }, [invoice, prior]).ok, true);
    // A voided invoice cannot be credited.
    const voided = { ...invoice, activityStatus: 'CANCELLED' };
    assert.equal(
      failMessage({ eventType: 'RETURN', title: 'Credit', amount: '10', parentEventId: 'inv', counterpartyName: 'Buyer' }, [voided]),
      'Link the credit note to a posted invoice.'
    );
  });

  it('invoice vs order compares the same GST basis (an exclusive order is never blocked by GST)', () => {
    const order = ev('ord', 'CUSTOMER_ORDER', { amount: '80000', counterpartyName: 'Buyer', contract: { orderStatus: 'PLACED', quotationStatus: 'ACCEPTED', estimatedAmount: '80000' } });
    const first = ev('inv1', 'SALE', {
      parentEventId: 'ord',
      amount: '59000',
      counterpartyName: 'Buyer',
      contract: { gst: { taxableAmount: '50000', invoiceTotal: '59000', priceIncludesGst: false } as unknown as OperatingContract['gst'] },
    });
    const base = { eventType: 'SALE', title: 'Invoice', parentEventId: 'ord', counterpartyName: 'Buyer', subtype: 'MADE_TO_ORDER' };
    assert.equal(check({ ...base, amount: '30000', contract: { paymentState: 'PAY_LATER' } }, [order, first]).ok, true);
    assert.equal(
      failMessage({ ...base, amount: '30001', contract: { paymentState: 'PAY_LATER' } }, [order, first]),
      'Invoices cannot exceed the confirmed order.'
    );
  });

  it('an applied advance is capped at the unapplied balance and cannot chain', () => {
    const advance = ev('adv', 'COLLECTION', { amount: '5000', paymentStatus: 'COLLECTED', counterpartyName: 'Buyer' });
    const applied = ev('app1', 'COLLECTION', { amount: '3000', parentEventId: 'adv', paymentStatus: 'COLLECTED', counterpartyName: 'Buyer', contract: { advanceApplied: true } });
    assert.equal(
      failMessage({ eventType: 'COLLECTION', title: 'Apply', amount: '2500', parentEventId: 'adv', counterpartyName: 'Buyer' }, [advance, applied]),
      'Applied amount cannot exceed the unapplied advance.'
    );
    const okApply = check({ eventType: 'COLLECTION', title: 'Apply', amount: '2000', parentEventId: 'adv', counterpartyName: 'Buyer' }, [advance, applied]);
    assert.equal(okApply.ok, true);
    if (okApply.ok) assert.equal(okApply.contract.advanceApplied, true);
    assert.equal(
      failMessage({ eventType: 'COLLECTION', title: 'Apply', amount: '1', parentEventId: 'app1', counterpartyName: 'Buyer' }, [advance, applied]),
      'Apply the original advance, not an earlier application.'
    );
  });
});

describe('1.7 Story accuracy', () => {
  const row = (id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow => ({
    operatingEventId: id,
    eventType,
    title: eventType,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: 'Buyer',
    channelName: null,
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: day(4),
    ...fields,
  });

  it('counts an advance once, sells on the taxable basis, and skips superseded / voided rows', () => {
    const facts = manufacturingStoryFacts({
      events: [
        row('inv', 'SALE', { amount: '1180', paymentStatus: 'PENDING', contract: { gst: { taxableAmount: '1000', invoiceTotal: '1180', priceIncludesGst: false } as unknown as OperatingContract['gst'] } }),
        row('old', 'SALE', { amount: '9999', ledgerStatus: 'SUPERSEDED' }),
        row('void', 'SALE', { amount: '500', activityStatus: 'CANCELLED' } as Partial<OperatingEventRow>),
        row('adv', 'COLLECTION', { amount: '500', paymentStatus: 'COLLECTED' }),
        row('app', 'COLLECTION', { amount: '500', parentEventId: 'adv', paymentStatus: 'COLLECTED', contract: { advanceApplied: true } }),
      ],
      businessName: 'Works',
      periodLabel: 'Oct',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(facts.netSales, 1000);
    assert.equal(facts.saleCount, 1);
    assert.equal(facts.collections, 500);
  });
});

describe('1.9 job statuses', () => {
  it('parses BLOCKED and CANCELLED and refuses production against a cancelled job', () => {
    assert.equal(parseOperatingContract({ productionStatus: 'BLOCKED' })?.productionStatus, 'BLOCKED');
    assert.equal(parseOperatingContract({ productionStatus: 'CANCELLED' })?.productionStatus, 'CANCELLED');
    const job = ev('job', 'CUSTOMER_ORDER', {
      amount: '80000',
      counterpartyName: 'Buyer',
      contract: { orderStatus: 'PLACED', quotationStatus: 'ACCEPTED', estimatedAmount: '80000', productionStatus: 'CANCELLED' },
    });
    assert.match(
      failMessage({ eventType: 'PRODUCTION', title: 'Run', amount: '10', parentEventId: 'job', subtype: 'MADE_TO_ORDER', contract: { entryMode: 'QUICK' } }, [job]),
      /cancelled/
    );
  });
});
