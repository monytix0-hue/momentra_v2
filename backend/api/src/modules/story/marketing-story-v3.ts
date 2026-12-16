/**
 * Marketing · Own Business Campaign Story v3 — P1–P8 pages for `OWN_BUSINESS_CAMPAIGN` only
 * (Figma MKTO-STORY `5:42486`–`5:43034`, Harbor & Loom).
 *
 * Spend-led and strictly per Moment + period: the caller passes this Moment's events only.
 * Own campaigns never earn revenue here — spend is investment, payments settle payables,
 * and attributed orders / sales are observational (v5.1 AT-10). The words "revenue" and
 * "net sales" never appear in this story. Client campaigns keep `composeTradingStoryPages`
 * with "Invoiced fees" (untouched).
 */

import type { OperatingEventRow } from '../business/operating-catalog';
import {
  activityClosed,
  attributedSalesTotal,
  marketingProgress,
  parseMarketingFacts,
  rollMarketingLedger,
} from '../business/operating-marketing';
import { MARKETING_STORY_CHAPTERS, getStoryComposer } from './profiles';
import type { StorySnapshot } from './snapshot';
import type { StoryPageViewModel, StoryRingChart } from './trading-story-v3';

export const MARKETING_OWN_STORY_SUBTYPE = 'OWN_BUSINESS_CAMPAIGN';

/** Figma MKTO-STORY chapter titles (P1–P8). */
export const MARKETING_OWN_STORY_TITLES: Record<StoryPageViewModel['pageId'], string> = {
  P1: 'The Business Moment',
  P2: 'A Business in Motion',
  P3: 'What the Business Earned',
  P4: 'Money Moving',
  P5: 'The Work Behind It',
  P6: 'The People Behind It',
  P7: 'What Carries Forward',
  P8: 'The Story So Far',
};

/** Copy guard: Own story text must never claim revenue or net sales. */
export const MARKETING_OWN_FORBIDDEN_WORDS = [/\brevenue\b/i, /\bnet sales\b/i];

export function isMarketingOwnStorySubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === MARKETING_OWN_STORY_SUBTYPE;
}

export interface MarketingOwnStoryArgs {
  /** This Moment's events (all of them up to the cutoff — the composer applies the period). */
  events: OperatingEventRow[];
  businessName: string;
  periodLabel: string;
  /** Inclusive period `YYYY-MM-DD`. */
  start: string;
  end: string;
  currency: string;
  includeGst: boolean;
  /** Setup budget seed (`prefs.monthlyBudget`); revisions in force by `end` override it. */
  budgetSeed?: number | null;
}

export interface MarketingOwnStoryFacts {
  invested: number;
  vendorBills: number;
  assets: number;
  assetsDone: number;
  assetsOpen: number;
  enquiries: number | null;
  attributedOrders: number | null;
  attributedSales: number | null;
  budget: number | null;
  budgetUsedPct: number | null;
  budgetVersion: number;
  paid: number;
  openAp: number;
  overdueAp: number;
  undatedAp: number;
  notYetDueAp: number;
  approvalsDecided: number;
  approvalsPending: number;
  revisions: number;
  openIssues: number;
  channels: Array<{ name: string; spend: number }>;
  vendors: Array<{ name: string; spend: number; paid: number; due: number }>;
  gstInput: number | null;
  events: number;
}

function n(value: string | number | null | undefined): number {
  const v = Number(value ?? 0);
  return Number.isFinite(v) ? v : 0;
}

function day(value: string | null | undefined): string {
  return String(value ?? '').slice(0, 10);
}

function live(row: OperatingEventRow): boolean {
  return (
    row.approvalStatus !== 'PENDING' &&
    row.approvalStatus !== 'REJECTED' &&
    row.paymentStatus !== 'CANCELLED' &&
    row.ledgerStatus !== 'SUPERSEDED'
  );
}

function isSpend(row: OperatingEventRow): boolean {
  return (row.eventType === 'SPEND' || row.eventType === 'VENDOR_COST') && row.marketing?.costBasis !== 'REIMBURSABLE';
}

/** ₹ with Indian grouping; null → "Not recorded" (never a fabricated zero). */
export function fmtOwnMoney(value: number | null, currency = 'INR', missing = 'Not recorded'): string {
  if (value == null) return missing;
  const text = Number(value.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return currency === 'INR' ? `₹${text}` : `${currency} ${text}`;
}

function count(value: number | null, missing = 'Not recorded'): string {
  return value == null ? missing : String(value);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Pure fact pass for the Own story — exported so tests pin every number. */
export function marketingOwnStoryFacts(args: MarketingOwnStoryArgs): MarketingOwnStoryFacts {
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const upToCutoff = args.events.filter((row) => day(row.occurredAt) <= end);
  const inPeriod = upToCutoff.filter((row) => day(row.occurredAt) >= start);
  const effective = inPeriod.filter(live);

  const spendRows = effective.filter(isSpend);
  const invested = spendRows.reduce((total, row) => total + n(row.amount), 0);
  const paid = effective
    .filter((row) => row.eventType === 'PAYMENT')
    .reduce((total, row) => total + n(row.amount), 0);

  const activities = effective.filter((row) => row.eventType === 'ACTIVITY');
  const statusOf = (row: OperatingEventRow): string | null => {
    const updates = upToCutoff
      .filter((u) => live(u) && u.eventType === 'PROGRESS' && u.parentEventId === row.operatingEventId && u.marketing?.activityStatus)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    return updates.length ? updates[updates.length - 1]!.marketing!.activityStatus : row.marketing?.activityStatus ?? null;
  };
  const assetsDone = activities.filter((row) => {
    const status = statusOf(row);
    return status === 'DONE' || status === 'COMPLETED';
  }).length;
  const assetsOpen = activities.filter((row) => !activityClosed(statusOf(row))).length;

  const leads = marketingProgress(effective, 'LEADS');
  const enquiriesRaw = marketingProgress(effective, 'ENQUIRIES');
  const enquiries =
    leads.coverage === 'N/A' && enquiriesRaw.coverage === 'N/A'
      ? null
      : (leads.coverage === 'N/A' ? 0 : leads.progress) + (enquiriesRaw.coverage === 'N/A' ? 0 : enquiriesRaw.progress);
  const orders = marketingProgress(effective, 'ORDERS');
  const attributedOrders = orders.coverage === 'N/A' ? null : orders.progress;
  const attributedSales = attributedSalesTotal(effective);

  // Budget in force at the cutoff (versioned revisions; historical as-of honoured — AT-12).
  const ledger = rollMarketingLedger(upToCutoff, { budget: n(args.budgetSeed), target: 0 }, end);
  const budget = ledger.budgetConfigured && ledger.budget > 0 ? ledger.budget : null;
  const budgetVersion =
    1 +
    upToCutoff.filter(
      (row) =>
        live(row) &&
        row.eventType === 'REVISION' &&
        (row.marketing?.revisionKind ?? 'BUDGET') === 'BUDGET' &&
        n(row.amount) > 0 &&
        (row.marketing?.effectiveFrom || day(row.occurredAt)) <= end
    ).length;
  const budgetUsedPct = budget == null ? null : round1((invested / budget) * 100);

  // Open AP as of cutoff: every live spend up to the cutoff minus its linked payments.
  let openAp = 0;
  let overdueAp = 0;
  let undatedAp = 0;
  let notYetDueAp = 0;
  const vendorMap = new Map<string, { spend: number; paid: number; due: number }>();
  for (const row of upToCutoff.filter((r) => live(r) && isSpend(r))) {
    const settled = row.paymentStatus === 'PAID' || row.paymentStatus === 'SETTLED'
      ? n(row.amount)
      : upToCutoff
          .filter((child) => live(child) && child.eventType === 'PAYMENT' && child.parentEventId === row.operatingEventId)
          .reduce((total, child) => total + n(child.amount), 0);
    const remaining = Math.max(0, n(row.amount) - settled);
    const name = row.counterpartyName?.trim() || 'Unnamed vendor';
    const vendor = vendorMap.get(name) ?? { spend: 0, paid: 0, due: 0 };
    if (day(row.occurredAt) >= start) vendor.spend += n(row.amount);
    vendor.paid += Math.min(n(row.amount), settled);
    vendor.due += remaining;
    vendorMap.set(name, vendor);
    if (!(remaining > 0)) continue;
    openAp += remaining;
    const due = day(row.dueAt);
    if (!due) undatedAp += remaining;
    else if (due < end) overdueAp += remaining;
    else notYetDueAp += remaining;
  }

  const channelMap = new Map<string, number>();
  for (const row of spendRows) {
    const name = row.channelName?.trim() || 'Unallocated';
    channelMap.set(name, (channelMap.get(name) ?? 0) + n(row.amount));
  }
  const channels = [...channelMap.entries()]
    .map(([name, spend]) => ({ name, spend }))
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
  const vendors = [...vendorMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .filter((v) => v.spend > 0 || v.due > 0)
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));

  const approvals = inPeriod.filter((row) => row.eventType === 'APPROVAL');
  const approvalsPending = approvals.filter((row) => row.approvalStatus === 'PENDING').length;
  const approvalsDecided = approvals.length - approvalsPending;
  const revisions = effective.filter((row) => row.eventType === 'REVISION').length;
  const openIssues = effective.filter((row) => {
    if (row.eventType !== 'UPDATE' && row.eventType !== 'ISSUE') return false;
    const kind = String(row.marketing?.updateType ?? (row.eventType === 'ISSUE' ? 'ISSUE' : '')).toUpperCase();
    return kind === 'ISSUE' || kind === 'RISK';
  }).length;

  const taxRows = spendRows.filter((row) => row.contract?.taxAmount != null && row.contract.taxAmount !== '');
  const gstInput = taxRows.length === 0 ? null : taxRows.reduce((total, row) => total + n(row.contract?.taxAmount), 0);

  return {
    invested,
    vendorBills: spendRows.length,
    assets: activities.length,
    assetsDone,
    assetsOpen,
    enquiries,
    attributedOrders,
    attributedSales,
    budget,
    budgetUsedPct,
    budgetVersion,
    paid,
    openAp,
    overdueAp,
    undatedAp,
    notYetDueAp,
    approvalsDecided,
    approvalsPending,
    revisions,
    openIssues,
    channels,
    vendors,
    gstInput,
    events: effective.length,
  };
}

function page(
  pageId: StoryPageViewModel['pageId'],
  hero: StoryPageViewModel['hero'],
  cards: StoryPageViewModel['cards'],
  narrative: string[],
  sourceRefs: string[],
  state: StoryPageViewModel['state'],
  chart: StoryRingChart | null = null
): StoryPageViewModel {
  return { pageId, title: MARKETING_OWN_STORY_TITLES[pageId], hero, cards, narrative, sourceRefs, state, chart };
}

/**
 * Own Business Campaign Story P1–P8 (spend-led). Every number is recorded activity for this
 * Moment and period; attributed outcomes are labelled observational.
 */
export function composeMarketingOwnStoryPages(args: MarketingOwnStoryArgs): StoryPageViewModel[] {
  const f = marketingOwnStoryFacts(args);
  const cur = args.currency;
  const money = (v: number | null, missing?: string) => fmtOwnMoney(v, cur, missing);
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const scoped = args.events.filter((row) => day(row.occurredAt) >= start && day(row.occurredAt) <= end && live(row));
  const ids = (types: string[]) => scoped.filter((row) => types.includes(row.eventType)).map((row) => row.operatingEventId);
  const nothing = f.events === 0;

  const ring: StoryRingChart = {
    kind: 'RING',
    value: f.budgetUsedPct,
    max: 100,
    unit: 'PERCENT',
    label: f.budgetUsedPct == null ? 'Budget not configured' : `${f.budgetUsedPct}%`,
    caption: f.budget == null ? 'Set a budget in Setup to see budget use' : `of ${money(f.budget)} budget used`,
  };

  const beats = [...scoped]
    .filter((row) => Boolean(row.title))
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .slice(0, 8)
    .map((row) => {
      const d = new Date(`${day(row.occurredAt)}T12:00:00Z`);
      const label = Number.isNaN(d.getTime())
        ? day(row.occurredAt).slice(5)
        : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
      return { label, value: row.title };
    });

  return [
    page(
      'P1',
      { metricId: null, value: nothing ? null : f.invested, label: 'Invested', unit: 'INR' },
      [
        { label: 'Vendor bills', value: String(f.vendorBills) },
        { label: 'Assets', value: String(f.assets) },
        { label: 'Enquiries', value: count(f.enquiries) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `Nothing was recorded for ${args.businessName}'s own campaign in this period.`
          : `${money(f.invested)} invested in ${args.businessName}'s own campaign — ${f.vendorBills} vendor bills and ${f.assets} assets made up ${args.periodLabel}.`,
      ],
      ids(['SPEND', 'VENDOR_COST', 'ACTIVITY']),
      nothing ? 'empty' : f.vendorBills === 0 ? 'partial' : 'ready'
    ),
    page(
      'P2',
      { metricId: null, value: f.events, label: 'Recorded events', unit: 'count' },
      beats.length > 0
        ? beats
        : [
            { label: 'Assets', value: String(f.assets) },
            { label: 'Vendor bills', value: String(f.vendorBills) },
          ],
      [
        'From idea to response — one own campaign’s journey, as recorded.',
        `${f.assets} deliverable activities and ${f.vendorBills} vendor bills tell this chapter in date order.`,
      ],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      f.events === 0 ? 'empty' : 'ready'
    ),
    page(
      'P3',
      { metricId: null, value: f.enquiries, label: 'Enquiries recorded', unit: 'count' },
      [
        { label: 'Attributed orders', value: count(f.attributedOrders) },
        { label: 'Attributed sales (observational)', value: money(f.attributedSales) },
        { label: 'Budget', value: f.budget == null ? 'Not configured' : `v${f.budgetVersion} · ${money(f.budget)}` },
        { label: 'Assets done', value: `${f.assetsDone} / ${f.assets}` },
      ],
      [
        f.enquiries == null
          ? 'No enquiries were measured in this period — not measured is not zero.'
          : `${f.enquiries} enquiries recorded from own campaigns${
              f.attributedOrders != null ? ` — ${f.attributedOrders} became orders` : ''
            }${f.attributedSales != null ? ` worth ${money(f.attributedSales)} (attributed only)` : ''}.`,
        'Spend is investment. Attributed orders and sales are observational and shown only where linked.',
      ],
      ids(['RESULT', 'PROGRESS', 'REVISION']),
      f.enquiries == null && f.attributedOrders == null && f.budgetUsedPct == null ? 'empty' : 'ready',
      ring
    ),
    page(
      'P4',
      { metricId: null, value: f.paid, label: 'Paid to vendors & media', unit: 'INR' },
      [
        { label: 'Still to pay', value: money(f.openAp, '₹0') },
        ...f.channels.slice(0, 3).map((c) => ({ label: c.name, value: money(c.spend) })),
        { label: 'Spend', value: money(f.invested) },
        ...(args.includeGst ? [{ label: 'GST input', value: money(f.gstInput) }] : []),
      ],
      [
        `${money(f.paid)} paid to vendors and media; ${money(f.openAp, '₹0')} still to pay.`,
        'Own-campaign spend is a cost of the business. There is no client billing; returns appear only where attributed.',
      ],
      ids(['SPEND', 'VENDOR_COST', 'PAYMENT']),
      f.invested === 0 && f.paid === 0 ? 'empty' : 'ready'
    ),
    page(
      'P5',
      { metricId: null, value: f.assets, label: 'Assets made', unit: 'count' },
      [
        { label: 'Done', value: String(f.assetsDone) },
        { label: 'Open', value: String(f.assetsOpen) },
        { label: 'Approvals decided', value: String(f.approvalsDecided) },
        { label: 'Approvals pending', value: String(f.approvalsPending) },
        { label: 'Revisions', value: String(f.revisions) },
        ...(f.channels[0] ? [{ label: 'Top channel', value: `${f.channels[0].name} · ${money(f.channels[0].spend)}` }] : []),
      ],
      [
        `${f.assets} assets across this own campaign — ${f.vendorBills} vendor bills.`,
        'Reach and ROAS are shown only where recorded — nothing estimated.',
      ],
      ids(['ACTIVITY', 'PROGRESS', 'APPROVAL', 'REVISION']),
      f.assets === 0 && f.approvalsDecided + f.approvalsPending === 0 && f.revisions === 0 ? 'empty' : 'ready'
    ),
    page(
      'P6',
      { metricId: null, value: f.vendors.length, label: 'Vendors & platforms', unit: 'count' },
      f.vendors.slice(0, 5).map((v) => ({
        label: v.name,
        value: v.due > 0 ? `${money(v.spend)} · due ${money(v.due)}` : `${money(v.spend)} · paid`,
      })),
      [
        f.vendors.length === 0
          ? 'No vendors or platforms were billed in this period.'
          : `${f.vendors.length} vendors and platforms worked on our own campaign in ${args.periodLabel}.`,
      ],
      ids(['SPEND', 'VENDOR_COST', 'PAYMENT']),
      f.vendors.length === 0 ? 'empty' : 'ready'
    ),
    page(
      'P7',
      { metricId: null, value: f.overdueAp, label: 'Overdue vendor bills', unit: 'INR' },
      [
        { label: 'Overdue', value: money(f.overdueAp, '₹0') },
        { label: 'Open · no due date', value: money(f.undatedAp, '₹0') },
        { label: 'Not yet due', value: money(f.notYetDueAp, '₹0') },
        { label: 'Assets in progress', value: String(f.assetsOpen) },
        { label: 'Open issues', value: String(f.openIssues) },
      ],
      [
        `${money(f.overdueAp, '₹0')} of vendor bills is overdue — due date passed. ${money(
          f.undatedAp,
          '₹0'
        )} more is open with no due date, so it is not called overdue.`,
      ],
      ids(['SPEND', 'VENDOR_COST', 'ACTIVITY', 'UPDATE']),
      f.openAp === 0 && f.assetsOpen === 0 && f.openIssues === 0 ? 'empty' : 'ready'
    ),
    page(
      'P8',
      { metricId: null, value: nothing ? null : f.invested, label: 'Invested', unit: 'INR' },
      [
        { label: 'Invested', value: money(f.invested) },
        { label: 'Enquiries', value: count(f.enquiries) },
        { label: 'Attributed orders', value: count(f.attributedOrders) },
        {
          label: 'Next period focus',
          value:
            f.overdueAp > 0
              ? 'Settle overdue vendor bills'
              : f.assetsOpen > 0
                ? `Finish ${f.assetsOpen} open assets`
                : 'Plan the next campaign',
        },
      ],
      [
        'We invested, we shipped, people responded. What we learned carries into the next period.',
      ],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      nothing ? 'empty' : 'ready'
    ),
  ];
}

/** Raw `business.operating_event` row shape the legacy snapshot path reads for Own. */
export interface MarketingOwnEventDbRow {
  operating_event_id: string;
  event_type: string;
  title: string;
  note: string | null;
  amount: string | null;
  currency_code: string | null;
  quantity: string | null;
  payment_status: string;
  approval_status: string;
  payment_relevance: string;
  submitted_by_user_id: string;
  decided_by_user_id: string | null;
  occurred_at: Date;
  parent_event_id: string | null;
  counterparty_name: string | null;
  channel_name: string | null;
  payload: Record<string, unknown> | null;
}

/** Maps this Moment's DB rows to story events (marketing facts parsed from payload). */
export function marketingOwnEventsFromRows(rows: MarketingOwnEventDbRow[], currency: string): OperatingEventRow[] {
  return rows.map((r) => {
    const payload = r.payload ?? {};
    const dueRaw = payload.dueAt ?? payload.promisedAt;
    return {
      operatingEventId: r.operating_event_id,
      eventType: r.event_type,
      title: r.title,
      note: r.note,
      amount: r.amount,
      quantity: r.quantity,
      paymentStatus: r.payment_status,
      approvalStatus: r.approval_status,
      paymentRelevance: r.payment_relevance,
      submittedByUserId: r.submitted_by_user_id,
      decidedByUserId: r.decided_by_user_id,
      occurredAt: r.occurred_at.toISOString(),
      parentEventId: r.parent_event_id,
      counterpartyName: r.counterparty_name,
      channelName: r.channel_name,
      currencyCode: r.currency_code ?? currency,
      dueAt: dueRaw == null ? null : String(dueRaw),
      contract: (payload.contract as OperatingEventRow['contract']) ?? null,
      ledgerStatus: payload.ledgerStatus === 'SUPERSEDED' ? 'SUPERSEDED' : null,
      marketing: parseMarketingFacts(payload, typeof payload.metric === 'string' ? payload.metric : null),
    };
  });
}

/**
 * Legacy Memory snapshot for an Own Business Campaign (replaces the empty marketing stub for
 * Own only). Same facts and P1–P8 narrative as Story v3, over the whole campaign to `end`.
 */
export function composeMarketingOwnSnapshot(input: {
  momentId: string;
  title: string;
  currency: string;
  events: OperatingEventRow[];
  start: string;
  end: string;
  budgetSeed?: number | null;
}): StorySnapshot {
  const args: MarketingOwnStoryArgs = {
    events: input.events,
    businessName: input.title,
    periodLabel: `${input.start} → ${input.end}`,
    start: input.start,
    end: input.end,
    currency: input.currency,
    includeGst: false,
    budgetSeed: input.budgetSeed ?? null,
  };
  const facts = marketingOwnStoryFacts(args);
  const pages = composeMarketingOwnStoryPages(args);
  const composer = getStoryComposer('MARKETING_CAMPAIGN');
  const metrics: Record<string, string | number> = {
    invested: facts.invested,
    vendorBills: facts.vendorBills,
    assets: facts.assets,
    paidToVendors: facts.paid,
    openPayable: facts.openAp,
    overduePayable: facts.overdueAp,
  };
  if (facts.enquiries != null) metrics.enquiries = facts.enquiries;
  if (facts.attributedOrders != null) metrics.attributedOrders = facts.attributedOrders;
  if (facts.attributedSales != null) metrics.attributedSalesObservational = facts.attributedSales;
  if (facts.budgetUsedPct != null) metrics.budgetUsedPct = facts.budgetUsedPct;
  return {
    identity: {
      momentId: input.momentId,
      title: input.title,
      momentTypeCode: MARKETING_OWN_STORY_SUBTYPE,
      groupFamily: null,
      familyProfile: 'MARKETING_CAMPAIGN',
      startAt: input.start,
      endAt: input.end,
      completedAt: null,
      currencyCode: input.currency,
    },
    people: [],
    metrics,
    timeline: [...input.events]
      .filter((row) => live(row) && day(row.occurredAt) >= input.start && day(row.occurredAt) <= input.end)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
      .slice(0, 40)
      .map((row) => ({ at: row.occurredAt, label: row.title, detail: row.eventType })),
    money: {
      contributed: 0,
      spent: facts.invested,
      remaining: facts.budget == null ? 0 : Math.max(0, facts.budget - facts.invested),
      unsettled: facts.openAp,
      target: facts.budget,
      categories: facts.channels.map((c) => ({ name: c.name, amount: c.spend })),
      contributors: [],
      payers: [],
      expenses: [],
    },
    places: [],
    decisions: [],
    memories: [],
    photos: [],
    narrative: { opening: input.title, insights: pages.flatMap((p) => p.narrative) },
    chapters: [...MARKETING_STORY_CHAPTERS],
    display: composer,
  };
}
