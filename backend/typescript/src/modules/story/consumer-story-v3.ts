/**
 * Consumer Services Story v3 — one composer, one Moment (`CONSUMER_SERVICE`) only.
 *
 * BrightCare P1–P8 (`5:73777`–`5:74325`). Mode `consumer`, watermark prefix `svc-v3`.
 * Share / P1 / P3 hero label is "Net sales". Net sales are posted finalized
 * `SERVICE` charges after credits; bookings, completions, holds, and deposits
 * are not revenue. P3 is a target RING (`value: null` when no target is
 * configured). P4 states "Collections − payments. Not profit, not bank balance."
 * P7 splits unbilled completed work, overdue AR, undated AR, and rescheduled
 * bookings (not new bookings). Every number comes from this Moment's posted
 * events / setup target — never a demo amount.
 *
 * Retail, Restaurant, Trading, Distribution, Marketing, and Manufacturing
 * composers are not used here.
 */

import type { OperatingEventRow } from '../business/operating-catalog';
import { isHeldAppointmentSlot, isParkedRetailSale } from '../business/operating-retail-contract';
import { SERVICE_STORY_CHAPTERS, getStoryComposer } from './profiles';
import type { StorySnapshot } from './snapshot';
import type { StoryPageViewModel, StoryRingChart } from './trading-story-v3';

export const CONSUMER_SERVICE_STORY_SUBTYPE = 'CONSUMER_SERVICE';
export const CONSUMER_STORY_SHARE_TEXT = 'Net sales';
export const CONSUMER_STORY_WATERMARK_PREFIX = 'svc-v3';
export const CONSUMER_STORY_MODE = 'consumer' as const;

export const CONSUMER_STORY_TITLES: Record<StoryPageViewModel['pageId'], string> = {
  P1: 'The Business Moment',
  P2: 'A Business in Motion',
  P3: 'What the Business Earned',
  P4: 'Money Moving',
  P5: 'The Work Behind It',
  P6: 'The People Behind It',
  P7: 'What Carries Forward',
  P8: 'The Story So Far',
};

export function isConsumerServiceStorySubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === CONSUMER_SERVICE_STORY_SUBTYPE;
}

export interface ConsumerStoryArgs {
  events: OperatingEventRow[];
  businessName: string;
  periodLabel: string;
  start: string;
  end: string;
  currency: string;
  includeGst: boolean;
  monthlyTarget?: number | null;
  targetMetric?: string | null;
}

export interface ConsumerStoryFacts {
  netSales: number | null;
  grossSales: number | null;
  credits: number | null;
  chargeCount: number;
  collections: number | null;
  payments: number | null;
  purchases: number | null;
  purchaseCount: number;
  openAr: number;
  overdueAr: number;
  undatedOpenAr: number;
  openAp: number;
  gstOutput: number | null;
  bookingCount: number;
  completedJobs: number;
  chargePending: number;
  unbilledAmount: number;
  rescheduledCount: number;
  heldSlots: number;
  events: number;
  namedPartyCount: number;
  walkInShare: number | null;
  counterparties: Array<{ name: string; role: 'customer' | 'supplier'; sales: number; open: number }>;
  topServices: Array<{ name: string; count: number }>;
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
    row.ledgerStatus !== 'SUPERSEDED' &&
    row.eventType !== 'REVERSAL' &&
    String(row.activityStatus ?? '').toUpperCase() !== 'CANCELLED' &&
    !isParkedRetailSale(row) &&
    !isHeldAppointmentSlot(row)
  );
}

function namedParty(value: string | null | undefined): boolean {
  const name = String(value ?? '').trim().toLowerCase();
  return name.length > 0 && !['walk-in', 'anonymous', 'guest', 'walk in'].includes(name);
}

/** ₹ with Indian grouping; null → "Not recorded" (never a fabricated zero). */
export function fmtConsumerMoney(value: number | null, currency = 'INR', missing = 'Not recorded'): string {
  if (value == null) return missing;
  const text = Number(value.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (currency === 'INR' || currency === '₹') return `₹${text}`;
  return `${currency} ${text}`;
}

function count(value: number | null): string {
  return value == null ? 'Not recorded' : String(value);
}

/**
 * Net-sales basis of one posted charge: the GST taxable value (ex-GST) when a snapshot exists,
 * else the posted amount — the same basis as Manufacturing P0 (never the GST-inclusive total).
 */
export function consumerTaxableValue(row: Pick<OperatingEventRow, 'amount' | 'contract'>): number {
  const taxable = row.contract?.gst?.taxableAmount;
  if (taxable != null && String(taxable) !== '') return n(taxable);
  const tax = n(row.contract?.gst?.gstTotal ?? row.contract?.taxAmount);
  const inclusive = row.contract?.gst?.invoiceTotal;
  if (inclusive != null && String(inclusive) !== '' && tax > 0) return Math.max(0, n(inclusive) - tax);
  // P1: a tip is paid with the bill but is never sales (GST snapshots already exclude it).
  return Math.max(0, n(row.amount) - n(row.contract?.tipAmount));
}

function inWindow(row: OperatingEventRow, start: string, end: string): boolean {
  const at = day(row.occurredAt);
  return at >= start && at <= end;
}

function remainingReceivable(row: OperatingEventRow, events: OperatingEventRow[]): number {
  const amount = n(row.amount);
  const received = events
    .filter((child) => child.parentEventId === row.operatingEventId && child.eventType === 'COLLECTION' && live(child))
    .reduce((total, child) => total + n(child.amount), 0);
  const applied = n(row.contract?.receivedAmount);
  const covered = Math.max(received, applied);
  return Math.max(0, amount - covered);
}

export function consumerStoryFacts(args: ConsumerStoryArgs): ConsumerStoryFacts {
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const rows = args.events.filter((row) => live(row) && inWindow(row, start, end));
  const allLive = args.events.filter((row) => live(row) && day(row.occurredAt) <= end);

  const charges = rows.filter((row) => row.eventType === 'SERVICE');
  const chargeIds = new Set(charges.map((row) => row.operatingEventId));
  const creditTotal = rows
    .filter((row) => row.eventType === 'RETURN' && row.parentEventId && chargeIds.has(row.parentEventId))
    .reduce((total, row) => total + consumerTaxableValue(row), 0);
  // Net sales on the taxable basis (ex-GST), matching Manufacturing Story / Pulse revenue.
  const gross = charges.reduce((total, row) => total + consumerTaxableValue(row), 0);
  const hasCharges = charges.length > 0;
  const net = hasCharges ? Math.max(0, gross - creditTotal) : null;

  const collectionsRows = rows.filter((row) => row.eventType === 'COLLECTION');
  const collections = collectionsRows.length > 0 ? collectionsRows.reduce((total, row) => total + n(row.amount), 0) : hasCharges ? 0 : null;
  const paymentRows = rows.filter((row) => row.eventType === 'PAYMENT');
  const payments = paymentRows.length > 0 ? paymentRows.reduce((total, row) => total + n(row.amount), 0) : null;
  const purchaseRows = rows.filter((row) => row.eventType === 'PURCHASE' || row.eventType === 'SPEND' || row.eventType === 'VENDOR_COST');
  const purchases = purchaseRows.length > 0 ? purchaseRows.reduce((total, row) => total + n(row.amount), 0) : null;

  const appointments = allLive.filter((row) => row.eventType === 'APPOINTMENT');
  const periodAppointments = appointments.filter((row) => inWindow(row, start, end));
  const completed = periodAppointments.filter((row) => row.contract?.appointmentStatus === 'COMPLETED');
  const chargePendingRows = completed.filter(
    (row) =>
      !allLive.some(
        (child) =>
          child.parentEventId === row.operatingEventId &&
          (child.eventType === 'SERVICE' || child.eventType === 'SALE') &&
          live(child)
      )
  );
  const unbilledAmount = chargePendingRows.reduce((total, row) => total + n(row.contract?.estimatedAmount), 0);
  const rescheduledCount = periodAppointments.filter((row) => (row.contract?.priorTimes ?? []).length > 0).length;
  const heldSlots = args.events.filter((row) => isHeldAppointmentSlot(row) && inWindow(row, start, end) && row.approvalStatus !== 'REJECTED').length;

  const openCharges = allLive.filter((row) => row.eventType === 'SERVICE' && row.paymentStatus !== 'COLLECTED');
  let openAr = 0;
  let overdueAr = 0;
  let undatedOpenAr = 0;
  for (const row of openCharges) {
    const left = remainingReceivable(row, allLive);
    if (!(left > 0)) continue;
    openAr += left;
    const due = day(row.dueAt);
    if (!due) undatedOpenAr += left;
    else if (due < end) overdueAr += left;
  }

  const openPayables = allLive.filter((row) => (row.eventType === 'PURCHASE' || row.eventType === 'SPEND' || row.eventType === 'VENDOR_COST') && row.paymentStatus !== 'PAID');
  const openAp = openPayables.reduce((total, row) => {
    const paid = allLive
      .filter((child) => child.parentEventId === row.operatingEventId && child.eventType === 'PAYMENT' && live(child))
      .reduce((sum, child) => sum + n(child.amount), 0);
    return total + Math.max(0, n(row.amount) - paid - n(row.contract?.receivedAmount));
  }, 0);

  let gstOutput: number | null = null;
  if (args.includeGst) {
    const stamped = charges
      .map((row) => n(row.contract?.gst?.gstTotal ?? row.contract?.taxAmount))
      .filter((value) => value > 0);
    gstOutput = stamped.length > 0 ? stamped.reduce((total, value) => total + value, 0) : null;
  }

  const parties = new Map<string, { name: string; role: 'customer' | 'supplier'; sales: number; open: number }>();
  for (const row of rows) {
    if (!namedParty(row.counterpartyName)) continue;
    const name = String(row.counterpartyName).trim();
    const key = name.toLowerCase();
    const current = parties.get(key) ?? { name, role: 'customer' as const, sales: 0, open: 0 };
    if (row.eventType === 'SERVICE') {
      current.sales += n(row.amount);
      current.open += remainingReceivable(row, allLive);
      current.role = 'customer';
    } else if (row.eventType === 'PURCHASE' || row.eventType === 'SPEND' || row.eventType === 'PAYMENT') {
      current.role = 'supplier';
      current.sales += row.eventType === 'PAYMENT' ? 0 : n(row.amount);
    }
    parties.set(key, current);
  }

  const serviceNames = new Map<string, number>();
  for (const row of charges) {
    const name = String(row.title || 'Service').trim() || 'Service';
    serviceNames.set(name, (serviceNames.get(name) ?? 0) + 1);
  }
  const topServices = [...serviceNames.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));

  const attributed = rows.filter((row) => row.eventType === 'SERVICE' || row.eventType === 'APPOINTMENT' || row.eventType === 'COLLECTION');
  const namedOnCharges = attributed.filter((row) => namedParty(row.counterpartyName)).length;
  const walkInShare =
    attributed.length === 0 ? null : Math.round(((attributed.length - namedOnCharges) / attributed.length) * 100);

  return {
    netSales: net,
    grossSales: hasCharges ? gross : null,
    credits: hasCharges ? creditTotal : null,
    chargeCount: charges.length,
    collections,
    payments,
    purchases,
    purchaseCount: purchaseRows.length,
    openAr,
    overdueAr,
    undatedOpenAr,
    openAp,
    gstOutput,
    bookingCount: periodAppointments.length,
    completedJobs: completed.length,
    chargePending: chargePendingRows.length,
    unbilledAmount,
    rescheduledCount,
    heldSlots,
    events: rows.length,
    namedPartyCount: parties.size,
    walkInShare,
    counterparties: [...parties.values()].sort((a, b) => b.sales - a.sales).slice(0, 6),
    topServices,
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
  return { pageId, title: CONSUMER_STORY_TITLES[pageId], hero, cards, narrative, sourceRefs, state, chart };
}

function ids(events: OperatingEventRow[], start: string, end: string, types: string[]): string[] {
  return events
    .filter((row) => live(row) && day(row.occurredAt) >= start && day(row.occurredAt) <= end && types.includes(row.eventType))
    .map((row) => row.operatingEventId);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function targetRing(actual: number | null, target: number | null, captionMoney: string | null): StoryRingChart {
  const ready = target != null && target > 0 && actual != null;
  const pct = ready ? round1((actual! / target!) * 100) : null;
  return {
    kind: 'RING',
    value: pct,
    max: 100,
    unit: 'PERCENT',
    label: pct == null ? 'Target not configured' : `${pct}%`,
    caption:
      target == null || !(target > 0)
        ? 'Set a target in Setup to see progress'
        : `of ${captionMoney} target`,
  };
}

/**
 * Consumer Services Story P1–P8 (BrightCare). Net sales from finalized charges
 * only. Bookings and completions are never treated as revenue.
 */
export function composeConsumerServiceStoryPages(args: ConsumerStoryArgs): StoryPageViewModel[] {
  const f = consumerStoryFacts(args);
  const cur = args.currency;
  const money = (v: number | null, missing?: string) => fmtConsumerMoney(v, cur, missing);
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const nothing = f.events === 0 && f.heldSlots === 0;
  const target = args.monthlyTarget != null && args.monthlyTarget > 0 ? args.monthlyTarget : null;
  const ring = targetRing(f.netSales, target, money(target));
  const hero = (value: number | null): StoryPageViewModel['hero'] => ({
    metricId: null,
    value,
    label: CONSUMER_STORY_SHARE_TEXT,
    unit: 'INR',
  });
  const empty: StoryPageViewModel['state'] = nothing ? 'empty' : f.netSales == null ? 'partial' : 'ready';
  const bookingLine = 'Bookings are commitments, completion alone is not billed.';
  const creditText =
    f.credits == null || f.credits === 0
      ? `${money(f.netSales)} net sales recorded.`
      : `Net service revenue after ${money(f.credits)} credits — gross ${money(f.grossSales)}.`;
  const overdueText =
    f.overdueAr > 0 || f.undatedOpenAr > 0
      ? `${money(f.overdueAr > 0 ? f.overdueAr : null, money(0))} is overdue — due date passed. ${money(
          f.undatedOpenAr > 0 ? f.undatedOpenAr : null,
          money(0)
        )} more is open with no due date, so not called overdue.`
      : f.openAr > 0
        ? `${money(f.openAr)} is open to collect, none overdue.`
        : 'Nothing is open to collect at cutoff.';
  const unbilledText =
    f.chargePending === 0
      ? 'No completed work is waiting to be billed.'
      : `${f.chargePending} completed job${f.chargePending === 1 ? '' : 's'} ${
          f.unbilledAmount > 0 ? `(${money(f.unbilledAmount)}) ` : ''
        }are not billed — completion alone is not revenue.`;
  const rescheduleText =
    f.rescheduledCount === 0
      ? 'No bookings were rescheduled in this period.'
      : `${f.rescheduledCount} rescheduled booking${f.rescheduledCount === 1 ? '' : 's'} — not new bookings.`;

  return [
    page(
      'P1',
      hero(nothing ? null : f.netSales),
      [
        { label: 'Jobs', value: String(f.completedJobs) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Bookings', value: String(f.bookingCount) },
      ],
      [
        nothing
          ? `Nothing was recorded for ${args.businessName} in this period.`
          : `${money(f.netSales)} net sales recorded at ${args.businessName}. ${f.completedJobs} completed jobs, ${f.purchaseCount} purchases and ${f.bookingCount} bookings made up this period.`,
        bookingLine,
      ],
      ids(args.events, start, end, ['SERVICE', 'APPOINTMENT', 'PURCHASE', 'COLLECTION']),
      empty
    ),
    page(
      'P2',
      hero(f.netSales),
      [
        { label: 'Jobs', value: String(f.completedJobs) },
        { label: 'Purchases', value: String(f.purchaseCount) },
        { label: 'Bookings', value: String(f.bookingCount) },
      ],
      [
        nothing
          ? `No service activity was recorded for ${args.businessName} in this period.`
          : `From booking to paid, as recorded. ${creditText}`,
      ],
      ids(args.events, start, end, ['APPOINTMENT', 'SERVICE', 'PURCHASE', 'COLLECTION', 'RETURN']),
      empty
    ),
    page(
      'P3',
      hero(f.netSales),
      [
        { label: 'Jobs', value: String(f.completedJobs) },
        { label: 'Charges', value: String(f.chargeCount) },
        { label: 'Charge pending', value: String(f.chargePending) },
        ...f.topServices.map((row) => ({ label: row.name, value: `${row.count} jobs` })),
      ],
      [creditText, bookingLine],
      ids(args.events, start, end, ['SERVICE', 'RETURN', 'APPOINTMENT']),
      empty,
      ring
    ),
    page(
      'P4',
      { metricId: null, value: f.collections, label: 'Collected', unit: 'INR' },
      [
        { label: 'To collect (AR)', value: money(f.openAr > 0 ? f.openAr : f.collections == null && f.openAr === 0 ? null : f.openAr) },
        { label: 'Paid to vendors', value: money(f.payments) },
        { label: 'To pay (AP)', value: money(f.openAp > 0 ? f.openAp : f.payments == null && f.openAp === 0 ? null : f.openAp) },
        ...(f.gstOutput != null ? [{ label: 'GST snapshot', value: money(f.gstOutput) }] : []),
      ],
      [
        `${money(f.collections)} collected from clients · ${money(f.payments)} paid to vendors.`,
        'Collections − payments. Not profit, not bank balance.',
      ],
      ids(args.events, start, end, ['COLLECTION', 'PAYMENT', 'SERVICE', 'PURCHASE', 'SPEND']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      'P5',
      { metricId: null, value: f.purchases, label: 'Purchases', unit: 'INR' },
      [
        { label: 'Purchases', value: String(f.purchaseCount) },
        { label: 'Jobs completed', value: String(f.completedJobs) },
        { label: 'Billed', value: String(f.chargeCount) },
        { label: 'Unbilled', value: String(f.chargePending) },
      ],
      [
        f.purchaseCount === 0
          ? 'No purchases were recorded in this period.'
          : `${money(f.purchases)} spent on spares & consumables — ${f.purchaseCount} purchases.`,
        'Technician productivity is not inferred — only recorded job completions are shown.',
      ],
      ids(args.events, start, end, ['PURCHASE', 'STOCK', 'SERVICE', 'APPOINTMENT']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      'P6',
      { metricId: null, value: f.namedPartyCount, label: 'Named parties', unit: 'count' },
      [
        { label: 'Walk-in share', value: f.walkInShare == null ? 'Not recorded' : `${f.walkInShare}%` },
        ...f.counterparties.slice(0, 4).map((row) => ({
          label: `${row.name} (${row.role})`,
          value: `${money(row.sales)}${row.open > 0 ? ` · open ${money(row.open)}` : ''}`,
        })),
      ],
      [
        f.namedPartyCount === 0
          ? 'No named clients or vendors recorded.'
          : `${f.namedPartyCount} named clients and vendors showed up in recorded activity.`,
      ],
      ids(args.events, start, end, ['SERVICE', 'PURCHASE', 'COLLECTION', 'PAYMENT', 'APPOINTMENT']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      'P7',
      {
        metricId: null,
        value: f.chargePending > 0 ? f.chargePending : f.overdueAr > 0 ? f.overdueAr : f.openAr,
        label: f.chargePending > 0 ? 'Unbilled jobs' : f.overdueAr > 0 ? 'Overdue' : 'Open AR',
        unit: f.chargePending > 0 ? 'count' : 'INR',
      },
      [
        { label: 'Completed work not billed', value: f.chargePending === 0 ? 'None' : `${f.chargePending} jobs${f.unbilledAmount > 0 ? ` · ${money(f.unbilledAmount)}` : ''}` },
        { label: 'Rescheduled bookings', value: f.rescheduledCount === 0 ? 'None' : `${f.rescheduledCount} rescheduled · not new bookings` },
        { label: 'Overdue', value: money(f.overdueAr > 0 ? f.overdueAr : 0) },
        { label: 'Open, no due date', value: money(f.undatedOpenAr > 0 ? f.undatedOpenAr : 0) },
        { label: 'To collect / to pay', value: `AR ${money(f.openAr)} · AP ${money(f.openAp)}` },
      ],
      [unbilledText, rescheduleText, overdueText],
      args.events
        .filter((row) => day(row.occurredAt) <= end && (live(row) || isHeldAppointmentSlot(row)))
        .map((row) => row.operatingEventId)
        .slice(0, 40),
      nothing && f.chargePending === 0 ? 'empty' : 'ready'
    ),
    page(
      'P8',
      hero(f.netSales),
      [
        { label: 'Net sales', value: money(f.netSales) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'AR at cutoff', value: money(f.openAr > 0 ? f.openAr : f.openAr === 0 && f.netSales != null ? 0 : null) },
      ],
      [
        nothing
          ? `No story to share for ${args.businessName} in this period.`
          : 'Some activity became cash. Some commitments carried forward. This chapter ends here; the next one has already begun.',
      ],
      args.events.filter((row) => day(row.occurredAt) >= start && day(row.occurredAt) <= end).map((row) => row.operatingEventId).slice(0, 40),
      empty
    ),
  ];
}

export interface ConsumerEventDbRow {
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

export function consumerEventsFromRows(rows: ConsumerEventDbRow[], currency: string): OperatingEventRow[] {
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
      lines: (payload.lines as OperatingEventRow['lines']) ?? undefined,
      ledgerStatus: payload.ledgerStatus === 'SUPERSEDED' ? 'SUPERSEDED' : null,
      activityStatus: payload.activityStatus == null ? null : String(payload.activityStatus),
      master: (payload.master as OperatingEventRow['master']) ?? null,
    };
  });
}

export function composeConsumerSnapshot(input: {
  momentId: string;
  title: string;
  currency: string;
  events: OperatingEventRow[];
  start: string;
  end: string;
  monthlyTarget?: number | null;
  targetMetric?: string | null;
}): StorySnapshot {
  const args: ConsumerStoryArgs = {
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
  const facts = consumerStoryFacts(args);
  const pages = composeConsumerServiceStoryPages(args);
  const composer = getStoryComposer('CONSUMER_SERVICE');
  const metrics: Record<string, string | number> = {
    bookings: facts.bookingCount,
    completed: facts.completedJobs,
    chargePending: facts.chargePending,
  };
  if (facts.netSales != null) metrics.netSales = facts.netSales;
  if (facts.collections != null) metrics.collected = facts.collections;
  return {
    identity: {
      momentId: input.momentId,
      title: input.title,
      momentTypeCode: CONSUMER_SERVICE_STORY_SUBTYPE,
      groupFamily: null,
      familyProfile: 'CONSUMER_SERVICE',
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
    chapters: [...SERVICE_STORY_CHAPTERS],
    display: composer,
  };
}
