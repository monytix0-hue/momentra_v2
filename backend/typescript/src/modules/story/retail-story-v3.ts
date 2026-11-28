/**
 * Retail Store Story v3 — one composer, one Moment (`RETAIL_STORE`) only.
 *
 * Harbor Mart P1–P8 (`5:83430`–`5:83978`). Mode `retail`, watermark prefix `rtl-v3`.
 * Share / P1 / P3 hero label is "Net sales". P3 is a target RING
 * (`value: null` when no target is configured). P4 states
 * "collections − payments, not profit". Walk-ins are counted separately
 * from named parties. Itemized vs unitemized sales are split. Closing
 * stock is never invented. Every number comes from this Moment's posted
 * events / setup target — never a demo amount.
 *
 * Restaurant, Consumer Services, Trading, Distribution, Marketing, and
 * Manufacturing composers are not used here.
 */

import type { OperatingEventRow } from '../business/operating-catalog';
import { isParkedRetailSale, stockPositions } from '../business/operating-retail-contract';
import { RETAIL_STORY_CHAPTERS, getStoryComposer } from './profiles';
import type { StorySnapshot } from './snapshot';
import type { StoryPageViewModel, StoryRingChart } from './trading-story-v3';

export const RETAIL_STORE_STORY_SUBTYPE = 'RETAIL_STORE';
export const RETAIL_STORY_SHARE_TEXT = 'Net sales';
export const RETAIL_STORY_WATERMARK_PREFIX = 'rtl-v3';

export const RETAIL_STORY_TITLES: Record<StoryPageViewModel['pageId'], string> = {
  P1: 'The Business Moment',
  P2: 'A Business in Motion',
  P3: 'What the Business Earned',
  P4: 'Money Moving',
  P5: 'The Work Behind It',
  P6: 'The People Behind It',
  P7: 'What Carries Forward',
  P8: 'The Story So Far',
};

export function isRetailStoreStorySubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === RETAIL_STORE_STORY_SUBTYPE;
}

export interface RetailStoryArgs {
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

export interface RetailStoryFacts {
  netSales: number | null;
  grossSales: number | null;
  returns: number | null;
  itemizedSales: number | null;
  unitemizedSales: number | null;
  billCount: number;
  itemizedBills: number;
  unitemizedBills: number;
  collections: number | null;
  payments: number | null;
  purchases: number | null;
  purchaseCount: number;
  openAr: number;
  overdueAr: number;
  undatedOpenAr: number;
  openAp: number;
  gstOutput: number | null;
  itemsMoved: number | null;
  unitsBilled: number | null;
  parkedHolds: number;
  parkedHoldAmount: number | null;
  openPurchaseOrders: number;
  lowStockSkus: number;
  pendingReturns: number;
  namedPartyCount: number;
  walkInShare: number | null;
  events: number;
  counterparties: Array<{ name: string; role: 'customer' | 'supplier'; sales: number; open: number }>;
  topCategories: Array<{ name: string; amount: number }>;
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
    !isParkedRetailSale(row)
  );
}

function namedParty(value: string | null | undefined): boolean {
  const name = String(value ?? '').trim().toLowerCase();
  return name.length > 0 && !['walk-in', 'anonymous', 'guest', 'walk in'].includes(name);
}

/** ₹ with Indian grouping; null → "Not recorded" (never a fabricated zero). */
export function fmtRetailMoney(value: number | null, currency = 'INR', missing = 'Not recorded'): string {
  if (value == null) return missing;
  const text = Number(value.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return currency === 'INR' ? `₹${text}` : `${currency} ${text}`;
}

function count(value: number | null, missing = 'Not recorded'): string {
  return value == null ? missing : String(value);
}

function recordedSum(rows: OperatingEventRow[]): number | null {
  if (rows.length === 0) return null;
  return rows.reduce((total, row) => total + n(row.amount), 0);
}

function settledAgainst(
  parent: OperatingEventRow,
  children: OperatingEventRow[],
  type: 'COLLECTION' | 'PAYMENT'
): number {
  if (['COLLECTED', 'PAID', 'SETTLED'].includes(parent.paymentStatus)) return n(parent.amount);
  return children
    .filter((child) => live(child) && child.eventType === type && child.parentEventId === parent.operatingEventId)
    .reduce((total, child) => total + n(child.amount), 0);
}

function remainingOf(
  parent: OperatingEventRow,
  children: OperatingEventRow[],
  type: 'COLLECTION' | 'PAYMENT',
  credits = 0
): number {
  if (['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED'].includes(parent.paymentStatus)) return 0;
  return Math.max(0, n(parent.amount) - settledAgainst(parent, children, type) - credits);
}

function isOverdue(dueAt: string | null | undefined, end: string): boolean {
  const due = day(dueAt);
  return Boolean(due) && due < end;
}

export function retailStoryFacts(args: RetailStoryArgs): RetailStoryFacts {
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const upToCutoff = args.events.filter((row) => day(row.occurredAt) <= end);
  const inPeriod = upToCutoff.filter((row) => day(row.occurredAt) >= start);
  const effective = inPeriod.filter(live);
  const liveCutoff = upToCutoff.filter(live);

  const sales = effective.filter((row) => row.eventType === 'SALE' || row.eventType === 'SERVICE');
  const saleIds = new Set(sales.map((row) => row.operatingEventId));
  const returnRows = effective.filter(
    (row) =>
      row.eventType === 'RETURN' &&
      row.parentEventId &&
      saleIds.has(row.parentEventId) &&
      (row.contract?.returnDirection == null || row.contract.returnDirection === 'CUSTOMER')
  );
  const credits = returnRows.reduce((total, row) => total + n(row.amount), 0);
  const gross = recordedSum(sales);
  const netSales = gross == null ? null : Math.max(0, gross - credits);
  const itemized = sales.filter((row) => row.contract?.entryMode === 'ITEMIZED');
  const unitemized = sales.filter((row) => row.contract?.entryMode === 'QUICK' || row.contract?.entryMode == null);

  const collections = recordedSum(effective.filter((row) => row.eventType === 'COLLECTION'));
  const payments = recordedSum(effective.filter((row) => row.eventType === 'PAYMENT'));
  const purchaseRows = effective.filter((row) => row.eventType === 'PURCHASE');
  const purchases = recordedSum(purchaseRows);

  let openAr = 0;
  let overdueAr = 0;
  let undatedOpenAr = 0;
  for (const sale of liveCutoff.filter((row) => row.eventType === 'SALE' || row.eventType === 'SERVICE')) {
    const returned = liveCutoff
      .filter((row) => row.eventType === 'RETURN' && row.parentEventId === sale.operatingEventId)
      .reduce((total, row) => total + n(row.amount), 0);
    const open = remainingOf(sale, liveCutoff, 'COLLECTION', returned);
    if (!(open > 0)) continue;
    openAr += open;
    if (!day(sale.dueAt)) undatedOpenAr += open;
    else if (isOverdue(sale.dueAt, end)) overdueAr += open;
  }
  let openAp = 0;
  for (const bill of liveCutoff.filter((row) => row.eventType === 'PURCHASE' || row.eventType === 'SPEND')) {
    openAp += remainingOf(bill, liveCutoff, 'PAYMENT');
  }

  const gstRows = effective.filter((row) => row.contract?.gst?.gstTotal);
  const gstOutput = gstRows.length === 0 ? null : gstRows.reduce((total, row) => total + n(row.contract?.gst?.gstTotal), 0);

  const billedQty = itemized.reduce(
    (total, row) => total + (row.lines ?? []).reduce((sum, line) => sum + n(line.quantity), 0),
    0
  );
  const stockMoves = effective.filter((row) => row.eventType === 'STOCK' || (row.eventType === 'PURCHASE' && row.contract?.receiptState && row.contract.receiptState !== 'AWAITING'));
  const movedFromStock = stockMoves.reduce((total, row) => {
    if (row.eventType === 'STOCK') return total + Math.abs(n(row.quantity ?? row.contract?.declaredQuantity));
    return total + (row.lines ?? []).reduce((sum, line) => sum + n(line.quantity), 0);
  }, 0);
  const itemsMoved = billedQty === 0 && movedFromStock === 0 ? null : billedQty + movedFromStock;

  const parked = inPeriod.filter((row) => isParkedRetailSale(row) && row.contract?.parkedBillStatus !== 'VOIDED');
  const parkedAmount = parked.length === 0 ? null : parked.reduce((total, row) => total + n(row.amount), 0);

  const openPurchaseOrders = liveCutoff.filter(
    (row) =>
      row.eventType === 'ORDER' &&
      row.contract?.orderSide === 'PURCHASE' &&
      row.contract?.orderStatus !== 'CANCELLED' &&
      row.contract?.orderStatus !== 'COMPLETED'
  ).length;

  const positions = stockPositions(
    liveCutoff.map((row) => ({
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
      lines: row.lines ?? [],
      contract: row.contract ?? null,
      master: row.master ?? null,
    }))
  );
  const lowStockSkus = positions.filter(
    (pos) => pos.reorderPoint != null && Number.isFinite(pos.reorderPoint) && pos.onHand < pos.reorderPoint
  ).length;

  const pendingReturns = liveCutoff.filter(
    (row) =>
      (row.eventType === 'RETURN' && row.contract?.goodsOutcome === 'PENDING_INSPECTION') ||
      (row.eventType === 'STOCK' && row.contract?.stockReason === 'return' && row.contract?.goodsOutcome === 'PENDING_INSPECTION')
  ).length;

  const namedSales = sales.filter((row) => namedParty(row.counterpartyName));
  const walkInShare = sales.length === 0 ? null : Math.round(((sales.length - namedSales.length) / sales.length) * 100);

  const counterpartyMap = new Map<string, { name: string; role: 'customer' | 'supplier'; sales: number; open: number }>();
  for (const sale of sales) {
    if (!namedParty(sale.counterpartyName)) continue;
    const key = sale.counterpartyName!.trim().toLowerCase();
    const current = counterpartyMap.get(key) ?? { name: sale.counterpartyName!.trim(), role: 'customer' as const, sales: 0, open: 0 };
    current.sales += n(sale.amount);
    current.open += remainingOf(sale, liveCutoff, 'COLLECTION');
    counterpartyMap.set(key, current);
  }
  for (const bill of liveCutoff.filter((row) => row.eventType === 'PURCHASE' && namedParty(row.counterpartyName))) {
    const key = `sup:${bill.counterpartyName!.trim().toLowerCase()}`;
    const current = counterpartyMap.get(key) ?? { name: bill.counterpartyName!.trim(), role: 'supplier' as const, sales: 0, open: 0 };
    current.sales += n(bill.amount);
    current.open += remainingOf(bill, liveCutoff, 'PAYMENT');
    counterpartyMap.set(key, current);
  }

  const categoryMap = new Map<string, number>();
  for (const sale of itemized) {
    for (const line of sale.lines ?? []) {
      const name = line.itemName?.trim();
      if (!name) continue;
      categoryMap.set(name, (categoryMap.get(name) ?? 0) + n(line.quantity) * n(line.unitPrice));
    }
  }

  return {
    netSales,
    grossSales: gross,
    returns: returnRows.length === 0 ? null : credits,
    itemizedSales: recordedSum(itemized),
    unitemizedSales: recordedSum(unitemized),
    billCount: sales.length,
    itemizedBills: itemized.length,
    unitemizedBills: unitemized.length,
    collections,
    payments,
    purchases,
    purchaseCount: purchaseRows.length,
    openAr,
    overdueAr,
    undatedOpenAr,
    openAp,
    gstOutput: args.includeGst ? gstOutput : null,
    itemsMoved,
    unitsBilled: itemized.length === 0 ? null : billedQty,
    parkedHolds: parked.length,
    parkedHoldAmount: parkedAmount,
    openPurchaseOrders,
    lowStockSkus,
    pendingReturns,
    namedPartyCount: namedSales.length + [...counterpartyMap.values()].filter((row) => row.role === 'supplier').length,
    walkInShare,
    events: effective.length,
    counterparties: [...counterpartyMap.values()],
    topCategories: [...categoryMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amount]) => ({ name, amount })),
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
  return { pageId, title: RETAIL_STORY_TITLES[pageId], hero, cards, narrative, sourceRefs, state, chart };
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
 * Retail Store Story P1–P8 (Harbor Mart). Net sales after returns vs a money target
 * when `monthlyTarget` is configured. Unitemized (quick amount) sales are shown
 * separately and never invent SKU movement.
 */
export function composeRetailStoreStoryPages(args: RetailStoryArgs): StoryPageViewModel[] {
  const f = retailStoryFacts(args);
  const cur = args.currency;
  const money = (v: number | null, missing?: string) => fmtRetailMoney(v, cur, missing);
  const start = args.start.slice(0, 10);
  const end = args.end.slice(0, 10);
  const nothing = f.events === 0 && f.parkedHolds === 0;
  const target = args.monthlyTarget != null && args.monthlyTarget > 0 ? args.monthlyTarget : null;
  const ring = targetRing(f.netSales, target, money(target));
  const hero = (value: number | null): StoryPageViewModel['hero'] => ({
    metricId: null,
    value,
    label: RETAIL_STORY_SHARE_TEXT,
    unit: 'INR',
  });
  const empty: StoryPageViewModel['state'] = nothing ? 'empty' : f.netSales == null ? 'partial' : 'ready';

  const returnText =
    f.returns == null
      ? `${money(f.netSales)} net sales recorded.`
      : `Net sales after ${money(f.returns)} returns — gross ${money(f.grossSales)}.`;
  const mixText =
    f.unitemizedBills === 0
      ? f.itemizedBills === 0
        ? 'No itemized or unitemized bills in this period.'
        : 'Itemized bills only.'
      : f.itemizedBills === 0
        ? `Unitemized (quick amount) bills only · ${money(f.unitemizedSales)} with no SKU movement.`
        : `Itemized and unitemized bills · ${money(f.unitemizedSales)} unitemized shown separately.`;
  const walkInText =
    f.walkInShare == null
      ? 'No named or walk-in parties recorded.'
      : `${f.namedPartyCount} named credit customers and suppliers showed up — walk-ins counted separately${
          f.walkInShare > 0 ? ` (${f.walkInShare}% walk-in, no customer record)` : ''
        }.`;
  const overdueText =
    f.overdueAr > 0 || f.undatedOpenAr > 0
      ? `${money(f.overdueAr > 0 ? f.overdueAr : null, money(0))} is overdue — due date passed. ${money(
          f.undatedOpenAr > 0 ? f.undatedOpenAr : null,
          money(0)
        )} more is open with no due date, so not called overdue.`
      : f.openAr > 0
        ? `${money(f.openAr)} is open to collect, none overdue.`
        : 'Nothing is open to collect at cutoff.';

  return [
    page(
      'P1',
      hero(nothing ? null : f.netSales),
      [
        { label: 'Bills', value: String(f.billCount) },
        { label: 'Collected', value: money(f.collections) },
        { label: 'Period', value: args.periodLabel },
      ],
      [
        nothing
          ? `Nothing was recorded for ${args.businessName} in this period.`
          : `${money(f.netSales)} net sales recorded at ${args.businessName}. ${f.billCount} bills, ${f.purchaseCount} purchases and ${count(f.itemsMoved)} items moved made up this period.`,
      ],
      ids(args.events, start, end, ['SALE', 'PURCHASE', 'STOCK', 'COLLECTION']),
      empty
    ),
    page(
      'P2',
      hero(f.netSales),
      [
        { label: 'Bills', value: String(f.billCount) },
        { label: 'Purchases', value: String(f.purchaseCount) },
        { label: 'Items moved', value: count(f.itemsMoved) },
        { label: 'Returns', value: money(f.returns) },
      ],
      [
        nothing
          ? `No floor activity was recorded for ${args.businessName} in this period.`
          : `From shelf to till, as recorded. ${returnText}`,
      ],
      ids(args.events, start, end, ['SALE', 'PURCHASE', 'STOCK', 'RETURN', 'ORDER']),
      empty
    ),
    page(
      'P3',
      hero(f.netSales),
      [
        { label: 'Bills', value: String(f.billCount) },
        { label: 'Itemized', value: money(f.itemizedSales) },
        { label: 'Unitemized', value: money(f.unitemizedSales) },
        ...f.topCategories.map((row) => ({ label: row.name, value: money(row.amount) })),
      ],
      [returnText, mixText],
      ids(args.events, start, end, ['SALE', 'RETURN']),
      empty,
      ring
    ),
    page(
      'P4',
      { metricId: null, value: f.collections, label: 'Collected', unit: 'INR' },
      [
        { label: 'To collect (AR)', value: money(f.openAr > 0 ? f.openAr : f.collections == null && f.openAr === 0 ? null : f.openAr) },
        { label: 'Paid to suppliers', value: money(f.payments) },
        { label: 'To pay (AP)', value: money(f.openAp > 0 ? f.openAp : f.payments == null && f.openAp === 0 ? null : f.openAp) },
        ...(f.gstOutput != null ? [{ label: 'GST snapshot', value: money(f.gstOutput) }] : []),
      ],
      [
        `${money(f.collections)} collected at the till · ${money(f.payments)} paid to suppliers.`,
        'Collections − payments, not profit, not bank balance. GST is a recorded snapshot, not tax due.',
      ],
      ids(args.events, start, end, ['COLLECTION', 'PAYMENT', 'SALE', 'PURCHASE', 'SPEND']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      'P5',
      { metricId: null, value: f.purchases, label: 'Purchases', unit: 'INR' },
      [
        { label: 'Purchases', value: String(f.purchaseCount) },
        { label: 'Units billed', value: count(f.unitsBilled) },
        { label: 'Items moved', value: count(f.itemsMoved) },
      ],
      [
        f.purchaseCount === 0
          ? 'No purchases were recorded in this period.'
          : `${money(f.purchases)} bought from suppliers this period — ${f.purchaseCount} purchases.`,
        'Opening stock unverified is left blank — movement is shown, no closing stock invented.',
      ],
      ids(args.events, start, end, ['PURCHASE', 'STOCK', 'SALE', 'ORDER']),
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
      [walkInText],
      ids(args.events, start, end, ['SALE', 'PURCHASE', 'COLLECTION', 'PAYMENT']),
      nothing ? 'empty' : 'ready'
    ),
    page(
      'P7',
      { metricId: null, value: f.overdueAr > 0 ? f.overdueAr : f.openAr, label: f.overdueAr > 0 ? 'Overdue' : 'Open AR', unit: 'INR' },
      [
        { label: 'Overdue', value: money(f.overdueAr > 0 ? f.overdueAr : 0) },
        { label: 'Open, no due date', value: money(f.undatedOpenAr > 0 ? f.undatedOpenAr : 0) },
        { label: 'Layaways not yet billed', value: f.parkedHolds === 0 ? 'None' : `${f.parkedHolds} holds · ${money(f.parkedHoldAmount)}` },
        { label: 'POs not yet received', value: String(f.openPurchaseOrders) },
        { label: 'Low-stock SKUs', value: String(f.lowStockSkus) },
        { label: 'Pending returns', value: String(f.pendingReturns) },
        { label: 'To collect / to pay', value: `AR ${money(f.openAr)} · AP ${money(f.openAp)}` },
      ],
      [overdueText],
      args.events
        .filter((row) => day(row.occurredAt) <= end && (isParkedRetailSale(row) || live(row)))
        .map((row) => row.operatingEventId)
        .slice(0, 40),
      nothing && f.parkedHolds === 0 ? 'empty' : 'ready'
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
          : `Some activity became cash. Some commitments carried forward. This chapter ends here; the next one has already begun.`,
      ],
      args.events.filter((row) => day(row.occurredAt) >= start && day(row.occurredAt) <= end).map((row) => row.operatingEventId).slice(0, 40),
      empty
    ),
  ];
}

export interface RetailEventDbRow {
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

export function retailEventsFromRows(rows: RetailEventDbRow[], currency: string): OperatingEventRow[] {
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
      master: (payload.master as OperatingEventRow['master']) ?? null,
    };
  });
}

export function composeRetailSnapshot(input: {
  momentId: string;
  title: string;
  currency: string;
  events: OperatingEventRow[];
  start: string;
  end: string;
  monthlyTarget?: number | null;
  targetMetric?: string | null;
}): StorySnapshot {
  const args: RetailStoryArgs = {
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
  const facts = retailStoryFacts(args);
  const pages = composeRetailStoreStoryPages(args);
  const composer = getStoryComposer('RETAIL_FOOD_CONSUMER');
  const metrics: Record<string, string | number> = {
    bills: facts.billCount,
  };
  if (facts.netSales != null) metrics.netSales = facts.netSales;
  if (facts.collections != null) metrics.collected = facts.collections;
  return {
    identity: {
      momentId: input.momentId,
      title: input.title,
      momentTypeCode: RETAIL_STORE_STORY_SUBTYPE,
      groupFamily: null,
      familyProfile: 'RETAIL_FOOD_CONSUMER',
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
    chapters: [...RETAIL_STORY_CHAPTERS],
    display: composer,
  };
}
