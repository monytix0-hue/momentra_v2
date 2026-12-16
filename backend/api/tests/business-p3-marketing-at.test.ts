/**
 * Behaviour: Marketing v5.1 AT-01..AT-25 (Quick Adds, attribution, widgets, coverage).
 * Modules under test: operating-catalog, operating-marketing, operating-widget-*.
 * Existing: operating-moments.test.ts (marketing v3/v4.2/v5 — not numbered AT suite).
 * User: "Automate AT-01 through AT-25."
 * User: "Client Campaign: 10 Quick Adds. Own Business Campaign: 8 Quick Adds."
 * User: "Enforce observational attributed sales versus accounting revenue."
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  quickAddsForSubtype,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import {
  attributedSalesTotal,
  marketingProgress,
  seriesValue,
  validateMarketingWrite,
} from '../src/modules/business/operating-marketing';
import { budgetUsePercent, assertNoDoubleRevenue } from '../src/modules/business/finance-bridge';
import { MARKETING_WIDGET_IDS, coverageMatrix } from '../src/modules/business/operating-widget-catalog';
import { projectWidgetsFromProjection } from '../src/modules/business/operating-widget-service';
import {
  MARKETING_MASTER_PAYLOAD_KEYS,
  createOperatingMasterSchema,
  createPriceListSchema,
  pickMarketingMasterPayload,
  priceListToRateCard,
  rateCardToPriceList,
  type MarketingRateCard,
} from '../src/modules/business/operating-masters';

const blank = {
  reportingMode: null as 'INCREMENTAL' | 'CUMULATIVE' | null,
  metricCode: null as string | null,
  budgetCategory: null,
  paymentState: null,
  activityStatus: null,
  attributedSales: null as string | null,
  revisionKind: null as 'BUDGET' | 'TARGET' | 'CATEGORY' | null,
  effectiveFrom: null as string | null,
};

function prefs(subtype: 'CLIENT_CAMPAIGN' | 'OWN_BUSINESS_CAMPAIGN', extra: Record<string, unknown> = {}) {
  return normalizeOperatingPreferences(
    'MARKETING_CAMPAIGNS',
    {
      subtype,
      identityName: subtype,
      partyName: 'Northstar',
      monthlyBudget: '500000',
      monthlyTarget: '300',
      targetMetric: 'LEADS',
      channels: ['Search Ads'],
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      ...extra,
    },
    { userId: 'u', displayName: 'Asha' }
  );
}

function posted(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: 'Search Ads',
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: '2026-11-10T10:00:00.000Z',
    ...fields,
  };
}

describe('Marketing v5.1 AT-01–AT-25', () => {
  it('AT-01 Client has 10 Quick Adds; Own has 8', () => {
    assert.equal(quickAddsForSubtype('CLIENT_CAMPAIGN').length, 10);
    assert.equal(quickAddsForSubtype('OWN_BUSINESS_CAMPAIGN').length, 8);
  });

  it('AT-02 Own rejects INVOICE and COLLECTION Quick Adds', () => {
    const own = new Set(quickAddsForSubtype('OWN_BUSINESS_CAMPAIGN').map((q) => q.code));
    assert.equal(own.has('INVOICE'), false);
    assert.equal(own.has('COLLECTION'), false);
  });

  it('Own hub: 7 core write tiles + Issue→UPDATE support/utilities; tagline; AN-P01', () => {
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('OWN_BUSINESS_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events: [
        posted('inv', 'INVOICE', {
          amount: '50000',
          paymentRelevance: 'RECEIVABLE',
          paymentStatus: 'PENDING',
        }),
        posted('col', 'COLLECTION', {
          amount: '10000',
          paymentRelevance: 'RECEIVABLE',
          paymentStatus: 'COLLECTED',
        }),
      ],
    });

    // Write catalog still includes UPDATE (Issue mapsTo); hub Core shows Figma 7 tiles.
    assert.equal(view.quickAdds.length, 8);
    const writeCodes = view.quickAdds.map((q) => q.code);
    for (const code of ['ACTIVITY', 'PROGRESS', 'SPEND', 'PAYMENT', 'REVISION', 'APPROVAL', 'UPDATE', 'RESULT']) {
      assert.ok(writeCodes.includes(code), `missing write ${code}`);
    }
    assert.equal(writeCodes.includes('INVOICE'), false);
    assert.equal(writeCodes.includes('COLLECTION'), false);

    assert.equal(view.tagline, 'Plan. Launch. Measure.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));
    assert.equal(groups.CORE?.tiles.length, 7);
    const hubCore = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of ['ACTIVITY', 'PROGRESS', 'SPEND', 'PAYMENT', 'REVISION', 'RESULT', 'APPROVAL']) {
      assert.ok(hubCore.has(code), `missing hub core ${code}`);
    }
    assert.equal(hubCore.has('UPDATE'), false);
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'ACTIVITY')?.subtitle, 'Task · brief · due');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'REVISION')?.label, 'Budget');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'REVISION')?.subtitle, 'Versioned revise');

    const supportCodes = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['VENDORS_CREATORS', 'VENDOR_RATES', 'CHANNELS_TEAMS', 'INVITE_QR', 'ISSUE']) {
      assert.ok(supportCodes.has(code), `missing support ${code}`);
    }
    assert.equal(groups.SUPPORT?.tiles.every((t) => t.chromeOnly === true && t.kind === 'NAV'), true);
    assert.equal(groups.SUPPORT?.tiles.find((t) => t.code === 'ISSUE')?.mapsTo, 'UPDATE');

    const utilCodes = new Set(groups.UTILITIES?.tiles.map((t) => t.code) ?? []);
    assert.ok(utilCodes.has('HOLD'));
    assert.ok(utilCodes.has('TRANSFER'));
    assert.equal(utilCodes.has('REPRINT'), false);
    // Approved Own defaults: Hold / Transfer are real writes (Hold blocks Spend only).
    assert.equal(groups.UTILITIES?.tiles.every((t) => t.chromeOnly === false && t.kind === 'WRITE'), true);

    const moneyMoving = view.boards.life.find((s) => s.code === 'L3');
    const moneyHistory = view.boards.memory.find((s) => s.code === 'ME2');
    assert.equal(moneyMoving?.rows.some((r) => r.eventType === 'INVOICE' || r.eventType === 'COLLECTION'), false);
    assert.equal(moneyHistory?.rows.some((r) => r.eventType === 'INVOICE' || r.eventType === 'COLLECTION'), false);
    assert.equal(view.boards.moments.find((s) => s.code === 'M1')?.displayCode, 'AN-M01');
    assert.equal(view.boards.life.find((s) => s.code === 'L1')?.displayCode, 'AN-L01');

    const attention = view.pulseMetrics?.find((g) => g.code === 'ATTENTION');
    const target = view.pulseMetrics?.find((g) => g.code === 'TARGET_BUDGET');
    assert.equal(attention?.displayCode, 'AN-P01');
    assert.equal(target?.displayCode, 'AN-P02');

    const matrix = coverageMatrix('MARKETING_CAMPAIGNS', 'OWN_BUSINESS_CAMPAIGN');
    assert.equal(matrix.find((w) => w.widgetId === 'P04')?.displayCode, 'AN-P01');
    assert.equal(matrix.find((w) => w.widgetId === 'P01')?.displayCode, 'AN-P02');
    assert.equal(matrix.find((w) => w.widgetId === 'M01')?.displayCode, 'AN-M01');

    const bundle = projectWidgetsFromProjection({ projection: view, events: [] });
    const needsAttention = bundle.widgets.find((w) => w.widgetId === 'P04');
    const targetWidget = bundle.widgets.find((w) => w.widgetId === 'P01');
    assert.equal(needsAttention?.displayCode, 'AN-P01');
    assert.equal(targetWidget?.displayCode, 'AN-P02');
    assert.equal(needsAttention?.widgetId, 'P04');
    assert.equal(targetWidget?.widgetId, 'P01');
  });

  it('Client hub: 9 core writes incl Invoice/Collection + support/utilities; tagline', () => {
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events: [],
    });
    assert.equal(view.quickAdds.length, 10);
    assert.equal(view.tagline, 'Plan. Launch. Measure.');
    assert.ok(view.quickAddHub);
    const groups = Object.fromEntries(view.quickAddHub!.groups.map((g) => [g.id, g]));
    assert.equal(groups.CORE?.tiles.length, 9);
    const coreCodes = new Set(groups.CORE?.tiles.map((t) => t.code) ?? []);
    for (const code of ['ACTIVITY', 'PROGRESS', 'SPEND', 'PAYMENT', 'INVOICE', 'COLLECTION', 'REVISION', 'RESULT', 'APPROVAL']) {
      assert.ok(coreCodes.has(code), `missing core ${code}`);
    }
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'INVOICE')?.subtitle, 'Client bill · GST');
    assert.equal(groups.CORE?.tiles.find((t) => t.code === 'COLLECTION')?.subtitle, 'Allocate open AR');

    const supportCodes = new Set(groups.SUPPORT?.tiles.map((t) => t.code) ?? []);
    for (const code of ['CLIENTS_VENDORS', 'SERVICES_RATE_CARD', 'CHANNELS_TEAMS', 'INVITE_QR', 'ISSUE']) {
      assert.ok(supportCodes.has(code), `missing support ${code}`);
    }
    assert.equal(groups.SUPPORT?.tiles.find((t) => t.code === 'ISSUE')?.mapsTo, 'UPDATE');

    const utilCodes = new Set(groups.UTILITIES?.tiles.map((t) => t.code) ?? []);
    assert.ok(utilCodes.has('HOLD'));
    assert.ok(utilCodes.has('TRANSFER'));
    assert.ok(utilCodes.has('REPRINT'));
    // Approved: Client utilities are real actions (Own stays chrome-only).
    assert.equal(groups.UTILITIES?.tiles.every((t) => t.chromeOnly === false), true);
    const util = Object.fromEntries((groups.UTILITIES?.tiles ?? []).map((t) => [t.code, t]));
    assert.deepEqual([util.HOLD?.kind, util.HOLD?.mapsTo], ['WRITE', 'UPDATE']);
    assert.deepEqual([util.TRANSFER?.kind, util.TRANSFER?.mapsTo], ['WRITE', 'REVISION']);
    assert.deepEqual([util.REPRINT?.kind, util.REPRINT?.mapsTo], ['NAV', 'INVOICE']);
  });

  it('Own hub utilities are real Hold / Transfer writes (no Reprint)', () => {
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('OWN_BUSINESS_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events: [],
    });
    const utilities = view.quickAddHub?.groups.find((g) => g.id === 'UTILITIES');
    assert.ok(utilities);
    assert.deepEqual(utilities!.tiles.map((t) => [t.code, t.kind, t.chromeOnly, t.mapsTo]), [
      ['HOLD', 'WRITE', false, 'UPDATE'],
      ['TRANSFER', 'WRITE', false, 'REVISION'],
    ]);
  });

  it('AT-03 Own attributed sales are observational — not accounting revenue', () => {
    const events = [
      posted('r1', 'RESULT', {
        quantity: '10',
        marketing: { ...blank, reportingMode: 'INCREMENTAL', metricCode: 'ORDERS', attributedSales: '50000' },
      }),
      posted('spend', 'SPEND', { amount: '10000.0000', paymentStatus: 'PAID', paymentRelevance: 'PAYABLE' }),
    ];
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('OWN_BUSINESS_CAMPAIGN', { monthlyTarget: '180', targetMetric: 'ORDERS' }),
      role: 'OWNER_ADMIN',
      events,
    });
    assert.equal(view.finance?.sales, '0.0000');
    assert.equal(attributedSalesTotal(events), 50000);
    const bundle = projectWidgetsFromProjection({ projection: view, events });
    const attr = bundle.widgets.find((w) => w.widgetId === 'MKT-ATTRIBUTION');
    assert.ok(attr);
    assert.equal(attr!.metrics[0]?.value, '50000.0000');
  });

  it('AT-04 budget use 350000/550000 = 63.64%', () => {
    assert.equal(budgetUsePercent(350_000, 550_000), 63.64);
  });

  it('AT-05 collection does not increase revenue', () => {
    const r = assertNoDoubleRevenue({ postedRevenue: 650_000, collectionAmount: 400_000 });
    assert.equal(r.revenue, 650_000);
    assert.equal(r.cash, 400_000);
  });

  it('AT-06 incremental RESULT sums without double count', () => {
    const events = [
      posted('a', 'RESULT', {
        quantity: '170',
        unit: 'leads',
        marketing: { ...blank, reportingMode: 'INCREMENTAL', metricCode: 'LEADS' },
      }),
      posted('b', 'RESULT', {
        quantity: '30',
        unit: 'leads',
        occurredAt: '2026-11-12T10:00:00.000Z',
        marketing: { ...blank, reportingMode: 'INCREMENTAL', metricCode: 'LEADS' },
      }),
    ];
    const measured = marketingProgress(events, 'LEADS');
    assert.equal(measured.progress, 200);
    assert.notEqual(measured.coverage, 'N/A');
  });

  it('AT-07 cumulative RESULT contributes only the increase', () => {
    const events = [
      posted('a', 'RESULT', {
        quantity: '100',
        unit: 'leads',
        marketing: { ...blank, reportingMode: 'CUMULATIVE', metricCode: 'LEADS' },
      }),
      posted('b', 'RESULT', {
        quantity: '150',
        unit: 'leads',
        occurredAt: '2026-11-12T10:00:00.000Z',
        marketing: { ...blank, reportingMode: 'CUMULATIVE', metricCode: 'LEADS' },
      }),
    ];
    assert.equal(seriesValue(events), 150);
    assert.equal(marketingProgress(events, 'LEADS').progress, 150);
  });

  it('AT-08 mixed units → N/A coverage not fabricated zero as COMPLETE', () => {
    const events = [
      posted('a', 'RESULT', {
        quantity: '10',
        unit: 'leads',
        marketing: { ...blank, reportingMode: 'INCREMENTAL', metricCode: 'LEADS' },
      }),
      posted('b', 'RESULT', {
        quantity: '5',
        unit: 'orders',
        occurredAt: '2026-11-12T10:00:00.000Z',
        marketing: { ...blank, reportingMode: 'INCREMENTAL', metricCode: 'LEADS' },
      }),
    ];
    assert.equal(marketingProgress(events, 'LEADS').coverage, 'N/A');
  });

  it('AT-09 effective-dated budget revision applies', () => {
    const asOf = new Date('2026-11-24T00:00:00.000Z');
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      asOf,
      events: [
        posted('rev', 'REVISION', {
          amount: '550000',
          occurredAt: '2026-11-23T00:00:00.000Z',
          marketing: { ...blank, revisionKind: 'BUDGET', effectiveFrom: '2026-11-23' },
        }),
        posted('spend', 'SPEND', {
          amount: '350000',
          paymentRelevance: 'PAYABLE',
          paymentStatus: 'PENDING',
          occurredAt: '2026-11-20T00:00:00.000Z',
        }),
      ],
    });
    assert.equal(view.budget?.amount, '550000.0000');
    assert.equal(view.budget?.spent, '350000.0000');
  });

  it('AT-10 effective-dated target revision applies', () => {
    const asOf = new Date('2026-11-24T00:00:00.000Z');
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      asOf,
      events: [
        posted('rev', 'REVISION', {
          amount: '400',
          occurredAt: '2026-11-23T00:00:00.000Z',
          marketing: { ...blank, revisionKind: 'TARGET', effectiveFrom: '2026-11-23' },
        }),
      ],
    });
    assert.equal(view.target?.value, '400.0000');
  });

  it('AT-11 TEAM_MEMBER finance redaction on widgets', () => {
    const events = [
      posted('inv', 'INVOICE', { amount: '100000', paymentRelevance: 'RECEIVABLE', paymentStatus: 'PENDING' }),
    ];
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'TEAM_MEMBER',
      events,
    });
    assert.equal(view.finance, null);
    const bundle = projectWidgetsFromProjection({ projection: view, events });
    assert.equal(bundle.widgets.find((w) => w.widgetId === 'P02')?.coverage, 'UNAVAILABLE');
  });

  it('AT-12 Own write rejects invoice', () => {
    const checked = validateMarketingWrite(
      {
        subtype: 'OWN_BUSINESS_CAMPAIGN',
        eventType: 'INVOICE',
        amount: '100',
        quantity: null,
        unit: null,
        parentEventId: null,
        metricCode: null,
        reportingMode: null,
        revisionKind: null,
        activityStatus: null,
        attributedSales: null,
        counterpartyName: 'Client',
        channelName: 'Search Ads',
      },
      []
    );
    assert.equal(checked.ok, false);
  });

  it('AT-13 overdue payable surfaces ATT-04', () => {
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN', { monthlyTarget: '' }),
      role: 'OWNER_ADMIN',
      asOf: new Date('2026-11-24T00:00:00.000Z'),
      events: [
        posted('spend', 'SPEND', {
          amount: '1000',
          paymentRelevance: 'PAYABLE',
          paymentStatus: 'PENDING',
          dueAt: '2026-11-01',
          counterpartyName: 'Press',
        }),
      ],
    });
    assert.equal(view.attention.some((item) => item.kind === 'ATT-04'), true);
  });

  it('AT-14 missing budget denominator is unavailable', () => {
    assert.equal(budgetUsePercent(100, 0), null);
  });

  it('AT-15…AT-19 Pulse P01–P05 present for Client and Own', () => {
    for (const subtype of ['CLIENT_CAMPAIGN', 'OWN_BUSINESS_CAMPAIGN'] as const) {
      const ids = new Set(coverageMatrix('MARKETING_CAMPAIGNS', subtype).map((w) => w.widgetId));
      for (const id of ['P01', 'P02', 'P03', 'P04', 'P05']) assert.ok(ids.has(id), `${subtype} ${id}`);
    }
  });

  it('AT-20 Moments M01–M04 present', () => {
    const ids = new Set(coverageMatrix('MARKETING_CAMPAIGNS', 'CLIENT_CAMPAIGN').map((w) => w.widgetId));
    for (const id of ['M01', 'M02', 'M03', 'M04']) assert.ok(ids.has(id));
  });

  it('AT-21 Life L01–L04 present', () => {
    const ids = new Set(coverageMatrix('MARKETING_CAMPAIGNS', 'CLIENT_CAMPAIGN').map((w) => w.widgetId));
    for (const id of ['L01', 'L02', 'L03', 'L04']) assert.ok(ids.has(id));
  });

  it('AT-22 Memory ME01–ME04 present', () => {
    const ids = new Set(coverageMatrix('MARKETING_CAMPAIGNS', 'CLIENT_CAMPAIGN').map((w) => w.widgetId));
    for (const id of ['ME01', 'ME02', 'ME03', 'ME04']) assert.ok(ids.has(id));
  });

  it('AT-23 seventeen-widget Marketing contract', () => {
    assert.equal(MARKETING_WIDGET_IDS.length, 17);
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events: [],
    });
    const bundle = projectWidgetsFromProjection({ projection: view, events: [] });
    assert.equal(bundle.marketingContract?.count, 17);
    for (const id of MARKETING_WIDGET_IDS) {
      assert.ok(bundle.widgets.some((w) => w.widgetId === id), `missing ${id}`);
    }
  });

  it('AT-24 SUPERSEDED invoice excluded from P02 sales', () => {
    const events = [
      posted('inv1', 'INVOICE', { amount: '400000', paymentRelevance: 'RECEIVABLE', paymentStatus: 'PENDING' }),
      posted('inv2', 'INVOICE', {
        amount: '100000',
        paymentRelevance: 'RECEIVABLE',
        paymentStatus: 'PENDING',
        ledgerStatus: 'SUPERSEDED',
      }),
    ];
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events,
    });
    assert.equal(view.finance?.sales, '400000.0000');
    const bundle = projectWidgetsFromProjection({ projection: view, events });
    const p02 = bundle.widgets.find((w) => w.widgetId === 'P02')!;
    assert.ok(p02.sourceEventIds.includes('inv1'));
    assert.ok(!p02.sourceEventIds.includes('inv2'));
  });

  it('clientCampaignPostActivatePulseSeed', () => {
    const asOf = new Date('2026-11-15T00:00:00.000Z');
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN', { identityName: 'Brightline', reportingCadence: 'WEEKLY' }),
      role: 'OWNER_ADMIN',
      events: [],
      asOf,
    });
    assert.equal(view.budget?.configured, true);
    assert.equal(view.target?.configured, true);
    assert.equal(view.title, 'Brightline');
    assert.equal(view.partyName, 'Northstar');
    assert.deepEqual(view.life?.channels, ['Search Ads']);
    const targetBudget = (view.pulseMetrics ?? []).find((group) => group.code === 'TARGET_BUDGET');
    assert.ok(targetBudget);
    assert.match(String(targetBudget?.metrics.find((tile) => tile.key === 'budget')?.value ?? ''), /5,?00,?000|500000/);
    assert.match(String(targetBudget?.metrics.find((tile) => tile.key === 'target')?.value ?? ''), /^300/);
    const progress = String(targetBudget?.metrics.find((tile) => tile.key === 'progress')?.value ?? '');
    assert.match(progress, /^0(\s*(LEADS|INR))?$/);
    const activity = (view.pulseMetrics ?? []).find((group) => group.code === 'ACTIVITY');
    assert.equal(activity?.metrics.find((tile) => tile.key === 'records')?.value, '0');
    const codes = (view.quickAdds ?? []).map((row) => row.code);
    assert.equal(codes.length, 10);
    for (const required of ['INVOICE', 'COLLECTION', 'RESULT', 'SPEND']) {
      assert.ok(codes.includes(required), `missing quick add ${required}`);
    }
    const bundle = projectWidgetsFromProjection({ projection: view, events: [] });
    assert.equal(bundle.marketingContract?.count, 17);
    for (const id of MARKETING_WIDGET_IDS) {
      assert.ok(bundle.widgets.some((w) => w.widgetId === id), `missing widget ${id}`);
    }
    const results = bundle.widgets.find((w) => w.widgetId === 'MKT-RESULTS')!;
    assert.notEqual(results.coverage, 'UNAVAILABLE');
    assert.equal(results.metrics[0]?.coverage, 'ZERO');
    assert.equal(results.metrics[0]?.value, 0);
  });

  it('AT-25 incomplete historical coverage → UNAVAILABLE not zero', () => {
    const events = [
      posted('inv', 'INVOICE', { amount: '100000', paymentRelevance: 'RECEIVABLE', paymentStatus: 'PENDING' }),
    ];
    const view = projectOperatingMoment({
      familyCode: 'MARKETING_CAMPAIGNS',
      prefs: prefs('CLIENT_CAMPAIGN'),
      role: 'OWNER_ADMIN',
      events,
    });
    const bundle = projectWidgetsFromProjection({
      projection: view,
      events,
      postingComplete: false,
      residualIncomplete: true,
    });
    const sales = bundle.widgets.find((w) => w.widgetId === 'P02')!.metrics.find((m) => m.key === 'sales');
    assert.equal(sales?.value, null);
    assert.equal(sales?.coverage, 'UNAVAILABLE');
  });
});

describe('Marketing client masters payload + Rate Card (no migration)', () => {
  it('PARTY / SERVICE / CHANNEL keep only the approved payload keys', () => {
    assert.deepEqual(Object.keys(MARKETING_MASTER_PAYLOAD_KEYS).sort(), ['CHANNEL', 'PARTY', 'PRICE_LIST', 'SERVICE']);
    const party = pickMarketingMasterPayload('PARTY', {
      contactName: 'Riya',
      email: 'riya@northstar.in',
      paymentTerms: 'NET_30',
      gstRegistration: 'REGISTERED',
      poNumber: 'PO-77',
      secret: 'drop me',
    });
    assert.deepEqual(party, {
      contactName: 'Riya',
      email: 'riya@northstar.in',
      paymentTerms: 'NET_30',
      gstRegistration: 'REGISTERED',
      poNumber: 'PO-77',
    });
    const parsed = createOperatingMasterSchema.parse({ kind: 'PARTY', name: 'Northstar', payload: party });
    assert.deepEqual(parsed.payload, party);
    assert.deepEqual(pickMarketingMasterPayload('SERVICE', { serviceCategory: 'SEO', sacCode: '998365', x: 1 }), {
      serviceCategory: 'SEO',
      sacCode: '998365',
    });
    const channel = pickMarketingMasterPayload('CHANNEL', { platform: 'Google', primaryMetric: 'LEADS', defaultUnit: 'count' });
    assert.equal(createOperatingMasterSchema.parse({ kind: 'CHANNEL', name: 'Search Ads', payload: channel }).kind, 'CHANNEL');
  });

  it('Rate Card round-trips through operating_price_list + payload', () => {
    const card: MarketingRateCard = {
      name: 'Northstar SEO retainer',
      clientMasterId: '11111111-1111-4111-8111-111111111111',
      serviceMasterId: '22222222-2222-4222-8222-222222222222',
      rateUnit: 'RETAINER',
      rate: '85000',
      minimumFee: '25000',
      retainerMonthly: '85000',
      currency: 'INR',
      billingCycle: 'MONTHLY',
      gstRate: '18',
      validFrom: '2026-11-01',
      validTo: null,
    };
    const body = createPriceListSchema.parse(rateCardToPriceList(card, null));
    assert.equal(body.priceUnit, 'RETAINER');
    assert.equal(body.payload?.rateCard, true);
    const back = priceListToRateCard({
      name: body.name,
      priceUnit: body.priceUnit,
      gstRate: body.gstRate,
      validFrom: body.validFrom,
      validTo: body.validTo,
      payload: body.payload,
    });
    assert.deepEqual(back, card);
    assert.equal(priceListToRateCard({ name: 'Dealer list', validFrom: '2026-11-01', payload: { schemeEnabled: true } }), null);
  });
});
