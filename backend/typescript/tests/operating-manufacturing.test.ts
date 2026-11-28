import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  manufacturingMeasure,
  manufacturingStock,
  validateManufacturingWrite,
  manufacturingFieldErrors,
  MANUFACTURING_UTILITIES,
  STANDARD_HOLD_BLOCK_MESSAGE,
  MTO_HOLD_BLOCK_MESSAGE,
  type ManufacturingEvent,
  type ManufacturingWrite,
} from '../src/modules/business/operating-manufacturing';
import { manufacturingDocumentKindCheck } from '../src/modules/business/operating-service';
import {
  composeStandardProductionStoryPages,
  composeMadeToOrderStoryPages,
  manufacturingStoryFacts,
  mtoNarrativeTreatsCommitmentAsRevenue,
  STANDARD_STORY_SHARE_TEXT,
  MTO_STORY_SHARE_TEXT,
} from '../src/modules/story/manufacturing-story-v3';
import { composeTradingStoryPages, storyWatermarkPrefix } from '../src/modules/story/trading-story-v3';
import { composeMarketingOwnStoryPages, MARKETING_OWN_FORBIDDEN_WORDS } from '../src/modules/story/marketing-story-v3';
import { storySalesLabel } from '../src/modules/story/profiles';
import { computeTradingFacts } from '../src/modules/business/trading-facts';
import {
  MANUFACTURING_CORE_WIDGET_IDS,
  manufacturingWidgetTitle,
  widgetsForSubtype,
  widgetById,
} from '../src/modules/business/operating-widget-catalog';
import { manufacturingWidgetsForProjection, projectWidgetsFromProjection } from '../src/modules/business/operating-widget-service';
import { matchingIdempotency } from '../src/modules/business/operating-retail-contract';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  quickAddsForSubtype,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';

const when = '2026-10-04T00:00:00.000Z';

function ok(input: ManufacturingWrite, existing: ManufacturingEvent[] = []) {
  const checked = validateManufacturingWrite(input, existing);
  assert.equal(checked.ok, true);
  if (!checked.ok) throw new Error('unreachable');
  return checked;
}

function row(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: null,
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: when,
    ...fields,
  };
}

function view(events: OperatingEventRow[], metric = 'REVENUE') {
  const prefs = normalizeOperatingPreferences(
    'MANUFACTURING_PRODUCTION',
    {
      subtype: 'MADE_TO_ORDER',
      identityName: 'Workshop',
      partyName: 'Workshop',
      monthlyBudget: '100000',
      monthlyTarget: '100000',
      targetMetric: metric,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    },
    { userId: 'u', displayName: 'Asha' }
  );
  return projectOperatingMoment({ familyCode: 'MANUFACTURING_PRODUCTION', prefs, role: 'OWNER_ADMIN', events });
}

describe('manufacturing ledger gates', () => {
  it('01 quick purchase pending counts once toward budget and payables and does not stock', () => {
    const checked = ok({
      eventType: 'PURCHASE',
      title: 'Steel',
      amount: '20000',
      counterpartyName: 'Mill',
      occurredAt: when,
      contract: { entryMode: 'QUICK', receiptState: 'AWAITING', paymentState: 'PAY_LATER' },
    });
    const projected = view([
      row('buy', 'PURCHASE', {
        amount: checked.amount,
        paymentStatus: checked.paymentStatus,
        paymentRelevance: 'PAYABLE',
        counterpartyName: 'Mill',
        contract: checked.contract,
      }),
    ]);
    assert.equal(projected.finance?.eligibleCost, '20000.0000');
    assert.equal(projected.continuity.payable, '20000.0000');
    assert.equal(manufacturingStock([{ ...asEvent('buy', 'PURCHASE'), contract: checked.contract, lines: [] }]).length, 0);
  });

  it('02 a partial receipt stocks only the received quantity', () => {
    const checked = ok({
      eventType: 'PURCHASE',
      title: 'Resin',
      amount: '10000',
      counterpartyName: 'Mill',
      occurredAt: when,
      lines: [{ itemName: 'Resin', quantity: '100', unit: 'kg', unitPrice: '100' }],
      contract: { entryMode: 'ITEMIZED', receiptState: 'PART_RECEIVED', quantityReceived: '60', paymentState: 'PAY_LATER' },
    });
    const stock = manufacturingStock([
      {
        ...asEvent('buy', 'PURCHASE'),
        lines: [{ itemName: 'Resin', quantity: '100', unit: 'kg', unitPrice: '100' }],
        contract: checked.contract,
        unit: 'kg',
      },
    ]);
    assert.equal(stock[0]?.onHand, 60);
    assert.equal(checked.amount, '10000.0000');
  });

  it('03 a payment reduces the payable and is not a second purchase', () => {
    const purchase = {
      ...asEvent('buy', 'PURCHASE'),
      amount: '20000.0000',
      paymentStatus: 'PENDING',
      counterpartyName: 'Mill',
    };
    const checked = ok(
      { eventType: 'PAYMENT', title: 'Pay mill', amount: '5000', parentEventId: 'buy', counterpartyName: 'Mill' },
      [purchase]
    );
    const projected = view([
      row('buy', 'PURCHASE', { amount: '20000.0000', paymentStatus: 'PENDING', paymentRelevance: 'PAYABLE' }),
      row('pay', 'PAYMENT', { amount: checked.amount, parentEventId: 'buy', paymentStatus: 'PAID' }),
    ]);
    assert.equal(projected.continuity.payable, '15000.0000');
    assert.equal(projected.finance?.eligibleCost, '20000.0000');
  });

  it('made-to-order quick output posts no finished stock', () => {
    const job = { ...asEvent('job', 'CUSTOMER_ORDER'), contract: { orderStatus: 'PLACED' as const, quotationStatus: 'ACCEPTED' as const } };
    const checked = ok({
      eventType: 'PRODUCTION',
      title: 'Job run',
      amount: '12',
      subtype: 'MADE_TO_ORDER',
      parentEventId: 'job',
      contract: { entryMode: 'QUICK' },
    }, [job]);
    assert.equal(checked.paymentStatus, 'NONE');
    assert.equal(checked.contract.acceptedQuantity ?? null, null);
    const stock = manufacturingStock([{ ...asEvent('job', 'PRODUCTION'), quantity: checked.quantity, contract: checked.contract }]);
    assert.equal(stock.length, 0);
  });

  it('04 quick output is recorded and does not create finished stock', () => {
    const checked = ok({
      eventType: 'PRODUCTION',
      title: 'Batch',
      amount: '40',
      contract: { entryMode: 'QUICK' },
    });
    assert.equal(checked.quantity, '40.0000');
    assert.equal(checked.contract.acceptedQuantity ?? null, null);
    const stock = manufacturingStock([{ ...asEvent('made', 'PRODUCTION'), quantity: checked.quantity, contract: checked.contract }]);
    assert.equal(stock.length, 0);
    const projected = view([row('made', 'PRODUCTION', { quantity: '40', amount: null })], 'PRODUCTION_OUTPUT');
    assert.equal(projected.target?.progress, '0.0000');
    assert.equal(projected.target?.coverage, 'not recorded');
    assert.equal(projected.continuity.produced, '40.0000');
  });

  it('05 a detailed batch stocks only accepted quantity', () => {
    const checked = ok({
      eventType: 'PRODUCTION',
      title: 'Bracket',
      quantity: '50',
      unit: 'pcs',
      rejectedQuantity: '5',
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: '45', productionStatus: 'COMPLETED' },
    });
    const stock = manufacturingStock([
      { ...asEvent('made', 'PRODUCTION'), title: 'Bracket', quantity: '50', unit: 'pcs', contract: checked.contract },
    ]);
    assert.equal(stock.find((item) => item.kind === 'FINISHED')?.onHand, 45);
    const projected = view(
      [row('made', 'PRODUCTION', { title: 'Bracket', quantity: '50', unit: 'pcs', rejectedQuantity: '5', contract: checked.contract })],
      'PRODUCTION_OUTPUT'
    );
    assert.equal(projected.continuity.accepted, '45.0000');
    assert.equal(projected.target?.progress, '45.0000');
  });

  it('06 a priced order is a commitment and not revenue, cash, stock, or a receivable', () => {
    const checked = ok({
      eventType: 'CUSTOMER_ORDER',
      title: 'Order 30',
      amount: '30000',
      quantity: '30',
      counterpartyName: 'Buyer',
      occurredAt: when,
    });
    assert.equal(checked.paymentStatus, 'NONE');
    const projected = view([
      row('order', 'CUSTOMER_ORDER', {
        amount: checked.amount,
        quantity: '30',
        counterpartyName: 'Buyer',
        contract: checked.contract,
      }),
    ]);
    assert.equal(projected.finance?.sales, '0.0000');
    assert.equal(projected.continuity.receivable, '0.0000');
    assert.equal(projected.finance?.received, '0.0000');
  });

  it('07 an itemized delivery reduces the open quantity and does not post a sale', () => {
    const order = { ...asEvent('order', 'CUSTOMER_ORDER'), quantity: '30', amount: '30000.0000' };
    const checked = ok(
      {
        eventType: 'DELIVERY',
        title: 'Dispatch',
        quantity: '12',
        parentEventId: 'order',
        contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DELIVERED' },
      },
      [order]
    );
    const projected = view([
      row('order', 'CUSTOMER_ORDER', { quantity: '30', amount: '30000' }),
      row('drop', 'DELIVERY', { quantity: checked.quantity, parentEventId: 'order', contract: checked.contract }),
    ]);
    assert.equal(projected.continuity.pendingDelivery, '18.0000');
    assert.equal(projected.finance?.sales, '0.0000');
  });

  it('08 a linked sale on credit posts revenue and a receivable once', () => {
    const order = { ...asEvent('order', 'CUSTOMER_ORDER'), quantity: '30' };
    const checked = ok(
      {
        eventType: 'SALE',
        title: 'Invoice',
        amount: '12000',
        counterpartyName: 'Buyer',
        parentEventId: 'order',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      },
      [order]
    );
    const projected = view([
      row('order', 'CUSTOMER_ORDER', { quantity: '30', amount: '30000' }),
      row('sale', 'SALE', { amount: checked.amount, parentEventId: 'order', paymentStatus: 'PENDING', paymentRelevance: 'RECEIVABLE' }),
    ]);
    assert.equal(projected.finance?.sales, '12000.0000');
    assert.equal(projected.continuity.receivable, '12000.0000');
    assert.equal(projected.continuity.pendingDelivery, '30.0000');
  });

  it('09 a collection reduces the receivable and does not change sales', () => {
    const sale = { ...asEvent('sale', 'SALE'), amount: '12000.0000', paymentStatus: 'PENDING' };
    const checked = ok(
      { eventType: 'COLLECTION', title: 'Receipt', amount: '4000', counterpartyName: 'Buyer', parentEventId: 'sale' },
      [sale]
    );
    const projected = view([
      row('sale', 'SALE', { amount: '12000', paymentStatus: 'PENDING', paymentRelevance: 'RECEIVABLE' }),
      row('cash', 'COLLECTION', { amount: checked.amount, parentEventId: 'sale', paymentStatus: 'COLLECTED' }),
    ]);
    assert.equal(projected.continuity.receivable, '8000.0000');
    assert.equal(projected.finance?.sales, '12000.0000');
    assert.equal(projected.finance?.received, '4000.0000');
  });

  it('10 a quick received sale posts revenue and cash without a sku', () => {
    const checked = ok({
      eventType: 'SALE',
      title: 'Counter sale',
      amount: '3000',
      contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
    });
    assert.equal(checked.quantity, null);
    const projected = view([row('sale', 'SALE', { amount: checked.amount, paymentStatus: 'COLLECTED' })]);
    assert.equal(projected.finance?.sales, '3000.0000');
    assert.equal(projected.finance?.received, '3000.0000');
    assert.equal(manufacturingStock([]).length, 0);
  });

  it('11 a paid expense counts once', () => {
    const checked = ok({
      eventType: 'SPEND',
      title: 'Power',
      amount: '2000',
      contract: { paymentState: 'PAID' },
    });
    const projected = view([row('cost', 'SPEND', { amount: checked.amount, paymentStatus: 'PAID', paymentRelevance: 'PAYABLE' })]);
    assert.equal(projected.finance?.eligibleCost, '2000.0000');
    assert.equal(projected.finance?.cashPaid, '2000.0000');
    assert.equal(projected.continuity.payable, '0.0000');
  });

  it('12 a credit note reduces net sales and receivables and does not restock', () => {
    const projected = view([
      row('sale', 'SALE', { amount: '15000', paymentStatus: 'PENDING', paymentRelevance: 'RECEIVABLE' }),
      row('credit', 'RETURN', { amount: '1000', parentEventId: 'sale', contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NO_STOCK' } }),
    ]);
    assert.equal(projected.finance?.sales, '14000.0000');
    assert.equal(projected.continuity.receivable, '14000.0000');
    assert.equal(manufacturingStock([asEvent('credit', 'RETURN')]).length, 0);
  });

  it('16 an unpriced order keeps quantity and has no monetary value', () => {
    const checked = ok({
      eventType: 'CUSTOMER_ORDER',
      title: 'Open qty',
      quantity: '30',
      counterpartyName: 'Buyer',
      occurredAt: when,
    });
    assert.equal(checked.amount, null);
    assert.equal(checked.quantity, '30');
  });

  it('22 unlike units are not added', () => {
    const measured = manufacturingMeasure(
      [
        { ...asEvent('a', 'PRODUCTION'), unit: 'kg', quantity: '10', contract: { entryMode: 'ITEMIZED', acceptedQuantity: '10' } },
        { ...asEvent('b', 'PRODUCTION'), unit: 'pcs', quantity: '4', contract: { entryMode: 'ITEMIZED', acceptedQuantity: '4' } },
      ],
      'PRODUCTION_OUTPUT'
    );
    assert.equal(measured.progress, 0);
    assert.equal(measured.coverage, 'N/A');
  });

  it('24 damage reduces on-hand and is not an expense or a sale', () => {
    const opening = ok({
      eventType: 'STOCK',
      title: 'Resin',
      quantity: '20',
      unit: 'kg',
      contract: { stockAction: 'SET', stockReason: 'opening' },
    });
    const damage = ok({
      eventType: 'STOCK',
      title: 'Resin',
      quantity: '3',
      unit: 'kg',
      contract: { stockAction: 'REDUCE', stockReason: 'damage' },
    });
    const stock = manufacturingStock([
      { ...asEvent('open', 'STOCK'), title: 'Resin', unit: 'kg', quantity: '20', contract: opening.contract },
      { ...asEvent('dmg', 'STOCK'), title: 'Resin', unit: 'kg', quantity: '3', contract: damage.contract },
    ]);
    assert.equal(stock[0]?.onHand, 17);
    const projected = view([
      row('open', 'STOCK', { title: 'Resin', quantity: '20', contract: opening.contract }),
      row('dmg', 'STOCK', { title: 'Resin', quantity: '3', contract: damage.contract }),
    ]);
    assert.equal(projected.finance?.sales, '0.0000');
    assert.equal(projected.finance?.eligibleCost, '0.0000');
  });

  it('25 a cash sale without a buyer is still revenue', () => {
    const checked = ok({
      eventType: 'SALE',
      title: 'Cash sale',
      amount: '500',
      contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
    });
    assert.equal(checked.paymentStatus, 'COLLECTED');
    assert.equal(checked.amount, '500.0000');
  });

  it('a status-only delivery does not invent a quantity', () => {
    const order = { ...asEvent('order', 'CUSTOMER_ORDER'), quantity: '30' };
    const checked = ok(
      {
        eventType: 'DELIVERY',
        title: 'Status',
        quantity: '12',
        parentEventId: 'order',
        contract: { entryMode: 'QUICK', deliveryStatus: 'DISPATCHED' },
      },
      [order]
    );
    assert.equal(checked.quantity, null);
  });

  it('an itemized delivery cannot exceed the open order', () => {
    const order = { ...asEvent('order', 'CUSTOMER_ORDER'), quantity: '30' };
    const checked = validateManufacturingWrite(
      {
        eventType: 'DELIVERY',
        title: 'Too much',
        quantity: '31',
        parentEventId: 'order',
        contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DELIVERED' },
      },
      [order]
    );
    assert.equal(checked.ok, false);
  });
});

describe('manufacturing and MTO v2.1', () => {
  const gst = {
    enabled: true,
    saleIncludesGst: null,
    purchaseIncludesGst: null,
    businessState: 'Karnataka',
    registration: 'REGULAR',
  };

  it('hides a quotation on standard production and still accepts a direct sale', () => {
    const quote = validateManufacturingWrite(
      {
        eventType: 'CUSTOMER_ORDER',
        title: 'Quote',
        amount: '1000',
        counterpartyName: 'Buyer',
        occurredAt: when,
        subtype: 'STANDARD_PRODUCTION',
        contract: { quotationStatus: 'DRAFT' },
      },
      []
    );
    assert.equal(quote.ok, false);
    const sale = ok({
      eventType: 'SALE',
      title: 'Direct sale',
      amount: '1000',
      counterpartyName: 'Buyer',
      subtype: 'STANDARD_PRODUCTION',
      contract: { paymentState: 'PAY_LATER' },
    });
    assert.equal(sale.amount, '1000.0000');
    assert.equal(sale.contract.gst ?? null, null);
  });

  it('accepts an MTO quotation without revenue, AR, or GST', () => {
    const draft = ok({
      eventType: 'CUSTOMER_ORDER',
      title: 'Buyer',
      amount: '200000',
      quantity: '100',
      counterpartyName: 'Buyer',
      subtype: 'MADE_TO_ORDER',
      contract: { quotationStatus: 'SENT' },
    });
    assert.equal(draft.paymentStatus, 'NONE');
    assert.equal(draft.contract.gst ?? null, null);
    const accepted = ok({
      eventType: 'CUSTOMER_ORDER',
      title: 'Buyer',
      amount: '200000',
      quantity: '100',
      counterpartyName: 'Buyer',
      occurredAt: when,
      subtype: 'MADE_TO_ORDER',
      contract: { quotationStatus: 'ACCEPTED' },
    });
    assert.equal(accepted.contract.orderStatus, 'PLACED');
    assert.equal(accepted.paymentStatus, 'NONE');
    const projected = view([
      row('order', 'CUSTOMER_ORDER', { amount: accepted.amount, quantity: '100', contract: accepted.contract }),
    ]);
    assert.equal(projected.finance?.sales, '0.0000');
    assert.equal(projected.continuity.receivable, '0.0000');
  });

  it('keeps a later receipt and payment off the original purchase tax and AP', () => {
    const purchase = ok({
      eventType: 'PURCHASE',
      title: 'Resin',
      amount: '50000',
      counterpartyName: 'Mill',
      occurredAt: when,
      lines: [{ itemName: 'Resin', quantity: '100', unit: 'kg', unitPrice: '500' }],
      contract: { entryMode: 'ITEMIZED', receiptState: 'PART_RECEIVED', quantityReceived: '60', paymentState: 'PART_PAID', receivedAmount: '20000' },
    });
    const bought = { ...asEvent('buy', 'PURCHASE'), amount: purchase.amount, lines: [{ itemName: 'Resin', quantity: '100', unit: 'kg', unitPrice: '500' }], contract: purchase.contract, paymentStatus: 'PENDING' };
    const later = ok(
      { eventType: 'PURCHASE', title: 'Resin', amount: null, parentEventId: 'buy', quantity: '25', contract: { quantityReceived: '25' } },
      [bought]
    );
    assert.equal(later.amount, null);
    assert.equal(later.contract.gst ?? null, null);
    const stock = manufacturingStock([
      bought,
      { ...asEvent('more', 'PURCHASE'), parentEventId: 'buy', quantity: '25', contract: later.contract, title: 'Resin' },
    ]);
    assert.equal(stock.find((item) => item.item === 'Resin')?.onHand, 85);
    const pay = ok(
      { eventType: 'PAYMENT', title: 'Pay', amount: '15000', parentEventId: 'buy', counterpartyName: 'Mill' },
      [bought]
    );
    const open = view([
      row('buy', 'PURCHASE', { amount: '50000.0000', paymentStatus: 'PENDING', paymentRelevance: 'PAYABLE', contract: purchase.contract }),
      row('seed', 'PAYMENT', { amount: '20000.0000', parentEventId: 'buy', paymentStatus: 'PAID' }),
      row('pay', 'PAYMENT', { amount: pay.amount, parentEventId: 'buy', paymentStatus: 'PAID' }),
    ]);
    assert.equal(open.continuity.payable, '15000.0000');
    assert.equal(open.finance?.eligibleCost, '50000.0000');
  });

  it('stocks accepted output once and adds only reworked units', () => {
    const run = ok({
      eventType: 'PRODUCTION',
      title: 'Batch',
      quantity: '100',
      unit: 'pcs',
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: '65', productionStatus: 'COMPLETED', consumptionLines: [{ itemName: 'Resin', quantity: '10', unit: 'kg' }] },
      rejectedQuantity: '5',
    });
    const parent = { ...asEvent('run', 'PRODUCTION'), title: 'Frame', quantity: '100', unit: 'pcs', rejectedQuantity: '5', contract: run.contract };
    const rework = ok(
      {
        eventType: 'PRODUCTION',
        title: 'Frame',
        quantity: '5',
        unit: 'pcs',
        parentEventId: 'run',
        contract: { entryMode: 'ITEMIZED', acceptedQuantity: '3', scrapQuantity: '2', productionStatus: 'COMPLETED' },
      },
      [parent]
    );
    const stock = manufacturingStock([
      parent,
      { ...asEvent('rework', 'PRODUCTION'), title: 'Frame', unit: 'pcs', contract: rework.contract },
    ]);
    assert.equal(stock.find((item) => item.kind === 'FINISHED')?.onHand, 68);
    const material = manufacturingStock([parent]).find((item) => item.kind === 'MATERIAL');
    assert.equal(material?.item, 'Resin');
    assert.equal(material?.onHand, -10);
  });

  it('BOM preview lines do not consume stock without consumptionLines', () => {
    const run = ok({
      eventType: 'PRODUCTION',
      title: 'Batch',
      quantity: '100',
      unit: 'pcs',
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: '65', productionStatus: 'COMPLETED', bomLines: [{ itemName: 'Resin', quantity: '10', unit: 'kg' }] },
    });
    const stock = manufacturingStock([
      { ...asEvent('run', 'PRODUCTION'), title: 'Frame', quantity: '100', unit: 'pcs', contract: run.contract },
    ]);
    assert.equal(stock.find((item) => item.item === 'Resin'), undefined);
    assert.equal(stock.find((item) => item.kind === 'FINISHED')?.onHand, 65);
  });

  it('dispatches and collects without posting the sale twice, and caps MTO invoices', () => {
    const sale = ok({
      eventType: 'SALE',
      title: 'Frames',
      amount: '200000',
      quantity: '50',
      counterpartyName: 'Buyer',
      contract: { paymentState: 'PART_PAID', receivedAmount: '80000' },
    });
    const sold = { ...asEvent('sale', 'SALE'), amount: sale.amount, quantity: '50', paymentStatus: 'PENDING' };
    const first = ok(
      { eventType: 'DELIVERY', title: 'Dispatch', quantity: '20', parentEventId: 'sale', contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DISPATCHED' } },
      [sold]
    );
    const second = ok(
      { eventType: 'DELIVERY', title: 'Dispatch', quantity: '15', parentEventId: 'sale', contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DISPATCHED' } },
      [sold, { ...asEvent('d1', 'DELIVERY'), parentEventId: 'sale', quantity: '20', contract: first.contract }]
    );
    assert.equal(second.amount, null);
    const order = { ...asEvent('order', 'CUSTOMER_ORDER'), amount: '300000.0000', contract: { orderStatus: 'PLACED' as const, quotationStatus: 'ACCEPTED' as const, estimatedAmount: '300000.0000' } };
    const within = ok(
      { eventType: 'SALE', title: 'Part', amount: '100000', parentEventId: 'order', counterpartyName: 'Buyer', contract: { paymentState: 'PAY_LATER' } },
      [order]
    );
    const over = validateManufacturingWrite(
      { eventType: 'SALE', title: 'Part', amount: '250000', parentEventId: 'order', counterpartyName: 'Buyer', contract: { paymentState: 'PAY_LATER' } },
      [order, { ...asEvent('inv', 'SALE'), amount: within.amount, parentEventId: 'order' }]
    );
    assert.equal(over.ok, false);
  });

  it('posts GST once and leaves the snapshot unchanged', () => {
    const plain = ok({
      eventType: 'SALE',
      title: 'No GST',
      amount: '1000',
      counterpartyName: 'Buyer',
      gst: { ...gst, enabled: false },
      contract: { paymentState: 'PAY_LATER' },
    });
    assert.equal(plain.amount, '1000.0000');
    assert.equal(plain.contract.gst ?? null, null);
    const added = ok({
      eventType: 'SALE',
      title: 'Added',
      amount: '1000',
      counterpartyName: 'Buyer',
      gst,
      contract: { paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
    });
    assert.equal(added.amount, '1050.0000');
    assert.equal(added.contract.gst?.gstTotal, '50.0000');
    assert.equal(added.contract.gst?.invoiceTotal, '1050.0000');
    const included = ok({
      eventType: 'SALE',
      title: 'Included',
      amount: '1000',
      counterpartyName: 'Buyer',
      gst,
      contract: { paymentState: 'PAY_LATER', taxMode: 'INCLUSIVE', gstRate: '5', taxJurisdiction: 'INTER' },
    });
    assert.equal(included.contract.gst?.taxableAmount, '952.3800');
    assert.equal(included.contract.gst?.gstTotal, '47.6200');
    const missing = validateManufacturingWrite(
      { eventType: 'SALE', title: 'Missing', amount: '1000', counterpartyName: 'Buyer', gst, contract: { paymentState: 'PAY_LATER', taxMode: 'EXCLUSIVE', taxJurisdiction: 'INTRA' } },
      []
    );
    assert.equal(missing.ok, false);
    const bought = ok({
      eventType: 'PURCHASE',
      title: 'Steel',
      amount: '1000',
      counterpartyName: 'Mill',
      gst,
      contract: { receiptState: 'RECEIVED', paymentState: 'PART_PAID', receivedAmount: '400', taxMode: 'EXCLUSIVE', gstRate: '5', taxJurisdiction: 'INTRA' },
    });
    assert.equal(bought.amount, '1050.0000');
    assert.equal(bought.contract.gst?.gstTotal, '50.0000');
    const snapshot = bought.contract.gst?.gstRate;
    bought.contract.gstRate = '18';
    assert.equal(bought.contract.gst?.gstRate, snapshot);
    const credit = { ...asEvent('sale', 'SALE'), amount: '1050.0000', lines: [{ itemName: 'Frame', quantity: '1', unit: 'pcs' }] };
    const note = ok(
      { eventType: 'RETURN', title: 'Credit', amount: '100', parentEventId: 'sale', contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED' } },
      [credit]
    );
    assert.equal(manufacturingStock([credit, { ...asEvent('note', 'RETURN'), amount: note.amount, contract: note.contract }]).length, 0);
    const back = manufacturingStock([
      credit,
      { ...asEvent('back', 'RETURN'), contract: { goodsOutcome: 'TO_STOCK' }, lines: [{ itemName: 'Frame', quantity: '1', unit: 'pcs' }] },
    ]);
    assert.equal(back.find((item) => item.kind === 'FINISHED')?.onHand, 1);
    assert.equal(matchingIdempotency([{ operatingEventId: 'sale', idempotencyKey: 'same' }, { operatingEventId: 'copy', idempotencyKey: 'same' }], 'same')?.operatingEventId, 'sale');
  });
});

describe('standard production hub projection', () => {
  function standardPrefs() {
    return normalizeOperatingPreferences(
      'MANUFACTURING_PRODUCTION',
      {
        subtype: 'STANDARD_PRODUCTION',
        identityName: 'Forge & Form',
        partyName: 'Forge & Form',
        monthlyBudget: '100000',
        monthlyTarget: '100000',
        targetMetric: 'REVENUE',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      },
      { userId: 'u', displayName: 'Asha' }
    );
  }

  it('hub groups + tagline + RETURN; no MTO quotation tiles', () => {
    const writeCodes = new Set(quickAddsForSubtype('STANDARD_PRODUCTION').map((q) => q.code));
    assert.ok(writeCodes.has('RETURN'), 'RETURN required for Standard Fulfilment / credit note');
    assert.ok(writeCodes.has('PRODUCTION'));

    const view = projectOperatingMoment({
      familyCode: 'MANUFACTURING_PRODUCTION',
      prefs: standardPrefs(),
      role: 'OWNER_ADMIN',
      events: [],
    });

    assert.equal(view.tagline, 'Plan. Make. Fulfil.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));

    assert.equal(groups.CORE?.tiles.length, 9);
    const core = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of [
      'SALE',
      'PURCHASE',
      'COLLECTION',
      'PAYMENT',
      'SPEND',
      'STOCK',
      'CUSTOMER_ORDER',
      'PRODUCTION',
      'BUDGET',
    ]) {
      assert.ok(core.has(code), `missing core ${code}`);
    }
    assert.equal(core.has('QUOTATION'), false, 'Standard must not expose MTO quotation');

    assert.equal(groups.SUPPORT?.tiles.length, 5);
    const support = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['VENDORS_BUYERS', 'PRODUCTS_BOM', 'LINES_STORES', 'INVITE_QR', 'ISSUE']) {
      assert.ok(support.has(code), `missing support ${code}`);
    }
    const issue = groups.SUPPORT?.tiles.find((t) => t.code === 'ISSUE');
    assert.equal(issue?.mapsTo, 'UPDATE');
    assert.equal(issue?.kind, 'WRITE');
    assert.equal(issue?.chromeOnly, false);
    assert.equal(groups.SUPPORT?.tiles.filter((t) => t.code !== 'ISSUE').every((t) => t.chromeOnly === true && t.kind === 'NAV'), true);

    assert.equal(groups.FULFILMENT?.tiles.length, 4);
    const fulfil = new Set(groups.FULFILMENT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['RETURN', 'DELIVERY', 'APPROVAL', 'REWORK']) {
      assert.ok(fulfil.has(code), `missing fulfilment ${code}`);
    }
    assert.equal(groups.FULFILMENT?.tiles.find((t) => t.code === 'REWORK')?.mapsTo, 'STOCK');

    assert.equal(groups.UTILITIES?.tiles.length, 3);
    const utils = new Set(groups.UTILITIES?.tiles.map((t) => t.code) ?? []);
    for (const code of ['HOLD', 'TRANSFER', 'REPRINT']) {
      assert.ok(utils.has(code), `missing utility ${code}`);
    }
    const hold = groups.UTILITIES?.tiles.find((t) => t.code === 'HOLD');
    const transfer = groups.UTILITIES?.tiles.find((t) => t.code === 'TRANSFER');
    const reprint = groups.UTILITIES?.tiles.find((t) => t.code === 'REPRINT');
    assert.equal(hold?.kind, 'WRITE');
    assert.equal(hold?.chromeOnly, false);
    assert.equal(hold?.mapsTo, 'UPDATE');
    assert.equal(transfer?.kind, 'WRITE');
    assert.equal(transfer?.chromeOnly, false);
    assert.equal(transfer?.mapsTo, 'STOCK');
    assert.equal(reprint?.kind, 'NAV');
    assert.equal(reprint?.chromeOnly, false);
    assert.equal(groups.FULFILMENT?.tiles.find((t) => t.code === 'DELIVERY')?.label, 'Delivery');
  });

  it('Standard has no Journey group', () => {
    const view = projectOperatingMoment({
      familyCode: 'MANUFACTURING_PRODUCTION',
      prefs: standardPrefs(),
      role: 'OWNER_ADMIN',
      events: [],
    });
    assert.equal(view.quickAddHub?.groups.some((g) => g.id === 'JOURNEY'), false);
  });
});

describe('made-to-order hub projection', () => {
  function mtoPrefs() {
    return normalizeOperatingPreferences(
      'MANUFACTURING_PRODUCTION',
      {
        subtype: 'MADE_TO_ORDER',
        identityName: 'Zinc & Copper',
        partyName: 'Zinc & Copper',
        monthlyBudget: '100000',
        monthlyTarget: '100000',
        targetMetric: 'REVENUE',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      },
      { userId: 'u', displayName: 'Kiran' }
    );
  }

  it('hub groups + tagline + Quotation + RETURN; Journey present', () => {
    const writeCodes = new Set(quickAddsForSubtype('MADE_TO_ORDER').map((q) => q.code));
    assert.ok(writeCodes.has('RETURN'), 'RETURN required for MTO Fulfilment / credit note');
    assert.ok(writeCodes.has('CUSTOMER_ORDER'));

    const view = projectOperatingMoment({
      familyCode: 'MANUFACTURING_PRODUCTION',
      prefs: mtoPrefs(),
      role: 'OWNER_ADMIN',
      events: [],
    });

    assert.equal(view.tagline, 'Quote. Confirm. Make. Invoice.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));

    assert.equal(groups.CORE?.tiles.length, 9);
    const core = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of [
      'SALE',
      'PURCHASE',
      'COLLECTION',
      'PAYMENT',
      'SPEND',
      'STOCK',
      'QUOTATION',
      'PRODUCTION',
      'BUDGET',
    ]) {
      assert.ok(core.has(code), `missing core ${code}`);
    }
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'QUOTATION')?.mapsTo, 'CUSTOMER_ORDER');

    assert.equal(groups.SUPPORT?.tiles.length, 5);
    assert.equal(groups.JOURNEY?.tiles.length, 4);
    const journey = new Set(groups.JOURNEY?.tiles.map((t) => t.code) ?? []);
    for (const code of ['CONFIRM', 'OPEN_JOB', 'QUOTE_REVISE', 'JOB_STATUS']) {
      assert.ok(journey.has(code), `missing journey ${code}`);
    }
    assert.equal(groups.JOURNEY?.tiles.find((t) => t.code === 'CONFIRM')?.mapsTo, 'CUSTOMER_ORDER');
    assert.equal(groups.JOURNEY?.tiles.find((t) => t.code === 'OPEN_JOB')?.mapsTo, 'UPDATE');
    assert.equal(groups.JOURNEY?.tiles.find((t) => t.code === 'JOB_STATUS')?.mapsTo, 'UPDATE');

    assert.equal(groups.FULFILMENT?.tiles.length, 4);
    assert.equal(groups.FULFILMENT?.tiles.find((t) => t.code === 'DELIVERY')?.label, 'Delivery');
    assert.equal(groups.UTILITIES?.tiles.length, 3);
    const hold = groups.UTILITIES?.tiles.find((t) => t.code === 'HOLD');
    const transfer = groups.UTILITIES?.tiles.find((t) => t.code === 'TRANSFER');
    const reprint = groups.UTILITIES?.tiles.find((t) => t.code === 'REPRINT');
    assert.equal(hold?.kind, 'WRITE');
    assert.equal(hold?.chromeOnly, false);
    assert.equal(hold?.mapsTo, 'UPDATE');
    assert.equal(transfer?.kind, 'WRITE');
    assert.equal(transfer?.chromeOnly, false);
    assert.equal(transfer?.mapsTo, 'STOCK');
    assert.equal(reprint?.kind, 'NAV');
    assert.equal(reprint?.chromeOnly, false);
    const issue = groups.SUPPORT?.tiles.find((t) => t.code === 'ISSUE');
    assert.equal(issue?.kind, 'WRITE');
    assert.equal(issue?.chromeOnly, false);
    assert.equal(issue?.mapsTo, 'UPDATE');
  });
});

function asEvent(id: string, eventType: string): ManufacturingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: when,
  };
}

function mtoJob(id = 'job'): ManufacturingEvent {
  return {
    ...asEvent(id, 'CUSTOMER_ORDER'),
    title: 'Confirmed job',
    amount: '80000',
    counterpartyName: 'Buyer',
    contract: { orderStatus: 'PLACED', quotationStatus: 'ACCEPTED', estimatedAmount: '80000' },
  };
}

describe('MTO confirmed-job production and RP-15 isolation', () => {
  it('rejects MTO production without a confirmed customer order', () => {
    const missing = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Run', amount: '10', subtype: 'MADE_TO_ORDER', contract: { entryMode: 'QUICK' } },
      []
    );
    assert.equal(missing.ok, false);
    if (missing.ok) throw new Error('unreachable');
    assert.match(missing.message, /confirmed customer order/i);
    assert.equal(manufacturingFieldErrors(missing.message)?.parentEventId, missing.message);

    const draft = {
      ...asEvent('quote', 'CUSTOMER_ORDER'),
      contract: { quotationStatus: 'SENT' as const },
    };
    const unconfirmed = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Run', amount: '10', subtype: 'MADE_TO_ORDER', parentEventId: 'quote', contract: { entryMode: 'QUICK' } },
      [draft]
    );
    assert.equal(unconfirmed.ok, false);
  });

  it('allows MTO production on a confirmed job and rework on a parent run', () => {
    const accepted = ok(
      { eventType: 'PRODUCTION', title: 'Job run', amount: '10', subtype: 'MADE_TO_ORDER', parentEventId: 'job', contract: { entryMode: 'QUICK' } },
      [mtoJob()]
    );
    assert.equal(accepted.ok, true);
    const run = { ...asEvent('run', 'PRODUCTION'), parentEventId: 'job', quantity: '10', rejectedQuantity: '2', contract: { entryMode: 'ITEMIZED', acceptedQuantity: '8' } };
    const rework = ok(
      {
        eventType: 'PRODUCTION',
        title: 'Rework',
        quantity: '2',
        subtype: 'MADE_TO_ORDER',
        parentEventId: 'run',
        contract: { entryMode: 'ITEMIZED', acceptedQuantity: '2', productionStatus: 'COMPLETED' },
      },
      [mtoJob(), run]
    );
    assert.equal(rework.ok, true);
  });

  it('RP-15: Standard production stays quotation-hidden and does not need a job', () => {
    const quote = validateManufacturingWrite(
      {
        eventType: 'CUSTOMER_ORDER',
        title: 'Quote',
        amount: '1000',
        counterpartyName: 'Buyer',
        subtype: 'STANDARD_PRODUCTION',
        contract: { quotationStatus: 'DRAFT' },
      },
      []
    );
    assert.equal(quote.ok, false);
    if (quote.ok) throw new Error('unreachable');
    assert.equal(manufacturingFieldErrors(quote.message)?.quotationStatus, quote.message);
    const run = ok({
      eventType: 'PRODUCTION',
      title: 'Plant run',
      amount: '40',
      subtype: 'STANDARD_PRODUCTION',
      contract: { entryMode: 'QUICK' },
    });
    assert.equal(run.quantity, '40.0000');
  });
});

describe('manufacturing HOLD, TRANSFER, REPRINT, ISSUE, RETURN, ON_HOLD, QA-14', () => {
  it('maps HOLD, TRANSFER, and ISSUE to real writes', () => {
    assert.equal(MANUFACTURING_UTILITIES.HOLD.eventType, 'UPDATE');
    assert.equal(MANUFACTURING_UTILITIES.TRANSFER.eventType, 'STOCK');
    assert.equal(MANUFACTURING_UTILITIES.ISSUE.eventType, 'UPDATE');
  });

  it('HOLD writes UPDATE{holdStatus} and sets productionStatus ON_HOLD', () => {
    const work = asEvent('wo', 'PRODUCTION');
    const held = ok(
      {
        eventType: 'HOLD',
        title: 'Tooling delay',
        parentEventId: 'wo',
        subtype: 'STANDARD_PRODUCTION',
        contract: { holdStatus: 'HELD', holdReason: 'Tooling delay' },
      },
      [work]
    );
    assert.equal(held.contract.holdStatus, 'HELD');
    assert.equal(held.contract.productionStatus, 'ON_HOLD');
    assert.equal(held.amount, null);
    assert.equal(held.parentEventId, 'wo');
  });

  it('HOLD blocks production, stock, and cost on a held work order, then allows after release', () => {
    const work = asEvent('wo', 'PRODUCTION');
    const hold = ok(
      { eventType: 'UPDATE', title: 'Hold', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { holdStatus: 'HELD', holdReason: 'Wait' } },
      [work]
    );
    const heldRow = { ...asEvent('hold', 'UPDATE'), parentEventId: 'wo', contract: hold.contract };
    const blockedProd = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Run', amount: '5', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { entryMode: 'QUICK' } },
      [work, heldRow]
    );
    assert.equal(blockedProd.ok, false);
    if (blockedProd.ok) throw new Error('unreachable');
    assert.equal(blockedProd.message, STANDARD_HOLD_BLOCK_MESSAGE);
    assert.equal(manufacturingFieldErrors(blockedProd.message)?.holdStatus, STANDARD_HOLD_BLOCK_MESSAGE);

    for (const eventType of ['STOCK', 'SPEND', 'PURCHASE'] as const) {
      const blocked = validateManufacturingWrite(
        {
          eventType,
          title: eventType === 'STOCK' ? 'Steel' : 'Cost',
          amount: eventType === 'STOCK' ? null : '100',
          quantity: eventType === 'STOCK' ? '2' : null,
          parentEventId: 'wo',
          subtype: 'STANDARD_PRODUCTION',
          contract: eventType === 'STOCK' ? { stockAction: 'ADD', stockReason: 'RECEIPT' } : { paymentState: 'PAY_LATER' },
        },
        [work, heldRow]
      );
      assert.equal(blocked.ok, false, eventType);
      if (blocked.ok) throw new Error('unreachable');
      assert.equal(manufacturingFieldErrors(blocked.message)?.holdStatus, STANDARD_HOLD_BLOCK_MESSAGE);
    }

    const unlinked = ok({
      eventType: 'SPEND',
      title: 'Plant power',
      amount: '50',
      subtype: 'STANDARD_PRODUCTION',
      contract: { paymentState: 'RECEIVED' },
    }, [work, heldRow]);
    assert.equal(unlinked.ok, true);

    const release = ok(
      { eventType: 'UPDATE', title: 'Release', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { holdStatus: 'RELEASED' } },
      [work, heldRow]
    );
    assert.equal(release.contract.holdStatus, 'RELEASED');
    const after = ok(
      { eventType: 'PRODUCTION', title: 'Run', amount: '5', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { entryMode: 'QUICK' } },
      [work, heldRow, { ...asEvent('rel', 'UPDATE'), parentEventId: 'wo', contract: release.contract }]
    );
    assert.equal(after.ok, true);
  });

  it('HOLD on an MTO job uses the job copy in fieldErrors', () => {
    const job = mtoJob();
    const hold = ok(
      { eventType: 'HOLD', title: 'Waiting parts', parentEventId: 'job', subtype: 'MADE_TO_ORDER', contract: { holdStatus: 'HELD' } },
      [job]
    );
    const blocked = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Run', amount: '4', parentEventId: 'job', subtype: 'MADE_TO_ORDER', contract: { entryMode: 'QUICK' } },
      [job, { ...asEvent('hold', 'UPDATE'), parentEventId: 'job', contract: hold.contract }]
    );
    assert.equal(blocked.ok, false);
    if (blocked.ok) throw new Error('unreachable');
    assert.equal(blocked.message, MTO_HOLD_BLOCK_MESSAGE);
    assert.equal(manufacturingFieldErrors(blocked.message)?.holdStatus, MTO_HOLD_BLOCK_MESSAGE);
  });

  it('TRANSFER is a two-sided WIP/stock move and never posts revenue', () => {
    const moved = ok({
      eventType: 'STOCK',
      title: 'WIP panel',
      quantity: '6',
      subtype: 'STANDARD_PRODUCTION',
      contract: { stockAction: 'TRANSFER', transferFromName: 'Line A', transferToName: 'Line B' },
    });
    assert.equal(moved.amount, null);
    assert.equal(moved.paymentStatus, 'NONE');
    assert.equal(moved.contract.stockAction, 'TRANSFER');
    const stock = manufacturingStock([
      { ...asEvent('t', 'STOCK'), title: 'WIP panel', quantity: '6', contract: moved.contract },
    ]);
    assert.equal(stock.length, 0);
    const bad = validateManufacturingWrite(
      { eventType: 'STOCK', title: 'WIP panel', quantity: '6', contract: { stockAction: 'TRANSFER', transferFromName: 'Line A', transferToName: 'Line A' } },
      []
    );
    assert.equal(bad.ok, false);
  });

  it('REPRINT accepts a posted invoice or a job card, and rejects a mismatch', () => {
    assert.deepEqual(manufacturingDocumentKindCheck('SALE', 'INVOICE'), { ok: true });
    assert.deepEqual(manufacturingDocumentKindCheck('PRODUCTION', 'JOB_CARD'), { ok: true });
    assert.deepEqual(manufacturingDocumentKindCheck('CUSTOMER_ORDER', 'JOB_CARD'), { ok: true });
    const notInvoice = manufacturingDocumentKindCheck('PRODUCTION', 'INVOICE');
    assert.equal(notInvoice.ok, false);
    const notCard = manufacturingDocumentKindCheck('SALE', 'JOB_CARD');
    assert.equal(notCard.ok, false);
  });

  it('ISSUE is a real UPDATE write', () => {
    const posted = ok({
      eventType: 'ISSUE',
      title: 'Tooling risk',
      subtype: 'STANDARD_PRODUCTION',
      contract: { updateType: 'ISSUE' },
    });
    assert.equal(posted.ok, true);
    assert.equal(posted.amount, null);
    assert.equal(posted.contract.updateType, 'ISSUE');
  });

  it('RETURN is manufacturing-governed and must link to a posted sale', () => {
    const missing = validateManufacturingWrite({ eventType: 'RETURN', title: 'Credit', amount: '100', subtype: 'STANDARD_PRODUCTION' }, []);
    assert.equal(missing.ok, false);
    const sale = { ...asEvent('sale', 'SALE'), amount: '1000', paymentStatus: 'PENDING' };
    const credit = ok(
      { eventType: 'RETURN', title: 'Credit', amount: '200', parentEventId: 'sale', subtype: 'STANDARD_PRODUCTION' },
      [sale]
    );
    assert.equal(credit.amount, '200.0000');
    assert.equal(credit.parentEventId, 'sale');
  });

  it('QA-14 dispositions persist on STOCK without posting revenue or implicit BOM consumption', () => {
    const run = {
      ...asEvent('run', 'PRODUCTION'),
      title: 'Frame',
      quantity: '10',
      rejectedQuantity: '3',
      contract: { entryMode: 'ITEMIZED' as const, acceptedQuantity: '7' },
    };
    const scrap = ok(
      { eventType: 'STOCK', title: 'Frame', quantity: '2', parentEventId: 'run', contract: { stockDisposition: 'SCRAP' } },
      [run]
    );
    assert.equal(scrap.amount, null);
    assert.equal(scrap.contract.stockDisposition, 'SCRAP');
    const jobWork = validateManufacturingWrite(
      { eventType: 'STOCK', title: 'Frame', quantity: '1', amount: '500', contract: { stockDisposition: 'JOB_WORK' } },
      [run]
    );
    assert.equal(jobWork.ok, false);
    const reserve = ok(
      { eventType: 'STOCK', title: 'Frame', quantity: '1', parentEventId: 'run', contract: { stockDisposition: 'RESERVE' } },
      [run]
    );
    const stock = manufacturingStock([
      run,
      { ...asEvent('scrap', 'STOCK'), title: 'Frame', quantity: '2', contract: scrap.contract },
      { ...asEvent('hold', 'STOCK'), title: 'Frame', quantity: '1', contract: reserve.contract },
    ]);
    assert.equal(stock.find((item) => item.kind === 'FINISHED')?.onHand, 5); // 7 accepted − 2 scrap; reserve does not move
  });
});

describe('manufacturing story composers (standard vs MTO, real events only)', () => {
  const start = '2026-10-01';
  const end = '2026-10-31';
  const standardEvents: OperatingEventRow[] = [
    row('sale', 'SALE', { title: 'Plant invoice', amount: '25000', counterpartyName: 'Retailer', paymentStatus: 'PENDING' }),
    row('run', 'PRODUCTION', { title: 'Batch 12', quantity: '100', unit: 'pcs', contract: { entryMode: 'ITEMIZED', acceptedQuantity: '80' } }),
    row('collect', 'COLLECTION', { title: 'Receipt', amount: '10000', parentEventId: 'sale' }),
  ];
  const mtoEvents: OperatingEventRow[] = [
    row('quote', 'CUSTOMER_ORDER', { title: 'Quote', amount: '90000', contract: { quotationStatus: 'SENT', estimatedAmount: '90000' } }),
    row('job', 'CUSTOMER_ORDER', { title: 'Confirmed job', amount: '80000', contract: { orderStatus: 'PLACED', quotationStatus: 'ACCEPTED', estimatedAmount: '80000' } }),
    row('run', 'PRODUCTION', { title: 'Job run', quantity: '40', parentEventId: 'job', contract: { entryMode: 'ITEMIZED', acceptedQuantity: '36' } }),
    row('inv', 'SALE', { title: 'Job invoice', amount: '40000', parentEventId: 'job', counterpartyName: 'Buyer', paymentStatus: 'PENDING' }),
  ];

  it('aggregates Standard pages from real events with a P3 RING on accepted-qty target', () => {
    const pages = composeStandardProductionStoryPages({
      events: standardEvents,
      businessName: 'Forge & Form',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
      monthlyTarget: 100,
      targetMetric: 'PRODUCTION_OUTPUT',
    });
    assert.equal(pages.length, 8);
    assert.equal(pages[0]!.hero.label, 'Net sales');
    assert.equal(pages[0]!.hero.value, 25000);
    const p3 = pages[2]!;
    assert.equal(p3.chart?.kind, 'RING');
    assert.equal(p3.chart?.unit, 'PERCENT');
    assert.equal(p3.chart?.value, 80);
    assert.match(p3.chart?.caption ?? '', /of 100 accepted target/);
    assert.match(pages[7]!.narrative.join(' '), /net sales/);
    assert.equal(STANDARD_STORY_SHARE_TEXT, 'net sales');
    const empty = composeStandardProductionStoryPages({
      events: [],
      businessName: 'Forge & Form',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(empty[0]!.hero.value, null);
    assert.match(empty[0]!.narrative.join(' '), /Nothing was recorded/);
  });

  it('aggregates MTO pages from real events, with invoiced/confirmed RING and wording rules', () => {
    const pages = composeMadeToOrderStoryPages({
      events: mtoEvents,
      businessName: 'Zinc & Copper',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(pages.length, 8);
    assert.equal(pages[0]!.hero.label, 'Invoiced on orders');
    assert.equal(pages[0]!.hero.value, 40000);
    assert.match(pages[0]!.narrative.join(' '), /Quote & order ≠ revenue/);
    const p3 = pages[2]!;
    assert.equal(p3.chart?.kind, 'RING');
    assert.equal(p3.chart?.value, 50);
    assert.match(p3.chart?.caption ?? '', /of ₹40,000 confirmed|of ₹80,000 confirmed/);
    assert.match(pages[4]!.narrative.join(' '), /Production alone posts no money/);
    assert.equal(MTO_STORY_SHARE_TEXT, 'invoiced on orders');
    assert.match(pages[7]!.narrative.join(' '), /invoiced on orders/);
    const copy = pages.flatMap((page) => [page.title, page.hero.label, ...page.cards.map((c) => c.label), ...page.narrative]).join('\n');
    assert.equal(mtoNarrativeTreatsCommitmentAsRevenue(copy), false);
    assert.equal(storySalesLabel('MADE_TO_ORDER'), 'Invoiced on orders');
    assert.equal(storySalesLabel('STANDARD_PRODUCTION'), 'Net sales');
  });

  it('keeps Standard and MTO composers completely separate, and leaves Trading / Distribution / Marketing stories unchanged', () => {
    const standard = composeStandardProductionStoryPages({
      events: standardEvents,
      businessName: 'Forge & Form',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
    });
    const mto = composeMadeToOrderStoryPages({
      events: mtoEvents,
      businessName: 'Zinc & Copper',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(standard[2]!.title, 'What the Plant Made');
    assert.equal(mto[2]!.title, 'Invoiced on Confirmed Orders');
    assert.equal(standard.some((p) => p.narrative.join(' ').includes('Quote & order ≠ revenue')), false);
    assert.equal(storyWatermarkPrefix('manufacturing_standard'), 'mfgs-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_mto'), 'mto-v3');
    assert.equal(storyWatermarkPrefix('trading'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('distribution'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('marketing_own'), 'mko-v3');
    assert.equal(storySalesLabel('TRADING_WHOLESALE'), 'Net sales');
    assert.equal(storySalesLabel('DISTRIBUTION_DEALERSHIP'), 'Net sales');
    assert.equal(storySalesLabel('CLIENT_CAMPAIGN'), 'Invoiced fees');

    const facts = computeTradingFacts({
      events: [row('s', 'SALE', { amount: '1000', paymentStatus: 'PENDING' })],
      currency: 'INR',
      asOf: new Date('2026-10-31T23:59:59.999Z'),
      mode: 'trading',
      financeVisible: true,
    });
    const trading = composeTradingStoryPages({
      bundle: facts,
      businessName: 'Trade Co',
      periodLabel: 'Oct 2026',
      mode: 'trading',
      includeGst: false,
      events: [row('s', 'SALE', { amount: '1000' })],
    });
    assert.equal(trading[0]!.title, 'The Business Moment');
    assert.equal(trading[2]!.title, 'The Sales & Order Story');
    assert.equal(trading[2]!.chart, null);
    const distribution = composeTradingStoryPages({
      bundle: facts,
      businessName: 'Dealer Co',
      periodLabel: 'Oct 2026',
      mode: 'distribution',
      includeGst: false,
      events: [row('s', 'SALE', { amount: '1000' })],
    });
    assert.equal(distribution[2]!.title, 'The Sales & Order Story');
    const own = composeMarketingOwnStoryPages({
      events: [row('sp', 'SPEND', { amount: '2000' })],
      businessName: 'Harbor & Loom',
      periodLabel: 'Oct 2026',
      start,
      end,
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(own[0]!.hero.label, 'Invested');
    const ownCopy = own.flatMap((p) => p.narrative).join(' ');
    for (const pattern of MARKETING_OWN_FORBIDDEN_WORDS) {
      assert.equal(pattern.test(ownCopy), false);
    }
  });
});

describe('manufacturing 18-widget real drill-down sources', () => {
  function manufacturingProjection(subtype: 'STANDARD_PRODUCTION' | 'MADE_TO_ORDER', gstTracking: 'YES' | 'NO') {
    return {
      momentId: 'm',
      familyCode: 'MANUFACTURING_PRODUCTION' as const,
      subtype,
      currency: 'INR',
      role: 'OWNER_ADMIN' as const,
      financeVisible: true,
      gstTracking,
      gstRegistration: gstTracking === 'YES' ? 'REGULAR' : null,
      gstState: gstTracking === 'YES' ? 'Karnataka' : null,
      gstPosition: gstTracking === 'YES' ? { outputGst: '180.0000', inputGst: '0.0000', difference: '180.0000' } : null,
      budget: { configured: true, amount: '100000', spent: '0' },
      target: { configured: true, value: '100000', progress: '25000', metric: 'REVENUE' },
      finance: { sales: '25000', received: '0', outstanding: '25000', payable: '0' },
      paymentReadiness: [],
      attention: [],
      activity: [],
      participants: [],
      life: { channels: [] },
    };
  }

  const sale = row('sale', 'SALE', { title: 'Invoice', amount: '25000' });

  it('exposes plant and job copy for all 18 core widgets, hides P06 when GST is off, and never fabricates sources', () => {
    for (const subtype of ['STANDARD_PRODUCTION', 'MADE_TO_ORDER'] as const) {
      const gstOn = manufacturingWidgetsForProjection('MANUFACTURING_PRODUCTION', subtype, 'YES');
      const ids = gstOn.map((w) => w.widgetId);
      for (const id of MANUFACTURING_CORE_WIDGET_IDS) {
        assert.ok(ids.includes(id), `${subtype} missing ${id}`);
      }
      assert.equal(manufacturingWidgetTitle('L01', subtype), subtype === 'MADE_TO_ORDER' ? 'Current Jobs' : 'Current Production');
      assert.equal(manufacturingWidgetTitle('L04', subtype), subtype === 'MADE_TO_ORDER' ? 'Job Operations' : 'Production Operations');
      assert.equal(widgetById('H01')?.widgetId, 'H01');
      const hidden = manufacturingWidgetsForProjection('MANUFACTURING_PRODUCTION', subtype, 'NO');
      assert.equal(hidden.some((w) => w.widgetId === 'P06'), false);

      const bundle = projectWidgetsFromProjection({
        projection: manufacturingProjection(subtype, 'YES') as never,
        events: [sale],
      });
      const p02 = bundle.widgets.find((w) => w.widgetId === 'P02');
      assert.ok(p02);
      assert.ok(p02!.sourceEventIds.includes('sale'));
      const empty = projectWidgetsFromProjection({
        projection: manufacturingProjection(subtype, 'YES') as never,
        events: [],
      });
      const finance = empty.widgets.find((w) => w.widgetId === 'P02');
      assert.equal(finance?.sourceEventIds.length, 0);
    }
  });

  it('does not add manufacturing P06 or H-aliases to Trading, Distribution, or Marketing catalogs', () => {
    for (const [family, subtype] of [
      ['TRADING_DISTRIBUTION', 'TRADING_WHOLESALE'],
      ['TRADING_DISTRIBUTION', 'DISTRIBUTION_DEALERSHIP'],
      ['MARKETING_CAMPAIGNS', 'CLIENT_CAMPAIGN'],
      ['MARKETING_CAMPAIGNS', 'OWN_BUSINESS_CAMPAIGN'],
    ] as const) {
      const ids = widgetsForSubtype(family, subtype).map((w) => w.widgetId);
      assert.equal(ids.includes('H01'), false, subtype);
      if (family !== 'TRADING_DISTRIBUTION' || subtype !== 'DISTRIBUTION_DEALERSHIP') {
        assert.equal(ids.includes('P06'), false, subtype);
      }
    }
  });
});

describe('manufacturing P0 regressions (Batch 1)', () => {
  it('accepts BLOCKED and CANCELLED job statuses on a status update', () => {
    for (const status of ['ON_HOLD', 'BLOCKED', 'CANCELLED'] as const) {
      const checked = validateManufacturingWrite(
        { eventType: 'UPDATE', title: 'Job status', amount: null, contract: { productionStatus: status } },
        []
      );
      assert.equal(checked.ok, true, status);
    }
  });

  it('refuses a goods receipt against a voided purchase', () => {
    const po: ManufacturingEvent = {
      ...asEvent('po', 'PURCHASE'),
      amount: '500',
      activityStatus: 'CANCELLED',
      contract: { receiptState: 'AWAITING' },
      lines: [{ itemName: 'Wood', quantity: '10' }],
    };
    const checked = validateManufacturingWrite(
      { eventType: 'PURCHASE', title: 'Receipt', amount: null, parentEventId: 'po', quantity: '2', contract: { quantityReceived: '2' } },
      [po]
    );
    assert.equal(checked.ok, false);
    if (!checked.ok) assert.equal(checked.message, 'Choose a live purchase to receive against.');
  });

  it('replays DB order (newest first) chronologically, using insert time for same-day rows', () => {
    const open: ManufacturingEvent = {
      ...asEvent('open', 'STOCK'),
      title: 'Resin',
      unit: 'kg',
      quantity: '20',
      createdAt: '2026-10-04T08:00:00.000Z',
      contract: { stockAction: 'SET', stockReason: 'opening' },
    };
    const damage: ManufacturingEvent = {
      ...asEvent('dmg', 'STOCK'),
      title: 'Resin',
      unit: 'kg',
      quantity: '3',
      createdAt: '2026-10-04T09:00:00.000Z',
      contract: { stockAction: 'REDUCE', stockReason: 'damage' },
    };
    assert.equal(manufacturingStock([damage, open])[0]?.onHand, 17);
  });

  it('ignores superseded and pending rows on the stock board', () => {
    const made = (id: string, accepted: string, extra: Partial<ManufacturingEvent> = {}): ManufacturingEvent => ({
      ...asEvent(id, 'PRODUCTION'),
      title: 'Chair',
      quantity: '10',
      unit: 'pcs',
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: accepted },
      ...extra,
    });
    const stock = manufacturingStock([
      made('a', '10', { ledgerStatus: 'SUPERSEDED' }),
      made('b', '9'),
      made('c', '5', { approvalStatus: 'PENDING' }),
    ]);
    assert.equal(stock.find((p) => p.item === 'Chair')?.onHand, 9);
  });
});
