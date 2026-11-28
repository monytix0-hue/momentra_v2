import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  restaurantFoodQuickAddHub,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  assignKotId,
  currentHeldLines,
  kotReprintFields,
  normalizeOrderStatus,
  parseOperatingContract,
  restaurantDocumentKindCheck,
  retailFieldErrors,
  RESTAURANT_UTILITIES,
  stockPositions,
  validateRetailWrite,
  type RetailEvent,
  type RetailWrite,
} from '../src/modules/business/operating-retail-contract';
import {
  RESTAURANT_CORE_WIDGET_IDS,
  RESTAURANT_WIDGET_TITLES,
  restaurantWidgetTitle,
  RETAIL_WIDGET_TITLES,
  retailWidgetTitle,
} from '../src/modules/business/operating-widget-catalog';
import {
  manufacturingWidgetsForProjection,
  projectWidgetsFromProjection,
} from '../src/modules/business/operating-widget-service';
import { isEffectiveForAnalytics } from '../src/modules/business/operating-widget-engine';
import {
  composeRestaurantFoodStoryPages,
  isRestaurantFoodStorySubtype,
  RESTAURANT_STORY_MODE,
  RESTAURANT_STORY_SHARE_TEXT,
  RESTAURANT_STORY_TITLES,
  RESTAURANT_STORY_WATERMARK_PREFIX,
} from '../src/modules/story/restaurant-story-v3';
import {
  composeRetailStoreStoryPages,
  RETAIL_STORY_WATERMARK_PREFIX,
} from '../src/modules/story/retail-story-v3';
import {
  composeTradingStoryPages,
  RESTAURANT_FOOD_STORY_PERIODS,
  storyWatermarkPrefix,
} from '../src/modules/story/trading-story-v3';
import { composeMarketingOwnStoryPages } from '../src/modules/story/marketing-story-v3';
import {
  composeMadeToOrderStoryPages,
  composeStandardProductionStoryPages,
} from '../src/modules/story/manufacturing-story-v3';
import { parseOperatingDocumentKind } from '../src/modules/business/operating-service';
import { computeTradingFacts } from '../src/modules/business/trading-facts';
import { storySalesLabel } from '../src/modules/story/profiles';

const when = '2026-10-10T10:00:00.000Z';

function prefs(extra: Record<string, unknown> = {}) {
  return normalizeOperatingPreferences(
    'RETAIL_CONSUMER',
    {
      subtype: 'RESTAURANT_FOOD',
      identityName: 'Spice Route',
      partyName: 'Spice Route',
      channels: ['In-dining', 'Takeaway', 'Cloud'],
      startDate: '2026-10-01',
      ...extra,
    },
    { userId: 'u', displayName: 'Santosh' }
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
    channelName: 'In-dining',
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

describe('Restaurant POS / KOT contract fields and utilities', () => {
  it('maps KOT_SEND to ORDER and KOT_FIRE to UPDATE, and keeps reprint as a read', () => {
    assert.equal(RESTAURANT_UTILITIES.KOT_SEND.eventType, 'ORDER');
    assert.equal(RESTAURANT_UTILITIES.KOT_FIRE.eventType, 'UPDATE');
    assert.equal(RESTAURANT_UTILITIES.KOT_REPRINT, undefined);
    const hub = restaurantFoodQuickAddHub();
    const utilities = hub.groups.find((group) => group.id === 'UTILITIES')?.tiles ?? [];
    assert.deepEqual(
      utilities.map((tile) => tile.code),
      ['KOT_SEND', 'KOT_FIRE', 'KOT_REPRINT', 'PURCHASE_ORDER']
    );
    assert.equal(utilities.find((tile) => tile.code === 'KOT_REPRINT')?.chromeOnly, false);
    assert.equal(utilities.some((tile) => tile.code === 'HOLD' || tile.code === 'TRANSFER' || tile.code === 'REPRINT'), false);
  });

  it('parses tableNumber as an alias of tableName and normalizes Food order-status aliases', () => {
    const contract = parseOperatingContract({
      tableNumber: '12',
      covers: '2',
      platformOrderId: 'SWIGGY-99',
      packaging: 'parcel',
      serviceCharge: '40',
      orderStatus: 'ACCEPTED',
    });
    assert.equal(contract?.tableName, '12');
    assert.equal(contract?.tableNumber, '12');
    assert.equal(contract?.covers, '2');
    assert.equal(contract?.platformOrderId, 'SWIGGY-99');
    assert.equal(contract?.packaging, 'parcel');
    assert.equal(contract?.orderStatus, 'PLACED');
    assert.equal(normalizeOrderStatus('FULFILLED'), 'COMPLETED');
    assert.equal(normalizeOrderStatus('SERVED'), 'COMPLETED');
    assert.equal(normalizeOrderStatus('CANCELED'), 'CANCELLED');
    assert.equal(normalizeOrderStatus('READY'), 'READY');
    assert.equal(normalizeOrderStatus('PREPARING'), 'PREPARING');
  });

  it('posts an in-dining itemized bill with tableName, covers, and serviceCharge, and never infers recipe stock', () => {
    const posted = ok(
      write({
        eventType: 'SALE',
        title: 'Table 12',
        channelName: 'In-dining',
        lines: [{ itemName: 'Butter Chicken', quantity: '1', unit: 'plate', unitPrice: '400' }],
        contract: { entryMode: 'ITEMIZED', tableName: '12', covers: '2', serviceCharge: '40', paymentState: 'RECEIVED' },
      })
    );
    assert.equal(posted.amount, '440.0000');
    assert.equal(posted.contract.tableName, '12');
    assert.equal(posted.contract.covers, '2');
    assert.equal(posted.contract.serviceCharge, '40.0000');
    assert.notEqual(posted.paymentStatus, 'NONE');
    const opening = event('open', 'STOCK', {
      title: 'Butter Chicken',
      quantity: '10',
      unit: 'plate',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '10' },
    });
    const sale = event('sale', 'SALE', {
      amount: posted.amount,
      paymentStatus: posted.paymentStatus,
      lines: [{ itemName: 'Butter Chicken', quantity: '1', unit: 'plate', unitPrice: '400' }],
      contract: posted.contract,
    });
    assert.equal(
      stockPositions(asRetail([opening, sale]), { inferSaleStock: false }).find((row) => row.item === 'Butter Chicken')?.onHand,
      10
    );
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [sale],
    });
    assert.equal(view.finance?.sales, '440.0000');
    assert.equal(view.tagline, 'Order. Serve. Collect.');
  });

  it('posts a cloud/aggregator itemized bill with platformOrderId as revenue now, and a later collection does not double-count', () => {
    const billed = ok(
      write({
        eventType: 'SALE',
        title: 'Swiggy #99',
        channelName: 'Cloud',
        counterpartyName: 'Swiggy',
        lines: [{ itemName: 'Biryani', quantity: '1', unit: 'plate', unitPrice: '320' }],
        contract: { entryMode: 'ITEMIZED', platformOrderId: 'SWIGGY-99', paymentState: 'PAY_LATER' },
      })
    );
    assert.equal(billed.amount, '320.0000');
    assert.equal(billed.contract.platformOrderId, 'SWIGGY-99');
    const sale = event('cloud-1', 'SALE', {
      amount: billed.amount,
      paymentStatus: billed.paymentStatus,
      channelName: 'Cloud',
      counterpartyName: 'Swiggy',
      contract: billed.contract,
    });
    const collected = ok(
      write({
        eventType: 'COLLECTION',
        title: 'Platform settlement',
        amount: '320.0000',
        parentEventId: 'cloud-1',
        channelName: 'Cloud',
      }),
      asRetail([sale])
    );
    assert.equal(collected.amount, '320.0000');
    const settlement = event('col-1', 'COLLECTION', {
      amount: collected.amount,
      paymentStatus: 'COLLECTED',
      parentEventId: 'cloud-1',
      channelName: 'Cloud',
    });
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [sale, settlement],
    });
    assert.equal(view.finance?.sales, '320.0000');
    assert.equal(view.finance?.received, '320.0000');
  });

  it('posts a takeaway bill with packaging and a quick-amount sale that never moves stock', () => {
    const parcel = ok(
      write({
        eventType: 'SALE',
        title: 'Takeaway',
        channelName: 'Takeaway',
        lines: [{ itemName: 'Naan', quantity: '2', unit: 'pcs', unitPrice: '40' }],
        contract: { entryMode: 'ITEMIZED', packaging: 'parcel', paymentState: 'RECEIVED' },
      })
    );
    assert.equal(parcel.contract.packaging, 'parcel');
    assert.equal(parcel.amount, '80.0000');
    const quick = ok(
      write({
        eventType: 'SALE',
        title: 'Quick till',
        channelName: 'Takeaway',
        amount: '150.0000',
        contract: { entryMode: 'QUICK', serviceCharge: '10', paymentState: 'RECEIVED' },
      })
    );
    assert.equal(quick.amount, '150.0000');
    assert.equal(quick.contract.serviceCharge, '10.0000');
    const opening = event('open', 'STOCK', {
      title: 'Naan',
      quantity: '20',
      unit: 'pcs',
      contract: { stockAction: 'SET', stockReason: 'opening', declaredQuantity: '20' },
    });
    const sale = event('quick', 'SALE', {
      amount: quick.amount,
      paymentStatus: quick.paymentStatus,
      lines: [{ itemName: 'Naan', quantity: '2', unit: 'pcs', unitPrice: '40' }],
      contract: quick.contract,
    });
    assert.equal(stockPositions(asRetail([opening, sale])).find((row) => row.item === 'Naan')?.onHand, 20);
  });
});

describe('Restaurant KOT send, fire, reprint, and order status', () => {
  it('sends a KOT as an ORDER that generates kotId and never posts revenue or stock', () => {
    const sent = ok(
      write({
        eventType: 'ORDER',
        title: 'KOT Table 7',
        channelName: 'In-dining',
        contract: {
          kotAction: 'SEND',
          tableName: '7',
          covers: '4',
          orderStatus: 'PLACED',
          heldLines: [
            { itemName: 'Dal Tadka', quantity: '1', unit: 'bowl', held: true, station: 'Hot' },
            { itemName: 'Roti', quantity: '4', unit: 'pcs', held: true, station: 'Tandoor' },
          ],
        },
      })
    );
    assert.equal(sent.amount, null);
    assert.equal(sent.paymentStatus, 'NONE');
    assert.equal(sent.settleChild, null);
    assert.equal(sent.contract.kotAction, 'SEND');
    assert.equal(sent.contract.kotId, 'KOT-001');
    assert.equal(sent.contract.tableName, '7');
    assert.equal(assignKotId([{ contract: sent.contract }]), 'KOT-002');
    const ticket = event('kot-1', 'ORDER', {
      paymentStatus: 'NONE',
      amount: null,
      contract: sent.contract,
    });
    const view = projectOperatingMoment({
      familyCode: 'RETAIL_CONSUMER',
      prefs: prefs(),
      role: 'FINANCE',
      events: [ticket],
    });
    assert.equal(view.finance?.sales, '0.0000');
  });

  it('fires held lines on the same kotId as an UPDATE and never posts revenue or stock', () => {
    const sent = ok(
      write({
        eventType: 'ORDER',
        title: 'KOT Table 7',
        channelName: 'In-dining',
        contract: {
          kotAction: 'SEND',
          kotId: 'KOT-007',
          tableName: '7',
          heldLines: [
            { itemName: 'Dal Tadka', quantity: '1', held: true },
            { itemName: 'Roti', quantity: '4', held: true },
          ],
        },
      })
    );
    const parent = event('kot-7', 'ORDER', { amount: null, paymentStatus: 'NONE', contract: sent.contract });
    const fired = ok(
      write({
        eventType: 'UPDATE',
        title: 'Fire roti',
        channelName: 'In-dining',
        parentEventId: 'kot-7',
        contract: { kotAction: 'FIRE', kotId: 'KOT-007', heldLines: [{ itemName: 'Roti', quantity: '4' }] },
      }),
      asRetail([parent])
    );
    assert.equal(fired.amount, null);
    assert.equal(fired.paymentStatus, 'NONE');
    assert.equal(fired.settleChild, null);
    assert.equal(fired.parentEventId, 'kot-7');
    assert.equal(fired.contract.kotId, 'KOT-007');
    const roti = fired.contract.heldLines?.find((line) => line.itemName === 'Roti');
    const dal = fired.contract.heldLines?.find((line) => line.itemName === 'Dal Tadka');
    assert.equal(roti?.held, false);
    assert.equal(dal?.held, true);
    const fireRow = event('fire-1', 'UPDATE', {
      amount: null,
      paymentStatus: 'NONE',
      parentEventId: 'kot-7',
      contract: fired.contract,
    });
    assert.deepEqual(
      currentHeldLines(asRetail([parent, fireRow]), 'KOT-007').map((line) => [line.itemName, line.held]),
      [
        ['Dal Tadka', true],
        ['Roti', false],
      ]
    );
  });

  it('reprints the same kotId via GET kind=KOT with reprint: true and never creates a new order', () => {
    assert.equal(parseOperatingDocumentKind('KOT'), 'KOT');
    assert.equal(parseOperatingDocumentKind('kot'), 'KOT');
    assert.equal(parseOperatingDocumentKind('INVOICE'), 'INVOICE');
    const contract = {
      kotId: 'KOT-007',
      kotAction: 'SEND' as const,
      tableName: '7',
      covers: '4',
      heldLines: [{ itemName: 'Dal Tadka', quantity: '1', held: true }],
    };
    assert.equal(restaurantDocumentKindCheck('ORDER', 'KOT', contract).ok, true);
    assert.equal(restaurantDocumentKindCheck('UPDATE', 'KOT', contract).ok, true);
    const invoice = restaurantDocumentKindCheck('ORDER', 'INVOICE', contract);
    assert.equal(invoice.ok, false);
    const missing = restaurantDocumentKindCheck('SALE', 'KOT', contract);
    assert.equal(missing.ok, false);
    const reprint = kotReprintFields({ contract });
    assert.equal(reprint.documentNumber, 'KOT-007');
    assert.equal(reprint.kot.kotId, 'KOT-007');
    assert.equal(reprint.kot.tableName, '7');
    assert.equal(reprint.kot.covers, '4');
    const document = { kind: 'KOT' as const, ...reprint, reprint: true as const };
    assert.equal(document.reprint, true);
    assert.equal(document.kot.kotId, 'KOT-007');
  });

  it('accepts Food order statuses including client aliases, and maps fieldErrors for KOT failures', () => {
    for (const status of ['PLACED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'] as const) {
      const revised = ok(
        write({
          eventType: 'ORDER',
          title: 'Status',
          channelName: 'In-dining',
          revisingId: 'ord-1',
          contract: { orderStatus: status },
        }),
        asRetail([event('ord-1', 'ORDER', { contract: { orderStatus: 'PLACED' } })])
      );
      assert.equal(revised.contract.orderStatus, status);
      assert.equal(revised.amount, null);
    }
    const accepted = ok(
      write({
        eventType: 'ORDER',
        title: 'Accepted',
        channelName: 'In-dining',
        contract: { orderStatus: 'ACCEPTED' as never },
      })
    );
    assert.equal(accepted.contract.orderStatus, 'PLACED');
    const fulfilled = ok(
      write({
        eventType: 'ORDER',
        title: 'Fulfilled',
        channelName: 'In-dining',
        revisingId: 'ord-1',
        contract: { orderStatus: 'FULFILLED' as never },
      }),
      asRetail([event('ord-1', 'ORDER', { contract: { orderStatus: 'READY' } })])
    );
    assert.equal(fulfilled.contract.orderStatus, 'COMPLETED');
    const fire = validateRetailWrite(
      write({ eventType: 'UPDATE', title: 'Fire', channelName: 'In-dining', contract: { kotAction: 'FIRE' } }),
      []
    );
    assert.equal(fire.ok, false);
    if (!fire.ok) {
      assert.deepEqual(retailFieldErrors(fire.message), { kotId: fire.message });
    }
  });
});

describe('Restaurant 18 widget sources and GST toggle', () => {
  function restaurantProjection(gstTracking: 'YES' | 'NO') {
    return {
      momentId: 'm',
      familyCode: 'RETAIL_CONSUMER' as const,
      subtype: 'RESTAURANT_FOOD',
      currency: 'INR',
      role: 'OWNER_ADMIN' as const,
      financeVisible: true,
      gstTracking,
      gstRegistration: gstTracking === 'YES' ? 'REGULAR' : null,
      gstState: gstTracking === 'YES' ? 'Karnataka' : null,
      gstPosition: gstTracking === 'YES' ? { outputGst: '18.0000', inputGst: '0.0000', difference: '18.0000' } : null,
      budget: { configured: true, amount: '100000', spent: '0' },
      target: { configured: true, value: '100000', progress: '440', metric: 'REVENUE' },
      finance: { sales: '440', received: '0', outstanding: '440', payable: '0' },
      paymentReadiness: [],
      attention: [],
      activity: [],
      participants: [],
      life: { channels: [] },
    };
  }

  it('exposes Spice Route titles for all 18 core widgets, hides P06 when GST is off, and never fabricates sources', () => {
    const gstOn = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'RESTAURANT_FOOD', 'YES');
    const ids = gstOn.map((w) => w.widgetId);
    for (const id of RESTAURANT_CORE_WIDGET_IDS) {
      assert.ok(ids.includes(id), `missing ${id}`);
    }
    assert.equal(restaurantWidgetTitle('M01', 'RESTAURANT_FOOD'), 'My Restaurant');
    assert.equal(restaurantWidgetTitle('M02', 'RESTAURANT_FOOD'), 'People');
    assert.equal(restaurantWidgetTitle('M03', 'RESTAURANT_FOOD'), 'Business Network');
    assert.equal(restaurantWidgetTitle('M04', 'RESTAURANT_FOOD'), 'Open Commitments');
    assert.equal(restaurantWidgetTitle('L01', 'RESTAURANT_FOOD'), 'Current Service');
    assert.equal(restaurantWidgetTitle('L02', 'RESTAURANT_FOOD'), 'Sales & Orders');
    assert.equal(restaurantWidgetTitle('L03', 'RESTAURANT_FOOD'), 'Money Moving');
    assert.equal(restaurantWidgetTitle('L04', 'RESTAURANT_FOOD'), 'Operations / Stock');
    assert.equal(restaurantWidgetTitle('P06', 'RESTAURANT_FOOD'), 'GST Position');
    assert.equal(restaurantWidgetTitle('ME01', 'RESTAURANT_FOOD'), 'Monthly Memory');
    assert.equal(restaurantWidgetTitle('ME02', 'RESTAURANT_FOOD'), 'Money Memory');
    assert.equal(restaurantWidgetTitle('ME03', 'RESTAURANT_FOOD'), 'People & Activity');
    assert.equal(restaurantWidgetTitle('ME04', 'RESTAURANT_FOOD'), 'Patterns & Decisions');
    for (const id of RESTAURANT_CORE_WIDGET_IDS) {
      assert.equal(gstOn.find((w) => w.widgetId === id)?.title, RESTAURANT_WIDGET_TITLES[id]);
    }
    assert.equal(retailWidgetTitle('M01', 'RETAIL_STORE'), RETAIL_WIDGET_TITLES.M01);
    assert.notEqual(RESTAURANT_WIDGET_TITLES.M01, RETAIL_WIDGET_TITLES.M01);
    assert.equal(gstOn.some((w) => w.title.includes('My Retail Business') || w.title.includes('Dealers & Channels')), false);

    const hidden = manufacturingWidgetsForProjection('RETAIL_CONSUMER', 'RESTAURANT_FOOD', 'NO');
    assert.equal(hidden.some((w) => w.widgetId === 'P06'), false);
    assert.equal(hidden.length, gstOn.length - 1);

    const sale = event('sale', 'SALE', { title: 'Bill', amount: '440', paymentStatus: 'COLLECTED' });
    const openKot = event('kot', 'ORDER', {
      title: 'Open table',
      amount: null,
      paymentStatus: 'NONE',
      contract: { kotId: 'KOT-001', kotAction: 'SEND', orderStatus: 'PREPARING' },
    });
    assert.equal(isEffectiveForAnalytics(sale), true);
    const bundle = projectWidgetsFromProjection({
      projection: restaurantProjection('YES') as never,
      events: [sale, openKot],
    });
    const p02 = bundle.widgets.find((w) => w.widgetId === 'P02');
    assert.ok(p02);
    assert.ok(p02!.sourceEventIds.includes('sale'));
    const empty = projectWidgetsFromProjection({
      projection: restaurantProjection('YES') as never,
      events: [],
    });
    const finance = empty.widgets.find((w) => w.widgetId === 'P02');
    assert.equal(finance?.sourceEventIds.length, 0);
    assert.equal(bundle.restaurantContract?.count, 18);
    const gstOff = projectWidgetsFromProjection({
      projection: restaurantProjection('NO') as never,
      events: [sale],
    });
    assert.equal(gstOff.restaurantContract?.count, 17);
    assert.equal(gstOff.widgets.some((w) => w.widgetId === 'P06'), false);
  });
});

describe('Restaurant Story P1–P8 (mode restaurant, real facts only)', () => {
  it('keeps mode restaurant, watermark rst-v3, Net sales hero, P3 RING, open tables not revenue, and P4/P7 wording', () => {
    assert.equal(isRestaurantFoodStorySubtype('RESTAURANT_FOOD'), true);
    assert.equal(isRestaurantFoodStorySubtype('RETAIL_STORE'), false);
    assert.equal(storyWatermarkPrefix(RESTAURANT_STORY_MODE), 'rst-v3');
    assert.equal(storyWatermarkPrefix('restaurant'), RESTAURANT_STORY_WATERMARK_PREFIX);
    assert.deepEqual(RESTAURANT_FOOD_STORY_PERIODS, ['THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH', 'QUARTER', 'YEAR', 'CUSTOM']);
    assert.equal(RESTAURANT_FOOD_STORY_PERIODS.includes('SINCE_BEGINNING' as never), false);

    const billed = event('sale-1', 'SALE', {
      title: 'Table 12 bill',
      amount: '440',
      paymentStatus: 'PENDING',
      channelName: 'In-dining',
      contract: { entryMode: 'ITEMIZED', tableName: '12', covers: '2' },
      lines: [{ itemName: 'Butter Chicken', quantity: '1', unit: 'plate', unitPrice: '400' }],
    });
    const comp = event('ret-1', 'RETURN', {
      title: 'Comp',
      amount: '40',
      paymentStatus: 'NONE',
      parentEventId: 'sale-1',
      contract: { returnDirection: 'CUSTOMER' },
    });
    const collected = event('col-1', 'COLLECTION', {
      title: 'Till',
      amount: '200',
      paymentStatus: 'COLLECTED',
      parentEventId: 'sale-1',
    });
    const overdue = event('sale-2', 'SALE', {
      title: 'Pay later',
      amount: '300',
      paymentStatus: 'PENDING',
      dueAt: '2026-10-01',
      counterpartyName: 'Asha',
      contract: { entryMode: 'ITEMIZED', paymentState: 'PAY_LATER' },
    });
    const undated = event('sale-3', 'SALE', {
      title: 'Cloud bill',
      amount: '150',
      paymentStatus: 'PENDING',
      channelName: 'Cloud',
      contract: { entryMode: 'ITEMIZED', platformOrderId: 'SWIGGY-99', paymentState: 'PAY_LATER' },
    });
    const openKot = event('kot-1', 'ORDER', {
      title: 'Table 4 ticket',
      amount: null,
      paymentStatus: 'NONE',
      contract: { kotId: 'KOT-004', kotAction: 'SEND', tableName: '4', orderStatus: 'PREPARING', estimatedAmount: '9999' },
    });
    const pages = composeRestaurantFoodStoryPages({
      events: [billed, comp, collected, overdue, undated, openKot],
      businessName: 'Spice Route',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: 2000,
    });
    assert.deepEqual(pages.map((p) => p.pageId), ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    assert.equal(pages[0]!.hero.label, RESTAURANT_STORY_SHARE_TEXT);
    assert.equal(pages[0]!.hero.label, 'Net sales');
    assert.equal(pages[0]!.hero.value, 850);
    assert.ok(pages[0]!.narrative.some((line) => line.includes('Itemized bills only · open tables are not revenue.')));
    assert.equal(pages[2]!.chart?.kind, 'RING');
    assert.equal(pages[2]!.chart?.value, 42.5);
    assert.ok(pages[3]!.narrative.some((line) => line === 'Collections − payments. Not profit, not bank balance.'));
    const p7 = pages[6]!;
    assert.ok(p7.cards.some((card) => card.label === 'Open tables / KOTs not billed' && String(card.value).includes('1 KOTs')));
    assert.ok(p7.cards.some((card) => card.label === 'Overdue' && card.value.includes('300')));
    assert.ok(p7.cards.some((card) => card.label === 'Open, no due date' && card.value.includes('350')));
    assert.ok(p7.narrative.some((line) => /not billed|not revenue/i.test(line)));
    assert.equal(pages[0]!.hero.value, 850);
    assert.notEqual(pages[0]!.hero.value, 9999);

    const noTarget = composeRestaurantFoodStoryPages({
      events: [billed],
      businessName: 'Spice Route',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
      monthlyTarget: null,
    });
    assert.equal(noTarget[2]!.chart?.kind, 'RING');
    assert.equal(noTarget[2]!.chart?.value, null);
    assert.equal(noTarget[0]!.title, RESTAURANT_STORY_TITLES.P1);
  });

  it('does not treat an open KOT as net sales, and leaves other vertical stories untouched', () => {
    const openOnly = composeRestaurantFoodStoryPages({
      events: [
        event('kot-open', 'ORDER', {
          amount: null,
          paymentStatus: 'NONE',
          contract: { kotId: 'KOT-001', kotAction: 'SEND', tableName: '2', estimatedAmount: '5000' },
        }),
      ],
      businessName: 'Spice Route',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(openOnly[0]!.hero.value, null);
    assert.ok(openOnly[6]!.cards.some((card) => String(card.value).includes('1 KOTs')));

    const retail = composeRetailStoreStoryPages({
      events: [],
      businessName: 'Harbor Mart',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(storyWatermarkPrefix('retail'), RETAIL_STORY_WATERMARK_PREFIX);
    assert.equal(storyWatermarkPrefix('retail'), 'rtl-v3');
    assert.ok(retail[0]!.narrative.every((line) => !/open tables are not revenue/i.test(line)));

    const facts = computeTradingFacts({
      events: [],
      currency: 'INR',
      asOf: new Date('2026-10-31T23:59:59.999Z'),
      mode: 'trading',
      financeVisible: true,
    });
    const trading = composeTradingStoryPages({
      bundle: facts,
      businessName: 'Wholesale',
      periodLabel: 'October 2026',
      mode: 'trading',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel('TRADING_WHOLESALE'),
    });
    const distribution = composeTradingStoryPages({
      bundle: computeTradingFacts({
        events: [],
        currency: 'INR',
        asOf: new Date('2026-10-31T23:59:59.999Z'),
        mode: 'distribution',
        financeVisible: true,
      }),
      businessName: 'Dealership',
      periodLabel: 'October 2026',
      mode: 'distribution',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel('DISTRIBUTION_DEALERSHIP'),
    });
    const own = composeMarketingOwnStoryPages({
      events: [],
      businessName: 'Own Campaign',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const standard = composeStandardProductionStoryPages({
      events: [],
      businessName: 'Plant',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    const mto = composeMadeToOrderStoryPages({
      events: [],
      businessName: 'Job shop',
      periodLabel: 'October 2026',
      start: '2026-10-01',
      end: '2026-10-31',
      currency: 'INR',
      includeGst: false,
    });
    assert.equal(storyWatermarkPrefix('trading'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('distribution'), 'trd-v3');
    assert.equal(storyWatermarkPrefix('marketing_own'), 'mko-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_standard'), 'mfgs-v3');
    assert.equal(storyWatermarkPrefix('manufacturing_mto'), 'mto-v3');
    assert.notEqual(storyWatermarkPrefix('restaurant'), storyWatermarkPrefix('retail'));
    assert.ok(trading[3]!.narrative.every((line) => !/Collections − payments\. Not profit, not bank balance/i.test(line)));
    assert.ok(own[3]!.narrative.every((line) => !/Collections − payments\. Not profit, not bank balance/i.test(line)));
    assert.notEqual(standard[2]!.title, undefined);
    assert.notEqual(mto[2]!.title, undefined);
    assert.ok(distribution);
    assert.equal(RESTAURANT_STORY_MODE, 'restaurant');
  });
});
