/**
 * Consumer Services (CONSUMER_SERVICE, BrightCare) Phase 1 / P0 — backend invariants.
 * DB-free: drives the same validators, live() filter, settlement / completion / void helpers,
 * and the stock bridge (through a recording PoolClient) that recordOperatingEvent,
 * reviseOperatingEvent, decideOperatingEvent and getOperatingDocument call.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PoolClient } from 'pg';
import type { OperatingEventRow } from '../src/modules/business/operating-catalog';
import {
  appointmentWindow,
  bookingCharges,
  bookingDepositTotal,
  consumerDocumentKindCheck,
  consumerVoidDependents,
  isLiveRetailRow,
  obligationRemaining,
  retailFieldErrors,
  slotConflict,
  stockPositions,
  validateRetailWrite,
  type OperatingContract,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';
import {
  assertConsumerNoDependents,
  assertExpectedVersion,
  consumerApprovalSettlement,
  consumerCompletionPatch,
  consumerRevisionContract,
  needsFullOperatingHistory,
  operatingEventsLimitClause,
} from '../src/modules/business/operating-service';
import { widgetSourcesLimitClause } from '../src/modules/business/operating-widget-service';
import {
  inventoryMovesFor,
  planInventoryMovements,
  reversedMovement,
  setStockDelta,
  syncInventoryFromOperatingEvent,
} from '../src/modules/business/inventory-bridge';
import { consumerStoryFacts, consumerTaxableValue } from '../src/modules/story/consumer-story-v3';
import { AppError } from '../src/platform/errors/errors';

const T = (h: number, m = 0) => `2026-12-01T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
const NOW = '2026-12-01T08:00:00.000Z';

function row(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: fields.amount ?? null,
    currencyCode: 'INR',
    counterpartyName: fields.counterpartyName ?? 'Maya',
    channelName: fields.channelName ?? 'Walk-in',
    paymentRelevance: 'NONE',
    paymentStatus: fields.paymentStatus ?? 'NONE',
    approvalStatus: fields.approvalStatus ?? 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: fields.occurredAt ?? T(10),
    parentEventId: fields.parentEventId ?? null,
    quantity: fields.quantity ?? null,
    unit: fields.unit ?? null,
    lines: fields.lines,
    dueAt: null,
    master: null,
    contract: fields.contract ?? null,
    ledgerStatus: fields.ledgerStatus ?? null,
    activityStatus: fields.activityStatus ?? null,
    idempotencyKey: null,
    version: fields.version ?? 1,
  };
}

const booking = (id: string, contract: OperatingContract = {}, fields: Partial<OperatingEventRow> = {}) =>
  row(id, 'APPOINTMENT', {
    title: 'Haircut',
    occurredAt: T(10),
    ...fields,
    contract: { appointmentStatus: 'BOOKED', staffName: 'Nisha', roomName: 'Chair 1', endsAt: T(11), ...contract },
  });

const deposit = (id: string, bookingId: string, amount: string, fields: Partial<OperatingEventRow> = {}) =>
  row(id, 'COLLECTION', {
    amount,
    paymentStatus: 'COLLECTED',
    parentEventId: bookingId,
    contract: { allocations: [{ sourceId: bookingId, amount }] },
    ...fields,
  });

const charge = (id: string, bookingId: string | null, amount: string, fields: Partial<OperatingEventRow> = {}) =>
  row(id, 'SERVICE', {
    amount,
    paymentStatus: 'PENDING',
    parentEventId: bookingId,
    contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', receivedAmount: '0.0000' },
    ...fields,
  });

function check(input: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>, existing: RetailEvent[]) {
  return validateRetailWrite({ amount: null, asOf: NOW, ...input }, existing);
}
function ok(input: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>, existing: RetailEvent[] = []) {
  const checked = check(input, existing);
  assert.equal(checked.ok, true, checked.ok ? '' : checked.message);
  if (!checked.ok) throw new Error('unreachable');
  return checked;
}
function failMsg(input: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>, existing: RetailEvent[] = []): string {
  const checked = check(input, existing);
  assert.equal(checked.ok, false, 'expected the write to be refused');
  return checked.ok ? '' : checked.message;
}

/** Recording PoolClient: movementExists → none, INSERT → captured. */
function recordingClient(onHand: number | null = null) {
  const inserts: Array<{ kind: string; quantity: string; note: string | null }> = [];
  const client = {
    async query(sql: string, params: unknown[] = []) {
      if (/INSERT INTO business\.business_inventory_movement/.test(sql)) {
        inserts.push({ kind: String(params[5]), quantity: String(params[6]), note: (params[8] as string | null) ?? null });
        return { rows: [{ inventory_movement_id: `m${inserts.length}` }], rowCount: 1 };
      }
      if (/SUM\(/.test(sql)) return { rows: [{ net: String(onHand ?? 0) }], rowCount: 1 };
      if (/SELECT 1 FROM business\.business_inventory_movement\s+WHERE moment_id/.test(sql)) {
        return { rows: onHand == null ? [] : [{}], rowCount: onHand == null ? 0 : 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  } as unknown as PoolClient;
  return { client, inserts };
}

describe('P0-1 full history and per-moment lock', () => {
  it('Consumer Services loads the full history (no LIMIT 200 / LIMIT 500) like Manufacturing', () => {
    assert.equal(needsFullOperatingHistory('CONSUMER_SERVICE'), true);
    assert.equal(needsFullOperatingHistory('STANDARD_PRODUCTION'), true);
    assert.equal(needsFullOperatingHistory('RETAIL_STORE'), false);
    assert.equal(operatingEventsLimitClause({ unbounded: true }), '');
    assert.equal(operatingEventsLimitClause(), 'LIMIT 200');
    assert.equal(widgetSourcesLimitClause('CONSUMER_SERVICE'), '');
    assert.equal(widgetSourcesLimitClause('RETAIL_STORE'), 'LIMIT 500');
  });

  it('a booking older than 250 newer events still caps deposits, blocks slots, and reprints', () => {
    const old = booking('book', { estimatedAmount: '2000' }, { occurredAt: '2026-12-20T10:00:00.000Z' });
    const history: OperatingEventRow[] = [old, deposit('dep', 'book', '1500')];
    for (let i = 0; i < 260; i += 1) {
      history.unshift(row(`n${i}`, 'STOCK', { title: 'Shampoo', quantity: '1', contract: { stockAction: 'ADD', stockReason: 'opening' } }));
    }
    const inv = charge('inv', null, '500', { paymentStatus: 'COLLECTED', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' } });
    history.push(inv);
    assert.equal(history.length, 263);
    assert.match(failMsg({ eventType: 'COLLECTION', title: 'Deposit', amount: '600', parentEventId: 'book' }, history), /more than the booking estimate/i);
    assert.match(
      failMsg(
        { eventType: 'APPOINTMENT', title: 'Color', counterpartyName: 'Asha', occurredAt: '2026-12-20T10:30:00.000Z', contract: { staffName: 'Nisha' } },
        history
      ),
      /overlapping appointment/i
    );
    const found = history.find((r) => r.operatingEventId === 'inv')!;
    assert.deepEqual(consumerDocumentKindCheck(found.eventType, 'INVOICE', found.contract), { ok: true });
  });
});

describe('P0-2 unified live filter and double-billing guard', () => {
  it('superseded, reversal, voided, cancelled, pending and rejected rows are never live', () => {
    assert.equal(isLiveRetailRow(charge('a', null, '100')), true);
    assert.equal(isLiveRetailRow(charge('a', null, '100', { ledgerStatus: 'SUPERSEDED' })), false);
    assert.equal(isLiveRetailRow(row('r', 'REVERSAL', { amount: '100' })), false);
    assert.equal(isLiveRetailRow(charge('a', null, '0', { activityStatus: 'CANCELLED' })), false);
    assert.equal(isLiveRetailRow(charge('a', null, '100', { paymentStatus: 'CANCELLED' })), false);
    assert.equal(isLiveRetailRow(charge('a', null, '100', { approvalStatus: 'PENDING' })), false);
    assert.equal(isLiveRetailRow(charge('a', null, '100', { approvalStatus: 'REJECTED' })), false);
  });

  it('a revised charge is counted once (original superseded + reversal + correction)', () => {
    const events = [
      booking('book'),
      charge('c1', 'book', '1000', { ledgerStatus: 'SUPERSEDED' }),
      row('rev', 'REVERSAL', { amount: '1000', parentEventId: 'c1' }),
      charge('c2', 'book', '1200'),
    ];
    assert.deepEqual(bookingCharges('book', events).map((r) => r.operatingEventId), ['c2']);
    assert.equal(obligationRemaining(events[3]!, events, 'COLLECTION'), 1200);
  });

  it('editing the booking-linked SERVICE excludes itself (no "already has a posted charge")', () => {
    const events = [booking('book', { appointmentStatus: 'COMPLETED' }), charge('svc', 'book', '1000')];
    const edited = ok(
      {
        eventType: 'SERVICE',
        title: 'Haircut',
        amount: '1100',
        channelName: 'Walk-in',
        counterpartyName: 'Maya',
        parentEventId: 'book',
        revisingId: 'svc',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      },
      events
    );
    assert.equal(edited.amount, '1100.0000');
  });

  it('a pending-approval charge already bills the booking; a rejected one does not', () => {
    const pending = [booking('book'), charge('svc', 'book', '1000', { approvalStatus: 'PENDING' })];
    const second = { eventType: 'SERVICE', title: 'Haircut', amount: '1000', channelName: 'Walk-in', counterpartyName: 'Maya', parentEventId: 'book', contract: { entryMode: 'QUICK' as const, paymentState: 'PAY_LATER' as const } };
    assert.match(failMsg(second, pending), /already has a posted charge/i);
    ok(second, [booking('book'), charge('svc', 'book', '1000', { approvalStatus: 'REJECTED' })]);
  });

  it('a cancelled, no-show or voided booking cannot take a charge', () => {
    const input = { eventType: 'SERVICE', title: 'Haircut', amount: '500', channelName: 'Walk-in', counterpartyName: 'Maya', parentEventId: 'book', contract: { entryMode: 'QUICK' as const, paymentState: 'PAY_LATER' as const } };
    assert.match(failMsg(input, [booking('book', { appointmentStatus: 'CANCELLED' })]), /booking is closed/i);
    assert.match(failMsg(input, [booking('book', { appointmentStatus: 'NO_SHOW' })]), /booking is closed/i);
    assert.match(failMsg(input, [booking('book', {}, { activityStatus: 'CANCELLED' })]), /booking is closed/i);
  });
});

describe('P0-3 deposit and settlement integrity', () => {
  const svc = (paymentState: 'RECEIVED' | 'PART_PAID' | 'PAY_LATER', amount: string, receivedAmount?: string) => ({
    eventType: 'SERVICE',
    title: 'Bridal',
    amount,
    channelName: 'Walk-in',
    counterpartyName: 'Asha',
    parentEventId: 'book',
    contract: { entryMode: 'QUICK' as const, paymentState, ...(receivedAmount ? { receivedAmount } : {}) },
  });

  it('caps deposits at the booking estimate and blocks closed or billed bookings', () => {
    const base = [booking('book', { estimatedAmount: '5000' }), deposit('d1', 'book', '4000')];
    assert.match(failMsg({ eventType: 'COLLECTION', title: 'Deposit', amount: '1500', parentEventId: 'book' }, base), /more than the booking estimate/i);
    ok({ eventType: 'COLLECTION', title: 'Deposit', amount: '1000', parentEventId: 'book' }, base);
    for (const status of ['COMPLETED', 'CANCELLED', 'NO_SHOW'] as const) {
      assert.match(
        failMsg({ eventType: 'COLLECTION', title: 'Deposit', amount: '100', parentEventId: 'book' }, [booking('book', { appointmentStatus: status })]),
        /open booking/i
      );
    }
    assert.match(
      failMsg({ eventType: 'COLLECTION', title: 'Deposit', amount: '100', parentEventId: 'book' }, [booking('book'), charge('svc', 'book', '1000')]),
      /already charged/i
    );
  });

  it('sums deposits by allocation share, not the raw collection amount', () => {
    const split = row('split', 'COLLECTION', {
      amount: '800',
      paymentStatus: 'COLLECTED',
      parentEventId: 'book',
      contract: { allocations: [{ sourceId: 'book', amount: '500' }, { sourceId: 'other', amount: '300' }] },
    });
    assert.equal(bookingDepositTotal('book', [booking('book'), split]), 500);
    const charged = ok(svc('PAY_LATER', '2000'), [booking('book'), split]);
    assert.equal(charged.contract.receivedAmount, '500.0000');
  });

  it('obligationRemaining nets the applied deposit so a pay-later balance cannot be over-collected', () => {
    const events: OperatingEventRow[] = [booking('book', { estimatedAmount: '5000' }), deposit('d1', 'book', '1500')];
    const charged = ok(svc('PAY_LATER', '5000'), events);
    assert.equal(charged.contract.advanceApplied, true);
    const posted = charge('svc', 'book', '5000', { contract: charged.contract, paymentStatus: charged.paymentStatus });
    events.push(posted);
    assert.equal(obligationRemaining(posted, events, 'COLLECTION'), 3500);
    assert.match(failMsg({ eventType: 'COLLECTION', title: 'Balance', amount: '4000', parentEventId: 'svc' }, events), /more than the amount still open/i);
    ok({ eventType: 'COLLECTION', title: 'Balance', amount: '3500', parentEventId: 'svc' }, events);
  });

  it('a deposit that covers the charge posts no second COLLECTION (no double-counted cash)', () => {
    const covered = ok(svc('RECEIVED', '5000'), [booking('book', { estimatedAmount: '6000' }), deposit('d1', 'book', '6000')]);
    assert.equal(covered.paymentStatus, 'COLLECTED');
    assert.equal(covered.settleChild, null);
    assert.equal(covered.contract.advanceApplied, true);
    const partial = ok(svc('RECEIVED', '5000'), [booking('book'), deposit('d1', 'book', '1500')]);
    assert.deepEqual(partial.settleChild, { type: 'COLLECTION', amount: '3500.0000' });
  });

  it('does not force advanceApplied when no deposit exists', () => {
    const charged = ok({ ...svc('PAY_LATER', '1000'), contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', advanceApplied: true } }, [booking('book')]);
    assert.notEqual(charged.contract.advanceApplied, true);
  });

  it('approval creates the settlement child the pending charge still needs', () => {
    const history: OperatingEventRow[] = [booking('book'), deposit('d1', 'book', '1500')];
    const received = charge('svc', 'book', '5000', {
      approvalStatus: 'APPROVED',
      paymentStatus: 'COLLECTED',
      contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', receivedAmount: '5000.0000', advanceApplied: true },
    });
    assert.equal(consumerApprovalSettlement(received, [...history, received]), '3500.0000');
    const walkIn = charge('w', null, '800', { paymentStatus: 'COLLECTED', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', receivedAmount: '800.0000' } });
    assert.equal(consumerApprovalSettlement(walkIn, [walkIn]), '800.0000');
    const part = charge('p', null, '800', { contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '300.0000' } });
    assert.equal(consumerApprovalSettlement(part, [part]), '300.0000');
    const settled = row('c', 'COLLECTION', { amount: '300', paymentStatus: 'COLLECTED', parentEventId: 'p' });
    assert.equal(consumerApprovalSettlement(part, [part, settled]), null);
    const later = charge('l', null, '800');
    assert.equal(consumerApprovalSettlement(later, [later]), null);
  });
});

describe('P0-4 void, edit, lifecycle and stock bridge', () => {
  it('voiding a booking with deposits / charges or a charge with collections is 409 dependentEventIds', () => {
    const events = [booking('book'), deposit('d1', 'book', '500'), charge('svc', 'book', '1000'), row('col', 'COLLECTION', { amount: '200', paymentStatus: 'COLLECTED', parentEventId: 'svc' })];
    assert.deepEqual(consumerVoidDependents('book', events).map((r) => r.operatingEventId).sort(), ['d1', 'svc']);
    assert.deepEqual(consumerVoidDependents('svc', events).map((r) => r.operatingEventId), ['col']);
    assert.throws(
      () => assertConsumerNoDependents('book', events),
      (err: unknown) =>
        err instanceof AppError &&
        err.httpStatus === 409 &&
        JSON.stringify((err.details as { dependentEventIds: string[] }).dependentEventIds.sort()) === JSON.stringify(['d1', 'svc'])
    );
    assert.doesNotThrow(() => assertConsumerNoDependents('book', [booking('book'), deposit('d1', 'book', '500', { activityStatus: 'CANCELLED' })]));
  });

  it('a voided (CANCELLED) booking never blocks its slot', () => {
    const voided = booking('book', { appointmentStatus: 'CANCELLED' }, { activityStatus: 'CANCELLED' });
    assert.equal(slotConflict({ occurredAt: T(10, 15), contract: { staffName: 'Nisha' } }, [voided], { asOf: NOW }), null);
  });

  it('a finalized charge marks its booking COMPLETED (held slot released); closed bookings stay closed', () => {
    assert.deepEqual(consumerCompletionPatch(booking('b'), T(12)), { appointmentStatus: 'COMPLETED', completedAt: T(12) });
    assert.deepEqual(consumerCompletionPatch(booking('b', { appointmentStatus: null, holdStatus: 'HELD' }), T(12)), {
      appointmentStatus: 'COMPLETED',
      completedAt: T(12),
      holdStatus: 'RELEASED',
    });
    assert.equal(consumerCompletionPatch(booking('b', { appointmentStatus: 'COMPLETED' }), T(12)), null);
    assert.equal(consumerCompletionPatch(booking('b', { appointmentStatus: 'CANCELLED' }), T(12)), null);
  });

  it('enforces expectedVersion and merges the stored contract without replaying a stale action', () => {
    assert.throws(() => assertExpectedVersion(1, 2), (err: unknown) => err instanceof AppError && err.httpStatus === 409);
    assert.doesNotThrow(() => assertExpectedVersion(2, 2));
    const merged = consumerRevisionContract(
      booking('b', { appointmentAction: 'RESCHEDULE', estimatedAmount: '900' }),
      { appointmentAction: 'START' }
    );
    assert.equal(merged.appointmentAction, 'START');
    assert.equal(merged.staffName, 'Nisha');
    assert.equal(merged.estimatedAmount, '900');
    assert.equal(consumerRevisionContract(booking('b', { appointmentAction: 'RESCHEDULE' }), { staffName: 'Ravi' }).appointmentAction, null);
  });

  it('stock moves only once approved, never for a voided row', () => {
    assert.equal(inventoryMovesFor({ approvalStatus: 'PENDING' }), false);
    assert.equal(inventoryMovesFor({ approvalStatus: 'REJECTED' }), false);
    assert.equal(inventoryMovesFor({ approvalStatus: 'APPROVED' }), true);
    assert.equal(inventoryMovesFor({ approvalStatus: 'NONE', payload: { activityStatus: 'CANCELLED' } }), false);
  });

  it('set-stock posts the signed delta from the prior on-hand (bridge), never |X|', async () => {
    const up = recordingClient();
    await syncInventoryFromOperatingEvent(up.client, {
      companyId: 'c', momentId: 'm', eventId: 's1', eventType: 'STOCK', quantity: '8.0000',
      payload: { contract: { stockAction: 'SET', declaredQuantity: '8.0000', priorQuantity: '5.0000' } }, approvalStatus: 'NONE',
    });
    assert.deepEqual(up.inserts.map((r) => [r.kind, r.quantity]), [['ADJUSTMENT', '3.0000']]);
    const down = recordingClient();
    await syncInventoryFromOperatingEvent(down.client, {
      companyId: 'c', momentId: 'm', eventId: 's2', eventType: 'STOCK', quantity: '2.0000',
      payload: { contract: { stockAction: 'SET', declaredQuantity: '2.0000', priorQuantity: '5.0000' } },
    });
    assert.deepEqual(down.inserts.map((r) => [r.kind, r.quantity]), [['ADJUSTMENT', '-3.0000']]);
    const pending = recordingClient();
    await syncInventoryFromOperatingEvent(pending.client, {
      companyId: 'c', momentId: 'm', eventId: 's3', eventType: 'STOCK', quantity: '4', approvalStatus: 'PENDING',
      payload: { contract: { stockAction: 'REDUCE', stockReason: 'waste' } },
    });
    assert.equal(pending.inserts.length, 0);
    const voided = recordingClient();
    await syncInventoryFromOperatingEvent(voided.client, {
      companyId: 'c', momentId: 'm', eventId: 's4', eventType: 'STOCK', quantity: '0',
      payload: { activityStatus: 'CANCELLED', contract: { stockAction: 'SET', declaredQuantity: '9', priorQuantity: '5' } },
    });
    assert.equal(voided.inserts.length, 0);
    assert.equal(setStockDelta(5, 5), 0);
    assert.deepEqual(reversedMovement({ movement_kind: 'ADJUSTMENT', quantity: '-3.0000' }), { kind: 'ADJUSTMENT', quantity: '3.0000' });
    const planned = planInventoryMovements({ eventId: 'p', eventType: 'STOCK', quantity: '8', payload: { contract: { stockAction: 'SET', declaredQuantity: '8', priorQuantity: '10' } } });
    assert.equal(planned[0]?.quantity, '-2.0000');
  });

  it('a SET count records the server-owned prior on-hand; a voided count never overrides on-hand', () => {
    const history = [
      row('a', 'STOCK', { title: 'Shampoo', quantity: '5', contract: { stockAction: 'ADD', stockReason: 'opening' } }),
    ];
    const counted = ok({ eventType: 'STOCK', title: 'Shampoo', quantity: '8', contract: { stockAction: 'SET', stockReason: 'stocktake' } }, history);
    assert.equal(counted.contract.priorQuantity, '5.0000');
    const voidedSet = row('v', 'STOCK', {
      title: 'Shampoo',
      quantity: '0',
      activityStatus: 'CANCELLED',
      occurredAt: T(12),
      contract: { stockAction: 'SET', stockReason: 'stocktake', declaredQuantity: '0.0000' },
    });
    assert.equal(stockPositions([...history, voidedSet]).find((p) => p.item === 'Shampoo')?.onHand, 5);
  });

  it('reconciles purchase receipt quantity with the ordered lines', () => {
    const lines = [
      { itemName: 'Shampoo', quantity: '3', unit: 'pc', unitPrice: '100' },
      { itemName: 'Conditioner', quantity: '2', unit: 'pc', unitPrice: '150' },
    ];
    const received = ok({ eventType: 'PURCHASE', title: 'Supplies', counterpartyName: 'Supplier Co', lines, contract: { receiptState: 'RECEIVED', paymentState: 'PAID' } });
    assert.equal(received.contract.quantityReceived, '5.0000');
    assert.match(
      failMsg({ eventType: 'PURCHASE', title: 'Supplies', counterpartyName: 'Supplier Co', lines, contract: { receiptState: 'PART_RECEIVED', quantityReceived: '7', paymentState: 'PAID' } }),
      /cannot exceed the quantity ordered/i
    );
  });

  it('Story net sales use the taxable (ex-GST) basis and skip voided charges', () => {
    const gst = { taxableAmount: '1000.0000', gstTotal: '180.0000', invoiceTotal: '1180.0000' } as unknown as OperatingContract['gst'];
    const posted = charge('svc', null, '1180', { paymentStatus: 'COLLECTED', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', gst } });
    assert.equal(consumerTaxableValue(posted), 1000);
    const voided = charge('void', null, '0', { activityStatus: 'CANCELLED' });
    const facts = consumerStoryFacts({
      events: [posted, voided],
      businessName: 'BrightCare',
      periodLabel: 'Dec',
      start: '2026-12-01',
      end: '2026-12-31',
      currency: 'INR',
      includeGst: true,
    });
    assert.equal(facts.netSales, 1000);
    assert.equal(facts.chargeCount, 1);
    assert.equal(facts.gstOutput, 180);
  });
});

describe('P0-5 real CS06 overlap (staff + room)', () => {
  const create = (contract: OperatingContract, occurredAt = T(10, 30)) => ({
    eventType: 'APPOINTMENT',
    title: 'Color',
    counterpartyName: 'Asha',
    occurredAt,
    contract,
  });

  it('defaults endsAt to 60 minutes, honours an explicit end, and rejects end <= start', () => {
    assert.deepEqual(appointmentWindow(T(10), null), { ok: true, endsAt: T(11) });
    assert.deepEqual(appointmentWindow(T(10), T(10, 45)), { ok: true, endsAt: T(10, 45) });
    assert.equal(appointmentWindow(T(10), T(10)).ok, false);
    assert.match(failMsg(create({ endsAt: T(10) })), /end time must be after/i);
    assert.equal(ok(create({})).contract.endsAt, T(11, 30));
  });

  it('blocks staff and room overlap on create (with fieldErrors), ignoring cancelled / no-show / voided', () => {
    const existing = [booking('book')];
    const staffClash = failMsg(create({ staffName: 'Nisha', roomName: 'Chair 9' }), existing);
    assert.match(staffClash, /staff member already has an overlapping/i);
    const roomClash = failMsg(create({ staffName: 'Ravi', roomName: 'chair 1' }), existing);
    assert.match(roomClash, /room is already booked/i);
    assert.deepEqual(retailFieldErrors(roomClash), { roomName: roomClash, roomMasterId: roomClash });
    ok(create({ staffName: 'Nisha' }, T(11)), existing);
    for (const closed of [
      booking('x', { appointmentStatus: 'CANCELLED' }),
      booking('x', { appointmentStatus: 'NO_SHOW' }),
      booking('x', {}, { activityStatus: 'CANCELLED' }),
      booking('x', {}, { ledgerStatus: 'SUPERSEDED' }),
    ]) {
      ok(create({ staffName: 'Nisha', roomName: 'Chair 1' }), [closed]);
    }
  });

  it('a legacy booking without endsAt is a 60-minute slot, not a zero-length one', () => {
    const legacy = booking('legacy', { endsAt: null });
    assert.match(failMsg(create({ staffName: 'Nisha' }, T(10, 30)), [legacy]), /overlapping/i);
  });

  it('an active hold is busy (no double hold / booking); expired or rejected holds are not', () => {
    const hold = booking('hold', { appointmentStatus: null, holdStatus: 'HELD' });
    assert.match(failMsg(create({ holdStatus: 'HELD', roomName: 'Chair 1' }), [hold]), /room is already booked/i);
    assert.match(failMsg(create({ staffName: 'Nisha' }), [hold]), /overlapping/i);
    ok({ ...create({ staffName: 'Nisha' }), asOf: '2026-12-01T12:00:00.000Z' }, [hold]);
    ok(create({ staffName: 'Nisha' }), [booking('hold', { appointmentStatus: null, holdStatus: 'HELD' }, { approvalStatus: 'REJECTED' })]);
  });

  it('checks overlap on reschedule (keeping the booked duration) and on confirm-hold', () => {
    const mine = booking('mine', { staffName: 'Ravi', roomName: 'Chair 2', endsAt: T(13, 30) }, { occurredAt: T(13) });
    const other = booking('book');
    const moved = ok(
      { eventType: 'APPOINTMENT', title: 'Haircut', revisingId: 'mine', occurredAt: T(15), contract: { ...mine.contract, appointmentAction: 'RESCHEDULE' } },
      [mine, other]
    );
    assert.equal(moved.contract.endsAt, T(15, 30));
    const clash = failMsg(
      { eventType: 'APPOINTMENT', title: 'Haircut', revisingId: 'mine', occurredAt: T(10, 15), contract: { ...mine.contract, roomName: 'Chair 1', appointmentAction: 'RESCHEDULE' } },
      [mine, other]
    );
    assert.match(clash, /room is already booked/i);
    const held = booking('held', { appointmentStatus: null, holdStatus: 'HELD', staffName: 'Nisha', roomName: 'Chair 5' }, { occurredAt: T(10, 30), counterpartyName: null });
    assert.match(
      failMsg({ eventType: 'APPOINTMENT', title: 'Hold', revisingId: 'held', counterpartyName: 'Maya', contract: { appointmentAction: 'CONFIRM' } }, [held, other]),
      /overlapping/i
    );
  });

  it('checks staff and room overlap on transfer, including an active hold', () => {
    const mine = booking('mine', { staffName: 'Ravi', roomName: 'Chair 2' });
    const hold = booking('hold', { appointmentStatus: null, holdStatus: 'HELD', staffName: null, roomName: 'Chair 7' }, { occurredAt: T(10, 30) });
    assert.match(
      failMsg({ eventType: 'UPDATE', title: 'Reassign', parentEventId: 'mine', contract: { updateType: 'STAFF_ROOM', roomName: 'Chair 7' } }, [mine, hold]),
      /room is already booked/i
    );
    assert.match(
      failMsg({ eventType: 'UPDATE', title: 'Reassign', parentEventId: 'mine', contract: { updateType: 'STAFF_ROOM', staffName: 'Nisha' } }, [mine, booking('book', { roomName: 'Chair 1' })]),
      /staff member already has an overlapping/i
    );
    ok({ eventType: 'UPDATE', title: 'Reassign', parentEventId: 'mine', contract: { updateType: 'STAFF_ROOM', roomName: 'Chair 8' } }, [mine, hold]);
  });
});
