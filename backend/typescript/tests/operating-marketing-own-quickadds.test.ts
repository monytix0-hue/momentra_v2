/**
 * Marketing · Own Business Campaign (OWN_BUSINESS_CAMPAIGN) — Batch 1 backend contract.
 *
 * Pins: the eight shared Quick Adds, AT-11 (client-only actions → 403 CLIENT_ONLY), real
 * Hold / Transfer utilities (Hold blocks Spend only), vendor / creator masters, widget sources
 * (no client billing rows, observational MKT-ATTRIBUTION, no collection alerts) and the
 * spend-led Story P1–P8. Client Story keeps "Invoiced fees". Runs without a database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { marketingContractPayload, marketingReprintCheck } from '../src/modules/business/operating-service';
import {
  MARKETING_CLIENT_ONLY_ACTIONS,
  MARKETING_CLIENT_UTILITIES,
  MARKETING_OWN_HOLD_SPEND_MESSAGE,
  MARKETING_UTILITIES,
  marketingAttention,
  marketingClientOnlyCheck,
  marketingFieldErrors,
  parseMarketingFacts,
  validateMarketingWrite,
  type MarketingClientContract,
  type MarketingEvent,
  type MarketingWrite,
} from '../src/modules/business/operating-marketing';
import { ownBusinessQuickAddHub, quickAddsForSubtype, validateOperatingAllocation, type OperatingEventRow } from '../src/modules/business/operating-catalog';
import {
  MARKETING_MASTER_PAYLOAD_KEYS,
  marketingOwnMasterCheck,
  marketingOwnRateCardCheck,
  pickMarketingMasterPayload,
  priceListToRateCard,
  rateCardToPriceList,
} from '../src/modules/business/operating-masters';
import {
  MARKETING_OWN_HIDDEN_SOURCE_TYPES,
  attributionSourceRow,
  widgetSourceAllowedForSubtype,
} from '../src/modules/business/operating-widget-service';
import {
  MARKETING_OWN_FORBIDDEN_WORDS,
  MARKETING_OWN_STORY_TITLES,
  composeMarketingOwnSnapshot,
  composeMarketingOwnStoryPages,
  marketingOwnStoryFacts,
  type MarketingOwnStoryArgs,
} from '../src/modules/story/marketing-story-v3';
import { storySalesLabel } from '../src/modules/story/profiles';
import { MARKETING_OWN_STORY_PERIODS, composeTradingStoryPages } from '../src/modules/story/trading-story-v3';
import { computeTradingFacts } from '../src/modules/business/trading-facts';

const OWN = 'OWN_BUSINESS_CAMPAIGN';
const CLIENT = 'CLIENT_CAMPAIGN';

function write(partial: Partial<MarketingWrite> & Pick<MarketingWrite, 'eventType'>): MarketingWrite {
  return {
    subtype: OWN,
    amount: null,
    quantity: null,
    unit: null,
    parentEventId: null,
    metricCode: null,
    reportingMode: null,
    revisionKind: null,
    activityStatus: null,
    attributedSales: null,
    campaignClient: null,
    ...partial,
  };
}

function mrow(id: string, eventType: string, fields: Partial<MarketingEvent> = {}, contract: MarketingClientContract = {}): MarketingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: '2026-11-10T10:00:00.000Z',
    marketing: parseMarketingFacts(marketingContractPayload(contract), null),
    ...fields,
  };
}

function okw(result: ReturnType<typeof validateMarketingWrite>): void {
  assert.equal(result.ok, true, result.ok ? '' : (result as { message: string }).message);
}

function failed(result: ReturnType<typeof validateMarketingWrite>): string {
  assert.equal(result.ok, false, 'expected the write to be rejected');
  return (result as { message: string }).message;
}

function asOperatingRow(row: MarketingEvent): OperatingEventRow {
  return {
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    note: null,
    amount: row.amount,
    currencyCode: null,
    counterpartyName: row.counterpartyName ?? null,
    channelName: row.channelName ?? null,
    paymentRelevance: 'NONE',
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    quantity: row.quantity ?? null,
    marketing: row.marketing ?? null,
    activityStatus: row.activityStatus ?? row.marketing?.activityStatus ?? null,
  };
}

function validateMarketingOperatingWrite(
  input: MarketingWrite,
  existing: MarketingEvent[],
  opts?: { operatingEventId?: string | null }
): { ok: true } | { ok: false; message: string } {
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  const events = existing.map(asOperatingRow);
  const allocation = validateOperatingAllocation({
    eventType: input.eventType,
    parent: parent ? asOperatingRow(parent) : null,
    siblings: parent ? events.filter((item) => item.parentEventId === parent.operatingEventId) : [],
    amount: input.amount,
    quantity: input.quantity,
    operatingEventId: opts?.operatingEventId ?? null,
    events,
  });
  if (!allocation.ok) return allocation;
  return validateMarketingWrite(input, existing);
}

describe('MKT-07 Own RESULT optional ACTIVITY parent', () => {
  const act = mrow('act-own', 'ACTIVITY', {}, { activityType: 'PUBLISH' });

  it('allows RESULT without parent and with optional open ACTIVITY', () => {
    okw(validateMarketingWrite(write({ eventType: 'RESULT', quantity: '0', metricCode: 'LEADS' }), []));
    okw(
      validateMarketingOperatingWrite(
        write({ eventType: 'RESULT', parentEventId: 'act-own', quantity: '3', metricCode: 'CLICKS' }),
        [act]
      )
    );
  });
});

describe('Own MKT-01…03A allocation gates', () => {
  const parentAct = mrow('act-1', 'ACTIVITY', {}, { activityType: 'CREATIVE' });

  it('PROGRESS→ACTIVITY passes allocation + marketing; INVOICE still blocked on Own', () => {
    okw(
      validateMarketingOperatingWrite(
        write({ eventType: 'PROGRESS', parentEventId: 'act-1', quantity: '10', unit: '%', activityStatus: 'IN_PROGRESS' }),
        [parentAct]
      )
    );
    assert.equal(validateMarketingWrite(write({ eventType: 'INVOICE', amount: '100' }), []).ok, false);
    assert.equal(validateMarketingWrite(write({ eventType: 'COLLECTION', amount: '100', parentEventId: 'x' }), []).ok, false);
  });

  it('rejects ACTIVITY self-link under allocation', () => {
    assert.equal(
      validateOperatingAllocation({
        eventType: 'ACTIVITY',
        parent: asOperatingRow(parentAct),
        siblings: [],
        amount: null,
        quantity: null,
        operatingEventId: 'act-1',
        events: [parentAct].map(asOperatingRow),
      }).ok,
      false
    );
  });
});

describe('Own Quick Adds: the eight shared writes', () => {
  it('Own exposes exactly ACTIVITY…RESULT (no INVOICE / COLLECTION / SALE)', () => {
    const codes = quickAddsForSubtype(OWN).map((q) => q.code);
    assert.deepEqual(codes, ['ACTIVITY', 'PROGRESS', 'SPEND', 'PAYMENT', 'REVISION', 'APPROVAL', 'UPDATE', 'RESULT']);
    for (const banned of ['INVOICE', 'COLLECTION', 'SALE']) assert.equal(codes.includes(banned as never), false);
  });
  it('each of the 8 QAs saves on Own', () => {
    okw(validateMarketingWrite(write({ eventType: 'ACTIVITY' }), []));
    okw(validateMarketingWrite(write({ eventType: 'SPEND', amount: '25000' }), []));
    const spend = mrow('sp-1', 'SPEND', { amount: '25000', paymentStatus: 'PENDING' });
    okw(validateMarketingWrite(write({ eventType: 'PAYMENT', amount: '10000', parentEventId: 'sp-1' }), [spend]));
    okw(validateMarketingWrite(write({ eventType: 'REVISION', amount: '100000', revisionKind: 'BUDGET' }), []));
    okw(validateMarketingWrite(write({ eventType: 'APPROVAL' }), []));
    okw(validateMarketingWrite(write({ eventType: 'UPDATE' }), []));
  });
});

describe('AT-11: client-only actions → 403 CLIENT_ONLY on Own', () => {
  it('INVOICE / COLLECTION / SALE / REPRINT are 403 on Own and allowed on Client', () => {
    assert.deepEqual([...MARKETING_CLIENT_ONLY_ACTIONS], ['INVOICE', 'COLLECTION', 'SALE', 'REPRINT']);
    for (const action of MARKETING_CLIENT_ONLY_ACTIONS) {
      const r = marketingClientOnlyCheck(OWN, action);
      assert.equal(r.ok, false);
      if (!r.ok) {
        assert.equal(r.status, 403);
        assert.equal(r.reason, 'CLIENT_ONLY');
      }
      assert.deepEqual(marketingClientOnlyCheck(CLIENT, action), { ok: true });
      assert.deepEqual(marketingClientOnlyCheck('TRADING_WHOLESALE', action), { ok: true });
    }
    for (const action of ['SPEND', 'PAYMENT', 'UPDATE', 'REVISION', 'RESULT']) {
      assert.deepEqual(marketingClientOnlyCheck(OWN, action), { ok: true });
    }
  });
  it('document reprint on Own is 403 CLIENT_ONLY', () => {
    assert.deepEqual(marketingReprintCheck(OWN, 'INVOICE', 'INVOICE'), {
      ok: false,
      message: 'Own-business campaigns do not print invoices.',
      status: 403,
      reason: 'CLIENT_ONLY',
    });
    assert.deepEqual(marketingReprintCheck(CLIENT, 'INVOICE', 'INVOICE'), { ok: true });
  });
});

describe('Own Hold / Transfer utilities are real writes', () => {
  it('utilities table maps Hold → UPDATE and Transfer → CHANNEL_ALLOCATION revision', () => {
    assert.deepEqual(MARKETING_UTILITIES.HOLD, { eventType: 'UPDATE' });
    assert.deepEqual(MARKETING_UTILITIES.TRANSFER, { eventType: 'REVISION', revisionKind: 'CHANNEL_ALLOCATION' });
    assert.equal(MARKETING_UTILITIES.REPRINT, undefined);
    assert.equal(MARKETING_CLIENT_UTILITIES, MARKETING_UTILITIES);
  });
  it('hub flips Hold / Transfer to WRITE and omits Invoice / Collection / Reprint', () => {
    const hub = ownBusinessQuickAddHub();
    const tiles = hub.groups.flatMap((g) => g.tiles);
    const codes = tiles.map((t) => t.code);
    for (const banned of ['INVOICE', 'COLLECTION', 'REPRINT', 'SERVICES_RATE_CARD', 'SUPPLIERS', 'BUYERS']) {
      assert.equal(codes.includes(banned), false);
    }
    assert.equal(codes.includes('VENDORS_CREATORS'), true);
    const util = hub.groups.find((g) => g.id === 'UTILITIES')!;
    assert.deepEqual(util.tiles.map((t) => [t.code, t.kind, t.chromeOnly, t.mapsTo]), [
      ['HOLD', 'WRITE', false, 'UPDATE'],
      ['TRANSFER', 'WRITE', false, 'REVISION'],
    ]);
  });
  it('Own Hold saves, blocks Spend with the Own copy, and allows other writes', () => {
    okw(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { holdStatus: 'HELD', holdReason: 'Creative re-shoot' } }), []));
    const held = mrow('up-1', 'UPDATE', {}, { holdStatus: 'HELD', holdReason: 'Creative re-shoot' });
    const message = failed(validateMarketingWrite(write({ eventType: 'SPEND', amount: '500' }), [held]));
    assert.equal(message, MARKETING_OWN_HOLD_SPEND_MESSAGE);
    assert.equal(message, 'Activity is on hold — no spend while held');
    assert.deepEqual(Object.keys(marketingFieldErrors(message) ?? {}), ['holdStatus']);
    okw(validateMarketingWrite(write({ eventType: 'ACTIVITY' }), [held]));
    okw(validateMarketingWrite(write({ eventType: 'APPROVAL' }), [held]));
    const released = mrow('up-2', 'UPDATE', { occurredAt: '2026-11-11T10:00:00.000Z' }, { holdStatus: 'RELEASED' });
    okw(validateMarketingWrite(write({ eventType: 'SPEND', amount: '500' }), [held, released]));
  });
  it('Own Transfer saves as a channel allocation revision', () => {
    okw(validateMarketingWrite(write({ eventType: 'REVISION', amount: '20000', revisionKind: 'CHANNEL_ALLOCATION', contract: { transferFromName: 'Meta', transferToName: 'YouTube' } }), []));
    assert.equal(
      failed(validateMarketingWrite(write({ eventType: 'REVISION', amount: '20000', revisionKind: 'CHANNEL_ALLOCATION' }), [])),
      'Choose the channels for this allocation.'
    );
  });
});

describe('Own masters: vendors & creators only', () => {
  it('payload keys carry partyType and vendorMasterId', () => {
    assert.ok((MARKETING_MASTER_PAYLOAD_KEYS.PARTY as readonly string[]).includes('partyType'));
    assert.ok((MARKETING_MASTER_PAYLOAD_KEYS.PRICE_LIST as readonly string[]).includes('vendorMasterId'));
    assert.equal(pickMarketingMasterPayload('PARTY', { partyType: 'creator' }).partyType, 'CREATOR');
    assert.equal(pickMarketingMasterPayload('PARTY', { partyType: 'bogus' }).partyType, undefined);
  });
  it('Own rejects a client party (403) and an invalid vendor type (400)', () => {
    for (const kind of ['CUSTOMER', 'BUYER']) {
      const r = marketingOwnMasterCheck(OWN, { kind, payload: {} });
      assert.equal(r.ok, false);
      if (!r.ok) {
        assert.equal(r.status, 403);
        assert.equal(r.reason, 'CLIENT_ONLY');
      }
    }
    const clientKey = marketingOwnMasterCheck(OWN, { kind: 'SUPPLIER', payload: { clientCode: 'NS-01' } });
    assert.equal(clientKey.ok ? 0 : clientKey.status, 403);
    assert.deepEqual(marketingOwnMasterCheck(OWN, { kind: 'SUPPLIER', payload: { partyType: 'CREATOR' } }), { ok: true });
    const bad = marketingOwnMasterCheck(OWN, { kind: 'SUPPLIER', payload: { partyType: 'NOPE' } });
    assert.equal(bad.ok ? 0 : bad.status, 400);
    assert.equal(bad.ok ? '' : bad.field, 'partyType');
    assert.deepEqual(marketingOwnMasterCheck(CLIENT, { kind: 'CUSTOMER', payload: {} }), { ok: true });
  });
  it('Own rate cards belong to a vendor, never a client', () => {
    const r = marketingOwnRateCardCheck(OWN, { rateCard: true, clientMasterId: 'c-1' });
    assert.equal(r.ok ? 0 : r.status, 400);
    assert.equal(r.ok ? '' : r.field, 'clientMasterId');
    assert.deepEqual(marketingOwnRateCardCheck(OWN, { rateCard: true, vendorMasterId: 'v-1' }), { ok: true });
    assert.deepEqual(marketingOwnRateCardCheck(CLIENT, { rateCard: true, clientMasterId: 'c-1' }), { ok: true });
    const body = rateCardToPriceList({
      name: 'Reels creator',
      clientMasterId: null,
      vendorMasterId: 'v-1',
      serviceMasterId: null,
      rateUnit: 'DELIVERABLE',
      rate: '15000',
      minimumFee: null,
      retainerMonthly: null,
      currency: 'INR',
      billingCycle: null,
      gstRate: '18',
      validFrom: '2026-11-01',
      validTo: null,
    });
    assert.equal(body.payload?.vendorMasterId, 'v-1');
    const back = priceListToRateCard({ name: body.name, priceUnit: body.priceUnit, gstRate: body.gstRate, validFrom: body.validFrom, validTo: body.validTo, payload: body.payload });
    assert.equal(back?.vendorMasterId, 'v-1');
  });
});

describe('Own widget sources & alerts', () => {
  it('drill-downs hide SALE / INVOICE / COLLECTION on Own only', () => {
    assert.deepEqual([...MARKETING_OWN_HIDDEN_SOURCE_TYPES], ['SALE', 'INVOICE', 'COLLECTION']);
    for (const t of ['SALE', 'INVOICE', 'COLLECTION']) {
      assert.equal(widgetSourceAllowedForSubtype(OWN, t), false);
      assert.equal(widgetSourceAllowedForSubtype(CLIENT, t), true);
      assert.equal(widgetSourceAllowedForSubtype('TRADING_WHOLESALE', t), true);
    }
    for (const t of ['SPEND', 'PAYMENT', 'RESULT', 'ACTIVITY']) assert.equal(widgetSourceAllowedForSubtype(OWN, t), true);
  });
  it('MKT-ATTRIBUTION rows are observational attributed figures', () => {
    assert.deepEqual(attributionSourceRow({ event_type: 'RESULT', amount: '9', attributed_sales: '42000', metric_code: 'orders' }), {
      amount: '42000',
      attributedSales: '42000',
      metricCode: 'ORDERS',
      observational: true,
    });
    assert.equal(attributionSourceRow({ event_type: 'RESULT', amount: '5', attributed_sales: null, metric_code: 'ORDERS' })?.observational, true);
    assert.equal(attributionSourceRow({ event_type: 'RESULT', amount: '5', attributed_sales: null, metric_code: 'LEADS' }), null);
    assert.equal(attributionSourceRow({ event_type: 'SPEND', amount: '5', attributed_sales: '10', metric_code: null }), null);
  });
  it('Own never raises collection alerts', () => {
    const invoice = mrow('inv-1', 'INVOICE', { amount: '50000', paymentStatus: 'PENDING', dueAt: '2026-11-01' } as Partial<MarketingEvent>);
    const cards = marketingAttention({
      events: [invoice],
      subtype: OWN,
      visible: true,
      canApprove: true,
      asOf: new Date('2026-11-20T00:00:00Z'),
      budget: 100000,
      spent: 0,
      budgetConfigured: true,
      target: 0,
      progress: 0,
      targetConfigured: false,
      progressCoverage: 'N/A',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
    assert.equal(cards.some((c) => c.kind === 'ATT-05' || c.cta === 'collect'), false);
  });
});

function srow(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}, payload: Record<string, unknown> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: `${eventType} ${id}`,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: null,
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u-1',
    decidedByUserId: null,
    occurredAt: '2026-11-05T10:00:00.000Z',
    parentEventId: null,
    marketing: parseMarketingFacts(payload, typeof payload.metricCode === 'string' ? payload.metricCode : null),
    ...fields,
  };
}

const STORY_EVENTS: OperatingEventRow[] = [
  srow('sp-1', 'SPEND', { amount: '30000', counterpartyName: 'Lens Studio', channelName: 'Instagram', paymentStatus: 'PENDING', dueAt: '2026-11-10' }),
  srow('sp-2', 'SPEND', { amount: '20000', counterpartyName: 'Creator Asha', channelName: 'YouTube', paymentStatus: 'PENDING' }),
  srow('sp-3', 'SPEND', { amount: '10000', counterpartyName: 'Print Co', channelName: 'Outdoor', paymentStatus: 'PENDING', dueAt: '2026-12-15' }),
  srow('pay-1', 'PAYMENT', { amount: '10000', parentEventId: 'sp-1', occurredAt: '2026-11-08T10:00:00.000Z' }),
  srow('act-1', 'ACTIVITY', {}, { activityStatus: 'IN_PROGRESS' }),
  srow('act-2', 'ACTIVITY', {}, { activityStatus: 'DONE' }),
  srow('res-1', 'RESULT', { quantity: '120', unit: 'leads' }, { metricCode: 'LEADS' }),
  srow('res-2', 'RESULT', { quantity: '14', unit: 'orders' }, { metricCode: 'ORDERS', attributedSales: '84000' }),
];

const STORY_ARGS: MarketingOwnStoryArgs = {
  events: STORY_EVENTS,
  businessName: 'Harbor & Loom',
  periodLabel: 'Nov 2026',
  start: '2026-11-01',
  end: '2026-11-30',
  currency: 'INR',
  includeGst: false,
  budgetSeed: 120000,
};

describe('Own Story P1–P8 (spend-led)', () => {
  it('facts: invested, vendor bills, assets, budget used, AP overdue vs undated', () => {
    const f = marketingOwnStoryFacts(STORY_ARGS);
    assert.equal(f.invested, 60000);
    assert.equal(f.vendorBills, 3);
    assert.equal(f.assets, 2);
    assert.equal(f.budget, 120000);
    assert.equal(f.budgetUsedPct, 50);
    assert.equal(f.paid, 10000);
    assert.equal(f.openAp, 50000);
    assert.equal(f.overdueAp, 20000);
    assert.equal(f.undatedAp, 20000);
    assert.equal(f.notYetDueAp, 10000);
  });
  it('eight pages with Own titles and a P3 RING chart', () => {
    const pages = composeMarketingOwnStoryPages(STORY_ARGS);
    assert.deepEqual(pages.map((p) => p.pageId), ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    for (const p of pages) assert.equal(p.title, MARKETING_OWN_STORY_TITLES[p.pageId]);
    const p3 = pages.find((p) => p.pageId === 'P3')!;
    assert.equal(p3.chart?.kind, 'RING');
    assert.equal(p3.chart?.value, 50);
    assert.equal(p3.chart?.max, 100);
    assert.equal(p3.chart?.unit, 'PERCENT');
    for (const p of pages.filter((x) => x.pageId !== 'P3')) assert.equal(p.chart, null);
  });
  it('P7 separates overdue from undated payables; zero receivables', () => {
    const p7 = composeMarketingOwnStoryPages(STORY_ARGS).find((p) => p.pageId === 'P7')!;
    const text = JSON.stringify(p7);
    assert.match(text, /overdue/i);
    assert.match(text, /no due date/i);
    assert.doesNotMatch(text, /receivable|collection/i);
  });
  it('never says revenue or net sales anywhere', () => {
    const text = JSON.stringify(composeMarketingOwnStoryPages(STORY_ARGS));
    for (const word of MARKETING_OWN_FORBIDDEN_WORDS) assert.doesNotMatch(text, word);
    const empty = JSON.stringify(composeMarketingOwnStoryPages({ ...STORY_ARGS, events: [], budgetSeed: null }));
    for (const word of MARKETING_OWN_FORBIDDEN_WORDS) assert.doesNotMatch(empty, word);
    const snap = JSON.stringify(composeMarketingOwnSnapshot({ momentId: 'm-1', title: 'Harbor & Loom', currency: 'INR', events: STORY_EVENTS, start: '2026-11-01', end: '2026-11-30', budgetSeed: 120000 }));
    for (const word of MARKETING_OWN_FORBIDDEN_WORDS) assert.doesNotMatch(snap, word);
  });
  it('story is scoped to the period passed (per Moment, per period)', () => {
    const f = marketingOwnStoryFacts({ ...STORY_ARGS, start: '2026-12-01', end: '2026-12-31' });
    assert.equal(f.invested, 0);
    assert.equal(f.vendorBills, 0);
  });
  it('Own periods exclude Since beginning', () => {
    assert.equal(MARKETING_OWN_STORY_PERIODS.includes('SINCE_BEGINNING' as never), false);
  });
  it('Client Story still says "Invoiced fees" (untouched)', () => {
    assert.equal(storySalesLabel(CLIENT), 'Invoiced fees');
    const pages = composeTradingStoryPages({
      bundle: computeTradingFacts({ events: [], currency: 'INR', asOf: new Date('2026-11-30T23:59:59Z'), mode: 'trading', financeVisible: true }),
      businessName: 'Northstar',
      periodLabel: 'Nov',
      mode: 'trading',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel(CLIENT),
    });
    const p1 = pages.find((p) => p.pageId === 'P1') as unknown as { hero: { label: string } };
    assert.equal(p1.hero.label, 'Invoiced fees');
  });
});
