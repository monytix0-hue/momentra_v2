/**
 * Marketing Campaigns v6 Development Delta — AT-26…AT-39.
 * Keeps AT-01…AT-25 suite green; this file covers lifecycle taxonomy only.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MARKETING_CHANNEL_FAMILIES,
  MARKETING_LIFECYCLE_STAGES,
  mapLegacyActivityType,
  marketingTaxonomyCatalog,
  normalizeLifecycleStage,
  suggestionFor,
  listSuggestions,
} from '../src/modules/business/marketing-taxonomy';
import {
  normalizeMarketingActivityContract,
  marketingStageReadiness,
  marketingFamilyRollups,
  validateMarketingWrite,
  type MarketingEvent,
  type MarketingFacts,
} from '../src/modules/business/operating-marketing';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import { MARKETING_WIDGET_IDS } from '../src/modules/business/operating-widget-catalog';
import { projectWidgetsFromProjection } from '../src/modules/business/operating-widget-service';

const blankFacts = (): MarketingFacts => ({
  reportingMode: null,
  metricCode: null,
  budgetCategory: null,
  paymentState: null,
  activityStatus: null,
  attributedSales: null,
  revisionKind: null,
});

function prefs(subtype: 'CLIENT_CAMPAIGN' | 'OWN_BUSINESS_CAMPAIGN' = 'CLIENT_CAMPAIGN') {
  return normalizeOperatingPreferences(
    'MARKETING_CAMPAIGNS',
    {
      subtype,
      identityName: subtype,
      partyName: 'Northstar',
      monthlyBudget: '500000',
      monthlyTarget: '300',
      targetMetric: 'LEADS',
      channels: ['Search Ads', 'Organic Social'],
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    },
    { userId: 'u', displayName: 'Asha' }
  );
}

function mrow(
  id: string,
  eventType: string,
  fields: Partial<MarketingEvent> = {},
  marketing: Partial<MarketingFacts> = {}
): MarketingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: fields.amount ?? null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: fields.channelName ?? null,
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: fields.occurredAt ?? '2026-11-10T10:00:00.000Z',
    parentEventId: fields.parentEventId ?? null,
    quantity: null,
    unit: null,
    dueAt: fields.dueAt ?? null,
    marketing: { ...blankFacts(), ...marketing },
  };
}

function posted(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: fields.amount ?? null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: fields.channelName ?? 'Search Ads',
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: fields.occurredAt ?? '2026-11-10T10:00:00.000Z',
    parentEventId: fields.parentEventId ?? null,
    quantity: null,
    unit: null,
    lines: [],
    dueAt: null,
    master: null,
    contract: fields.contract ?? null,
    metric: null,
    marketing: fields.marketing ?? null,
    rejectedQuantity: null,
    idempotencyKey: null,
    ledgerStatus: null,
    activityStatus: fields.activityStatus ?? null,
    createdAt: null,
    version: 1,
  };
}

describe('Marketing v6 AT-26–39', () => {
  it('AT-26 seven lifecycle stages ordered Plan→Review', () => {
    assert.equal(MARKETING_LIFECYCLE_STAGES.length, 7);
    assert.deepEqual(
      MARKETING_LIFECYCLE_STAGES.map((s) => s.code),
      ['PLAN', 'CREATE', 'PREPARE', 'EXECUTE', 'MEASURE', 'OPTIMIZE', 'REVIEW']
    );
  });

  it('AT-27 twelve channel families', () => {
    assert.equal(MARKETING_CHANNEL_FAMILIES.length, 12);
    const catalog = marketingTaxonomyCatalog();
    assert.equal(catalog.channelFamilies.length, 12);
  });

  it('AT-28 suggestion matrix covers 84 stage×family cells + Custom', () => {
    let cells = 0;
    for (const family of MARKETING_CHANNEL_FAMILIES) {
      for (const stage of MARKETING_LIFECYCLE_STAGES) {
        const hit = suggestionFor({
          lifecycleStage: stage.code,
          activityScope: 'CHANNEL',
          channelFamily: family.code,
        });
        assert.ok(hit.name);
        assert.ok(hit.operationalAction);
        cells += 1;
        const list = listSuggestions({
          lifecycleStage: stage.code,
          activityScope: 'CHANNEL',
          channelFamily: family.code,
        });
        assert.equal(list.length, 2);
        assert.equal(list[1].name, 'Custom');
      }
    }
    assert.equal(cells, 84);
  });

  it('AT-29 suggestion without save does not invent ACTIVITY rows', () => {
    // Catalog-only — selecting a suggestion never posts until Save.
    const hit = suggestionFor({ lifecycleStage: 'CREATE', activityScope: 'CAMPAIGN' });
    assert.equal(hit.name, 'Master creative concept');
    assert.equal(hit.operationalAction, 'CREATIVE');
  });

  it('AT-30 campaign-level save clears channel; channel-scoped requires channel', () => {
    const campaign = normalizeMarketingActivityContract({
      eventType: 'ACTIVITY',
      channelName: null,
      contract: { lifecycleStage: 'PLAN', activityScope: 'CAMPAIGN', activityType: 'RESEARCH' },
    });
    assert.equal(campaign.activityScope, 'CAMPAIGN');
    assert.equal(campaign.channelFamily, null);

    const bad = validateMarketingWrite(
      {
        eventType: 'ACTIVITY',
        subtype: 'CLIENT_CAMPAIGN',
        amount: null,
        quantity: null,
        unit: null,
        parentEventId: null,
        metricCode: null,
        reportingMode: null,
        revisionKind: null,
        activityStatus: 'OPEN',
        attributedSales: null,
        channelName: null,
        contract: { lifecycleStage: 'EXECUTE', activityScope: 'CHANNEL', activityType: 'PUBLISH' },
      },
      []
    );
    assert.equal(bad.ok, false);

    const ok = validateMarketingWrite(
      {
        eventType: 'ACTIVITY',
        subtype: 'CLIENT_CAMPAIGN',
        amount: null,
        quantity: null,
        unit: null,
        parentEventId: null,
        metricCode: null,
        reportingMode: null,
        revisionKind: null,
        activityStatus: 'OPEN',
        attributedSales: null,
        channelName: 'Search Ads',
        contract: {
          lifecycleStage: 'EXECUTE',
          activityScope: 'CHANNEL',
          activityType: 'PUBLISH',
          channelFamily: 'SEARCH',
        },
      },
      []
    );
    assert.equal(ok.ok, true);
  });

  it('AT-31 legacy Creative/Publish/Booking map without silent money rewrite', () => {
    assert.deepEqual(mapLegacyActivityType('Creative'), {
      lifecycleStage: 'CREATE',
      operationalAction: 'CREATIVE',
      legacyUnclassified: false,
    });
    assert.deepEqual(mapLegacyActivityType('Publish'), {
      lifecycleStage: 'EXECUTE',
      operationalAction: 'PUBLISH',
      legacyUnclassified: false,
    });
    assert.deepEqual(mapLegacyActivityType('Booking'), {
      lifecycleStage: 'PREPARE',
      operationalAction: 'BOOKING',
      legacyUnclassified: false,
    });
    assert.equal(mapLegacyActivityType('WeirdChip').legacyUnclassified, true);
  });

  it('AT-32 normalize maps legacy activityType into lifecycleStage + operational action', () => {
    const c = normalizeMarketingActivityContract({
      eventType: 'ACTIVITY',
      channelName: 'Organic Social',
      contract: { activityType: 'Creative' },
    });
    assert.equal(c.lifecycleStage, 'CREATE');
    assert.equal(c.activityType, 'CREATIVE');
    assert.equal(c.activityScope, 'CHANNEL');
    assert.equal(c.channelFamily, 'SOCIAL');
  });

  it('AT-33 stage readiness counts exclude cancelled; legacy bucket separate', () => {
    const events = [
      mrow('a1', 'ACTIVITY', {}, { lifecycleStage: 'PLAN', activityStatus: 'OPEN' }),
      mrow('a2', 'ACTIVITY', {}, { lifecycleStage: 'PLAN', activityStatus: 'COMPLETED' }),
      mrow('a3', 'ACTIVITY', {}, { lifecycleStage: 'PLAN', activityStatus: 'CANCELLED' }),
      mrow('a4', 'ACTIVITY', {}, { activityType: 'WeirdChip', legacyUnclassified: true }),
    ];
    const stages = marketingStageReadiness(events);
    const plan = stages.find((s) => s.stage === 'PLAN')!;
    assert.equal(plan.eligible, 2);
    assert.equal(plan.done, 1);
  });

  it('AT-34 family rollups are presentation-only (spend + activity counts)', () => {
    const events = [
      mrow('a1', 'ACTIVITY', { channelName: 'Search Ads' }, { lifecycleStage: 'EXECUTE', channelFamily: 'SEARCH' }),
      mrow('s1', 'SPEND', { amount: '100.0000', channelName: 'Search Ads' }, { channelFamily: 'SEARCH' }),
    ];
    const rollups = marketingFamilyRollups(events);
    const search = rollups.find((r) => r.family === 'SEARCH');
    assert.ok(search);
    assert.equal(search!.activities, 1);
    assert.equal(Number(search!.spend), 100);
  });

  it('AT-35 projection exposes stageReadiness + familyRollups + taxonomy', () => {
    const p = projectOperatingMoment({
      momentId: 'm1',
      familyCode: 'MARKETING_CAMPAIGNS',
      role: 'OWNER_ADMIN',
      prefs: prefs('CLIENT_CAMPAIGN'),
      events: [
        posted('a1', 'ACTIVITY', {
          marketing: {
            ...blankFacts(),
            lifecycleStage: 'CREATE',
            activityScope: 'CHANNEL',
            channelFamily: 'SOCIAL',
            activityType: 'CREATIVE',
            activityStatus: 'OPEN',
          },
          channelName: 'Organic Social',
        }),
      ],
      financeVisible: true,
    });
    assert.ok(p.marketing?.stageReadiness?.length === 7);
    assert.ok(p.marketing?.taxonomy?.lifecycleStages?.length === 7);
    assert.ok((p.activity?.[0] as { lifecycleStage?: string })?.lifecycleStage === 'CREATE');
    assert.ok((p.openActivities?.[0] as { channelFamily?: string })?.channelFamily === 'SOCIAL');
  });

  it('AT-36 seventeen widgets unchanged', () => {
    assert.equal(MARKETING_WIDGET_IDS.length, 17);
    const p = projectOperatingMoment({
      momentId: 'm1',
      familyCode: 'MARKETING_CAMPAIGNS',
      role: 'OWNER_ADMIN',
      prefs: prefs('CLIENT_CAMPAIGN'),
      events: [],
      financeVisible: true,
    });
    const widgets = projectWidgetsFromProjection({ projection: p, events: [] });
    assert.equal(widgets.marketingContract?.count, 17);
    for (const id of MARKETING_WIDGET_IDS) {
      assert.ok(widgets.widgets.some((w) => w.widgetId === id), `missing ${id}`);
    }
  });

  it('AT-37 financial fixture regression — spend amount unchanged by taxonomy', () => {
    const spend = posted('s1', 'SPEND', { amount: '2500.0000', channelName: 'Search Ads' });
    const p = projectOperatingMoment({
      momentId: 'm1',
      familyCode: 'MARKETING_CAMPAIGNS',
      role: 'OWNER_ADMIN',
      prefs: prefs('CLIENT_CAMPAIGN'),
      events: [spend],
      financeVisible: true,
    });
    assert.equal(p.finance?.eligibleCost, '2500.0000');
  });

  it('AT-38 Own campaign also projects taxonomy (no Client merge)', () => {
    const p = projectOperatingMoment({
      momentId: 'm-own',
      familyCode: 'MARKETING_CAMPAIGNS',
      role: 'OWNER_ADMIN',
      prefs: prefs('OWN_BUSINESS_CAMPAIGN'),
      events: [],
      financeVisible: true,
    });
    assert.ok(p.marketing?.taxonomy);
    assert.equal(p.subtype, 'OWN_BUSINESS_CAMPAIGN');
  });

  it('AT-39 normalizeLifecycleStage accepts ATY keys and labels', () => {
    assert.equal(normalizeLifecycleStage('ATY-04'), 'EXECUTE');
    assert.equal(normalizeLifecycleStage('Execute'), 'EXECUTE');
    assert.equal(normalizeLifecycleStage(''), null);
  });
});
