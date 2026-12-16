import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  quickAddsForSubtype,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  matchingIdempotency,
  obligationRemaining,
  stockPositions,
  validateRetailWrite,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';

function prefs(subtype: string, budget = '', target = '') {
  return normalizeOperatingPreferences(
    'RETAIL_CONSUMER',
    {
      subtype,
      identityName: subtype,
      partyName: subtype,
      monthlyBudget: budget,
      monthlyTarget: target,
      targetMetric: 'REVENUE',
      channels: subtype === 'CONSUMER_SERVICE' ? ['Walk-in'] : ['Store'],
      startDate: '2026-10-01',
    },
    { userId: 'u', displayName: 'Asha' }
  );
}

function event(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: 'Store',
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: '2026-10-10T10:00:00.000Z',
    ...fields,
  };
}

function asRetail(events: OperatingEventRow[]): RetailEvent[] {
  return events.map((row) => ({
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    amount: row.amount,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    quantity: row.quantity ?? null,
    unit: row.unit ?? null,
    counterpartyName: row.counterpartyName ?? null,
    dueAt: row.dueAt ?? null,
    lines: row.lines ?? [],
    contract: row.contract ?? null,
    note: row.note,
  }));
}

function write(partial: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>): RetailWrite {
  return {
    amount: null,
    ...partial,
  };
}

describe('retail functional analytics RF / ALL', () => {
  it('ALL-02: no target configured does not invent achievement', () => {
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE'),
      role: 'FINANCE',
      events: [event('sale', 'SALE', { amount: '2400.0000', paymentStatus: 'COLLECTED', paymentRelevance: 'RECEIVABLE' })],
    });
    assert.equal(view.target?.configured, false);
    assert.equal(view.budget?.configured, false);
    assert.equal(view.finance?.sales, '2400.0000');
  });

  it('RF-01: quick amount sale received posts sales and receipt without stock move', () => {
    const checked = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Walk-in',
        amount: '2400',
        channelName: 'Store',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      []
    );
    assert.equal(checked.ok, true);
    if (!checked.ok) return;
    assert.equal(checked.paymentStatus, 'COLLECTED');
    assert.equal(checked.amount, '2400.0000');
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '10000', '30000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: checked.amount,
          paymentStatus: checked.paymentStatus,
          paymentRelevance: 'RECEIVABLE',
          contract: checked.contract,
        }),
      ],
    });
    assert.equal(view.finance?.sales, '2400.0000');
    assert.equal(view.finance?.received, '2400.0000');
    assert.equal(view.finance?.outstanding, '0.0000');
    assert.equal(stockPositions(asRetail(view.activity.map((row) => event(row.id, row.eventType, {
      amount: row.amount,
      paymentStatus: row.paymentStatus ?? 'NONE',
      approvalStatus: row.approvalStatus ?? 'NONE',
      contract: checked.contract,
    })))).length, 0);
  });

  it('RF-02: itemized sale of a tracked SKU posts one stock reduction; untracked does not move stock', () => {
    const opening = event('open', 'STOCK', {
      title: 'SKU-A',
      quantity: '10',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10' },
    });
    const saleWrite = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Itemized',
        channelName: 'Store',
        lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '18000', tracked: true }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
      }),
      asRetail([opening])
    );
    assert.equal(saleWrite.ok, true);
    if (!saleWrite.ok) return;
    assert.equal(saleWrite.amount, '36000.0000');
    const sale = event('sale', 'SALE', {
      amount: saleWrite.amount,
      paymentStatus: saleWrite.paymentStatus,
      paymentRelevance: 'RECEIVABLE',
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '18000', tracked: true }],
      contract: saleWrite.contract,
    });
    const positions = stockPositions(asRetail([opening, sale]));
    assert.equal(positions.find((row) => row.item === 'SKU-A')?.onHand, 8);
    const untracked = event('sale-u', 'SALE', {
      amount: '36000.0000',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '18000' }],
      contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
    });
    assert.equal(stockPositions(asRetail([opening, untracked])).find((row) => row.item === 'SKU-A')?.onHand, 10);
    const withChild = event('stock', 'STOCK', {
      title: 'SKU-A',
      quantity: '2',
      unit: 'pcs',
      parentEventId: 'sale',
      contract: { stockAction: 'REDUCE', stockReason: 'sale' },
    });
    assert.equal(stockPositions(asRetail([opening, sale, withChild])).find((row) => row.item === 'SKU-A')?.onHand, 8);
  });

  it('RF-03/RF-04: partial collection reduces receivable without changing sales', () => {
    const sale = event('sale', 'SALE', {
      amount: '144000.0000',
      counterpartyName: 'Customer B',
      paymentRelevance: 'RECEIVABLE',
      paymentStatus: 'PENDING',
      dueAt: '2026-10-15',
      contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '60000.0000' },
    });
    const initial = event('init', 'COLLECTION', {
      amount: '60000.0000',
      parentEventId: 'sale',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Customer B',
      contract: { allocations: [{ sourceId: 'sale', amount: '60000.0000' }] },
    });
    const afterPartial = event('collect', 'COLLECTION', {
      amount: '15000.0000',
      parentEventId: 'sale',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Customer B',
      occurredAt: '2026-10-18T00:00:00.000Z',
      contract: { allocations: [{ sourceId: 'sale', amount: '15000.0000' }] },
    });
    const open = obligationRemaining(asRetail([sale, initial, afterPartial])[0]!, asRetail([sale, initial, afterPartial]), 'COLLECTION');
    assert.equal(open, 69000);
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '10000', '300000'),
      role: 'FINANCE',
      events: [sale, initial, afterPartial],
      asOf: new Date('2026-10-18T12:00:00.000Z'),
    });
    assert.equal(view.finance?.sales, '144000.0000');
    assert.equal(view.finance?.received, '75000.0000');
    assert.equal(view.finance?.outstanding, '69000.0000');
    const overdue = view.attention.find((item) => item.kind === 'OVERDUE_RECEIVABLE');
    assert.ok(overdue);
    assert.equal(overdue?.cta, 'collect');
    assert.equal(overdue?.amount, '69000.0000');
  });

  it('RF-06: set current stock reconciles delta, does not add declared again', () => {
    const system = event('open', 'STOCK', {
      title: 'Rice',
      quantity: '100',
      unit: 'kg',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '100' },
    });
    const set = event('count', 'STOCK', {
      title: 'Rice',
      quantity: '200',
      unit: 'kg',
      occurredAt: '2026-10-11T00:00:00.000Z',
      contract: { stockAction: 'SET', stockReason: 'stocktake', declaredQuantity: '200' },
    });
    assert.equal(stockPositions(asRetail([system, set]))[0]?.onHand, 200);
  });

  it('RF-07: partial goods receipt increases stock by received qty only', () => {
    const purchase = event('buy', 'PURCHASE', {
      amount: '1000.0000',
      counterpartyName: 'Supplier A',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Oil', quantity: '100', unit: 'L', unitPrice: '10' }],
      contract: { receiptState: 'PART_RECEIVED', quantityReceived: '40', paymentState: 'PAY_LATER' },
    });
    assert.equal(stockPositions(asRetail([purchase]))[0]?.onHand, 40);
  });

  it('RF-09/RF-10: restaurant order is not sales until billed once', () => {
    const order = event('ord', 'ORDER', {
      channelName: 'Dine-in',
      contract: { orderStatus: 'PLACED', estimatedAmount: '3000' },
    });
    const before = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RESTAURANT_FOOD', '5000', '20000'),
      role: 'FINANCE',
      events: [order],
    });
    assert.equal(before.finance?.sales, '0.0000');
    const bill = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Bill',
        amount: '3000',
        channelName: 'Dine-in',
        parentEventId: 'ord',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      asRetail([order])
    );
    assert.equal(bill.ok, true);
    if (!bill.ok) return;
    const billed = event('bill', 'SALE', {
      amount: bill.amount,
      paymentStatus: bill.paymentStatus,
      paymentRelevance: 'RECEIVABLE',
      parentEventId: 'ord',
      channelName: 'Dine-in',
      contract: bill.contract,
    });
    const after = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RESTAURANT_FOOD', '5000', '20000'),
      role: 'FINANCE',
      events: [order, billed],
    });
    assert.equal(after.finance?.sales, '3000.0000');
    assert.equal(after.finance?.received, '3000.0000');
    const duplicate = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Bill again',
        amount: '3000',
        channelName: 'Dine-in',
        parentEventId: 'ord',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      asRetail([order, billed])
    );
    assert.equal(duplicate.ok, false);
  });

  it('RF-11: waste stock reduce does not create purchase', () => {
    const open = event('open', 'STOCK', {
      title: 'Tomato',
      quantity: '5',
      unit: 'kg',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '5' },
    });
    const waste = event('waste', 'STOCK', {
      title: 'Tomato',
      quantity: '2',
      unit: 'kg',
      occurredAt: '2026-10-12T00:00:00.000Z',
      contract: { stockAction: 'REDUCE', stockReason: 'waste' },
    });
    assert.equal(stockPositions(asRetail([open, waste]))[0]?.onHand, 3);
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RESTAURANT_FOOD', '5000', '20000'),
      role: 'FINANCE',
      events: [open, waste],
    });
    assert.equal(view.finance?.eligibleCost, '0.0000');
  });

  it('ALL-01: partial itemized sales show product mix coverage', () => {
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('q1', 'SALE', {
          amount: '100',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
          contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
        }),
        event('i1', 'SALE', {
          amount: '200',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
          lines: [{ itemName: 'A', quantity: '1', unit: 'pcs', unitPrice: '200' }],
          contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
        }),
      ],
    });
    const sales = view.boards.moments.find((section) => section.code === 'sales');
    assert.match(String(sales?.coverage ?? ''), /1 of 2/);
  });

  it('ALL-05: team member does not see finance amounts', () => {
    const events = [
      event('sale', 'SALE', {
        amount: '500',
        paymentStatus: 'PENDING',
        paymentRelevance: 'RECEIVABLE',
        counterpartyName: 'Customer B',
        dueAt: '2026-10-01',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
    ];
    const staff = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '1000', '5000'),
      role: 'TEAM_MEMBER',
      events,
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(staff.finance, null);
    assert.equal(staff.activity[0]?.amount, null);
  });

  it('ALL-07: undated open balance is not overdue attention', () => {
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '1000', '5000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: '900',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Customer B',
          dueAt: null,
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(view.attention.some((item) => item.kind === 'OVERDUE_RECEIVABLE'), false);
    assert.equal(view.attention.some((item) => item.kind === 'UNDATED'), false);
    const open = view.boards.moments.find((section) => section.code === 'M4');
    assert.ok((open?.rows.length ?? 0) > 0);
  });
});

describe('consumer service analytics CS / CS-L', () => {
  it('CS-01: booking alone does not post revenue', () => {
    const booking = validateRetailWrite(
      write({
        eventType: 'APPOINTMENT',
        title: 'Haircut',
        occurredAt: '2026-10-20T10:30:00.000Z',
        amount: '500',
        counterpartyName: 'Maya',
      }),
      []
    );
    assert.equal(booking.ok, true);
    if (!booking.ok) return;
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '2000', '10000'),
      role: 'FINANCE',
      events: [
        event('book', 'APPOINTMENT', {
          title: 'Haircut',
          amount: null,
          occurredAt: '2026-10-20T10:30:00.000Z',
          contract: booking.contract,
        }),
      ],
    });
    assert.equal(view.finance?.sales, '0.0000');
    assert.match(String(view.boards.life.find((s) => s.code === 'service-flow')?.detail ?? ''), /Booked 1/);
  });

  it('CS-L01..L05: reschedule keeps one booking; start/complete add no revenue', () => {
    const created = event('book', 'APPOINTMENT', {
      title: 'Facial',
      occurredAt: '2026-10-20T09:00:00.000Z',
      contract: { appointmentStatus: 'BOOKED' },
    });
    const reschedule = validateRetailWrite(
      write({
        eventType: 'APPOINTMENT',
        title: 'Facial',
        revisingId: 'book',
        occurredAt: '2026-10-21T11:00:00.000Z',
        contract: { appointmentAction: 'RESCHEDULE' },
      }),
      asRetail([created])
    );
    assert.equal(reschedule.ok, true);
    if (!reschedule.ok) return;
    assert.equal(reschedule.contract.appointmentStatus, 'BOOKED');
    assert.deepEqual(reschedule.contract.priorTimes, ['2026-10-20']);
    const started = validateRetailWrite(
      write({
        eventType: 'APPOINTMENT',
        title: 'Facial',
        revisingId: 'book',
        occurredAt: '2026-10-21T11:00:00.000Z',
        contract: { appointmentAction: 'START' },
      }),
      asRetail([
        {
          ...asRetail([created])[0]!,
          occurredAt: '2026-10-21T11:00:00.000Z',
          contract: reschedule.contract,
        },
      ])
    );
    assert.equal(started.ok, true);
    if (!started.ok) return;
    assert.equal(started.contract.appointmentStatus, 'IN_PROGRESS');
    const completed = validateRetailWrite(
      write({
        eventType: 'APPOINTMENT',
        title: 'Facial',
        revisingId: 'book',
        occurredAt: '2026-10-21T12:00:00.000Z',
        contract: { appointmentAction: 'COMPLETE' },
      }),
      asRetail([
        {
          ...asRetail([created])[0]!,
          occurredAt: '2026-10-21T11:00:00.000Z',
          contract: started.contract,
        },
      ])
    );
    assert.equal(completed.ok, true);
    if (!completed.ok) return;
    assert.equal(completed.contract.appointmentStatus, 'COMPLETED');
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '2000', '10000'),
      role: 'FINANCE',
      events: [
        event('book', 'APPOINTMENT', {
          title: 'Facial',
          occurredAt: '2026-10-21T11:00:00.000Z',
          contract: completed.contract,
        }),
      ],
    });
    assert.equal(view.finance?.sales, '0.0000');
    assert.match(String(view.boards.moments.find((s) => s.code === 'appointments')?.detail ?? ''), /Completed 1/);
  });

  it('CS-03 / CS-L06/L07: finalize charge then part-collect', () => {
    const booking = event('book', 'APPOINTMENT', {
      title: 'Massage',
      occurredAt: '2026-10-10T10:00:00.000Z',
      contract: { appointmentStatus: 'COMPLETED', completedAt: '2026-10-10T11:00:00.000Z' },
    });
    const charge = validateRetailWrite(
      write({
        eventType: 'SERVICE',
        title: 'Massage charge',
        amount: '2000',
        channelName: 'Walk-in',
        parentEventId: 'book',
        counterpartyName: 'Customer B',
        contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '500' },
      }),
      asRetail([booking])
    );
    assert.equal(charge.ok, true);
    if (!charge.ok) return;
    const posted = event('charge', 'SERVICE', {
      amount: charge.amount,
      paymentStatus: charge.paymentStatus,
      paymentRelevance: 'RECEIVABLE',
      parentEventId: 'book',
      counterpartyName: 'Customer B',
      channelName: 'Walk-in',
      contract: charge.contract,
      dueAt: '2026-10-20',
    });
    const collectChild = event('col', 'COLLECTION', {
      amount: '500.0000',
      parentEventId: 'charge',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      contract: { allocations: [{ sourceId: 'charge', amount: '500.0000' }] },
    });
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '2000', '10000'),
      role: 'FINANCE',
      events: [booking, posted, collectChild],
    });
    assert.equal(view.finance?.sales, '2000.0000');
    assert.equal(view.finance?.received, '500.0000');
    assert.equal(view.finance?.outstanding, '1500.0000');
    const secondCharge = validateRetailWrite(
      write({
        eventType: 'SERVICE',
        title: 'Massage charge again',
        amount: '2000',
        channelName: 'Walk-in',
        parentEventId: 'book',
        counterpartyName: 'Customer B',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      asRetail([booking, posted, collectChild])
    );
    assert.equal(secondCharge.ok, false);
  });

  it('CS-L09: collection beyond open balance is blocked', () => {
    const charge = event('charge', 'SERVICE', {
      amount: '100.0000',
      paymentStatus: 'PENDING',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Customer B',
      channelName: 'Walk-in',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const over = validateRetailWrite(
      write({
        eventType: 'COLLECTION',
        title: 'Collect',
        amount: '150',
        counterpartyName: 'Customer B',
        parentEventId: 'charge',
        contract: { allocations: [{ sourceId: 'charge', amount: '150' }] },
      }),
      asRetail([charge])
    );
    assert.equal(over.ok, false);
  });

  it('CS service flow and customers board are present', () => {
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '2000', '10000'),
      role: 'FINANCE',
      events: [
        event('book', 'APPOINTMENT', {
          title: 'Cut',
          channelName: 'Walk-in',
          counterpartyName: 'Customer B',
          contract: { appointmentStatus: 'BOOKED' },
        }),
      ],
    });
    assert.ok(view.boards.life.some((section) => section.code === 'service-flow'));
    assert.ok(view.boards.moments.some((section) => section.code === 'customers'));
    assert.ok(view.boards.moments.some((section) => section.code === 'M4'));
  });

  it('RF-05 / RF-08: payment is not a second expense and a credit does not restock', () => {
    const spend = event('rent', 'SPEND', {
      amount: '5000.0000',
      paymentStatus: 'PENDING',
      paymentRelevance: 'PAYABLE',
      counterpartyName: 'Landlord',
      contract: { expenseCategory: 'Rent/lease', paymentState: 'PAY_LATER' },
    });
    const pay = event('pay', 'PAYMENT', {
      amount: '5000.0000',
      parentEventId: 'rent',
      paymentStatus: 'PAID',
      paymentRelevance: 'PAYABLE',
      counterpartyName: 'Landlord',
      contract: { allocations: [{ sourceId: 'rent', amount: '5000.0000' }] },
    });
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE'),
      role: 'FINANCE',
      events: [spend, pay],
    });
    assert.equal(view.finance?.eligibleCost, '5000.0000');
    assert.equal(view.finance?.sales, '0.0000');
    const opening = event('open', 'STOCK', {
      title: 'SKU-A',
      quantity: '4',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '4' },
    });
    const credit = event('credit', 'RETURN', {
      amount: '100.0000',
      parentEventId: 'sale',
      lines: [{ itemName: 'SKU-A', quantity: '1', unit: 'pcs', unitPrice: '100' }],
      contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED' },
    });
    assert.equal(stockPositions(asRetail([opening, credit]))[0]?.onHand, 4);
  });

  it('RF-06 awaiting receipt does not increase stock', () => {
    const purchase = event('buy', 'PURCHASE', {
      amount: '800.0000',
      counterpartyName: 'Mill',
      lines: [{ itemName: 'Flour', quantity: '20', unit: 'kg', unitPrice: '40' }],
      contract: { receiptState: 'AWAITING', paymentState: 'PAY_LATER' },
    });
    assert.equal(stockPositions(asRetail([purchase])).length, 0);
  });

  it('ALL-01 / ALL-03: channel and a named customer are required', () => {
    const noChannel = validateRetailWrite(
      write({ eventType: 'SALE', title: 'Sale', amount: '100', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' } }),
      []
    );
    assert.equal(noChannel.ok, false);
    const unpaid = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Sale',
        amount: '100',
        channelName: 'Marketplace',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      []
    );
    assert.equal(unpaid.ok, false);
    assert.throws(() => prefs('RETAIL_STORE').channels && normalizeOperatingPreferences('RETAIL_CONSUMER', {
      subtype: 'RETAIL_STORE',
      identityName: 'Store',
      partyName: 'Store',
      channels: [],
      startDate: '2026-10-01',
    }, { userId: 'u', displayName: 'Asha' }));
  });

  it('walk-in credit requires a named customer and named credit is accepted', () => {
    const unnamed = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Counter',
        amount: '180',
        channelName: 'Counter',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      []
    );
    assert.equal(unnamed.ok, false);
    const named = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Counter',
        amount: '180',
        channelName: 'Counter',
        counterpartyName: 'Asha',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      []
    );
    assert.equal(named.ok, true);
    if (!named.ok) return;
    assert.equal(named.paymentStatus, 'PENDING');
    assert.equal(named.amount, '180.0000');
  });

  it('food READY posts no revenue', () => {
    const ready = validateRetailWrite(
      write({
        eventType: 'ORDER',
        title: 'Table 4',
        channelName: 'Counter',
        contract: { orderStatus: 'READY' },
      }),
      []
    );
    assert.equal(ready.ok, true);
    if (!ready.ok) return;
    assert.equal(ready.paymentStatus, 'NONE');
    assert.equal(ready.amount, null);
    assert.equal(ready.contract.orderStatus, 'READY');
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RESTAURANT_FOOD'),
      role: 'FINANCE',
      events: [event('ord', 'ORDER', { channelName: 'Counter', contract: { orderStatus: 'READY' } })],
    });
    assert.equal(view.finance?.sales ?? '0.0000', '0.0000');
  });

  it('ALL-05: quick amount never moves stock', () => {
    const sale = event('sale', 'SALE', {
      amount: '500.0000',
      paymentStatus: 'COLLECTED',
      contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
    });
    assert.equal(stockPositions(asRetail([sale])).length, 0);
  });

  it('RF order status revision keeps one order and posts no revenue', () => {
    const order = event('ord', 'ORDER', { channelName: 'Store', contract: { orderStatus: 'PLACED' } });
    const revised = validateRetailWrite(
      write({
        eventType: 'ORDER',
        title: 'Order',
        channelName: 'Store',
        revisingId: 'ord',
        contract: { orderStatus: 'COMPLETED' },
      }),
      asRetail([order])
    );
    assert.equal(revised.ok, true);
    if (!revised.ok) return;
    assert.equal(revised.amount, null);
    assert.equal(revised.contract.orderStatus, 'COMPLETED');
  });

  it('CS-02 / CS-05: completion is not revenue and a later collection does not increase it', () => {
    const booking = event('book', 'APPOINTMENT', {
      title: 'Cut',
      contract: { appointmentStatus: 'COMPLETED' },
    });
    const charge = event('charge', 'SERVICE', {
      amount: '3000.0000',
      paymentStatus: 'PENDING',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Customer B',
      channelName: 'Walk-in',
      parentEventId: 'book',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const before = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE'),
      role: 'FINANCE',
      events: [booking],
    });
    assert.equal(before.finance?.sales, '0.0000');
    const collect = event('cash', 'COLLECTION', {
      amount: '1200.0000',
      parentEventId: 'charge',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Customer B',
      contract: { allocations: [{ sourceId: 'charge', amount: '1200.0000' }] },
    });
    const after = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE'),
      role: 'FINANCE',
      events: [booking, charge, collect],
    });
    assert.equal(after.finance?.sales, '3000.0000');
    assert.equal(after.finance?.received, '1200.0000');
  });
});

describe('retail food consumer v4 GST and boundaries', () => {
  const gst = {
    enabled: true,
    saleIncludesGst: null,
    purchaseIncludesGst: null,
    businessState: 'Karnataka',
    registration: 'REGULAR',
  };

  it('keeps GST off the no-tax path and snapshots included and added prices', () => {
    const kept = normalizeOperatingPreferences(
      'RETAIL_CONSUMER',
      {
        subtype: 'RETAIL_STORE',
        identityName: 'Shop',
        partyName: 'Shop',
        channels: ['Store'],
        startDate: '2026-10-01',
        gstTracking: 'YES',
        gstRegistration: 'REGULAR',
        salePriceIncludesGst: 'NO',
      },
      { userId: 'u', displayName: 'Asha' }
    );
    assert.equal(kept.gstTracking, 'YES');
    const plain = validateRetailWrite(
      {
        eventType: 'SALE',
        title: 'Walk-in',
        amount: '2400',
        channelName: 'Store',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      },
      []
    );
    assert.equal(plain.ok, true);
    if (!plain.ok) return;
    assert.equal(plain.amount, '2400.0000');
    assert.equal(plain.contract.gst ?? null, null);
    const added = validateRetailWrite(
      {
        eventType: 'SALE',
        title: 'Added',
        amount: '1000',
        channelName: 'Store',
        counterpartyName: 'Asha',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
      },
      []
    );
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.amount, '1050.0000');
    assert.equal(added.contract.gst?.gstTotal, '50.0000');
    const included = validateRetailWrite(
      {
        eventType: 'SALE',
        title: 'Included',
        amount: '1000',
        channelName: 'Store',
        counterpartyName: 'Asha',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'INCLUSIVE', gstRate: '5', taxJurisdiction: 'INTER' },
      },
      []
    );
    assert.equal(included.ok, true);
    if (!included.ok) return;
    assert.equal(included.contract.gst?.taxableAmount, '952.3800');
    assert.equal(included.contract.gst?.gstTotal, '47.6200');
    const posted = event('sale', 'SALE', {
      amount: included.amount,
      paymentStatus: 'PENDING',
      paymentRelevance: 'RECEIVABLE',
      contract: included.contract,
    });
    // `gstPosition` only reads the current month, so pin the clock to the events' month.
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: kept,
      role: 'OWNER_ADMIN',
      asOf: new Date('2026-10-18T00:00:00.000Z'),
      events: [posted],
    });
    assert.equal(view.finance?.sales, '952.3800');
    assert.equal(view.continuity.receivable, '1000.0000');
    assert.equal(view.gstPosition?.outputGst, '47.6200');
    const rate = included.contract.gst?.gstRate;
    included.contract.gstRate = '18';
    assert.equal(included.contract.gst?.gstRate, rate);
  });

  it('keeps a platform fee and a booking off revenue, and moves stock only on the physical return', () => {
    const fee = validateRetailWrite(
      {
        eventType: 'SPEND',
        title: 'Aggregator',
        amount: '2300',
        counterpartyName: 'Platform',
        contract: { expenseCategory: 'Aggregator fees', paymentState: 'PAID' },
      },
      []
    );
    assert.equal(fee.ok, true);
    const charge = validateRetailWrite(
      {
        eventType: 'SERVICE',
        title: 'Cut',
        amount: '3000',
        channelName: 'Walk-in',
        counterpartyName: 'Asha',
        contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '1000' },
      },
      []
    );
    assert.equal(charge.ok, true);
    if (!charge.ok || !fee.ok) return;
    const booking = event('book', 'APPOINTMENT', { title: 'Cut', contract: { appointmentStatus: 'COMPLETED' } });
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE'),
      role: 'OWNER_ADMIN',
      events: [
        booking,
        event('fee', 'SPEND', { amount: fee.amount, paymentStatus: 'PAID', paymentRelevance: 'PAYABLE', contract: fee.contract }),
        event('charge', 'SERVICE', { amount: charge.amount, paymentStatus: 'PENDING', paymentRelevance: 'RECEIVABLE', channelName: 'Walk-in', contract: charge.contract }),
      ],
    });
    assert.equal(view.finance?.sales, '3000.0000');
    const credit = stockPositions([
      event('sale', 'SALE', { title: 'Shirt', contract: { entryMode: 'QUICK' } }) as RetailEvent,
      event('note', 'RETURN', { parentEventId: 'sale', amount: '100', contract: { goodsOutcome: 'NOT_RETURNED' } }) as RetailEvent,
    ]);
    assert.equal(credit.length, 0);
    const returned = stockPositions([
      event('back', 'RETURN', { contract: { goodsOutcome: 'TO_STOCK' }, lines: [{ itemName: 'Shirt', quantity: '1', unit: 'pc' }] }) as RetailEvent,
    ]);
    assert.equal(returned[0]?.onHand, 1);
    assert.equal(matchingIdempotency([{ operatingEventId: 'sale', idempotencyKey: 'retry' }], 'retry')?.operatingEventId, 'sale');
  });
});

describe('consumer-service hub projection', () => {
  it('hub groups + tagline + Charge/Booking; no Journey/Fulfilment', () => {
    const writeCodes = new Set(quickAddsForSubtype('CONSUMER_SERVICE').map((q) => q.code));
    assert.ok(writeCodes.has('SERVICE'));
    assert.ok(writeCodes.has('APPOINTMENT'));

    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '100000', '100000'),
      role: 'OWNER_ADMIN',
      events: [],
    });

    assert.equal(view.tagline, 'Book. Deliver. Charge.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));

    assert.equal(groups.CORE?.tiles.length, 10);
    const core = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of [
      'SERVICE',
      'PURCHASE',
      'COLLECTION',
      'PAYMENT',
      'SPEND',
      'STOCK',
      'APPOINTMENT',
      'STATUS',
      'BUDGET',
      'ISSUE',
    ]) {
      assert.ok(core.has(code), `missing core ${code}`);
    }
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'STATUS')?.mapsTo, 'UPDATE');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'SERVICE')?.label, 'Charge');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'APPOINTMENT')?.label, 'Booking');

    assert.equal(groups.SUPPORT?.tiles.length, 4);
    const support = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['CLIENTS', 'SERVICES_RATE_CARD', 'ROOMS_STAFF', 'INVITE_QR']) {
      assert.ok(support.has(code), `missing support ${code}`);
    }
    assert.equal(groups.SUPPORT?.tiles.every((t) => t.chromeOnly === true && t.kind === 'NAV'), true);

    assert.equal(groups.UTILITIES?.tiles.length, 3);
    const hold = groups.UTILITIES?.tiles.find((t) => t.code === 'HOLD');
    const transfer = groups.UTILITIES?.tiles.find((t) => t.code === 'TRANSFER');
    const reprint = groups.UTILITIES?.tiles.find((t) => t.code === 'REPRINT');
    assert.equal(hold?.chromeOnly, false);
    assert.equal(hold?.kind, 'WRITE');
    assert.equal(hold?.mapsTo, 'APPOINTMENT');
    assert.equal(hold?.subtitle, 'Pause a slot');
    assert.equal(transfer?.chromeOnly, false);
    assert.equal(transfer?.kind, 'WRITE');
    assert.equal(transfer?.mapsTo, 'UPDATE');
    assert.equal(transfer?.subtitle, 'Staff · room');
    assert.equal(reprint?.chromeOnly, false);
    assert.equal(reprint?.kind, 'NAV');
    assert.equal(reprint?.mapsTo, 'INVOICE');
    assert.equal(reprint?.subtitle, 'Invoice copy');
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'JOURNEY'), false);
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'FULFILMENT'), false);
  });

});

describe('retail-store hub projection', () => {
  it('hub groups + tagline + Sale/Order; Utilities include Purchase Order', () => {
    const writeCodes = new Set(quickAddsForSubtype('RETAIL_STORE').map((q) => q.code));
    assert.ok(writeCodes.has('SALE'));
    assert.ok(writeCodes.has('ORDER'));

    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '100000', '100000'),
      role: 'OWNER_ADMIN',
      events: [],
    });

    assert.equal(view.tagline, 'Stock. Sell. Settle.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));

    assert.equal(groups.CORE?.tiles.length, 10);
    const core = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of [
      'SALE',
      'PURCHASE',
      'COLLECTION',
      'PAYMENT',
      'SPEND',
      'STOCK',
      'ORDER',
      'STATUS',
      'BUDGET',
      'ISSUE',
    ]) {
      assert.ok(core.has(code), `missing core ${code}`);
    }
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'STATUS')?.mapsTo, 'UPDATE');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'SALE')?.label, 'Sale');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'ORDER')?.label, 'Order');

    assert.equal(groups.SUPPORT?.tiles.length, 4);
    const support = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['SUPPLIERS', 'CATALOGUE', 'LOCATIONS', 'INVITE_QR']) {
      assert.ok(support.has(code), `missing support ${code}`);
    }
    assert.equal(groups.SUPPORT?.tiles.every((t) => t.chromeOnly === true && t.kind === 'NAV'), true);

    assert.equal(groups.UTILITIES?.tiles.length, 4);
    const utils = new Set(groups.UTILITIES?.tiles.map((t) => t.code) ?? []);
    for (const code of ['HOLD', 'TRANSFER', 'REPRINT', 'PURCHASE_ORDER']) {
      assert.ok(utils.has(code), `missing utility ${code}`);
    }
    assert.equal(groups.UTILITIES?.tiles.find((t) => t.code === 'PURCHASE_ORDER')?.mapsTo, 'ORDER');
    const hold = groups.UTILITIES?.tiles.find((t) => t.code === 'HOLD');
    const transfer = groups.UTILITIES?.tiles.find((t) => t.code === 'TRANSFER');
    const reprint = groups.UTILITIES?.tiles.find((t) => t.code === 'REPRINT');
    assert.equal(hold?.chromeOnly, false);
    assert.equal(hold?.kind, 'WRITE');
    assert.equal(hold?.mapsTo, 'SALE');
    assert.equal(transfer?.chromeOnly, false);
    assert.equal(transfer?.kind, 'WRITE');
    assert.equal(transfer?.mapsTo, 'STOCK');
    assert.equal(reprint?.chromeOnly, false);
    assert.equal(reprint?.kind, 'NAV');
    assert.equal(reprint?.mapsTo, 'INVOICE');
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'JOURNEY'), false);
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'FULFILMENT'), false);
  });
});

describe('restaurant-food hub projection', () => {
  it('hub groups + tagline + Sale/Order/KOT; Retail hub unchanged', () => {
    const writeCodes = new Set(quickAddsForSubtype('RESTAURANT_FOOD').map((q) => q.code));
    assert.ok(writeCodes.has('SALE'));
    assert.ok(writeCodes.has('ORDER'));

    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RESTAURANT_FOOD', '100000', '100000'),
      role: 'OWNER_ADMIN',
      events: [],
    });

    assert.equal(view.tagline, 'Order. Serve. Collect.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));

    assert.equal(groups.CORE?.tiles.length, 10);
    const core = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of [
      'SALE',
      'PURCHASE',
      'COLLECTION',
      'PAYMENT',
      'SPEND',
      'STOCK',
      'ORDER',
      'STATUS',
      'BUDGET',
      'ISSUE',
    ]) {
      assert.ok(core.has(code), `missing core ${code}`);
    }
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'STATUS')?.mapsTo, 'UPDATE');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'SALE')?.subtitle, 'Bill / direct sale');

    assert.equal(groups.SUPPORT?.tiles.length, 4);
    const support = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['VENDORS', 'MENU', 'STATIONS', 'INVITE_QR']) {
      assert.ok(support.has(code), `missing support ${code}`);
    }
    assert.equal(groups.SUPPORT?.tiles.every((t) => t.chromeOnly === true && t.kind === 'NAV'), true);

    assert.equal(groups.UTILITIES?.tiles.length, 4);
    const utils = new Set(groups.UTILITIES?.tiles.map((t) => t.code) ?? []);
    for (const code of ['KOT_SEND', 'KOT_FIRE', 'KOT_REPRINT', 'PURCHASE_ORDER']) {
      assert.ok(utils.has(code), `missing utility ${code}`);
    }
    assert.equal(groups.UTILITIES?.tiles.find((t) => t.code === 'KOT_SEND')?.mapsTo, 'ORDER');
    assert.equal(groups.UTILITIES?.tiles.find((t) => t.code === 'KOT_FIRE')?.mapsTo, 'UPDATE');
    assert.equal(groups.UTILITIES?.tiles.find((t) => t.code === 'KOT_REPRINT')?.chromeOnly, false);
    assert.equal(groups.UTILITIES?.tiles.find((t) => t.code === 'PURCHASE_ORDER')?.mapsTo, 'ORDER');
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'JOURNEY'), false);
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'FULFILMENT'), false);

    const retail = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('RETAIL_STORE', '100000', '100000'),
      role: 'OWNER_ADMIN',
      events: [],
    });
    assert.equal(retail.tagline, 'Stock. Sell. Settle.');
    assert.equal(retail.quickAddHub?.groups.find((g) => g.id === 'UTILITIES')?.tiles.some((t) => t.code === 'KOT_SEND'), false);

    const service = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs('CONSUMER_SERVICE', '100000', '100000'),
      role: 'OWNER_ADMIN',
      events: [],
    });
    assert.equal(service.tagline, 'Book. Deliver. Charge.');
  });
});
