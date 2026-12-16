import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  obligationRemaining,
  tradingStockPositions,
  validateTradingWrite,
  type TradingEvent,
  type TradingWrite,
} from '../src/modules/business/operating-trading-contract';

function prefs(subtype: string, budget = '', target = '') {
  return normalizeOperatingPreferences(
    'TRADING_DISTRIBUTION',
    {
      subtype,
      identityName: subtype,
      partyName: subtype,
      monthlyBudget: budget,
      monthlyTarget: target,
      targetMetric: 'REVENUE',
      channels: ['Wholesale'],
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
    channelName: 'Wholesale',
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: '2026-10-10T10:00:00.000Z',
    ...fields,
  };
}

function asTrading(events: OperatingEventRow[]): TradingEvent[] {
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
    master: row.master ?? null,
  }));
}

function write(partial: Partial<TradingWrite> & Pick<TradingWrite, 'eventType' | 'title'>): TradingWrite {
  return {
    amount: null,
    ...partial,
  };
}

describe('trading / distribution functional analytics NA-T / M0 / M2', () => {
  it('ALL-style: no target configured does not invent achievement', () => {
    const base = prefs('TRADING_WHOLESALE', '10000', '50000');
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: { ...base, monthlyBudget: '', monthlyTarget: '' },
      role: 'FINANCE',
      events: [event('sale', 'SALE', { amount: '5000.0000', paymentStatus: 'COLLECTED', paymentRelevance: 'RECEIVABLE' })],
    });
    assert.equal(view.target?.configured, false);
    assert.equal(view.budget?.configured, false);
    assert.equal(view.finance?.sales, '5000.0000');
  });

  it('staff role hides finance', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '1000', '5000'),
      role: 'TEAM_MEMBER',
      events: [
        event('sale', 'SALE', {
          amount: '900',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          dueAt: '2026-10-01',
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(view.finance, null);
    assert.equal(view.activity[0]?.amount, null);
  });

  it('NA-T01: overdue receivable is high attention with collect CTA', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: '12000.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          dueAt: '2026-10-01',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    const overdue = view.attention.find((item) => item.kind === 'OVERDUE_RECEIVABLE');
    assert.ok(overdue);
    assert.equal(overdue?.severity, 'HIGH');
    assert.equal(overdue?.cta, 'collect');
    assert.equal(overdue?.amount, '12000.0000');
    assert.equal(view.attention.some((item) => String(item.id).startsWith('open-') && item.kind === 'RECEIVABLE'), false);
  });

  it('NA-T02: due-soon payable is medium attention with pay CTA', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('DISTRIBUTION_DEALERSHIP', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('buy', 'PURCHASE', {
          amount: '8000.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'PAYABLE',
          counterpartyName: 'Supplier B',
          dueAt: '2026-10-19',
          contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    const due = view.attention.find((item) => item.kind === 'DUE_PAYABLE');
    assert.ok(due);
    assert.equal(due?.severity, 'MEDIUM');
    assert.equal(due?.cta, 'pay');
  });

  it('NA-T03: overdue payable ranks above due-soon receivable', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('buy', 'PURCHASE', {
          amount: '5000.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'PAYABLE',
          counterpartyName: 'Supplier B',
          dueAt: '2026-10-01',
          contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
        }),
        event('sale', 'SALE', {
          amount: '3000.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          dueAt: '2026-10-19',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(view.attention[0]?.kind, 'OVERDUE_PAYABLE');
    assert.ok(view.attention.some((item) => item.kind === 'DUE_RECEIVABLE'));
  });

  it('NA-T09: undated open balance is not overdue attention', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '1000', '5000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: '900',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          dueAt: null,
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(view.attention.some((item) => item.kind === 'OVERDUE_RECEIVABLE'), false);
    const open = view.boards.moments.find((section) => section.code === 'M4');
    assert.ok((open?.rows.length ?? 0) > 0);
  });

  it('NA-T04: overdue unfulfilled order qty raises shipment attention', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('DISTRIBUTION_DEALERSHIP', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('order', 'ORDER', {
          title: 'Dealer order',
          quantity: '100',
          counterpartyName: 'Dealer C',
          dueAt: '2026-10-01',
          contract: { orderStatus: 'PLACED', promisedAt: '2026-10-01' },
        }),
        event('ship', 'SHIPMENT', {
          quantity: '40',
          parentEventId: 'order',
          contract: { shipmentStatus: 'IN_TRANSIT' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    const card = view.attention.find((item) => item.kind === 'OVERDUE_SHIPMENT');
    assert.ok(card);
    assert.match(String(card?.title ?? ''), /60/);
    assert.equal(card?.cta, 'shipment');
  });

  it('M0: quick sale posts sales without stock move', () => {
    const checked = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Cash sale',
        amount: '2400',
        channelName: 'Wholesale',
        channelTracking: true,
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      []
    );
    assert.equal(checked.ok, true);
    if (!checked.ok) return;
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '30000'),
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
    assert.equal(tradingStockPositions(asTrading([event('sale', 'SALE', { contract: checked.contract })])).length, 0);
  });

  it('TD-08: itemized sale does not deduct stock until delivered shipment', () => {
    const opening = event('open', 'STOCK', {
      title: 'SKU-T',
      quantity: '10',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10', ownership: 'OWNED' },
    });
    const saleWrite = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Itemized',
        channelName: 'Wholesale',
        channelTracking: true,
        lines: [{ itemName: 'SKU-T', quantity: '2', unit: 'pcs', unitPrice: '18000' }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
      }),
      asTrading([opening])
    );
    assert.equal(saleWrite.ok, true);
    if (!saleWrite.ok) return;
    const sale = event('sale', 'SALE', {
      amount: saleWrite.amount,
      paymentStatus: saleWrite.paymentStatus,
      paymentRelevance: 'RECEIVABLE',
      lines: [{ itemName: 'SKU-T', quantity: '2', unit: 'pcs', unitPrice: '18000' }],
      contract: saleWrite.contract,
    });
    assert.equal(tradingStockPositions(asTrading([opening, sale])).find((row) => row.item === 'SKU-T')?.onHand, 10);
    const shipWrite = validateTradingWrite(
      write({
        eventType: 'SHIPMENT',
        title: 'SKU-T',
        quantity: '2',
        unit: 'pcs',
        parentEventId: 'sale',
        lines: [{ itemName: 'SKU-T', quantity: '2', unit: 'pcs', unitPrice: '0' }],
        contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
      }),
      asTrading([opening, sale])
    );
    assert.equal(shipWrite.ok, true);
    if (!shipWrite.ok) return;
    const delivered = event('ship', 'SHIPMENT', {
      title: 'SKU-T',
      quantity: '2',
      unit: 'pcs',
      occurredAt: '2026-10-11T00:00:00.000Z',
      parentEventId: 'sale',
      lines: [{ itemName: 'SKU-T', quantity: '2', unit: 'pcs', unitPrice: '0' }],
      contract: shipWrite.contract,
    });
    assert.equal(tradingStockPositions(asTrading([opening, sale, delivered])).find((row) => row.item === 'SKU-T')?.onHand, 8);
  });

  it('TD-V4-03: partial purchase receipt adds only received qty', () => {
    const buy = event('buy', 'PURCHASE', {
      amount: '2000.0000',
      counterpartyName: 'Mill',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Bags', quantity: '100', unit: 'pcs', unitPrice: '20' }],
      contract: { receiptState: 'PART_RECEIVED', quantityReceived: '40', paymentState: 'PAY_LATER', ownership: 'OWNED' },
      dueAt: '2026-10-20',
    });
    assert.equal(tradingStockPositions(asTrading([buy]))[0]?.onHand, 40);
  });

  it('credit sale without due date is rejected', () => {
    const checked = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Credit',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer A',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      []
    );
    assert.equal(checked.ok, false);
  });

  it('payment readiness buckets undated as OPEN not overdue', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: '900',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          dueAt: null,
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
        event('late', 'SALE', {
          amount: '500',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer B',
          dueAt: '2026-10-01',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
          occurredAt: '2026-10-11T00:00:00.000Z',
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    const undated = view.paymentReadiness.find((row) => row.id === 'sale');
    const overdue = view.paymentReadiness.find((row) => row.id === 'late');
    assert.equal(undated?.dueBucket, 'OPEN');
    assert.equal(overdue?.dueBucket, 'OVERDUE');
    assert.equal(view.paymentReadiness[0]?.dueBucket, 'OVERDUE');
  });

  it('opening + purchase received → on-hand; Set Current reconciles (not 300)', () => {
    const open = event('open', 'STOCK', {
      title: 'Bags',
      quantity: '100',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '100', ownership: 'OWNED' },
    });
    const buy = event('buy', 'PURCHASE', {
      amount: '2000.0000',
      counterpartyName: 'Mill',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Bags', quantity: '100', unit: 'pcs', unitPrice: '20' }],
      contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
      occurredAt: '2026-10-11T00:00:00.000Z',
    });
    assert.equal(tradingStockPositions(asTrading([open, buy]))[0]?.onHand, 200);
    const set = event('count', 'STOCK', {
      title: 'Bags',
      quantity: '180',
      unit: 'pcs',
      occurredAt: '2026-10-12T00:00:00.000Z',
      contract: { stockAction: 'SET', stockReason: 'stocktake', declaredQuantity: '180', ownership: 'OWNED' },
    });
    assert.equal(tradingStockPositions(asTrading([open, buy, set]))[0]?.onHand, 180);
  });

  it('partial collection leaves sales unchanged', () => {
    const sale = event('sale', 'SALE', {
      amount: '100000.0000',
      counterpartyName: 'Buyer A',
      paymentRelevance: 'RECEIVABLE',
      paymentStatus: 'PENDING',
      contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '40000.0000' },
    });
    const collect = event('collect', 'COLLECTION', {
      amount: '40000.0000',
      parentEventId: 'sale',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
      contract: { allocations: [{ sourceId: 'sale', amount: '40000.0000' }] },
    });
    assert.equal(obligationRemaining(asTrading([sale, collect])[0]!, asTrading([sale, collect]), 'COLLECTION'), 60000);
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '200000'),
      role: 'FINANCE',
      events: [sale, collect],
    });
    assert.equal(view.finance?.sales, '100000.0000');
    assert.equal(view.finance?.received, '40000.0000');
    assert.equal(view.finance?.outstanding, '60000.0000');
  });

  it('QA-07: finance.sales nets customer RETURN credit notes; catalog obligationRemaining credits RETURN', () => {
    const sale = event('sale', 'SALE', {
      amount: '1000.0000',
      counterpartyName: 'Buyer A',
      paymentRelevance: 'RECEIVABLE',
      paymentStatus: 'PENDING',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const credit = event('ret', 'RETURN', {
      amount: '250.0000',
      parentEventId: 'sale',
      title: 'Credit note',
      contract: {
        returnDirection: 'CUSTOMER',
        goodsOutcome: 'NOT_RETURNED',
        returnReason: 'Price adjustment',
      },
    });
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '200000'),
      role: 'FINANCE',
      events: [sale, credit],
    });
    assert.equal(view.finance?.sales, '750.0000');
    assert.equal(view.target?.progress, '750.0000');
    assert.equal(view.finance?.outstanding, '750.0000');
    assert.equal(obligationRemaining(asTrading([sale, credit])[0]!, asTrading([sale, credit]), 'COLLECTION'), 750);

    const supplierReturn = event('sret', 'RETURN', {
      amount: '100.0000',
      parentEventId: 'sale',
      title: 'Wrong direction',
      contract: {
        returnDirection: 'SUPPLIER',
        goodsOutcome: 'NOT_RETURNED',
        returnReason: 'Should not net sales',
      },
    });
    const ignoreSupplier = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '200000'),
      role: 'FINANCE',
      events: [sale, supplierReturn],
    });
    assert.equal(ignoreSupplier.finance?.sales, '1000.0000');
    assert.equal(ignoreSupplier.target?.progress, '1000.0000');
  });

  it('Pulse REVENUE progress subtracts a trading 3000 and distribution 4500 credit note', () => {
    const tradingSale = event('sale', 'SALE', {
      amount: '10000.0000',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
    });
    const tradingCredit = event('ret', 'RETURN', {
      amount: '3000.0000',
      parentEventId: 'sale',
      contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Return' },
    });
    const trading = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '20000'),
      role: 'FINANCE',
      events: [tradingSale, tradingCredit],
    });
    assert.equal(trading.finance?.sales, '7000.0000');
    assert.equal(trading.target?.progress, '7000.0000');

    const distributionSale = event('sale', 'SALE', {
      amount: '12000.0000',
      paymentStatus: 'COLLECTED',
      paymentRelevance: 'RECEIVABLE',
    });
    const distributionCredit = event('ret', 'RETURN', {
      amount: '4500.0000',
      parentEventId: 'sale',
      contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'TO_STOCK', returnReason: 'Return' },
    });
    const distribution = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('DISTRIBUTION_DEALERSHIP', '10000', '20000'),
      role: 'FINANCE',
      events: [distributionSale, distributionCredit],
    });
    assert.equal(distribution.finance?.sales, '7500.0000');
    assert.equal(distribution.target?.progress, '7500.0000');
  });

  it('partial payment leaves purchase cost unchanged', () => {
    const buy = event('buy', 'PURCHASE', {
      amount: '80000.0000',
      counterpartyName: 'Supplier B',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      dueAt: '2026-10-31',
      contract: {
        receiptState: 'AWAITING',
        paymentState: 'PART_PAID',
        receivedAmount: '30000.0000',
        ownership: 'OWNED',
        promisedAt: '2026-10-25',
        entryMode: 'ITEMIZED',
      },
      lines: [{ itemName: 'Widget', quantity: '40', unit: 'pc', unitPrice: '2000' }],
    });
    const pay = event('pay', 'PAYMENT', {
      amount: '30000.0000',
      parentEventId: 'buy',
      paymentStatus: 'PAID',
      paymentRelevance: 'PAYABLE',
      contract: { allocations: [{ sourceId: 'buy', amount: '30000.0000' }] },
    });
    assert.equal(obligationRemaining(asTrading([buy, pay])[0]!, asTrading([buy, pay]), 'PAYMENT'), 50000);
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '100000', '200000'),
      role: 'FINANCE',
      events: [buy, pay],
    });
    assert.equal(view.continuity.payable, '50000.0000');
    assert.equal(view.finance?.eligibleCost, '80000.0000');
  });

  it('consignment receipt is not owned stock', () => {
    const consignment = event('consign', 'PURCHASE', {
      amount: '5000.0000',
      counterpartyName: 'Consignor',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Demo SKU', quantity: '50', unit: 'pcs', unitPrice: '100' }],
      contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'CONSIGNMENT' },
    });
    assert.equal(tradingStockPositions(asTrading([consignment])).length, 0);
    const owned = event('owned', 'PURCHASE', {
      amount: '1000.0000',
      counterpartyName: 'Mill',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Demo SKU', quantity: '10', unit: 'pcs', unitPrice: '100' }],
      contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
      occurredAt: '2026-10-11T00:00:00.000Z',
    });
    assert.equal(tradingStockPositions(asTrading([consignment, owned]))[0]?.onHand, 10);
  });

  it('order amount is not sales until billed', () => {
    const orderWrite = validateTradingWrite(
      write({
        eventType: 'ORDER',
        title: 'Buyer order',
        amount: '50000',
        quantity: '100',
        channelName: 'Wholesale',
        counterpartyName: 'Buyer A',
        contract: { orderStatus: 'PLACED' },
      }),
      []
    );
    assert.equal(orderWrite.ok, true);
    if (!orderWrite.ok) return;
    assert.equal(orderWrite.amount, null);
    assert.equal(orderWrite.contract.estimatedAmount, '50000');
    const order = event('ord', 'ORDER', {
      quantity: '100',
      counterpartyName: 'Buyer A',
      contract: orderWrite.contract,
    });
    const before = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '100000'),
      role: 'FINANCE',
      events: [order],
    });
    assert.equal(before.finance?.sales, '0.0000');
    const bill = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Invoice',
        amount: '50000',
        channelName: 'Wholesale',
        channelTracking: true,
        parentEventId: 'ord',
        counterpartyName: 'Buyer A',
        dueAt: '2026-10-30',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      asTrading([order])
    );
    assert.equal(bill.ok, true);
    if (!bill.ok) return;
    const after = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '100000'),
      role: 'FINANCE',
      events: [
        order,
        event('inv', 'SALE', {
          amount: bill.amount,
          paymentStatus: bill.paymentStatus,
          paymentRelevance: 'RECEIVABLE',
          parentEventId: 'ord',
          counterpartyName: 'Buyer A',
          contract: bill.contract,
        }),
      ],
    });
    assert.equal(after.finance?.sales, '50000.0000');
  });

  it('rejects incompatible UOM and converts pack via product conversionToBase', () => {
    const product = event('prod', 'UPDATE', {
      title: 'Widget',
      master: { kind: 'PRODUCT', name: 'Widget', unit: 'pc', dimension: 'count', conversionToBase: '12' },
    });
    const bad = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Sale',
        channelName: 'Wholesale',
        channelTracking: true,
        lines: [{ itemName: 'Widget', quantity: '2', unit: 'kg', unitPrice: '10', masterId: 'prod' }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
      }),
      asTrading([product])
    );
    assert.equal(bad.ok, false);

    const pack = validateTradingWrite(
      write({
        eventType: 'PURCHASE',
        title: 'Buy packs',
        counterpartyName: 'Mill',
        dueAt: '2026-10-30',
        lines: [{ itemName: 'Widget', quantity: '2', unit: 'pack', unitPrice: '120', masterId: 'prod' }],
        contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
      }),
      asTrading([product])
    );
    assert.equal(pack.ok, true);
    if (!pack.ok) return;
    assert.equal(pack.contract.receiptState, 'RECEIVED');
    const lines = [
      { itemName: 'Widget', quantity: '2', unit: 'pack', unitPrice: '120', masterId: 'prod', baseQuantity: '24.0000' },
    ];
    const buy = event('buy', 'PURCHASE', {
      amount: pack.amount,
      counterpartyName: 'Mill',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines,
      contract: pack.contract,
    });
    assert.equal(tradingStockPositions(asTrading([buy]))[0]?.onHand, 24);
  });

  it('return to stock increases on-hand; not-returned leaves stock; over-return blocked', () => {
    const buy = event('buy', 'PURCHASE', {
      amount: '1000.0000',
      counterpartyName: 'Mill',
      paymentRelevance: 'PAYABLE',
      paymentStatus: 'PENDING',
      lines: [{ itemName: 'Bolt', quantity: '10', unit: 'pc', unitPrice: '100', baseQuantity: '10.0000' }],
      contract: { receiptState: 'RECEIVED', paymentState: 'PAY_LATER', ownership: 'OWNED' },
    });
    const sale = event('sale', 'SALE', {
      amount: '500.0000',
      counterpartyName: 'Buyer A',
      paymentRelevance: 'RECEIVABLE',
      paymentStatus: 'PENDING',
      dueAt: '2026-10-30',
      contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
    });
    const toStock = validateTradingWrite(
      write({
        eventType: 'RETURN',
        title: 'Customer return',
        amount: '100',
        quantity: '2',
        parentEventId: 'sale',
        contract: {
          returnDirection: 'CUSTOMER',
          goodsOutcome: 'TO_STOCK',
          returnReason: 'Damaged outer',
        },
        lines: [{ itemName: 'Bolt', quantity: '2', unit: 'pc', unitPrice: '50' }],
      }),
      asTrading([buy, sale])
    );
    assert.equal(toStock.ok, true);
    if (!toStock.ok) return;
    const returned = event('ret', 'RETURN', {
      amount: toStock.amount,
      quantity: toStock.quantity,
      parentEventId: 'sale',
      lines: [{ itemName: 'Bolt', quantity: '2', unit: 'pc', unitPrice: '50', baseQuantity: '2.0000' }],
      contract: toStock.contract,
      title: 'Bolt',
    });
    assert.equal(tradingStockPositions(asTrading([buy, sale, returned]))[0]?.onHand, 12);
    assert.equal(obligationRemaining(asTrading([buy, sale, returned])[1]!, asTrading([buy, sale, returned]), 'COLLECTION'), 400);

    const notReturned = validateTradingWrite(
      write({
        eventType: 'RETURN',
        title: 'Credit only',
        amount: '50',
        parentEventId: 'sale',
        contract: {
          returnDirection: 'CUSTOMER',
          goodsOutcome: 'NOT_RETURNED',
          returnReason: 'Price adjustment',
        },
      }),
      asTrading([buy, sale, returned])
    );
    assert.equal(notReturned.ok, true);
    if (!notReturned.ok) return;
    const creditOnly = event('ret2', 'RETURN', {
      amount: notReturned.amount,
      parentEventId: 'sale',
      contract: notReturned.contract,
    });
    assert.equal(tradingStockPositions(asTrading([buy, sale, returned, creditOnly]))[0]?.onHand, 12);

    const over = validateTradingWrite(
      write({
        eventType: 'RETURN',
        title: 'Too much',
        amount: '9999',
        parentEventId: 'sale',
        contract: {
          returnDirection: 'CUSTOMER',
          goodsOutcome: 'NOT_RETURNED',
          returnReason: 'Bad',
        },
      }),
      asTrading([buy, sale, returned, creditOnly])
    );
    assert.equal(over.ok, false);
  });

  it('tax NOT_CONFIGURED clears taxAmount; exclusive stores entered tax; FX missing rate blocked', () => {
    const unconfigured = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', taxMode: 'NOT_CONFIGURED', taxAmount: '180' },
      }),
      []
    );
    assert.equal(unconfigured.ok, true);
    if (!unconfigured.ok) return;
    assert.equal(unconfigured.contract.taxMode, 'NOT_CONFIGURED');
    assert.equal(unconfigured.contract.taxAmount, null);

    const exclusive = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', taxMode: 'EXCLUSIVE', taxAmount: '180' },
      }),
      []
    );
    assert.equal(exclusive.ok, true);
    if (!exclusive.ok) return;
    assert.equal(exclusive.contract.taxAmount, '180');

    const missingRate = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'FX sale',
        amount: '100',
        channelName: 'Wholesale',
        channelTracking: true,
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', originalCurrency: 'USD' },
      }),
      []
    );
    assert.equal(missingRate.ok, false);

    const withRate = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'FX sale',
        amount: '100',
        channelName: 'Wholesale',
        channelTracking: true,
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', originalCurrency: 'USD', fxRate: '83.5' },
      }),
      []
    );
    assert.equal(withRate.ok, true);
    if (!withRate.ok) return;
    assert.equal(withRate.contract.convertedAmount, '8350.0000');
  });

  it('itemized sale with LOV-bound product master converts dozen to base', () => {
    const product = event('prod', 'UPDATE', {
      title: 'Cup',
      master: { kind: 'PRODUCT', name: 'Cup', unit: 'pc', dimension: 'count' },
    });
    const sale = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Dozen cups',
        channelName: 'Wholesale',
        channelTracking: true,
        lines: [{ itemName: 'Cup', quantity: '1', unit: 'dozen', unitPrice: '240', masterId: 'prod' }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
      }),
      asTrading([product])
    );
    assert.equal(sale.ok, true);
    if (!sale.ok) return;
    assert.equal(sale.quantity, '12.0000');
  });

  it('decorates locked trading board titles and primary M4 commitments', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '50000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          amount: '1000.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
      ],
    });
    const orders = view.boards.moments.find((section) => section.code === 'orders');
    const stock = view.boards.moments.find((section) => section.code === 'stock');
    const network = view.boards.moments.find((section) => section.code === 'network');
    const m4 = view.boards.moments.find((section) => section.code === 'M4');
    const dup = view.boards.moments.find((section) => section.code === 'commitments');
    assert.equal(orders?.title, 'Orders & Commitments');
    assert.equal(stock?.title, 'Stock & Products');
    assert.equal(network?.title, 'People & Network');
    assert.equal(m4?.title, 'Open Commitments');
    assert.ok((m4?.rows.length ?? 0) > 0);
    assert.equal(dup?.rows.length, 0);
    assert.equal(view.boards.life.find((section) => section.code === 'L2')?.title, 'Buyers & Channels');
    assert.equal(view.boards.life.find((section) => section.code === 'L3')?.title, 'Money Moving');
  });

  it('stock accepts the product base unit and rejects a pack without a conversion', () => {
    const product = event('prod', 'UPDATE', {
      title: 'Widget',
      master: { kind: 'PRODUCT', name: 'Widget', unit: 'pc', dimension: 'count' },
    });
    const base = validateTradingWrite(
      write({
        eventType: 'STOCK',
        title: 'Widget',
        quantity: '4',
        lines: [{ itemName: 'Widget', quantity: '4', unit: 'pc', masterId: 'prod' }],
        contract: { stockAction: 'ADD', stockReason: 'stocktake', ownership: 'OWNED' },
      }),
      asTrading([product])
    );
    assert.equal(base.ok, true);
    const pack = validateTradingWrite(
      write({
        eventType: 'STOCK',
        title: 'Widget',
        quantity: '1',
        lines: [{ itemName: 'Widget', quantity: '1', unit: 'pack', masterId: 'prod' }],
        contract: { stockAction: 'ADD', stockReason: 'stocktake', ownership: 'OWNED' },
      }),
      asTrading([product])
    );
    assert.equal(pack.ok, false);
    const legacy = event('legacy', 'UPDATE', {
      title: 'Oil',
      master: { kind: 'PRODUCT', name: 'Oil', unit: 'litre' },
    });
    const litre = validateTradingWrite(
      write({
        eventType: 'STOCK',
        title: 'Oil',
        quantity: '2',
        lines: [{ itemName: 'Oil', quantity: '2', unit: 'L', masterId: 'legacy' }],
        contract: { stockAction: 'ADD', stockReason: 'opening', ownership: 'OWNED' },
      }),
      asTrading([legacy])
    );
    assert.equal(litre.ok, true);
    const piece = validateTradingWrite(
      write({
        eventType: 'STOCK',
        title: 'Widget',
        quantity: '3',
        lines: [{ itemName: 'Widget', quantity: '3', unit: 'piece', masterId: 'prod' }],
        contract: { stockAction: 'ADD', stockReason: 'stocktake', ownership: 'OWNED' },
      }),
      asTrading([product])
    );
    assert.equal(piece.ok, true);
  });

  it('a sales order can be billed in part and a paid sale can still await delivery', () => {
    const orderWrite = validateTradingWrite(
      write({
        eventType: 'ORDER',
        title: 'Buyer order',
        amount: '10000',
        quantity: '10',
        channelName: 'Wholesale',
        counterpartyName: 'Buyer A',
        lines: [{ itemName: 'Widget', quantity: '10', unit: 'pc' }],
        contract: { orderStatus: 'PLACED', orderSide: 'SALES' },
      }),
      []
    );
    assert.equal(orderWrite.ok, true);
    if (!orderWrite.ok) return;
    const order = event('ord', 'ORDER', {
      quantity: orderWrite.quantity,
      counterpartyName: 'Buyer A',
      contract: orderWrite.contract,
    });
    const first = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Part bill',
        amount: '4000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer A',
        parentEventId: 'ord',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', goodsStatus: 'LATER' },
      }),
      asTrading([order])
    );
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.contract.goodsStatus, 'LATER');
    assert.equal(first.paymentStatus, 'COLLECTED');
    const second = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Rest',
        amount: '7000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer A',
        parentEventId: 'ord',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', goodsStatus: 'DELIVERED' },
        dueAt: '2026-10-30',
      }),
      asTrading([
        order,
        event('sale1', 'SALE', { amount: '4000.0000', parentEventId: 'ord', contract: first.contract }),
      ])
    );
    assert.equal(second.ok, false);
    const positions = tradingStockPositions(
      asTrading([
        event('open', 'STOCK', {
          title: 'Widget',
          quantity: '10',
          contract: { stockAction: 'SET', stockReason: 'opening', ownership: 'OWNED' },
        }),
        event('sale', 'SALE', { title: 'Widget', quantity: '4', contract: { goodsStatus: 'DELIVERED', entryMode: 'QUICK', paymentState: 'RECEIVED' } }),
      ])
    );
    assert.equal(positions[0]?.onHand, 10);
  });

  it('outgoing delivery moves stock and an open order stays in attention', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '20000'),
      role: 'FINANCE',
      events: [
        event('open', 'STOCK', {
          title: 'Widget',
          quantity: '10',
          unit: 'pc',
          contract: { stockAction: 'SET', stockReason: 'opening', ownership: 'OWNED' },
        }),
        event('sale', 'SALE', {
          title: 'Widget',
          amount: '1000.0000',
          quantity: '4',
          counterpartyName: 'Buyer A',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
          contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', goodsStatus: 'LATER' },
        }),
        event('drop', 'DELIVERY', {
          title: 'Widget',
          quantity: '4',
          unit: 'pc',
          parentEventId: 'sale',
          contract: { shipmentStatus: 'DELIVERED' },
        }),
        event('ord', 'ORDER', {
          title: 'Later order',
          counterpartyName: 'Buyer B',
          contract: { orderStatus: 'PLACED', orderSide: 'SALES' },
        }),
      ],
    });
    const stock = tradingStockPositions(
      asTrading([
        event('open', 'STOCK', {
          title: 'Widget',
          quantity: '10',
          unit: 'pc',
          contract: { stockAction: 'SET', stockReason: 'opening', ownership: 'OWNED' },
        }),
        event('sale', 'SALE', {
          title: 'Widget',
          amount: '1000.0000',
          quantity: '4',
          counterpartyName: 'Buyer A',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
          contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', goodsStatus: 'LATER' },
        }),
        event('drop', 'DELIVERY', {
          title: 'Widget',
          quantity: '4',
          unit: 'pc',
          parentEventId: 'sale',
          contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
        }),
      ])
    );
    assert.equal(stock[0]?.onHand, 6);
    assert.ok(view.attention.some((item) => item.kind === 'PENDING_ORDER'));
    assert.ok(view.attention.some((item) => item.kind === 'PENDING_DELIVERY'));
  });

  it('payment and goods due dates stay independent, and a later receipt does not add stock', () => {
    const paid = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '20000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          title: 'Widget',
          amount: '1000.0000',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Buyer A',
          contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', goodsStatus: 'LATER', promisedAt: '2026-10-01' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(paid.attention.some((item) => item.kind === 'OVERDUE_RECEIVABLE'), false);
    assert.ok(paid.attention.some((item) => item.kind === 'OVERDUE_DELIVERY' && item.dueAt === '2026-10-01'));
    const unpaid = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('DISTRIBUTION_DEALERSHIP', '10000', '20000'),
      role: 'FINANCE',
      events: [
        event('sale', 'SALE', {
          title: 'Dealer sale',
          amount: '4500.0000',
          paymentStatus: 'PENDING',
          paymentRelevance: 'RECEIVABLE',
          counterpartyName: 'Dealer A',
          dueAt: '2026-10-01',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', goodsStatus: 'PARTIAL', promisedAt: '2026-10-02' },
        }),
      ],
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.ok(unpaid.attention.some((item) => item.kind === 'OVERDUE_RECEIVABLE'));
    assert.ok(unpaid.attention.some((item) => item.kind === 'OVERDUE_DELIVERY'));
    const purchase = validateTradingWrite(
      write({
        eventType: 'PURCHASE',
        title: 'Later receipt',
        amount: '800',
        counterpartyName: 'Supplier B',
        contract: { entryMode: 'QUICK', paymentState: 'PAID', receiptState: 'AWAITING', promisedAt: '2026-10-20', ownership: 'OWNED' },
      }),
      []
    );
    assert.equal(purchase.ok, true);
    if (!purchase.ok) return;
    assert.equal(purchase.contract.receiptState, 'AWAITING');
    assert.equal(purchase.contract.promisedAt, '2026-10-20');
    assert.equal(purchase.quantity, '0.0000');
    const positions = tradingStockPositions(
      asTrading([
        event('buy', 'PURCHASE', {
          title: 'Later receipt',
          amount: '800.0000',
          quantity: purchase.quantity,
          contract: purchase.contract,
        }),
      ])
    );
    assert.equal(positions.length, 0);
  });

  it('a partly billed order stays open and a fully billed order does not', () => {
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '10000', '20000'),
      role: 'FINANCE',
      events: [
        event('open', 'ORDER', {
          title: 'Open order',
          counterpartyName: 'Buyer A',
          contract: { orderStatus: 'PLACED', orderSide: 'SALES', estimatedAmount: '10000.0000' },
        }),
        event('part', 'SALE', {
          title: 'Part bill',
          amount: '4000.0000',
          parentEventId: 'open',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
        }),
        event('done', 'ORDER', {
          title: 'Filled order',
          counterpartyName: 'Buyer B',
          contract: { orderStatus: 'PLACED', orderSide: 'SALES', estimatedAmount: '1000.0000' },
        }),
        event('full', 'SALE', {
          title: 'Full bill',
          amount: '1000.0000',
          parentEventId: 'done',
          paymentStatus: 'COLLECTED',
          paymentRelevance: 'RECEIVABLE',
        }),
      ],
    });
    const open = view.activity.find((row) => row.id === 'open');
    const filled = view.activity.find((row) => row.id === 'done');
    assert.equal(open?.estimatedAmount, '10000.0000');
    assert.equal(filled?.estimatedAmount, '1000.0000');
    const executed = (orderId: string) =>
      view.activity
        .filter((row) => row.parentEventId === orderId && row.eventType === 'SALE')
        .reduce((total, row) => total + Number(row.amount ?? 0), 0);
    assert.equal(executed('open') < Number(open?.estimatedAmount), true);
    assert.equal(executed('done') >= Number(filled?.estimatedAmount), true);
  });

  it('posts GST snapshots for inclusive and exclusive prices and shows an indicative position', () => {
    const gst = {
      enabled: true,
      businessState: 'Karnataka',
      saleIncludesGst: false as boolean | null,
      purchaseIncludesGst: true as boolean | null,
    };
    const gstPrefs = normalizeOperatingPreferences(
      'TRADING_DISTRIBUTION',
      {
        subtype: 'TRADING_WHOLESALE',
        identityName: 'Trade',
        partyName: 'Trade',
        monthlyBudget: '500000',
        monthlyTarget: '500000',
        targetMetric: 'REVENUE',
        channels: ['Wholesale'],
        startDate: '2026-10-01',
        gstTracking: 'YES',
        gstRegistration: 'REGULAR',
        gstState: 'Karnataka',
        salePriceIncludesGst: 'NO',
        purchasePriceIncludesGst: 'YES',
      },
      { userId: 'u', displayName: 'Asha' }
    );
    const exclusive = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Exclusive sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '4', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(exclusive.ok, true);
    if (!exclusive.ok) return;
    assert.equal(exclusive.amount, '1040.0000');
    assert.equal(exclusive.contract.gst?.taxableAmount, '1000.0000');
    assert.equal(exclusive.contract.gst?.gstTotal, '40.0000');
    assert.equal(exclusive.contract.gst?.cgstAmount, '20.0000');
    assert.equal(exclusive.contract.gst?.sgstAmount, '20.0000');
    assert.equal(exclusive.contract.gst?.igstAmount, '0.0000');

    const inclusiveSale = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Inclusive sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'INCLUSIVE', gstRate: '4', taxJurisdiction: 'INTER' },
      }),
      []
    );
    assert.equal(inclusiveSale.ok, true);
    if (!inclusiveSale.ok) return;
    assert.equal(inclusiveSale.amount, '1000.0000');
    assert.equal(inclusiveSale.contract.gst?.taxableAmount, '961.5400');
    assert.equal(inclusiveSale.contract.gst?.gstTotal, '38.4600');
    assert.equal(inclusiveSale.contract.gst?.igstAmount, '38.4600');

    const purchase = validateTradingWrite(
      write({
        eventType: 'PURCHASE',
        title: 'Inclusive purchase',
        amount: '1000',
        counterpartyName: 'Supplier',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'INCLUSIVE', gstRate: '4', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(purchase.ok, true);
    if (!purchase.ok) return;
    assert.equal(purchase.contract.gst?.gstTotal, '38.4600');
    assert.equal(purchase.amount, '1000.0000');

    const missingRate = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'No rate',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(missingRate.ok, false);

    const postedSale = event('sale', 'SALE', {
      title: 'Exclusive sale',
      amount: exclusive.amount,
      quantity: '1',
      unit: 'pc',
      paymentStatus: 'PENDING',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Buyer',
      contract: exclusive.contract,
    });
    const postedBuy = event('buy', 'PURCHASE', {
      title: 'Inclusive purchase',
      amount: purchase.amount,
      paymentStatus: 'PENDING',
      paymentRelevance: 'PAYABLE',
      counterpartyName: 'Supplier',
      contract: purchase.contract,
    });
    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: gstPrefs,
      role: 'OWNER_ADMIN',
      events: [postedSale, postedBuy],
      // Pin the month: `gstPosition` reads only the current month, so an unpinned clock makes
      // this assertion expire the moment the calendar leaves October 2026.
      asOf: new Date('2026-10-18T00:00:00.000Z'),
    });
    assert.equal(view.gstPosition?.outputGst, '40.0000');
    assert.equal(view.gstPosition?.inputGst, '38.4600');
    assert.equal(view.gstPosition?.difference, '1.5400');
    assert.equal(view.finance?.sales, '1000.0000');
    assert.equal(view.finance?.outstanding, '1040.0000');
    assert.equal(view.target?.progress, '1000.0000');

    const collected = validateTradingWrite(
      write({
        eventType: 'COLLECTION',
        title: 'Part collect',
        amount: '400',
        counterpartyName: 'Buyer',
        parentEventId: 'sale',
        gst,
      }),
      asTrading([postedSale])
    );
    assert.equal(collected.ok, true);
    assert.equal(postedSale.contract?.gst?.gstTotal, '40.0000');
    assert.equal(postedSale.contract?.gst?.invoiceTotal, '1040.0000');

    const delivered = validateTradingWrite(
      write({
        eventType: 'DELIVERY',
        title: 'Dispatch',
        quantity: '1',
        parentEventId: 'sale',
        gst,
        contract: { shipmentStatus: 'DELIVERED' },
      }),
      asTrading([postedSale])
    );
    assert.equal(delivered.ok, true);
    if (delivered.ok) assert.equal(delivered.contract.gst ?? null, null);
    assert.equal(postedSale.contract?.gst?.gstTotal, '40.0000');

    const credit = validateTradingWrite(
      write({
        eventType: 'RETURN',
        title: 'Credit note',
        amount: '1040',
        parentEventId: 'sale',
        quantity: '1',
        gst,
        contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'TO_STOCK', returnReason: 'Returned' },
      }),
      asTrading([postedSale])
    );
    assert.equal(credit.ok, true);
    if (!credit.ok) return;
    assert.equal(credit.contract.gst?.gstTotal, '40.0000');
    assert.equal(credit.contract.gst?.taxableAmount, '1000.0000');
    const adjusted = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: gstPrefs,
      role: 'OWNER_ADMIN',
      // Same month-pinning reason as above.
      asOf: new Date('2026-10-18T00:00:00.000Z'),
      events: [
        postedSale,
        postedBuy,
        event('credit', 'RETURN', {
          title: 'Credit note',
          amount: credit.amount,
          parentEventId: 'sale',
          contract: credit.contract,
        }),
      ],
    });
    assert.equal(adjusted.gstPosition?.outputGst, '0.0000');
    assert.equal(adjusted.gstPosition?.inputGst, '38.4600');
    assert.equal(adjusted.gstPosition?.difference, '-38.4600');
    assert.equal(adjusted.gstPosition?.sources.length, 3);

    const hidden = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '500000', '500000'),
      role: 'OWNER_ADMIN',
      events: [postedSale, postedBuy],
    });
    assert.equal(hidden.gstPosition, null);
  });

  it('calculates v11.1 line GST, keeps estimates off the position, and leaves history unchanged', () => {
    const gst = {
      enabled: true,
      businessState: 'Karnataka',
      saleIncludesGst: false as boolean | null,
      purchaseIncludesGst: false as boolean | null,
      registration: 'REGULAR',
    };
    const gstPrefs = normalizeOperatingPreferences(
      'TRADING_DISTRIBUTION',
      {
        subtype: 'TRADING_WHOLESALE',
        identityName: 'Trade',
        partyName: 'Trade',
        monthlyBudget: '500000',
        monthlyTarget: '500000',
        targetMetric: 'REVENUE',
        channels: ['Wholesale'],
        startDate: '2026-10-01',
        gstTracking: 'YES',
        gstRegistration: 'REGULAR',
        gstState: 'Karnataka',
        salePriceIncludesGst: 'NO',
        purchasePriceIncludesGst: 'NO',
        gstEffectiveFrom: '2026-10-01',
      },
      { userId: 'u', displayName: 'Asha' }
    );
    const plain = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'No GST',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'NOT_CONFIGURED' },
      }),
      []
    );
    assert.equal(plain.ok, true);
    if (!plain.ok) return;
    assert.equal(plain.amount, '1000.0000');
    assert.equal(plain.contract.gst ?? null, null);

    const added = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Added sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.amount, '1050.0000');
    assert.equal(added.contract.gst?.taxableAmount, '1000.0000');
    assert.equal(added.contract.gst?.gstTotal, '50.0000');
    assert.equal(added.contract.gst?.cgstAmount, '25.0000');
    assert.equal(added.contract.gst?.sgstAmount, '25.0000');
    assert.equal(added.contract.gst?.invoiceTotal, '1050.0000');
    assert.equal(added.contract.gst?.taxStatus, 'CALCULATED');
    assert.equal(added.contract.gst?.gstLines.length, 1);

    const included = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Included sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'INCLUSIVE', gstRate: '5', taxJurisdiction: 'INTER' },
      }),
      []
    );
    assert.equal(included.ok, true);
    if (!included.ok) return;
    assert.equal(included.amount, '1000.0000');
    assert.equal(included.contract.gst?.taxableAmount, '952.3800');
    assert.equal(included.contract.gst?.igstAmount, '47.6200');
    assert.equal(included.contract.gst?.gstTotal, '47.6200');

    const addedBuy = validateTradingWrite(
      write({
        eventType: 'PURCHASE',
        title: 'Added purchase',
        amount: '1000',
        counterpartyName: 'Supplier',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '400', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(addedBuy.ok, true);
    if (!addedBuy.ok) return;
    assert.equal(addedBuy.amount, '1050.0000');
    assert.equal(addedBuy.contract.gst?.gstTotal, '50.0000');
    assert.equal(addedBuy.contract.receivedAmount, '400.0000');

    const includedBuy = validateTradingWrite(
      write({
        eventType: 'PURCHASE',
        title: 'Included purchase',
        amount: '1000',
        counterpartyName: 'Supplier',
        dueAt: '2026-10-31',
        gst,
        contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '400', taxMode: 'INCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(includedBuy.ok, true);
    if (!includedBuy.ok) return;
    assert.equal(includedBuy.amount, '1000.0000');
    assert.equal(includedBuy.contract.gst?.gstTotal, '47.6200');
    assert.equal(includedBuy.contract.receivedAmount, '400.0000');
    assert.equal((Number(includedBuy.amount) - Number(includedBuy.contract.receivedAmount)).toFixed(4), '600.0000');

    const mixed = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Mixed sale',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        gst,
        lines: [
          { itemName: 'Added', quantity: '1', unit: 'pc', unitPrice: '1000', taxMode: 'EXCLUSIVE', gstRate: '5' },
          { itemName: 'Included', quantity: '1', unit: 'pc', unitPrice: '1000', taxMode: 'INCLUSIVE', gstRate: '12' },
        ],
        contract: { entryMode: 'ITEMIZED', paymentState: 'PAY_LATER', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(mixed.ok, true);
    if (!mixed.ok) return;
    const lines = mixed.contract.gst?.gstLines ?? [];
    assert.equal(lines.length, 2);
    assert.equal(lines[0]?.gstTotal, '50.0000');
    assert.equal(lines[1]?.taxableAmount, '892.8600');
    assert.equal(lines[1]?.gstTotal, '107.1400');
    assert.equal(mixed.contract.gst?.taxableAmount, '1892.8600');
    assert.equal(mixed.contract.gst?.gstTotal, '157.1400');
    assert.equal(mixed.contract.gst?.invoiceTotal, '2050.0000');
    assert.equal(mixed.amount, '2050.0000');

    const posted = event('sale5', 'SALE', {
      title: 'Added sale',
      amount: added.amount,
      quantity: '1',
      unit: 'pc',
      paymentStatus: 'PENDING',
      paymentRelevance: 'RECEIVABLE',
      counterpartyName: 'Buyer',
      contract: added.contract,
    });
    const postedBuy = event('buy5', 'PURCHASE', {
      title: 'Added purchase',
      amount: addedBuy.amount,
      paymentStatus: 'PENDING',
      paymentRelevance: 'PAYABLE',
      counterpartyName: 'Supplier',
      contract: addedBuy.contract,
    });
    const collected = validateTradingWrite(
      write({ eventType: 'COLLECTION', title: 'Collect', amount: '400', counterpartyName: 'Buyer', parentEventId: 'sale5', gst }),
      asTrading([posted])
    );
    assert.equal(collected.ok, true);
    assert.equal(posted.contract?.gst?.gstTotal, '50.0000');
    const delivered = validateTradingWrite(
      write({ eventType: 'DELIVERY', title: 'Dispatch', quantity: '1', parentEventId: 'sale5', gst, contract: { shipmentStatus: 'DELIVERED' } }),
      asTrading([posted])
    );
    assert.equal(delivered.ok, true);
    if (delivered.ok) assert.equal(delivered.contract.gst ?? null, null);
    const paid = validateTradingWrite(
      write({ eventType: 'PAYMENT', title: 'Pay', amount: '400', counterpartyName: 'Supplier', parentEventId: 'buy5', gst }),
      asTrading([postedBuy])
    );
    assert.equal(paid.ok, true);
    assert.equal(postedBuy.contract?.gst?.gstTotal, '50.0000');
    if (paid.ok) assert.equal(paid.contract.gst ?? null, null);

    const credit = validateTradingWrite(
      write({
        eventType: 'RETURN',
        title: 'Credit',
        amount: '1050',
        parentEventId: 'sale5',
        quantity: '1',
        gst,
        contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'TO_STOCK', returnReason: 'Returned' },
      }),
      asTrading([posted])
    );
    assert.equal(credit.ok, true);
    if (!credit.ok) return;
    assert.equal(credit.contract.gst?.gstTotal, '50.0000');
    assert.equal(credit.contract.gst?.taxableAmount, '1000.0000');
    assert.equal(posted.contract?.gst?.gstRate, '5.0000');

    const order = validateTradingWrite(
      write({
        eventType: 'ORDER',
        title: 'Sales order',
        amount: '1000',
        channelName: 'Wholesale',
        gst,
        contract: { orderSide: 'SALES', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
      }),
      []
    );
    assert.equal(order.ok, true);
    if (!order.ok) return;
    assert.equal(order.contract.gst ?? null, null);
    assert.equal(order.contract.gstEstimate?.gstTotal, '50.0000');
    assert.equal(order.amount, null);

    const view = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: gstPrefs,
      role: 'OWNER_ADMIN',
      // `gstPosition` only reads the current month, so pin it to the events' month.
      asOf: new Date('2026-10-18T00:00:00.000Z'),
      events: [
        posted,
        postedBuy,
        event('pay5', 'PAYMENT', {
          title: 'Part pay',
          amount: '400.0000',
          parentEventId: 'buy5',
          paymentStatus: 'PAID',
          paymentRelevance: 'PAYABLE',
          counterpartyName: 'Supplier',
        }),
        event('order5', 'ORDER', { title: 'Sales order', amount: null, contract: order.contract }),
      ],
    });
    assert.equal(view.gstPosition?.outputGst, '50.0000');
    assert.equal(view.gstPosition?.inputGst, '50.0000');
    assert.equal(view.finance?.sales, '1000.0000');
    assert.equal(view.finance?.payable, '650.0000');
    assert.equal(view.gstPosition?.sources.some((source) => source.eventType === 'ORDER'), false);
    assert.equal(view.gstEffectiveFrom, '2026-10-01');

    const hidden = projectOperatingMoment({
      familyCode: 'TRADING_DISTRIBUTION',
      prefs: prefs('TRADING_WHOLESALE', '500000', '500000'),
      role: 'OWNER_ADMIN',
      events: [posted, postedBuy],
    });
    assert.equal(hidden.gstPosition, null);
  });
});

/**
 * A master may hold a state as a postal abbreviation while the setup holds the full name. The
 * old jurisdiction check compared those two strings and read them as different states, charging
 * IGST on an intra-state sale. These pin the code-based compare.
 */
describe('trading GST jurisdiction resolves by state code, not spelling', () => {
  function gstPrefsFor(state: string) {
    return normalizeOperatingPreferences(
      'TRADING_DISTRIBUTION',
      {
        subtype: 'TRADING_WHOLESALE',
        identityName: 'Trade',
        partyName: 'Trade',
        monthlyBudget: '500000',
        monthlyTarget: '500000',
        targetMetric: 'REVENUE',
        channels: ['Wholesale'],
        startDate: '2026-10-01',
        gstTracking: 'YES',
        gstRegistration: 'REGULAR',
        gstState: state,
        salePriceIncludesGst: 'NO',
        purchasePriceIncludesGst: 'NO',
      },
      { userId: 'u', displayName: 'Asha' }
    );
  }

  function buyerIn(kind: 'PARTY' | 'CUSTOMER', state: string): TradingMasterRef {
    return {
      id: `m-${state}`,
      kind,
      name: 'Buyer',
      unit: null,
      gstApplicable: 'Yes',
      gstClassification: 'Taxable',
      gstRate: '18',
      businessState: state,
      billingState: state,
      deliveryState: state,
    } as TradingMasterRef;
  }

  it('reads "MH" and "Maharashtra" as one state and charges CGST + SGST', () => {
    const result = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Intra sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        // No explicit jurisdiction: this is the derivation under test.
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '18' },
        gst: {
          enabled: true,
          businessState: 'Maharashtra',
          businessStateCode: '27',
          saleIncludesGst: false,
          purchaseIncludesGst: false,
          registration: 'REGULAR',
        },
        masterRefs: new Map([['m-1', buyerIn('CUSTOMER', 'MH')]]),
        master: { masterId: 'm-1' },
      } as TradingWrite),
      []
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.contract.taxJurisdiction, 'INTRA');
    assert.equal(result.contract.gst?.cgstAmount, '90.0000');
    assert.equal(result.contract.gst?.sgstAmount, '90.0000');
    assert.equal(result.contract.gst?.igstAmount, '0.0000');
    // The snapshot carries the canonical name and its code, never the raw "MH".
    assert.equal(result.contract.gst?.placeOfSupply, 'Maharashtra');
    assert.equal(result.contract.gst?.placeOfSupplyCode, '27');
  });

  it('still charges IGST when the two codes genuinely differ', () => {
    const result = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Inter sale',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '18' },
        gst: {
          enabled: true,
          businessState: 'Maharashtra',
          businessStateCode: '27',
          saleIncludesGst: false,
          purchaseIncludesGst: false,
          registration: 'REGULAR',
        },
        masterRefs: new Map([['m-2', buyerIn('CUSTOMER', 'KA')]]),
        master: { masterId: 'm-2' },
      } as TradingWrite),
      []
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.contract.taxJurisdiction, 'INTER');
    assert.equal(result.contract.gst?.igstAmount, '180.0000');
    assert.equal(result.contract.gst?.cgstAmount, '0.0000');
    assert.equal(result.contract.gst?.placeOfSupplyCode, '29');
  });

  it('resolves the code from the name alone when the context carries no code', () => {
    // A caller that builds a context without `businessStateCode` must still get INTRA.
    const result = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'Intra sale, no code',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Buyer',
        dueAt: '2026-10-31',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '18' },
        gst: {
          enabled: true,
          businessState: 'Maharashtra',
          saleIncludesGst: false,
          purchaseIncludesGst: false,
          registration: 'REGULAR',
        },
        masterRefs: new Map([['m-3', buyerIn('CUSTOMER', 'Maharashtra')]]),
        master: { masterId: 'm-3' },
      } as TradingWrite),
      []
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.contract.taxJurisdiction, 'INTRA');
  });

  it('still fails when no place of supply can be resolved at all', () => {
    const result = validateTradingWrite(
      write({
        eventType: 'SALE',
        title: 'No supply state',
        amount: '1000',
        channelName: 'Wholesale',
        channelTracking: true,
        counterpartyName: 'Unknown buyer',
        dueAt: '2026-10-31',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '18' },
        gst: {
          enabled: true,
          businessState: 'Maharashtra',
          saleIncludesGst: false,
          purchaseIncludesGst: false,
          registration: 'REGULAR',
        },
      } as TradingWrite),
      []
    );
    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.message : '', /inside your state or outside/i);
  });
});
