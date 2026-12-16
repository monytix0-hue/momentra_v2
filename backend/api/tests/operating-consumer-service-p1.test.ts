/**
 * Consumer Services (CONSUMER_SERVICE, BrightCare) Phase 2 / P1 — DB-free coverage of every P1
 * capability through the same validators, projections, invoice helpers and stock bridge the API
 * path (recordOperatingEvent / reviseOperatingEvent / getOperatingDocument / widgets) calls.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PoolClient } from 'pg';
import type { OperatingEventRow } from '../src/modules/business/operating-catalog';
import {
  consumerVoidDependents,
  obligationRemaining,
  parseOperatingContract,
  retailFieldErrors,
  slotConflict,
  validateRetailWrite,
  type OperatingContract,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';
import {
  applyConsumerBookingDefaults,
  consumerCancelDependents,
  consumerClientHistory,
  consumerCustomerCredit,
  consumerHoldExpired,
  consumerInvoiceExtras,
  consumerInvoiceNumber,
  consumerLowStock,
  consumerMasterPayloadCheck,
  consumerP1Projection,
  consumerPackageBalance,
  consumerSlotGrid,
  consumerStaffPerformance,
  consumerTodaySchedule,
  consumerWidgetDetail,
  consumerWinBack,
  istDay,
  type ConsumerMasterLike,
} from '../src/modules/business/operating-consumer-service-p1';
import { consumerApprovalSettlement, recordOperatingEventSchema } from '../src/modules/business/operating-service';
import { planInventoryMovements, syncInventoryFromOperatingEvent } from '../src/modules/business/inventory-bridge';
import { consumerTaxableValue } from '../src/modules/story/consumer-story-v3';

const NOW = '2026-12-02T04:30:00.000Z'; // 10:00 IST, 2 Dec 2026
const SVC = '11111111-1111-4111-8111-111111111111';
const PKG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const SHAMPOO = '44444444-4444-4444-8444-444444444444';
const SERUM = '55555555-5555-4555-8555-555555555555';
const GRANT = '66666666-6666-4666-8666-666666666666';

const masters: ConsumerMasterLike[] = [
  {
    id: SVC,
    kind: 'SERVICE',
    name: 'Haircut',
    payload: {
      durationMinutes: 45,
      sacCode: '999721',
      consumablesRecipe: [{ itemMasterId: SHAMPOO, itemName: 'Shampoo', qtyPerService: '0.05', unit: 'L' }],
    },
  },
  { id: PKG, kind: 'SERVICE', name: 'Spa 5-pack', payload: { packageSessions: 5, packageValidityDays: 90, sacCode: '999722' } },
  { id: STAFF, kind: 'STAFF', name: 'Nisha', payload: { commissionRatePct: '10' } },
  { id: SHAMPOO, kind: 'CONSUMABLE', name: 'Shampoo', unit: 'L', payload: { reorderLevel: '1' } },
  { id: SERUM, kind: 'SKU', name: 'Hair serum', unit: 'pc', payload: { reorderLevel: '2' } },
];

function row(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: fields.amount ?? null,
    currencyCode: 'INR',
    counterpartyName: fields.counterpartyName === undefined ? 'Maya' : fields.counterpartyName,
    channelName: fields.channelName ?? 'Walk-in',
    paymentRelevance: 'NONE',
    paymentStatus: fields.paymentStatus ?? 'NONE',
    approvalStatus: fields.approvalStatus ?? 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: fields.occurredAt ?? '2026-12-02T05:00:00.000Z',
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
    ...fields,
    contract: { appointmentStatus: 'BOOKED', staffName: 'Nisha', staffMasterId: STAFF, roomName: 'Chair 1', endsAt: '2026-12-02T05:45:00.000Z', ...contract },
  });
const deposit = (id: string, bookingId: string, amount: string) =>
  row(id, 'COLLECTION', { amount, paymentStatus: 'COLLECTED', parentEventId: bookingId, contract: { allocations: [{ sourceId: bookingId, amount }] } });
const charge = (id: string, amount: string, contract: OperatingContract = {}, fields: Partial<OperatingEventRow> = {}) =>
  row(id, 'SERVICE', {
    title: 'Haircut',
    amount,
    paymentStatus: 'COLLECTED',
    ...fields,
    contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', receivedAmount: amount, ...contract },
  });

type Input = Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>;
function check(input: Input, existing: RetailEvent[]) {
  return validateRetailWrite(
    { amount: null, asOf: NOW, subtype: 'CONSUMER_SERVICE', consumerMasters: masters, channelName: 'Walk-in', counterpartyName: 'Maya', occurredAt: NOW, ...input },
    existing
  );
}
function ok(input: Input, existing: RetailEvent[] = []) {
  const checked = check(input, existing);
  assert.equal(checked.ok, true, checked.ok ? '' : checked.message);
  if (!checked.ok) throw new Error('unreachable');
  return checked;
}
function failMsg(input: Input, existing: RetailEvent[] = []): string {
  const checked = check(input, existing);
  assert.equal(checked.ok, false, 'expected the write to be refused');
  return checked.ok ? '' : checked.message;
}

function recordingClient() {
  const inserts: Array<{ kind: string; quantity: string; productId: string | null; note: string | null }> = [];
  const client = {
    async query(sql: string, params: unknown[] = []) {
      if (/INSERT INTO business\.business_inventory_movement/.test(sql)) {
        inserts.push({ kind: String(params[5]), quantity: String(params[6]), productId: (params[2] as string | null) ?? null, note: (params[8] as string | null) ?? null });
        return { rows: [{ inventory_movement_id: `m${inserts.length}` }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  } as unknown as PoolClient;
  return { client, inserts };
}

describe('P1-1 service duration, slot grid, hold expiry, IST Today\'s Schedule', () => {
  it('derives endsAt from the SERVICE master duration (fallback 60 min) and keeps an explicit end', () => {
    const c1 = applyConsumerBookingDefaults({ occurredAt: '2026-12-02T05:00:00.000Z', title: 'Haircut', contract: {}, masters });
    assert.equal(c1.endsAt, '2026-12-02T05:45:00.000Z');
    assert.equal(c1.serviceMasterId, SVC);
    const c2 = applyConsumerBookingDefaults({ occurredAt: '2026-12-02T05:00:00.000Z', title: 'Facial', contract: {}, masters });
    assert.equal(c2.endsAt, '2026-12-02T06:00:00.000Z');
    const c3 = applyConsumerBookingDefaults({ occurredAt: '2026-12-02T05:00:00.000Z', title: 'Haircut', contract: { endsAt: '2026-12-02T05:30:00.000Z' }, masters });
    assert.equal(c3.endsAt, '2026-12-02T05:30:00.000Z');
    const booked = ok({ eventType: 'APPOINTMENT', title: 'Haircut', occurredAt: '2026-12-02T05:00:00.000Z', contract: { ...c1, staffName: 'Nisha' } });
    assert.equal(booked.contract.endsAt, '2026-12-02T05:45:00.000Z');
    assert.equal(booked.contract.appointmentStatus, 'BOOKED');
  });

  it('treats a hold past holdExpiresAt as expired: it frees the slot for a new booking', () => {
    const asOf = Date.parse(NOW);
    const expired = booking('h1', { holdStatus: 'HELD', appointmentStatus: null, holdExpiresAt: '2026-12-02T04:00:00.000Z' }, { occurredAt: '2026-12-02T06:00:00.000Z' });
    const active = booking('h2', { holdStatus: 'HELD', appointmentStatus: null, holdExpiresAt: '2026-12-02T05:00:00.000Z', endsAt: '2026-12-02T07:00:00.000Z' }, { occurredAt: '2026-12-02T06:00:00.000Z' });
    assert.equal(consumerHoldExpired(expired, asOf), true);
    assert.equal(consumerHoldExpired(active, asOf), false);
    const candidate = { occurredAt: '2026-12-02T06:00:00.000Z', contract: { staffName: 'Nisha', endsAt: '2026-12-02T06:45:00.000Z' } };
    assert.equal(slotConflict(candidate, [expired], { asOf: NOW }), null);
    assert.match(String(slotConflict(candidate, [active], { asOf: NOW })), /overlapping/);
  });

  it('builds an IST staff / room slot grid where bookings and active holds are busy and expired holds are free', () => {
    const events = [
      booking('b1', { endsAt: '2026-12-02T05:45:00.000Z' }, { occurredAt: '2026-12-02T05:00:00.000Z' }), // 10:30–11:15 IST
      booking('h1', { holdStatus: 'HELD', appointmentStatus: null, holdExpiresAt: '2026-12-02T04:00:00.000Z', endsAt: '2026-12-02T07:00:00.000Z' }, { occurredAt: '2026-12-02T06:30:00.000Z' }),
    ];
    const grid = consumerSlotGrid({ events, masters, asOf: NOW });
    assert.equal(grid.day, '2026-12-02');
    assert.equal(grid.timeZone, 'Asia/Kolkata');
    const nisha = grid.staff.find((s) => s.name === 'Nisha')!;
    assert.equal(nisha.bookedMinutes, 45);
    const busy = nisha.slots.filter((s) => !s.free).map((s) => s.label);
    assert.deepEqual(busy, ['10:30', '11:00']);
    assert.equal(nisha.slots.find((s) => s.label === '12:00')?.free, true, 'expired hold frees 12:00 IST');
    assert.ok(grid.rooms.some((r) => r.name === 'Chair 1' && r.bookedMinutes === 45));
  });

  it("Today's Schedule uses the IST day and drops cancelled, no-show, voided and held rows", () => {
    const events = [
      booking('late', {}, { occurredAt: '2026-12-01T19:00:00.000Z' }), // 00:30 IST on 2 Dec
      booking('utcToday', {}, { occurredAt: '2026-12-01T18:00:00.000Z' }), // 23:30 IST on 1 Dec
      booking('early', {}, { occurredAt: '2026-12-02T03:30:00.000Z' }),
      booking('x1', { appointmentStatus: 'CANCELLED' }, { occurredAt: '2026-12-02T06:00:00.000Z' }),
      booking('x2', { appointmentStatus: 'NO_SHOW' }, { occurredAt: '2026-12-02T06:00:00.000Z' }),
      booking('x3', {}, { occurredAt: '2026-12-02T06:00:00.000Z', activityStatus: 'CANCELLED' }),
      booking('x4', { holdStatus: 'HELD', appointmentStatus: null }, { occurredAt: '2026-12-02T06:00:00.000Z' }),
    ];
    assert.deepEqual(consumerTodaySchedule(events, NOW).map((r) => r.operatingEventId), ['late', 'early']);
    assert.equal(istDay('2026-12-01T19:00:00.000Z'), '2026-12-02');
  });
});

describe('P1-2 cancel / no-show fee and deposit disposition', () => {
  const b = booking('b1', { estimatedAmount: '1000.0000' });
  const dep = deposit('d1', 'b1', '500.0000');
  const cancel = (extra: OperatingContract, action: 'CANCEL' | 'NO_SHOW' = 'CANCEL') =>
    ok({ eventType: 'APPOINTMENT', title: 'Haircut', revisingId: 'b1', contract: { ...b.contract, appointmentAction: action, ...extra } }, [b, dep]);

  it('REFUND keeps the fee and refunds the rest; CREDIT credits the rest to the client', () => {
    const refund = cancel({ depositDisposition: 'REFUND', cancellationFee: '200' });
    assert.equal(refund.contract.appointmentStatus, 'CANCELLED');
    assert.equal(refund.contract.depositRetained, '200.0000');
    assert.equal(refund.contract.depositRefunded, '300.0000');
    assert.equal(refund.contract.depositCredited, '0.0000');
    const credit = cancel({ depositDisposition: 'CREDIT', cancellationFee: '100' });
    assert.equal(credit.contract.depositCredited, '400.0000');
    const cancelled = { ...b, contract: credit.contract };
    assert.equal(consumerCustomerCredit('Maya', [cancelled, dep]).balance, 400);
  });

  it('FORFEIT retains the whole deposit; NO_SHOW records noShowFee and a fee above the deposit as feeDue', () => {
    const forfeit = cancel({ depositDisposition: 'FORFEIT' }, 'NO_SHOW');
    assert.equal(forfeit.contract.appointmentStatus, 'NO_SHOW');
    assert.equal(forfeit.contract.depositRetained, '500.0000');
    assert.equal(forfeit.contract.noShowFee, '500.0000');
    const over = cancel({ depositDisposition: 'REFUND', cancellationFee: '700' });
    assert.equal(over.contract.depositRetained, '500.0000');
    assert.equal(over.contract.depositRefunded, '0.0000');
    assert.equal(over.contract.feeDue, '200.0000');
  });

  it('still blocks an unaddressed cancel that would orphan a deposit, but not one with a disposition', () => {
    const dependents = consumerVoidDependents('b1', [b, dep]);
    assert.equal(dependents.length, 1);
    const plain = cancel({});
    assert.equal(consumerCancelDependents(plain.contract, dependents).length, 1, 'no disposition → 409');
    const addressed = cancel({ depositDisposition: 'REFUND' });
    assert.equal(consumerCancelDependents(addressed.contract, dependents).length, 0);
    const withCharge = [...dependents, charge('c1', '300.0000', {}, { parentEventId: 'b1' })];
    assert.equal(consumerCancelDependents(addressed.contract, withCharge).length, 1, 'a charge still blocks');
  });
});

describe('P1-3 packages: grant, redemption, expiry and over-redemption guards', () => {
  const grantRow = charge(GRANT, '4000.0000', {
    serviceMasterId: PKG,
    packageGrant: { packageMasterId: PKG, totalSessions: 5, validUntil: '2027-03-02' },
  }, { title: 'Spa 5-pack', occurredAt: '2026-12-02T05:00:00.000Z' });
  const redeemed = (n: number) =>
    Array.from({ length: n }, (_, i) => charge(`r${i}`, '0.0000', { packageRedemption: { grantEventId: GRANT, sessionNumber: i + 1 } }, { title: 'Spa' }));

  it('sells a package with sessions + validity from the SERVICE master', () => {
    const sold = ok({ eventType: 'SERVICE', title: 'Spa 5-pack', amount: '4000', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', packageGrant: { packageMasterId: PKG, totalSessions: 0, validUntil: null } } });
    assert.deepEqual(sold.contract.packageGrant, { packageMasterId: PKG, totalSessions: 5, validUntil: '2027-03-02' });
    assert.equal(sold.contract.sacCode, '999722');
    assert.equal(sold.contract.consumableIssues ?? null, null, 'selling a package consumes nothing');
    assert.match(failMsg({ eventType: 'SERVICE', title: 'Spa 5-pack', amount: '4000', counterpartyName: 'Walk-in', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', packageGrant: { packageMasterId: PKG, totalSessions: 5, validUntil: null } } }), /named client/);
  });

  it('redeems the next session at zero amount and tracks the remaining balance', () => {
    const r = ok({ eventType: 'SERVICE', title: 'Spa', amount: '0', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', packageRedemption: { grantEventId: GRANT, sessionNumber: null } } }, [grantRow, ...redeemed(2)]);
    assert.deepEqual(r.contract.packageRedemption, { grantEventId: GRANT, sessionNumber: 3, totalSessions: 5 });
    assert.equal(r.amount, '0.0000');
    const balance = consumerPackageBalance(grantRow, [grantRow, ...redeemed(2)], Date.parse(NOW));
    assert.equal(balance.remainingSessions, 3);
    assert.equal(balance.label, '2 of 5 used');
  });

  it('refuses over-redemption, expired packages, the wrong session number and another client', () => {
    const base = { eventType: 'SERVICE' as const, title: 'Spa', amount: '0', contract: { entryMode: 'QUICK' as const, paymentState: 'RECEIVED' as const, packageRedemption: { grantEventId: GRANT, sessionNumber: null } } };
    assert.match(failMsg(base, [grantRow, ...redeemed(5)]), /All sessions in this package are used/);
    assert.match(failMsg({ ...base, occurredAt: '2027-03-05T05:00:00.000Z' }, [grantRow]), /expired/);
    assert.match(failMsg({ ...base, contract: { ...base.contract, packageRedemption: { grantEventId: GRANT, sessionNumber: 4 } } }, [grantRow]), /Next session on this package is 1 of 5/);
    assert.match(failMsg({ ...base, counterpartyName: 'Ravi' }, [grantRow]), /another client/);
    const voided = { ...grantRow, activityStatus: 'CANCELLED' };
    assert.match(failMsg(base, [voided]), /active package/);
  });
});

describe('P1-4 tips, bill discount, split tender, retail add-ons, recipe stock and low stock', () => {
  const lines = [
    { itemName: 'Haircut', quantity: '1', unit: 'service', unitPrice: '1000', masterId: SVC },
    { itemName: 'Hair serum', quantity: '2', unit: 'pc', unitPrice: '250', lineKind: 'RETAIL', itemMasterId: SERUM },
  ];
  const itemized = (contract: OperatingContract) =>
    ({ eventType: 'SERVICE' as const, title: 'Haircut', lines, contract: { entryMode: 'ITEMIZED' as const, paymentState: 'RECEIVED' as const, ...contract } });

  it('applies bill discount before tax, adds the tip, validates split tender and stamps stock issues', () => {
    const r = ok(itemized({ billDiscountAmount: '100', tipAmount: '50', splitPayments: [{ method: 'UPI', amount: '1000' }, { method: 'CASH', amount: '450' }] }));
    assert.equal(r.amount, '1450.0000');
    assert.equal(r.contract.grossAmount, '1500.0000');
    assert.equal(r.contract.billDiscountAmount, '100.0000');
    assert.equal(r.contract.tipAmount, '50.0000');
    assert.equal(r.contract.receivedAmount, '1450.0000');
    assert.equal(r.paymentStatus, 'COLLECTED');
    assert.deepEqual(r.contract.splitPayments, [{ method: 'UPI', amount: '1000.0000' }, { method: 'CASH', amount: '450.0000' }]);
    assert.deepEqual(
      r.contract.consumableIssues?.map((i) => [i.source, i.itemMasterId, i.quantity]),
      [['RETAIL', SERUM, '2.0000'], ['RECIPE', SHAMPOO, '0.0500']]
    );
    assert.equal(r.contract.sacCode, '999721');
  });

  it('refuses a split that does not add up, a discount above the bill, a negative tip and retail on a quick charge', () => {
    assert.match(failMsg(itemized({ splitPayments: [{ method: 'UPI', amount: '100' }] })), /Split payments must add up/);
    assert.match(failMsg(itemized({ billDiscountAmount: '2000' })), /Bill discount cannot be more/);
    assert.match(failMsg(itemized({ tipAmount: '-5' })), /Tip cannot be negative/);
    assert.match(failMsg({ eventType: 'SERVICE', title: 'Haircut', amount: '500', lines: [lines[1]!], contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' } }), /Retail add-ons need an itemized charge/);
    assert.deepEqual(retailFieldErrors('Split payments must add up to the amount received.'), { splitPayments: 'Split payments must add up to the amount received.' });
  });

  it('posts ISSUE movements for retail + recipe only once approved, and the tip never counts as sales', async () => {
    const r = ok(itemized({ tipAmount: '50' }));
    const payload = { contract: r.contract };
    const planned = planInventoryMovements({ eventId: 'c1', eventType: 'SERVICE', quantity: r.quantity, payload });
    assert.deepEqual(planned.map((m) => [m.kind, m.productId, m.quantity]), [['ISSUE', SERUM, '2.0000'], ['ISSUE', SHAMPOO, '0.0500']]);
    const live = recordingClient();
    await syncInventoryFromOperatingEvent(live.client, { companyId: 'co', momentId: 'm', eventId: 'c1', eventType: 'SERVICE', quantity: r.quantity, payload, approvalStatus: 'NONE' });
    assert.equal(live.inserts.length, 2);
    const pending = recordingClient();
    await syncInventoryFromOperatingEvent(pending.client, { companyId: 'co', momentId: 'm', eventId: 'c2', eventType: 'SERVICE', quantity: r.quantity, payload, approvalStatus: 'PENDING' });
    assert.equal(pending.inserts.length, 0, 'pending charges move no stock');
    assert.equal(consumerTaxableValue({ amount: r.amount, contract: r.contract }), 1500);
  });

  it('raises low-stock alerts from reorderLevel after recipe + retail issues', () => {
    const r = ok(itemized({}));
    const posted = charge('c1', r.amount!, r.contract, { lines });
    const alerts = consumerLowStock({ masters, positions: [{ item: 'Shampoo', onHand: 1.02 }, { item: 'Hair serum', onHand: 5 }], events: [posted] });
    assert.deepEqual(alerts.map((a) => [a.itemName, a.onHand]), [['Shampoo', 0.97]]);
    const tight = consumerLowStock({ masters, positions: [{ item: 'Shampoo', onHand: 3 }, { item: 'Hair serum', onHand: 3 }], events: [posted] });
    assert.deepEqual(tight.map((a) => [a.itemName, a.onHand, a.shortBy]), [['Hair serum', 1, 1]]);
  });
});

describe('P1-5 RETURN refunds, credit notes and customer credit balance', () => {
  const paid = charge('c1', '1000.0000');
  const refund = (amount: string, disposition: 'CASH_REFUND' | 'CUSTOMER_CREDIT', parent = 'c1') =>
    ({ eventType: 'RETURN' as const, title: 'Refund', amount, parentEventId: parent, contract: { refundDisposition: disposition } });

  it('refunds a posted charge in cash up to the money it took', () => {
    const r = ok(refund('300', 'CASH_REFUND'), [paid]);
    assert.equal(r.paymentStatus, 'PAID');
    assert.equal(r.contract.returnDirection, 'CUSTOMER');
    const refunded = row('ret1', 'RETURN', { amount: '300.0000', parentEventId: 'c1', contract: r.contract });
    assert.match(failMsg(refund('800', 'CASH_REFUND'), [paid, refunded]), /more than the refundable amount/);
    assert.match(failMsg({ ...refund('100', 'CASH_REFUND'), contract: {} }, [paid]), /cash refund or customer credit/);
    assert.equal(consumerVoidDependents('c1', [paid, refunded]).length, 1, 'a refunded charge cannot be voided silently');
  });

  it('a pay-later charge refund never reduces its open receivable', () => {
    const unpaid = charge('c2', '1000.0000', { paymentState: 'PART_PAID', receivedAmount: '400.0000' }, { paymentStatus: 'PENDING' });
    const refunded = row('ret2', 'RETURN', { amount: '100.0000', parentEventId: 'c2', contract: { refundDisposition: 'CASH_REFUND' } });
    assert.equal(obligationRemaining(unpaid, [unpaid, refunded], 'COLLECTION'), 600);
  });

  it('credit notes build the customer credit balance, which a later charge can apply', () => {
    const r = ok(refund('300', 'CUSTOMER_CREDIT'), [paid]);
    const note = row('ret1', 'RETURN', { amount: r.amount, parentEventId: 'c1', contract: r.contract });
    assert.equal(consumerCustomerCredit('Maya', [paid, note]).balance, 300);
    const next = ok({ eventType: 'SERVICE', title: 'Haircut', amount: '500', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', customerCreditApplied: '200' } }, [paid, note]);
    assert.equal(next.contract.customerCreditApplied, '200.0000');
    assert.equal(next.contract.receivedAmount, '500.0000');
    assert.deepEqual(next.settleChild, { type: 'COLLECTION', amount: '300.0000' });
    assert.match(failMsg({ eventType: 'SERVICE', title: 'Haircut', amount: '500', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', customerCreditApplied: '400' } }, [paid, note]), /more than the client balance/);
    const posted = charge('c3', '500.0000', next.contract);
    assert.equal(consumerCustomerCredit('Maya', [paid, note, posted]).balance, 100);
    assert.equal(consumerApprovalSettlement(posted, [paid, note, posted]), '300.0000');
  });

  it('refunds an excess booking deposit (deposit above the charge) and caps it', () => {
    const b = booking('b1', { appointmentStatus: 'COMPLETED' });
    const dep = deposit('d1', 'b1', '500.0000');
    const billed = charge('c4', '300.0000', { advanceApplied: true }, { parentEventId: 'b1' });
    const events = [b, dep, billed];
    assert.equal(consumerCustomerCredit('Maya', events).balance, 200);
    const r = ok(refund('200', 'CASH_REFUND', 'b1'), events);
    const back = row('ret3', 'RETURN', { amount: r.amount, parentEventId: 'b1', contract: r.contract });
    assert.equal(consumerCustomerCredit('Maya', [...events, back]).balance, 0);
    assert.match(failMsg(refund('250', 'CASH_REFUND', 'b1'), events), /more than the refundable amount/);
  });
});

describe('P1-6 GST invoices: sequential numbers, SAC, deposit / tip / discount / split', () => {
  it('numbers posted, non-void charges SVC-YYYY-0001 per IST year and skips voided or pending rows', () => {
    const events = [
      charge('a', '100.0000', {}, { occurredAt: '2026-01-05T05:00:00.000Z' }),
      charge('v', '100.0000', {}, { occurredAt: '2026-02-05T05:00:00.000Z', activityStatus: 'CANCELLED' }),
      charge('b', '100.0000', {}, { occurredAt: '2026-03-05T05:00:00.000Z' }),
      charge('p', '100.0000', {}, { occurredAt: '2026-03-06T05:00:00.000Z', approvalStatus: 'PENDING' }),
      charge('n', '100.0000', {}, { occurredAt: '2026-12-31T19:00:00.000Z' }), // 1 Jan 2027 IST
    ];
    assert.equal(consumerInvoiceNumber('a', events), 'SVC-2026-0001');
    assert.equal(consumerInvoiceNumber('b', events), 'SVC-2026-0002');
    assert.equal(consumerInvoiceNumber('v', events), null);
    assert.equal(consumerInvoiceNumber('p', events), null);
    assert.equal(consumerInvoiceNumber('n', events), 'SVC-2027-0001');
  });

  it('shows SAC, deposit applied, tip, bill discount and split tender on the invoice', () => {
    const b = booking('b1');
    const dep = deposit('d1', 'b1', '300.0000');
    const c = charge('c1', '1450.0000', {
      advanceApplied: true,
      tipAmount: '50.0000',
      billDiscountAmount: '100.0000',
      grossAmount: '1500.0000',
      splitPayments: [{ method: 'UPI', amount: '1150.0000' }],
    }, { parentEventId: 'b1', lines: [{ itemName: 'Haircut', quantity: '1', unit: 'service', unitPrice: '1000', masterId: SVC }, { itemName: 'Hair serum', quantity: '2', unit: 'pc', unitPrice: '250', lineKind: 'RETAIL', itemMasterId: SERUM }] });
    const extras = consumerInvoiceExtras(c, [b, dep, c], masters);
    assert.equal(extras.invoiceNumber, 'SVC-2026-0001');
    assert.equal(extras.sacCode, '999721');
    assert.deepEqual(extras.lineSacCodes.map((l) => l.sacCode), ['999721', null]);
    assert.equal(extras.depositApplied, '300.0000');
    assert.equal(extras.tipAmount, '50.0000');
    assert.equal(extras.billDiscountAmount, '100.0000');
    assert.equal(extras.grossAmount, '1500.0000');
    assert.equal(extras.splitPayments.length, 1);
  });
});

describe('P1-7 staff utilization / commission, client history and win-back', () => {
  it('computes booked / completed minutes and commission on ex-tip value net of refunds', () => {
    const done = booking('b1', { appointmentStatus: 'COMPLETED' });
    const open = booking('b2', { endsAt: '2026-12-02T08:00:00.000Z' }, { occurredAt: '2026-12-02T07:00:00.000Z' });
    const c = charge('c1', '1450.0000', { tipAmount: '50.0000' }, { parentEventId: 'b1' });
    const back = row('r1', 'RETURN', { amount: '400.0000', parentEventId: 'c1', contract: { refundDisposition: 'CASH_REFUND' } });
    const [nisha] = consumerStaffPerformance({ events: [done, open, c, back], masters, asOf: NOW });
    assert.equal(nisha!.staffName, 'Nisha');
    assert.equal(nisha!.bookedMinutes, 105);
    assert.equal(nisha!.completedMinutes, 45);
    assert.equal(nisha!.completionPct, 43);
    assert.equal(nisha!.commissionBase, '1000.0000');
    assert.equal(nisha!.commissionEarned, '100.0000');
    assert.equal(nisha!.tips, '50.0000');
    const tipsToo = masters.map((m) => (m.id === STAFF ? { ...m, payload: { ...m.payload, commissionOnTips: true } } : m));
    assert.equal(consumerStaffPerformance({ events: [done, c, back], masters: tipsToo, asOf: NOW })[0]!.commissionEarned, '105.0000');
    assert.equal(consumerStaffPerformance({ events: [done, c], masters, asOf: NOW, financeVisible: false })[0]!.commissionEarned, null);
  });

  it('builds visit history and a win-back list of clients lapsed more than 30 and 60 IST days', () => {
    const events = [
      charge('m1', '500.0000', {}, { counterpartyName: 'Maya', occurredAt: '2026-11-22T05:00:00.000Z' }),
      charge('m2', '700.0000', {}, { counterpartyName: 'Maya', occurredAt: '2026-11-25T05:00:00.000Z' }),
      charge('r1', '400.0000', {}, { counterpartyName: 'Ravi', occurredAt: '2026-10-18T05:00:00.000Z' }),
      charge('a1', '900.0000', {}, { counterpartyName: 'Asha', occurredAt: '2026-09-01T05:00:00.000Z' }),
      charge('w1', '100.0000', {}, { counterpartyName: 'Walk-in', occurredAt: '2026-09-01T05:00:00.000Z' }),
    ];
    const history = consumerClientHistory({ events, asOf: NOW });
    const maya = history.find((c) => c.clientName === 'Maya')!;
    assert.equal(maya.visits, 2);
    assert.equal(maya.totalSpend, '1200.0000');
    assert.equal(maya.lastVisit, '2026-11-25');
    assert.equal(maya.daysSinceLastVisit, 7);
    assert.equal(history.some((c) => c.clientName === 'Walk-in'), false);
    const winBack = consumerWinBack(history);
    assert.deepEqual(winBack.over30.map((c) => c.clientName), ['Ravi']);
    assert.deepEqual(winBack.over60.map((c) => c.clientName), ['Asha']);
  });

  it('exposes the P1 projection on Consumer widgets and hides money for non-finance roles', () => {
    const events = [booking('b1'), charge('c1', '500.0000', {}, { parentEventId: 'b1' })];
    const block = consumerP1Projection({ events, masters, positions: [], asOf: NOW, financeVisible: false });
    assert.equal(block.timeZone, 'Asia/Kolkata');
    assert.equal(block.today, '2026-12-02');
    assert.equal(block.clients[0]!.totalSpend, null);
    assert.equal(block.deposits.retained, null);
    assert.ok(consumerWidgetDetail('L01', block)?.slotGrid);
    assert.ok(consumerWidgetDetail('L04', block)?.lowStock);
    assert.ok(consumerWidgetDetail('M03', block)?.winBack);
    assert.ok(consumerWidgetDetail('M04', block)?.packages);
    assert.equal(consumerWidgetDetail('P05', block), null);
  });
});

describe('P1-8 masters + JSON contract (no migration)', () => {
  it('validates SERVICE duration / SAC / package / recipe, STAFF commission and reorder level', () => {
    const svc = consumerMasterPayloadCheck('SERVICE', { durationMinutes: '45', sacCode: ' 999721 ', packageSessions: 5, consumablesRecipe: [{ itemMasterId: SHAMPOO, qtyPerService: '0.05', unit: 'L' }] });
    assert.equal(svc.ok, true);
    if (svc.ok) assert.equal(svc.payload?.durationMinutes, 45);
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['SERVICE', { durationMinutes: 2 }, 'durationMinutes'],
      ['SERVICE', { sacCode: 'ABC' }, 'sacCode'],
      ['SERVICE', { consumablesRecipe: [{ itemMasterId: SHAMPOO, qtyPerService: '0' }] }, 'consumablesRecipe'],
      ['STAFF', { durationMinutes: 30 }, 'durationMinutes'],
      ['STAFF', { commissionRatePct: '120' }, 'commissionRatePct'],
      ['SERVICE', { commissionRatePct: '10' }, 'commissionRatePct'],
      ['STAFF', { reorderLevel: '2' }, 'reorderLevel'],
    ];
    for (const [kind, payload, field] of cases) {
      const res = consumerMasterPayloadCheck(kind, payload);
      assert.equal(res.ok, false, JSON.stringify(payload));
      if (!res.ok) assert.equal(res.field, field);
    }
    assert.equal(consumerMasterPayloadCheck('CONSUMABLE', { reorderLevel: '1.5' }).ok, true);
  });

  it('persists P1 keys only when present and refuses server-owned keys on input', () => {
    const parsed = parseOperatingContract({ tipAmount: '50', splitPayments: [{ method: 'upi', amount: '10' }], depositDisposition: 'credit', packageRedemption: { grantEventId: GRANT } });
    assert.equal(parsed?.tipAmount, '50');
    assert.deepEqual(parsed?.splitPayments, [{ method: 'UPI', amount: '10' }]);
    assert.equal(parsed?.depositDisposition, 'CREDIT');
    assert.equal(parsed?.packageRedemption?.grantEventId, GRANT);
    assert.equal('tipAmount' in (parseOperatingContract({ entryMode: 'QUICK' }) ?? {}), false);
    const good = recordOperatingEventSchema.safeParse({
      eventType: 'SERVICE',
      title: 'Haircut',
      lines: [{ itemName: 'Serum', quantity: '1', unit: 'pc', unitPrice: '250', lineKind: 'RETAIL', itemMasterId: SERUM }],
      contract: { tipAmount: '50', billDiscountAmount: '10', splitPayments: [{ method: 'UPI', amount: '10' }], customerCreditApplied: '5', packageRedemption: { grantEventId: GRANT, sessionNumber: 2 } },
    });
    assert.equal(good.success, true, good.success ? '' : JSON.stringify(good.error.issues));
    const bad = recordOperatingEventSchema.safeParse({ eventType: 'APPOINTMENT', title: 'x', contract: { depositRetained: '500' } });
    assert.equal(bad.success, false);
  });
});
