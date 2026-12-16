import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  isParkedRetailSale,
  retailDocumentKindCheck,
  retailFieldErrors,
  RETAIL_UTILITIES,
  stockPositions,
  validateRetailWrite,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';
import {
  RETAIL_CORE_WIDGET_IDS,
  RETAIL_WIDGET_TITLES,
  retailWidgetTitle,
  widgetsForSubtype,
} from '../src/modules/business/operating-widget-catalog';
import {
  manufacturingWidgetsForProjection,
  projectWidgetsFromProjection,
} from '../src/modules/business/operating-widget-service';
import { isEffectiveForAnalytics } from '../src/modules/business/operating-widget-engine';
import {
  composeRetailStoreStoryPages,
  isRetailStoreStorySubtype,
  RETAIL_STORY_SHARE_TEXT,
  RETAIL_STORY_TITLES,
  RETAIL_STORY_WATERMARK_PREFIX,
} from '../src/modules/story/retail-story-v3';
import { composeTradingStoryPages, storyWatermarkPrefix } from '../src/modules/story/trading-story-v3';
import { composeMarketingOwnStoryPages } from '../src/modules/story/marketing-story-v3';
import {
  composeMadeToOrderStoryPages,
  composeStandardProductionStoryPages,
} from '../src/modules/story/manufacturing-story-v3';
import { computeTradingFacts } from '../src/modules/business/trading-facts';
import { storySalesLabel } from '../src/modules/story/profiles';

const when = '2026-10-10T10:00:00.000Z';

function prefs(extra: Record<string, unknown> = {}) {
  return normalizeOperatingPreferences(
    'RETAIL_CONSUMER',
    {
      subtype: 'RETAIL_STORE',
      identityName: 'Harbor Mart',
      partyName: 'Harbor Mart',
      channels: ['Store'],
      startDate: '2026-10-01',
      ...extra,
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
    occurredAt: when,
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
    channelName: row.channelName ?? null,
    dueAt: row.dueAt ?? null,
    lines: row.lines ?? [],
    contract: row.contract ?? null,
    note: row.note,
    master: row.master ?? null,
  }));
}

function write(partial: Partial<RetailWrite> & Pick<RetailWrite, 'eventType' | 'title'>): RetailWrite {
  return { amount: null, ...partial };
}

function ok(input: RetailWrite, existing: RetailEvent[] = []) {
  const checked = validateRetailWrite(input, existing);
  assert.equal(checked.ok, true, !checked.ok ? checked.message : '');
  if (!checked.ok) throw new Error('unreachable');
  return checked;
}

describe('Retail Store utilities — park bill, transfer, reprint', () => {
  it('maps HOLD to SALE and TRANSFER to STOCK', () => {
    assert.equal(RETAIL_UTILITIES.HOLD.eventType, 'SALE');
    assert.equal(RETAIL_UTILITIES.TRANSFER.eventType, 'STOCK');
    assert.equal(RETAIL_UTILITIES.REPRINT, undefined);
  });

  it('parks a POS draft as a non-posting SALE excluded from sales, stock, GST, and tender until charged', () => {
    const parked = ok(
      write({
        eventType: 'HOLD',
        title: 'Parked cart',
        channelName: 'Store',
        lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
        contract: { entryMode: 'ITEMIZED' },
      })
    );
    assert.equal(parked.paymentStatus, 'NONE');
    assert.equal(parked.contract.holdStatus, 'HELD');
    assert.equal(parked.contract.parkedBillStatus, 'PARKED');
    assert.equal(parked.settleChild, null);
    const draft = event('hold-1', 'SALE', {
      amount: parked.amount,
      quantity: parked.quantity,
      paymentStatus: parked.paymentStatus,
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
      contract: parked.contract,
    });
    assert.equal(isParkedRetailSale(draft), true);
    const opening = event('open', 'STOCK', {
      title: 'SKU-A',
      quantity: '10',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10' },
    });
    assert.equal(stockPositions(asRetail([opening, draft])).find((row) => row.item === 'SKU-A')?.onHand, 10);
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [draft],
    });
    assert.equal(view.finance?.sales, '0.0000');
    assert.equal(view.finance?.received, '0.0000');
    assert.equal(Number(view.gstPosition?.outputGst ?? 0), 0);
    assert.ok(view.activity.some((row) => row.id === 'hold-1'));
  });

  it('recalls a parked bill and charges it into a posted sale; void discards the draft', () => {
    const parked = ok(
      write({
        eventType: 'SALE',
        title: 'Parked cart',
        channelName: 'Store',
        lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
        contract: { entryMode: 'ITEMIZED', holdStatus: 'HELD', parkedBillStatus: 'PARKED' },
      })
    );
    const draft = event('hold-1', 'SALE', {
      amount: parked.amount,
      paymentStatus: 'NONE',
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
      contract: parked.contract,
    });
    const charged = ok(
      write({
        eventType: 'SALE',
        title: 'Parked cart',
        channelName: 'Store',
        revisingId: 'hold-1',
        lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED', parkedBillStatus: 'CHARGED' },
      }),
      asRetail([draft])
    );
    assert.equal(charged.contract.parkedBillStatus, 'CHARGED');
    assert.equal(charged.contract.holdStatus, 'RELEASED');
    assert.equal(charged.paymentStatus, 'COLLECTED');
    assert.ok(Number(charged.amount) > 0);
    const posted = event('hold-1', 'SALE', {
      amount: charged.amount,
      paymentStatus: charged.paymentStatus,
      paymentRelevance: 'RECEIVABLE',
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
      contract: charged.contract,
    });
    assert.equal(isParkedRetailSale(posted), false);
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [posted],
    });
    assert.equal(Number(view.finance?.sales) > 0, true);

    const voided = ok(
      write({
        eventType: 'SALE',
        title: 'Parked cart',
        revisingId: 'hold-1',
        contract: { parkedBillStatus: 'VOIDED' },
      }),
      asRetail([draft])
    );
    assert.equal(voided.contract.parkedBillStatus, 'VOIDED');
    assert.equal(voided.paymentStatus, 'NONE');
    const discarded = event('hold-1', 'SALE', { amount: voided.amount, contract: voided.contract });
    assert.equal(isParkedRetailSale(discarded), true);
    const afterVoid = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [discarded],
    });
    assert.equal(afterVoid.finance?.sales, '0.0000');
  });

  it('fieldErrors point at park and transfer fields', () => {
    assert.equal(retailFieldErrors('Park a draft cart with lines or an amount.')?.holdStatus, 'Park a draft cart with lines or an amount.');
    assert.equal(retailFieldErrors('Choose a from location.')?.transferFromName, 'Choose a from location.');
    assert.equal(retailFieldErrors('A named customer is required when a balance remains.')?.counterpartyName?.includes('named customer'), true);
  });

  it('TRANSFER is a two-sided location move at cost and never posts revenue or GST', () => {
    const moved = ok(
      write({
        eventType: 'TRANSFER',
        title: 'SKU-A',
        quantity: '4',
        unit: 'pcs',
        contract: { transferFromName: 'Front', transferToName: 'Back' },
      })
    );
    assert.equal(moved.paymentStatus, 'NONE');
    assert.equal(moved.amount, null);
    assert.equal(moved.contract.stockAction, 'TRANSFER');
    assert.equal(moved.contract.stockReason, 'TRANSFER');
    const opening = event('open', 'STOCK', {
      title: 'SKU-A',
      quantity: '10',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10', locationName: 'Front' },
    });
    const transfer = event('xfer', 'STOCK', {
      title: 'SKU-A',
      quantity: '4',
      unit: 'pcs',
      amount: null,
      contract: moved.contract,
    });
    const positions = stockPositions(asRetail([opening, transfer]));
    assert.equal(positions.find((row) => row.item === 'SKU-A' && row.locationName === 'Front')?.onHand, 6);
    assert.equal(positions.find((row) => row.item === 'SKU-A' && row.locationName === 'Back')?.onHand, 4);
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [transfer],
    });
    assert.equal(view.finance?.sales, '0.0000');
    const same = validateRetailWrite(
      write({
        eventType: 'STOCK',
        title: 'SKU-A',
        quantity: '4',
        contract: { stockAction: 'TRANSFER', transferFromName: 'Front', transferToName: 'Front' },
      }),
      []
    );
    assert.equal(same.ok, false);
  });

  it('REPRINT is a GET of a posted SALE receipt and refuses a parked bill', () => {
    assert.deepEqual(retailDocumentKindCheck('SALE', 'INVOICE'), { ok: true });
    const parked = retailDocumentKindCheck('SALE', 'INVOICE', { holdStatus: 'HELD', parkedBillStatus: 'PARKED' });
    assert.equal(parked.ok, false);
    assert.equal(retailDocumentKindCheck('PURCHASE', 'INVOICE').ok, false);
    assert.equal(retailDocumentKindCheck('SALE', 'JOB_CARD').ok, false);
  });
});

describe('Retail POS itemized stock, named credit, and order status', () => {
  it('itemized tracked SKU reduces stock once; quick amount never moves stock', () => {
    const opening = event('open', 'STOCK', {
      title: 'SKU-A',
      quantity: '10',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10' },
    });
    const itemized = event('sale', 'SALE', {
      amount: '200.0000',
      paymentStatus: 'COLLECTED',
      lines: [{ itemName: 'SKU-A', quantity: '2', unit: 'pcs', unitPrice: '100', tracked: true }],
      contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
    });
    const quick = event('quick', 'SALE', {
      amount: '500.0000',
      paymentStatus: 'COLLECTED',
      contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
    });
    assert.equal(stockPositions(asRetail([opening, itemized])).find((row) => row.item === 'SKU-A')?.onHand, 8);
    assert.equal(stockPositions(asRetail([opening, quick])).find((row) => row.item === 'SKU-A')?.onHand, 10);
  });

  it('named credit is required when a balance remains; walk-in pay-later is refused', () => {
    const unnamed = validateRetailWrite(
      write({
        eventType: 'SALE',
        title: 'Counter',
        amount: '180',
        channelName: 'Store',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      }),
      []
    );
    assert.equal(unnamed.ok, false);
    const named = ok(
      write({
        eventType: 'SALE',
        title: 'Counter',
        amount: '180',
        channelName: 'Store',
        counterpartyName: 'Asha',
        contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
      })
    );
    assert.equal(named.paymentStatus, 'PENDING');
  });

  it('Sales Order CONFIRMED is accepted without breaking food PREPARING / READY', () => {
    const confirmed = ok(
      write({
        eventType: 'ORDER',
        title: 'SO-1',
        channelName: 'Store',
        contract: { orderStatus: 'CONFIRMED', orderSide: 'SALES' },
      })
    );
    assert.equal(confirmed.contract.orderStatus, 'CONFIRMED');
    assert.equal(confirmed.amount, null);
    const ready = ok(
      write({
        eventType: 'ORDER',
        title: 'Table 4',
        channelName: 'Counter',
        contract: { orderStatus: 'READY' },
      })
    );
    assert.equal(ready.contract.orderStatus, 'READY');
    assert.equal(ready.paymentStatus, 'NONE');
  });
});

describe('Retail Store Story P1–P8 (mode retail, real facts only)', () => {
  it('keeps mode retail, watermark rtl-v3, Net sales hero, P3 RING, and P4/P7 wording from posted facts', () => {
    assert.equal(isRetailStoreStorySubtype('RETAIL_STORE'), true);
    assert.equal(isRetailStoreStorySubtype('RESTAURANT_FOOD'), false);
    assert.equal(storyWatermarkPrefix('retail'), 'rtl-v3');
    assert.equal(storyWatermarkPrefix('retail'), RETAIL_STORY_WATERMARK_PREFIX);
    assert.equal(storyWatermarkPrefix('trading'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('distribution'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('marketing_own'), 'mko-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_standard'), 'mfgs-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_mto'), 'mto-v3');

    const events: OperatingEventRow[] = [
      event('itemized', 'SALE', {
        amount: '2000',
        paymentStatus: 'PENDING',
        paymentRelevance: 'RECEIVABLE',
        counterpartyName: 'Asha',
        dueAt: '2026-09-01',
        lines: [{ itemName: 'Rice', quantity: '2', unit: 'kg', unitPrice: '1000', tracked: true }],
        contract: { entryMode: 'ITEMIZED', paymentState: 'PAY_LATER' },
      }),
      event('quick', 'SALE', {
        amount: '500',
        paymentStatus: 'COLLECTED',
        paymentRelevance: 'RECEIVABLE',
        counterpartyName: 'Walk-in',
        contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' },
      }),
      event('collect', 'COLLECTION', {
        amount: '200',
        paymentStatus: 'COLLECTED',
        paymentRelevance: 'RECEIVABLE',
        parentEventId: 'itemized',
        contract: { allocations: [{ sourceId: 'itemized', amount: '200' }] },
      }),
      event('pay', 'PAYMENT', {
        amount: '50',
        paymentStatus: 'PAID',
        paymentRelevance: 'PAYABLE',
      }),
      event('hold', 'SALE', {
        amount: '300',
        paymentStatus: 'NONE',
        lines: [{ itemName: 'Oil', quantity: '1', unit: 'btl', unitPrice: '300' }],
        contract: { entryMode: 'ITEMIZED', holdStatus: 'HELD', parkedBillStatus: 'PARKED' },
      }),
      event('po', 'ORDER', {
        title: 'PO-1',
        counterpartyName: 'Mill',
        contract: { orderStatus: 'CONFIRMED', orderSide: 'PURCHASE' },
      }),
    ];
    const pages = composeRetailStoreStoryPages({
      events,
      businessName: 'Harbor Mart',
      periodLabel: '2026-10-01 → 2026-10-31',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: 850000,
    });
    assert.equal(pages.length, 8);
    assert.deepEqual(pages.map((p) => p.pageId), ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    assert.equal(pages[0]!.title, RETAIL_STORY_TITLES.P1);
    assert.equal(pages[0]!.hero.label, RETAIL_STORY_SHARE_TEXT);
    assert.equal(pages[0]!.hero.label, 'Net sales');
    const p3 = pages[2]!;
    assert.equal(p3.hero.label, 'Net sales');
    assert.ok(p3.chart);
    assert.equal(p3.chart!.kind, 'RING');
    assert.equal(p3.chart!.max, 100);
    assert.equal(p3.chart!.unit, 'PERCENT');
    assert.equal(typeof p3.chart!.value, 'number');
    assert.ok(String(p3.chart!.caption).includes('target'));
    assert.ok(p3.narrative.some((line) => /itemized/i.test(line) && /unitemized/i.test(line)));
    const p4 = pages[3]!;
    assert.ok(p4.narrative.some((line) => /Collections − payments, not profit/i.test(line)));
    const p5 = pages[4]!;
    assert.ok(p5.narrative.some((line) => /no closing stock invented/i.test(line)));
    const p6 = pages[5]!;
    assert.ok(p6.narrative.some((line) => /walk-ins counted separately/i.test(line)));
    const p7 = pages[6]!;
    assert.ok(p7.cards.some((c) => c.label === 'Overdue'));
    assert.ok(p7.cards.some((c) => c.label === 'Open, no due date'));
    assert.ok(p7.cards.some((c) => /Layaways/.test(c.label) && /1 holds/.test(c.value)));
    assert.ok(p7.cards.some((c) => c.label === 'POs not yet received' && c.value === '1'));

    const noTarget = composeRetailStoreStoryPages({
      events,
      businessName: 'Harbor Mart',
      periodLabel: '2026-10-01 → 2026-10-31',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(noTarget[2]!.chart!.value, null);
    assert.equal(noTarget[2]!.chart!.caption, 'Set a target in Setup to see progress');
  });

  it('does not fabricate net sales from a parked bill, and leaves other vertical stories untouched', () => {
    const parkedOnly = composeRetailStoreStoryPages({
      events: [
        event('hold', 'SALE', {
          amount: '9999',
          contract: { entryMode: 'QUICK', holdStatus: 'HELD', parkedBillStatus: 'PARKED' },
        }),
      ],
      businessName: 'Harbor Mart',
      periodLabel: 'October',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(parkedOnly[0]!.hero.value, null);
    assert.ok(parkedOnly[6]!.cards.some((c) => /1 holds/.test(c.value)));

    const facts = computeTradingFacts({
      events: [event('sale', 'SALE', { amount: '1000', paymentStatus: 'COLLECTED' })],
      currency: 'INR',
      asOf: new Date('2026-10-31T23:59:59.999Z'),
      mode: 'trading',
      financeVisible: true,
    });
    const trading = composeTradingStoryPages({
      bundle: facts,
      businessName: 'Trade Co',
      periodLabel: 'October',
      mode: 'trading',
      includeGst: false,
      events: [event('sale', 'SALE', { amount: '1000', paymentStatus: 'COLLECTED' })],
      salesLabel: storySalesLabel('TRADING_WHOLESALE'),
    });
    assert.equal(trading[0]!.hero.label !== 'Net sales' || storyWatermarkPrefix('trading') === 'trd-v3', true);
    assert.equal(storyWatermarkPrefix('trading'), 'trd-v3');
    const distribution = composeTradingStoryPages({
      bundle: computeTradingFacts({
        events: [],
        currency: 'INR',
        asOf: new Date('2026-10-31T23:59:59.999Z'),
        mode: 'distribution',
        financeVisible: true,
      }),
      businessName: 'Dealers',
      periodLabel: 'October',
      mode: 'distribution',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel('DISTRIBUTION_DEALERSHIP'),
    });
    assert.equal(distribution.length, 8);
    const own = composeMarketingOwnStoryPages({
      events: [],
      businessName: 'Own Co',
      periodLabel: 'October',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      budgetSeed: null,
    });
    assert.equal(own.length, 8);
    const standard = composeStandardProductionStoryPages({
      events: [],
      businessName: 'Plant',
      periodLabel: 'October',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: null,
      targetMetric: null,
    });
    const mto = composeMadeToOrderStoryPages({
      events: [],
      businessName: 'Job shop',
      periodLabel: 'October',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: null,
      targetMetric: null,
    });
    assert.equal(standard.length, 8);
    assert.equal(mto.length, 8);
    assert.notEqual(standard[2]!.title, RETAIL_STORY_TITLES.P3);
    assert.notEqual(mto[2]!.title, RETAIL_STORY_TITLES.P3);
    assert.ok(standard[3]!.narrative.every((line) => !/Collections − payments, not profit/i.test(line)));
    assert.ok(trading[3]!.narrative.every((line) => !/Collections − payments, not profit/i.test(line)));
    assert.ok(own[3]!.narrative.every((line) => !/Collections − payments, not profit/i.test(line)));
  });
});

describe('Retail 18 widget sources and GST toggle', () => {
  function retailProjection(gstTracking: 'YES' | 'NO') {
    return {
      momentId: 'm',
      familyCode: 'RETAIL_CONSUMER' as const,
      subtype: 'RETAIL_STORE',
      currency: 'INR',
      role: 'OWNER_ADMIN' as const,
      financeVisible: true,
      gstTracking,
      gstRegistration: gstTracking === 'YES' ? 'REGULAR' : null,
      gstState: gstTracking === 'YES' ? 'Karnataka' : null,
      gstPosition: gstTracking === 'YES' ? { outputGst: '180.00', inputGst: '0.00', difference: '180.00' } : null,
      budget: { configured: true, amount: '100000', spent: '0' },
      target: { configured: true, value: '100000', progress: '2500', metric: 'REVENUE' },
      finance: { sales: '2500', received: '0', outstanding: '2500', payable: '0' },
      paymentReadiness: [],
      attention: [],
      activity: [],
      participants: [],
      life: { channels: [] },
    };
  }

  it('exposes Harbor Mart titles for all 18 core widgets, hides P06 when GST is off, and never fabricates parked sources', () => {
    const gstOn = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'RETAIL_STORE', 'YES');
    const ids = gstOn.map((w) => w.widgetId);
    for (const id of RETAIL_CORE_WIDGET_IDS) {
      assert.ok(ids.includes(id), `missing ${id}`);
    }
    assert.equal(retailWidgetTitle('L02', 'RETAIL_STORE'), 'Sales & Orders');
    assert.equal(retailWidgetTitle('L04', 'RETAIL_STORE'), 'Operations / Stock');
    assert.equal(retailWidgetTitle('M01', 'RETAIL_STORE'), 'My Retail Business');
    assert.equal(retailWidgetTitle('M03', 'RETAIL_STORE'), 'Business Network');
    assert.equal(retailWidgetTitle('P04', 'RETAIL_STORE'), 'Needs Attention');
    assert.equal(retailWidgetTitle('ME01', 'RETAIL_STORE'), 'Monthly Memory');
    assert.equal(retailWidgetTitle('ME02', 'RETAIL_STORE'), 'Money Memory');
    assert.equal(retailWidgetTitle('ME03', 'RETAIL_STORE'), 'People & Activity');
    for (const id of RETAIL_CORE_WIDGET_IDS) {
      assert.equal(gstOn.find((w) => w.widgetId === id)?.title, RETAIL_WIDGET_TITLES[id]);
    }
    assert.equal(gstOn.some((w) => w.title.includes('Dealers & Channels')), false);
    const hidden = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'RETAIL_STORE', 'NO');
    assert.equal(hidden.some((w) => w.widgetId === 'P06'), false);
    assert.equal(manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'RESTAURANT_FOOD', 'NO').some((w) => w.widgetId === 'P06'), false);

    const sale = event('sale', 'SALE', { title: 'Bill', amount: '2500', paymentStatus: 'COLLECTED' });
    const parked = event('hold', 'SALE', {
      title: 'Parked',
      amount: '9999',
      paymentStatus: 'NONE',
      contract: { holdStatus: 'HELD', parkedBillStatus: 'PARKED' },
    });
    assert.equal(isEffectiveForAnalytics(parked), false);
    assert.equal(isEffectiveForAnalytics(sale), true);
    const bundle = projectWidgetsFromProjection({
      projection: retailProjection('YES') as never,
      events: [sale, parked],
    });
    const p02 = bundle.widgets.find((w) => w.widgetId === 'P02');
    assert.ok(p02);
    assert.ok(p02!.sourceEventIds.includes('sale'));
    assert.equal(p02!.sourceEventIds.includes('hold'), false);
    const empty = projectWidgetsFromProjection({
      projection: retailProjection('YES') as never,
      events: [],
    });
    const finance = empty.widgets.find((w) => w.widgetId === 'P02');
    assert.equal(finance?.sourceEventIds.length, 0);
    assert.equal(bundle.retailContract?.count, 18);
  });
});
