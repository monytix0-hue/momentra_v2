/**
 * Manufacturing Story v3 — two completely separate composers, one Moment + subtype each.
 *
 * Standard Production (`STANDARD_PRODUCTION`, mode `manufacturing_standard`, watermark `mfgs-v3:`):
 *   Forge & Form P1–P8 (`5:54124`–`5:54902`). P3 RING vs target (accepted-qty basis per §16,
 *   or money target when `targetMetric` is REVENUE). Share text: "net sales".
 *
 * Made-to-Order (`MADE_TO_ORDER`, mode `manufacturing_mto`, watermark `mto-v3:`):
 *   Zinc & Copper P1–P8 (`5:62307`–`5:63085`). P1 "Quote & order ≠ revenue". P3 invoiced /
 *   confirmed RING (quotes, orders, and production are never called revenue). P5
 *   "Production alone posts no money". Share text: "invoiced on orders".
 *
 * Every number comes from this Moment's posted events / setup target — never a demo amount.
 * Trading, Distribution, Marketing Client, and Marketing Own composers are not used here.
 */

import type { OperatingEventRow } from '../business/operating-catalog';
import { isLiveManufacturingRow, postedValue } from '../business/operating-manufacturing';
import { manufacturingCosting, type ManufacturingJobPnl } from '../business/operating-manufacturing-p1';
import { MANUFACTURING_STORY_CHAPTERS, getStoryComposer } from './profiles';
import type { StorySnapshot } from './snapshot';
import type { StoryPageViewModel, StoryRingChart } from './trading-story-v3';

export const STANDARD_PRODUCTION_STORY_SUBTYPE = 'STANDARD_PRODUCTION';
export const MADE_TO_ORDER_STORY_SUBTYPE = 'MADE_TO_ORDER';

export const STANDARD_STORY_SHARE_TEXT = 'net sales';
export const MTO_STORY_SHARE_TEXT = 'invoiced on orders';

export const STANDARD_STORY_TITLES: Record<StoryPageViewModel['pageId'], string> = {
  P1: 'The Business Moment',
  P2: 'A Business in Motion',
  P3: 'What the Plant Made',
  P4: 'Money Moving',
  P5: 'The Work Behind It',
  P6: 'The People Behind It',
  P7: 'What Carries Forward',
  P8: 'The Story So Far',
};

export const MTO_STORY_TITLES: Record<StoryPageViewModel['pageId'], string> = {
  P1: 'The Business Moment',
  P2: 'A Business in Motion',
  P3: 'Invoiced on Confirmed Orders',
  P4: 'Money Moving',
  P5: 'The Work Behind It',
  P6: 'The People Behind It',
  P7: 'What Carries Forward',
  P8: 'The Story So Far',
};

export function isStandardProductionStorySubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === STANDARD_PRODUCTION_STORY_SUBTYPE;
}

export function isMadeToOrderStorySubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === MADE_TO_ORDER_STORY_SUBTYPE;
}

export interface ManufacturingStoryArgs {
  events: OperatingEventRow[];
  businessName: string;
  periodLabel: string;
  start: string;
  end: string;
  currency: string;
  includeGst: boolean;
  /** Setup target seed (`prefs.monthlyTarget`). */
  monthlyTarget?: number | null;
  /** Setup target metric (`prefs.targetMetric`). */
  targetMetric?: string | null;
}

export interface ManufacturingStoryFacts {
  netSales: number | null;
  saleCount: number;
  collections: number | null;
  openAr: number;
  purchases: number | null;
  spend: number | null;
  payments: number | null;
  openAp: number;
  produced: number | null;
  accepted: number | null;
  rejected: number | null;
  productionRuns: number;
  quoted: number | null;
  quoteCount: number;
  confirmed: number | null;
  confirmedCount: number;
  invoicedOnOrders: number | null;
  deliveries: number | null;
  deliveryCount: number;
  gstOutput: number | null;
  events: number;
  openIssues: number;
  actors: Array<{ name: string; actions: number }>;
  counterparties: Array<{ name: string; sales: number }>;
  /**
   * P1 costing for the period (null = "Not recorded" — never a fabricated zero):
   * material cost of costed batches, batch-linked expenses, total batch cost, accepted-output yield,
   * scrap/reject rate, COGS / gross margin on itemized sales whose finished cost is known, MTO job P&L.
   */
  materialCost: number | null;
  linkedExpenseCost: number | null;
  batchCost: number | null;
  yieldPercent: number | null;
  scrapRatePercent: number | null;
  cogs: number | null;
  grossMargin: number | null;
  grossMarginPercent: number | null;
  jobs: ManufacturingJobPnl[];
}

function n(value: string | number | null | undefined): number {
  const v = Number(value ?? 0);
  return Number.isFinite(v) ? v : 0;
}

function day(value: string | null | undefined): string {
  return String(value ?? '').slice(0, 10);
}

/** Same live filter as Manufacturing validators and stock (`isLiveManufacturingRow`). */
function live(row: OperatingEventRow): boolean {
  return isLiveManufacturingRow(row);
}

/** ₹ with Indian grouping; null → "Not recorded" (never a fabricated zero). */
export function fmtManufacturingMoney(value: number | null, currency = 'INR', missing = 'Not recorded'): string {
  if (value == null) return missing;
  const text = Number(value.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return currency === 'INR' ? `₹${text}` : `${currency} ${text}`;
}

function count(value: number | null, missing = 'Not recorded'): string {
  return value == null ? missing : String(value);
}

function qty(value: number | null, missing = 'Not recorded'): string {
  return value == null ? missing : String(Number(value.toFixed(4)));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function recordedSum(rows: OperatingEventRow[]): number | null {
  if (rows.length === 0) return null;
  return rows.reduce((total, row) => total + n(row.amount), 0);
}

function recordedQty(rows: OperatingEventRow[], value: (row: OperatingEventRow) => number): number | null {
  if (rows.length === 0) return null;
  return rows.reduce((total, row) => total + value(row), 0);
}

function isConfirmedOrder(row: OperatingEventRow): boolean {
  if (row.eventType !== 'CUSTOMER_ORDER' || !live(row)) return false;
  if (row.contract?.orderStatus === 'CANCELLED') return false;
  const quote = row.contract?.quotationStatus;
  if (quote && quote !== 'ACCEPTED') return false;
  return true;
}

function isQuoteOnly(row: OperatingEventRow): boolean {
  if (row.eventType !== 'CUSTOMER_ORDER' || !live(row)) return false;
  // P1: a quote replaced by a revision / confirmation no longer inflates quote counts or value.
  if (row.contract?.supersededByEventId) return false;
  const quote = row.contract?.quotationStatus;
  return Boolean(quote && quote !== 'ACCEPTED');
}

function settledAgainst(
  parent: OperatingEventRow,
  children: OperatingEventRow[],
  type: 'COLLECTION' | 'PAYMENT'
): number {
  if (['COLLECTED', 'PAID', 'SETTLED'].includes(parent.paymentStatus)) return n(parent.amount);
  // Allocations (e.g. an applied advance) settle exactly the allocated share; else the whole child.
  return children
    .filter((child) => live(child) && child.eventType === type)
    .reduce((total, child) => {
      const parts = child.contract?.allocations ?? [];
      if (parts.length > 0) {
        return total + parts.reduce((t, part) => (part.sourceId === parent.operatingEventId ? t + n(part.amount) : t), 0);
      }
      return child.parentEventId === parent.operatingEventId ? total + n(child.amount) : total;
    }, 0);
}

/** Sum of known MTO job gross margins; null when no job has both an invoice and a recorded cost. */
function jobMargin(jobs: ManufacturingJobPnl[]): number | null {
  const known = jobs.filter((job) => job.grossMargin != null);
  return known.length === 0 ? null : known.reduce((t, job) => t + n(job.grossMargin), 0);
}

function acceptedOf(row: OperatingEventRow): number | null {
  const raw = row.contract?.acceptedQuantity;
  if (raw == null || String(raw).trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function manufacturingStoryFacts(args: ManufacturingStoryArgs): ManufacturingStoryFacts {
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const upToCutoff = args.events.filter((row) => day(row.occurredAt) <= end);
  const inPeriod = upToCutoff.filter((row) => day(row.occurredAt) >= start);
  const effective = inPeriod.filter(live);
  const liveCutoff = upToCutoff.filter(live);

  const sales = effective.filter((row) => row.eventType === 'SALE' || row.eventType === 'INVOICE');
  const saleIds = new Set(sales.map((row) => row.operatingEventId));
  // Net sales on the taxable basis — the same basis Pulse revenue (`manufacturingMeasure`) uses.
  const credits = effective
    .filter((row) => row.eventType === 'RETURN' && row.parentEventId && saleIds.has(row.parentEventId))
    .reduce((total, row) => total + postedValue(row), 0);
  const gross = sales.length === 0 ? null : sales.reduce((total, row) => total + postedValue(row), 0);
  const netSales = gross == null ? null : Math.max(0, gross - credits);

  // An applied advance re-labels cash already collected — it is not new cash.
  const collections = recordedSum(
    effective.filter((row) => row.eventType === 'COLLECTION' && row.contract?.advanceApplied !== true)
  );
  const purchases = recordedSum(effective.filter((row) => row.eventType === 'PURCHASE'));
  const spend = recordedSum(effective.filter((row) => row.eventType === 'SPEND'));
  const payments = recordedSum(effective.filter((row) => row.eventType === 'PAYMENT'));

  let openAr = 0;
  for (const sale of liveCutoff.filter((row) => row.eventType === 'SALE' || row.eventType === 'INVOICE')) {
    if (['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED'].includes(sale.paymentStatus)) continue;
    const collected = settledAgainst(sale, liveCutoff, 'COLLECTION');
    const returned = liveCutoff
      .filter((row) => row.eventType === 'RETURN' && row.parentEventId === sale.operatingEventId)
      .reduce((total, row) => total + n(row.amount), 0);
    openAr += Math.max(0, n(sale.amount) - collected - returned);
  }
  let openAp = 0;
  for (const bill of liveCutoff.filter((row) => row.eventType === 'PURCHASE' || row.eventType === 'SPEND')) {
    if (['PAID', 'SETTLED', 'CANCELLED'].includes(bill.paymentStatus)) continue;
    const paid = settledAgainst(bill, liveCutoff, 'PAYMENT');
    openAp += Math.max(0, n(bill.amount) - paid);
  }

  const runs = effective.filter((row) => row.eventType === 'PRODUCTION');
  const acceptedRows = runs.filter((row) => acceptedOf(row) != null);
  const produced = recordedQty(runs, (row) => (row.quantity != null && row.quantity !== '' ? n(row.quantity) : n(row.amount)));
  const accepted = recordedQty(acceptedRows, (row) => acceptedOf(row) ?? 0);
  const rejected = recordedQty(
    runs.filter((row) => row.rejectedQuantity != null && row.rejectedQuantity !== ''),
    (row) => n(row.rejectedQuantity)
  );

  const quotes = effective.filter(isQuoteOnly);
  const confirmed = effective.filter(isConfirmedOrder);
  const quoted = recordedSum(quotes.map((row) => ({ ...row, amount: row.amount ?? row.contract?.estimatedAmount ?? null })));
  const confirmedValue = recordedSum(
    confirmed.map((row) => ({ ...row, amount: row.amount ?? row.contract?.estimatedAmount ?? null }))
  );

  const invoicedLinked = sales.filter((row) => {
    const parent = upToCutoff.find((candidate) => candidate.operatingEventId === row.parentEventId);
    return Boolean(parent && isConfirmedOrder(parent));
  });
  const invoicedOnOrders = recordedSum(invoicedLinked);

  const deliveryRows = effective.filter((row) => row.eventType === 'DELIVERY' && row.contract?.entryMode === 'ITEMIZED');
  const deliveries = recordedQty(deliveryRows, (row) => n(row.quantity));

  const gstRows = effective.filter((row) => row.contract?.gst?.gstTotal);
  const gstOutput = gstRows.length === 0 ? null : gstRows.reduce((total, row) => total + n(row.contract?.gst?.gstTotal), 0);

  const actorMap = new Map<string, number>();
  for (const row of effective) {
    const name = row.submittedByUserId?.trim();
    if (!name) continue;
    actorMap.set(name, (actorMap.get(name) ?? 0) + 1);
  }
  const counterpartyMap = new Map<string, number>();
  for (const row of sales) {
    const name = row.counterpartyName?.trim() || 'Unnamed buyer';
    counterpartyMap.set(name, (counterpartyMap.get(name) ?? 0) + n(row.amount));
  }

  // P1 costing replays all history to the cutoff (moving averages need prior purchases), then scopes to the period.
  const costing = manufacturingCosting(upToCutoff);
  const inWindow = (at: string) => day(at) >= start && day(at) <= end;
  const periodBatches = costing.batches.filter((b) => inWindow(b.occurredAt));
  const periodSales = costing.sales.filter((row) => inWindow(row.occurredAt) && row.cogs != null);
  const sumKnown = (values: Array<string | null>): number | null => {
    const known = values.filter((v): v is string => v != null);
    return known.length === 0 ? null : known.reduce((t, v) => t + n(v), 0);
  };
  const yieldRows = periodBatches.filter((b) => b.accepted != null && b.output > 0);
  const yieldOutput = yieldRows.reduce((t, b) => t + b.output, 0);
  const scrapRows = periodBatches.filter((b) => b.scrapRatePercent != null && b.output > 0);
  const scrapOutput = scrapRows.reduce((t, b) => t + b.output, 0);
  const cogs = sumKnown(periodSales.map((row) => row.cogs));
  const costedRevenue = sumKnown(periodSales.map((row) => row.revenue));
  const grossMargin = cogs != null && costedRevenue != null ? costedRevenue - cogs : null;

  return {
    materialCost: sumKnown(periodBatches.map((b) => b.materialCost)),
    linkedExpenseCost: sumKnown(periodBatches.map((b) => b.linkedExpenseCost)),
    batchCost: sumKnown(periodBatches.map((b) => b.batchTotalCost)),
    yieldPercent: yieldOutput > 0 ? round1((yieldRows.reduce((t, b) => t + (b.accepted ?? 0), 0) / yieldOutput) * 100) : null,
    scrapRatePercent:
      scrapOutput > 0 ? round1(scrapRows.reduce((t, b) => t + ((b.scrapRatePercent ?? 0) * b.output) / 100, 0) / scrapOutput * 100) : null,
    cogs,
    grossMargin,
    grossMarginPercent: grossMargin != null && costedRevenue != null && costedRevenue > 0 ? round1((grossMargin / costedRevenue) * 100) : null,
    jobs: costing.jobs,
    netSales,
    saleCount: sales.length,
    collections,
    openAr,
    purchases,
    spend,
    payments,
    openAp,
    produced,
    accepted,
    rejected,
    productionRuns: runs.length,
    quoted,
    quoteCount: quotes.length,
    confirmed: confirmedValue,
    confirmedCount: confirmed.length,
    invoicedOnOrders,
    deliveries,
    deliveryCount: deliveryRows.length,
    gstOutput: args.includeGst ? gstOutput : null,
    events: effective.length,
    openIssues: effective.filter((row) => row.eventType === 'ISSUE' || row.eventType === 'UPDATE').length,
    actors: [...actorMap.entries()].map(([name, actions]) => ({ name, actions })),
    counterparties: [...counterpartyMap.entries()].map(([name, salesTotal]) => ({ name, sales: salesTotal })),
  };
}

function page(
  titles: Record<StoryPageViewModel['pageId'], string>,
  pageId: StoryPageViewModel['pageId'],
  hero: StoryPageViewModel['hero'],
  cards: StoryPageViewModel['cards'],
  narrative: string[],
  sourceRefs: string[],
  state: StoryPageViewModel['state'],
  chart: StoryRingChart | null = null
): StoryPageViewModel {
  return { pageId, title: titles[pageId], hero, cards, narrative, sourceRefs, state, chart };
}

function beats(events: OperatingEventRow[], start: string, end: string): Array<{ label: string; value: string }> {
  return [...events]
    .filter((row) => live(row) && day(row.occurredAt) >= start && day(row.occurredAt) <= end && Boolean(row.title))
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .slice(0, 8)
    .map((row) => {
      const d = new Date(`${day(row.occurredAt)}T12:00:00Z`);
      const label = Number.isNaN(d.getTime())
        ? day(row.occurredAt).slice(5)
        : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
      return { label, value: row.title };
    });
}

function ids(events: OperatingEventRow[], start: string, end: string, types: string[]): string[] {
  return events
    .filter((row) => live(row) && day(row.occurredAt) >= start && day(row.occurredAt) <= end && types.includes(row.eventType))
    .map((row) => row.operatingEventId);
}

function targetRing(args: {
  actual: number | null;
  target: number | null;
  captionMoney: string | null;
  quantityCaption: string | null;
  moneyMode: boolean;
}): StoryRingChart {
  const ready = args.target != null && args.target > 0 && args.actual != null;
  const pct = ready ? round1((args.actual! / args.target!) * 100) : null;
  return {
    kind: 'RING',
    value: pct,
    max: 100,
    unit: 'PERCENT',
    label: pct == null ? 'Target not configured' : `${pct}%`,
    caption:
      args.target == null || !(args.target > 0)
        ? 'Set a target in Setup to see progress'
        : args.moneyMode
          ? `of ${args.captionMoney} target`
          : args.quantityCaption ?? `of ${args.target} accepted target`,
  };
}

/**
 * Standard Production Story P1–P8 (Forge & Form). Production output vs §16 accepted-qty
 * target, unless the Moment is configured on a revenue target.
 */
export function composeStandardProductionStoryPages(args: ManufacturingStoryArgs): StoryPageViewModel[] {
  const f = manufacturingStoryFacts(args);
  const cur = args.currency;
  const money = (v: number | null, missing?: string) => fmtManufacturingMoney(v, cur, missing);
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const scoped = args.events.filter((row) => day(row.occurredAt) >= start && day(row.occurredAt) <= end && live(row));
  const nothing = f.events === 0;
  const metric = String(args.targetMetric ?? '').toUpperCase();
  const moneyTarget = metric === 'REVENUE';
  const target = args.monthlyTarget != null && args.monthlyTarget > 0 ? args.monthlyTarget : null;
  const actual = moneyTarget ? f.netSales : f.accepted;
  const ring = targetRing({
    actual,
    target,
    captionMoney: money(target),
    quantityCaption: target == null ? null : `of ${target} accepted target`,
    moneyMode: moneyTarget,
  });

  return [
    page(
      STANDARD_STORY_TITLES,
      'P1',
      { metricId: null, value: nothing ? null : f.netSales, label: 'Net sales', unit: 'INR' },
      [
        { label: 'Accepted output', value: qty(f.accepted) },
        { label: 'Production runs', value: String(f.productionRuns) },
        { label: 'Deliveries', value: count(f.deliveryCount === 0 && f.deliveries == null ? null : f.deliveryCount) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `Nothing was recorded for ${args.businessName} in this period.`
          : `${args.businessName} recorded ${money(f.netSales)} net sales and ${qty(f.accepted)} accepted output in ${args.periodLabel}.`,
      ],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'PRODUCTION', 'DELIVERY']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P2',
      { metricId: null, value: f.events, label: 'Recorded events', unit: 'count' },
      beats(args.events, start, end).length
        ? beats(args.events, start, end)
        : [
            { label: 'Production runs', value: String(f.productionRuns) },
            { label: 'Sales', value: String(f.saleCount) },
          ],
      ['Plan. Make. Fulfil. — one plant’s journey, as recorded.', `${f.productionRuns} production runs and ${f.saleCount} sales tell this chapter in date order.`],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      nothing ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P3',
      {
        metricId: null,
        value: actual,
        label: moneyTarget ? 'Net sales vs target' : 'Accepted vs target',
        unit: moneyTarget ? 'INR' : 'qty',
      },
      [
        { label: 'Accepted output', value: qty(f.accepted) },
        { label: 'Produced', value: qty(f.produced) },
        { label: 'Net sales', value: money(f.netSales) },
        { label: 'Target', value: target == null ? 'Not configured' : moneyTarget ? money(target) : String(target) },
      ],
      [
        target == null
          ? 'No target is configured — progress against plan is not shown as zero.'
          : moneyTarget
            ? `Net sales reached ${money(f.netSales)} against a ${money(target)} target.`
            : `Accepted output reached ${qty(f.accepted)} against a target of ${target}.`,
      ],
      ids(args.events, start, end, ['PRODUCTION', 'SALE', 'INVOICE', 'RETURN']),
      nothing ? 'empty' : target == null ? 'partial' : 'ready',
      ring
    ),
    page(
      STANDARD_STORY_TITLES,
      'P4',
      { metricId: null, value: f.collections, label: 'Collected', unit: 'INR' },
      [
        { label: 'Net sales', value: money(f.netSales) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Open to collect', value: f.saleCount === 0 && f.openAr === 0 ? 'Not recorded' : money(f.openAr) },
        { label: 'Paid to suppliers', value: money(f.payments) },
      ],
      [
        `${money(f.collections)} was collected; ${f.saleCount === 0 && f.openAr === 0 ? 'no open receivables were recorded' : `${money(f.openAr)} remained to collect`} as of cutoff.`,
      ],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'COLLECTION', 'PAYMENT', 'PURCHASE', 'SPEND', 'RETURN']),
      f.netSales == null && f.collections == null ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P5',
      { metricId: null, value: f.productionRuns, label: 'Production runs', unit: 'count' },
      [
        { label: 'Accepted output', value: qty(f.accepted) },
        { label: 'Purchases', value: money(f.purchases) },
        { label: 'Spend', value: money(f.spend) },
        { label: 'Open payables', value: f.purchases == null && f.spend == null && f.openAp === 0 ? 'Not recorded' : money(f.openAp) },
        { label: 'Batch cost', value: money(f.batchCost) },
        { label: 'Yield', value: f.yieldPercent == null ? 'Not recorded' : `${f.yieldPercent}%` },
        { label: 'Gross margin', value: money(f.grossMargin) },
      ],
      [`The plant recorded ${f.productionRuns} production runs and ${money(f.purchases)} of purchases in this period.`],
      ids(args.events, start, end, ['PRODUCTION', 'PURCHASE', 'SPEND', 'STOCK']),
      f.productionRuns === 0 && f.purchases == null ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P6',
      { metricId: null, value: f.actors.length, label: 'People who posted', unit: 'count' },
      f.counterparties.slice(0, 4).map((c) => ({ label: c.name, value: money(c.sales) })),
      [
        f.actors.length === 0
          ? 'People are shown only when recorded on this Moment’s events.'
          : `${f.actors.length} people posted activity; buyers appear only from recorded sales.`,
      ],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'PRODUCTION', 'PURCHASE']),
      f.events === 0 ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P7',
      { metricId: null, value: f.openAr, label: 'Still to collect', unit: 'INR' },
      [
        { label: 'Open to collect', value: f.saleCount === 0 && f.openAr === 0 ? 'Not recorded' : money(f.openAr) },
        { label: 'Open to pay', value: f.purchases == null && f.spend == null && f.openAp === 0 ? 'Not recorded' : money(f.openAp) },
        { label: 'Open issues', value: String(f.openIssues) },
      ],
      ['What remains open is only what this Moment still carries — not a forecast.'],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'PURCHASE', 'SPEND', 'UPDATE', 'ISSUE']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      STANDARD_STORY_TITLES,
      'P8',
      { metricId: null, value: f.netSales, label: 'Net sales', unit: 'INR' },
      [
        { label: 'Net sales', value: money(f.netSales) },
        { label: 'Accepted output', value: qty(f.accepted) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `No story to share for ${args.businessName} in this period.`
          : `${args.businessName} closed ${args.periodLabel} on ${money(f.netSales)} net sales and ${qty(f.accepted)} accepted output.`,
      ],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      nothing ? 'empty' : 'ready'
    ),
  ];
}

/**
 * Made-to-Order Story P1–P8 (Zinc & Copper). Quotes and orders are commitments;
 * only a posted invoice is money in. Production alone posts no money.
 */
export function composeMadeToOrderStoryPages(args: ManufacturingStoryArgs): StoryPageViewModel[] {
  const f = manufacturingStoryFacts(args);
  const cur = args.currency;
  const money = (v: number | null, missing?: string) => fmtManufacturingMoney(v, cur, missing);
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const scoped = args.events.filter((row) => day(row.occurredAt) >= start && day(row.occurredAt) <= end && live(row));
  const nothing = f.events === 0;
  const confirmedReady = f.confirmed != null && f.confirmed > 0;
  const invoiced = f.invoicedOnOrders;
  const ring: StoryRingChart = {
    kind: 'RING',
    value: confirmedReady && invoiced != null ? round1((invoiced / f.confirmed!) * 100) : null,
    max: 100,
    unit: 'PERCENT',
    label:
      !confirmedReady
        ? 'No confirmed orders'
        : invoiced == null
          ? 'Nothing invoiced yet'
          : `${round1((invoiced / f.confirmed!) * 100)}%`,
    caption: !confirmedReady ? 'of confirmed orders' : `of ${money(f.confirmed)} confirmed`,
  };

  return [
    page(
      MTO_STORY_TITLES,
      'P1',
      { metricId: null, value: invoiced, label: 'Invoiced on orders', unit: 'INR' },
      [
        { label: 'Quoted', value: money(f.quoted) },
        { label: 'Confirmed orders', value: money(f.confirmed) },
        { label: 'Invoiced on orders', value: money(invoiced) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `Nothing was recorded for ${args.businessName} in this period.`
          : `${args.businessName} invoiced ${money(invoiced)} on confirmed orders in ${args.periodLabel}. Quote & order ≠ revenue.`,
      ],
      ids(args.events, start, end, ['CUSTOMER_ORDER', 'SALE', 'INVOICE']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P2',
      { metricId: null, value: f.events, label: 'Recorded events', unit: 'count' },
      beats(args.events, start, end).length
        ? beats(args.events, start, end)
        : [
            { label: 'Confirmed orders', value: String(f.confirmedCount) },
            { label: 'Invoices', value: String(f.saleCount) },
          ],
      [
        'Quote. Confirm. Make. Invoice. — one job-order journey, as recorded.',
        `${f.quoteCount} quotations, ${f.confirmedCount} confirmed orders, and ${f.productionRuns} production runs tell this chapter in date order.`,
      ],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      nothing ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P3',
      { metricId: null, value: invoiced, label: 'Invoiced on confirmed orders', unit: 'INR' },
      [
        { label: 'Quoted', value: money(f.quoted) },
        { label: 'Confirmed orders', value: money(f.confirmed) },
        { label: 'Invoiced on orders', value: money(invoiced) },
        { label: 'Production runs', value: String(f.productionRuns) },
      ],
      [
        !confirmedReady
          ? 'No confirmed orders were recorded — invoiced progress is not shown as zero.'
          : `${money(invoiced)} was invoiced on ${money(f.confirmed)} of confirmed orders. Quotations, orders, and production are not invoices.`,
      ],
      ids(args.events, start, end, ['CUSTOMER_ORDER', 'SALE', 'INVOICE', 'PRODUCTION']),
      nothing ? 'empty' : !confirmedReady ? 'partial' : 'ready',
      ring
    ),
    page(
      MTO_STORY_TITLES,
      'P4',
      { metricId: null, value: f.collections, label: 'Collected', unit: 'INR' },
      [
        { label: 'Invoiced on orders', value: money(invoiced) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Open to collect', value: f.saleCount === 0 && f.openAr === 0 ? 'Not recorded' : money(f.openAr) },
        { label: 'Paid to suppliers', value: money(f.payments) },
      ],
      [
        `${money(f.collections)} was collected against posted invoices; confirmed orders still open are commitments, not receivables.`,
      ],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'COLLECTION', 'PAYMENT', 'PURCHASE', 'SPEND', 'RETURN']),
      invoiced == null && f.collections == null ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P5',
      { metricId: null, value: f.productionRuns, label: 'Production runs', unit: 'count' },
      [
        { label: 'Accepted output', value: qty(f.accepted) },
        { label: 'Purchases', value: money(f.purchases) },
        { label: 'Spend', value: money(f.spend) },
        { label: 'Open payables', value: f.purchases == null && f.spend == null && f.openAp === 0 ? 'Not recorded' : money(f.openAp) },
        { label: 'Batch cost', value: money(f.batchCost) },
        { label: 'Yield', value: f.yieldPercent == null ? 'Not recorded' : `${f.yieldPercent}%` },
        { label: 'Job margin', value: money(jobMargin(f.jobs)) },
      ],
      [
        'Production alone posts no money — only a posted invoice is invoiced on orders.',
        `This job book recorded ${f.productionRuns} production runs in the period.`,
      ],
      ids(args.events, start, end, ['PRODUCTION', 'PURCHASE', 'SPEND', 'STOCK']),
      f.productionRuns === 0 && f.purchases == null ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P6',
      { metricId: null, value: f.actors.length, label: 'People who posted', unit: 'count' },
      f.counterparties.slice(0, 4).map((c) => ({ label: c.name, value: money(c.sales) })),
      [
        f.actors.length === 0
          ? 'People are shown only when recorded on this Moment’s events.'
          : `${f.actors.length} people posted activity; buyers appear only from posted invoices.`,
      ],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'PRODUCTION', 'CUSTOMER_ORDER']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P7',
      { metricId: null, value: f.openAr, label: 'Still to collect', unit: 'INR' },
      [
        { label: 'Open to collect', value: f.saleCount === 0 && f.openAr === 0 ? 'Not recorded' : money(f.openAr) },
        { label: 'Open to pay', value: f.purchases == null && f.spend == null && f.openAp === 0 ? 'Not recorded' : money(f.openAp) },
        { label: 'Confirmed not yet invoiced', value: money(f.confirmed != null ? Math.max(0, f.confirmed - (invoiced ?? 0)) : null) },
      ],
      ['What remains open is only what this Moment still carries — confirmed work is not an invoice.'],
      ids(args.events, start, end, ['SALE', 'INVOICE', 'CUSTOMER_ORDER', 'PURCHASE', 'SPEND']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      MTO_STORY_TITLES,
      'P8',
      { metricId: null, value: invoiced, label: 'Invoiced on orders', unit: 'INR' },
      [
        { label: 'Invoiced on orders', value: money(invoiced) },
        { label: 'Confirmed orders', value: money(f.confirmed) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `No story to share for ${args.businessName} in this period.`
          : `${args.businessName} closed ${args.periodLabel} on ${money(invoiced)} invoiced on orders, against ${money(f.confirmed)} confirmed.`,
      ],
      scoped.map((row) => row.operatingEventId).slice(0, 40),
      nothing ? 'empty' : 'ready'
    ),
  ];
}

/** True when MTO copy treats a quote, order, or production run as revenue (the allowed negation is exempt). */
export function mtoNarrativeTreatsCommitmentAsRevenue(text: string): boolean {
  const stripped = text
    .replace(/quote & order ≠ revenue/gi, '')
    .replace(/\b(not|never|no|isn't|is not|≠)\s+revenue\b/gi, '');
  return /\b(quote|quotation|order|production)\b[^.!?]{0,40}\brevenue\b/i.test(stripped) || /\brevenue\b[^.!?]{0,40}\b(quote|quotation|order|production)\b/i.test(stripped);
}

export interface ManufacturingEventDbRow {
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

export function manufacturingEventsFromRows(rows: ManufacturingEventDbRow[], currency: string): OperatingEventRow[] {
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
      activityStatus: payload.activityStatus == null ? null : String(payload.activityStatus),
      rejectedQuantity: payload.rejectedQuantity == null ? null : String(payload.rejectedQuantity),
    };
  });
}

export function composeManufacturingSnapshot(input: {
  momentId: string;
  title: string;
  currency: string;
  subtype: string;
  events: OperatingEventRow[];
  start: string;
  end: string;
  monthlyTarget?: number | null;
  targetMetric?: string | null;
}): StorySnapshot {
  const args: ManufacturingStoryArgs = {
    events: input.events,
    businessName: input.title,
    periodLabel: `${input.start} → ${input.end}`,
    start: input.start,
    end: input.end,
    currency: input.currency,
    includeGst: false,
    monthlyTarget: input.monthlyTarget ?? null,
    targetMetric: input.targetMetric ?? null,
  };
  const mto = isMadeToOrderStorySubtype(input.subtype);
  const facts = manufacturingStoryFacts(args);
  const pages = mto ? composeMadeToOrderStoryPages(args) : composeStandardProductionStoryPages(args);
  const composer = getStoryComposer('MANUFACTURING_MADE_TO_ORDER');
  const metrics: Record<string, string | number> = {
    productionRuns: facts.productionRuns,
  };
  if (mto) {
    if (facts.invoicedOnOrders != null) metrics.invoicedOnOrders = facts.invoicedOnOrders;
    if (facts.confirmed != null) metrics.confirmedOrders = facts.confirmed;
  } else if (facts.netSales != null) {
    metrics.netSales = facts.netSales;
  }
  if (facts.accepted != null) metrics.acceptedOutput = facts.accepted;
  return {
    identity: {
      momentId: input.momentId,
      title: input.title,
      momentTypeCode: mto ? MADE_TO_ORDER_STORY_SUBTYPE : STANDARD_PRODUCTION_STORY_SUBTYPE,
      groupFamily: null,
      familyProfile: 'MANUFACTURING_MADE_TO_ORDER',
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
      spent: facts.purchases ?? 0,
      remaining: 0,
      unsettled: facts.openAr,
      target: input.monthlyTarget ?? null,
      categories: [],
      contributors: [],
      payers: [],
      expenses: [],
    },
    places: [],
    decisions: [],
    memories: [],
    photos: [],
    narrative: { opening: input.title, insights: pages.flatMap((p) => p.narrative) },
    chapters: [...MANUFACTURING_STORY_CHAPTERS],
    display: composer,
  };
}
