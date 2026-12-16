/**
 * P3 widget projection + source drill-down.
 *
 * Callers: api/v1/router.ts GET /business/moments/:momentId/widgets and
 *   GET /business/moments/:momentId/widgets/:widgetId/sources (added next to /ledger).
 * Existing ledger-projection.ts only covers AR/AP/stock — not Pulse/Moments/Life/Memory
 * widget contracts. Reads operating_event + OperatingProjection; writes none.
 * User: "For financial totals, the widget value must reconcile to the same eligible
 * source records returned by its drill-down."
 * User: "Preserve company, Moment, role, currency, period and asOf filters."
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertCompanyMomentAccess, assertFinanceVisible } from './membership';
import {
  getOperatingProjection,
  matchesOperatingStatus,
  resolveOperatingRange,
  type OperatingProjectionQuery,
} from './operating-service';
import type { OperatingEventRow, OperatingProjection, OperatingRole } from './operating-catalog';
import { financeVisibleFor } from './operating-catalog';
import { manufacturingWidgetDetail, type ManufacturingWidgetDetail } from './operating-manufacturing-p1';
import { consumerWidgetDetail, type ConsumerWidgetDetail } from './operating-consumer-service-p1';
import { getMomentLedgerProjection } from './ledger-projection';
import { attributedSalesTotal, marketingProgress } from './operating-marketing';
import {
  widgetsForSubtype,
  widgetById,
  coverageMatrix,
  MARKETING_WIDGET_IDS,
  MANUFACTURING_CORE_WIDGET_IDS,
  RETAIL_CORE_WIDGET_IDS,
  RESTAURANT_CORE_WIDGET_IDS,
  CONSUMER_CORE_WIDGET_IDS,
  canonicalManufacturingWidgetId,
} from './operating-widget-catalog';
import {
  type WidgetInstance,
  type CoverageStatus,
  filterEligible,
  sumAmounts,
  resolveCoverage,
  coverageValue,
  money,
  num,
  isEffectiveForAnalytics,
} from './operating-widget-engine';

export type WidgetsProjection = {
  momentId: string;
  familyCode: string;
  subtype: string;
  currency: string;
  role: OperatingRole;
  financeVisible: boolean;
  postingComplete: boolean;
  residualIncomplete: boolean;
  coverageMatrix: ReturnType<typeof coverageMatrix>;
  widgets: WidgetInstance[];
  marketingContract?: { widgetIds: readonly string[]; count: number };
  manufacturingContract?: { widgetIds: readonly string[]; count: number };
  retailContract?: { widgetIds: readonly string[]; count: number };
  restaurantContract?: { widgetIds: readonly string[]; count: number };
  consumerContract?: { widgetIds: readonly string[]; count: number };
};

export type WidgetSources = {
  widgetId: string;
  formula: string;
  coverage: CoverageStatus;
  reconciledTotal: string | number | null;
  sources: Array<{
    sourceEventId: string;
    eventType: string;
    title: string;
    amount: string | null;
    occurredAt: string;
    ledgerStatus: string | null;
    /** MKT-ATTRIBUTION only: attributed sales on the result row (observational, never revenue). */
    attributedSales?: string | null;
    /** MKT-ATTRIBUTION only: result metric code (e.g. ORDERS, LEADS). */
    metricCode?: string | null;
    /** MKT-ATTRIBUTION only: always true — the figure is a campaign observation, not a ledger posting. */
    observational?: boolean;
  }>;
  /**
   * Manufacturing P1 drill-down extras (present only on Manufacturing L01 / L04 / P02 / P04 / M03 / M04):
   * low stock, BOM shortages, per-warehouse balances, costing totals, batch costs, job P&L, open quotes.
   */
  manufacturing?: ManufacturingWidgetDetail;
  /**
   * Consumer Services P1 View-all extras (CONSUMER_SERVICE L01 / L04 / M02 / M03 / M04 / P02 / ME03):
   * IST schedule + slot grid, staff utilization / commission, low stock, packages, clients, win-back.
   */
  consumer?: ConsumerWidgetDetail;
};

/** Event types an Own Business Campaign never shows in any widget drill-down (v5.1 AT-11). */
export const MARKETING_OWN_HIDDEN_SOURCE_TYPES = ['SALE', 'INVOICE', 'COLLECTION'] as const;

/**
 * Widget drill-down rows. Consumer Services widgets total over the moment's full history, so the
 * source list is unpaged too (a 500-row page would drift from the widget total).
 */
export function widgetSourcesLimitClause(subtype: string | null | undefined): string {
  return String(subtype ?? '').toUpperCase() === 'CONSUMER_SERVICE' ? '' : 'LIMIT 500';
}

/** Own Business drill-downs never surface client billing rows; every other subtype is untouched. */
export function widgetSourceAllowedForSubtype(subtype: string | null | undefined, eventType: string): boolean {
  if (String(subtype ?? '').toUpperCase() !== 'OWN_BUSINESS_CAMPAIGN') return true;
  return !(MARKETING_OWN_HIDDEN_SOURCE_TYPES as readonly string[]).includes(String(eventType).toUpperCase());
}

/** Manufacturing + Retail Store projection: hide P06 when GST is off. Catalog aliases (H01–H04) stay. */
export function manufacturingWidgetsForProjection(
  familyCode: string,
  subtype: string,
  gstTracking: string | null | undefined
) {
  const widgets = widgetsForSubtype(familyCode, subtype);
  const hideGstOff =
    familyCode === 'MANUFACTURING_PRODUCTION' ||
    String(subtype).toUpperCase() === 'RETAIL_STORE' ||
    String(subtype).toUpperCase() === 'RESTAURANT_FOOD' ||
    String(subtype).toUpperCase() === 'CONSUMER_SERVICE';
  if (!hideGstOff) return widgets;
  if (String(gstTracking ?? '').toUpperCase() === 'YES') return widgets;
  return widgets.filter((w) => w.widgetId !== 'P06');
}

/**
 * MKT-ATTRIBUTION source row: only RESULT / PROGRESS rows that carry attributed sales or an
 * ORDERS metric count. The row amount is the attributed figure (observational) — never revenue.
 */
export function attributionSourceRow(row: {
  event_type: string;
  amount: string | null;
  attributed_sales?: string | null;
  metric_code?: string | null;
}): { amount: string | null; attributedSales: string | null; metricCode: string | null; observational: true } | null {
  const type = String(row.event_type).toUpperCase();
  if (type !== 'RESULT' && type !== 'PROGRESS') return null;
  const metricCode = row.metric_code ? String(row.metric_code).toUpperCase() : null;
  const attributed = row.attributed_sales != null && row.attributed_sales !== '' ? String(row.attributed_sales) : null;
  if (attributed == null && metricCode !== 'ORDERS') return null;
  return {
    amount: attributed,
    attributedSales: attributed,
    metricCode,
    observational: true,
  };
}

function metric(
  key: string,
  label: string,
  raw: number | string | null,
  coverage: CoverageStatus,
  unit: string | null = null
) {
  return { key, label, value: coverageValue(coverage, raw), unit, coverage };
}

function projectOne(
  def: ReturnType<typeof widgetsForSubtype>[number],
  args: {
    projection: OperatingProjection;
    events: OperatingEventRow[];
    postingComplete: boolean;
    residualIncomplete: boolean;
    visible: boolean;
  }
): WidgetInstance {
  const { projection: p, events, postingComplete, residualIncomplete, visible } = args;
  const financeBlocked = def.financeOnly && !visible;
  const eligible = filterEligible(events, def.eligibleEventTypes);
  const sourceEventIds = eligible.map((e) => e.operatingEventId);

  const baseCoverage = resolveCoverage({
    eligibleCount: def.eligibleEventTypes.length === 0 ? 1 : eligible.length,
    measuredValue: def.eligibleEventTypes.length === 0 ? 1 : sumAmounts(eligible),
    postingComplete: def.financeOnly ? postingComplete : true,
    residualIncomplete: def.financeOnly ? residualIncomplete : false,
    forceUnavailable: financeBlocked,
  });

  let metrics = [
    metric('records', 'Records', eligible.length, eligible.length === 0 ? 'UNAVAILABLE' : 'COMPLETE', 'count'),
  ];
  let coverage: CoverageStatus = baseCoverage;
  let why: string | null = null;

  if (financeBlocked) {
    metrics = [metric('value', 'Value', null, 'UNAVAILABLE', null)];
    coverage = 'UNAVAILABLE';
    why = 'Finance figures are visible to owner, finance, and approver roles.';
  } else if (def.widgetId === 'P01') {
    const budgetConfigured = p.budget?.configured === true;
    const targetConfigured = p.target?.configured === true;
    const budgetCov = resolveCoverage({
      eligibleCount: budgetConfigured ? 1 : 0,
      measuredValue: budgetConfigured ? num(p.budget?.amount) : null,
      postingComplete,
      residualIncomplete,
    });
    const targetCov = resolveCoverage({
      eligibleCount: targetConfigured ? 1 : 0,
      measuredValue: targetConfigured ? num(p.target?.value) : null,
      postingComplete,
      residualIncomplete,
    });
    metrics = [
      metric('budget', 'Budget', budgetConfigured ? p.budget!.amount : null, budgetCov),
      metric('spent', 'Spent', budgetConfigured ? p.budget!.spent : null, budgetCov),
      metric('target', 'Target', targetConfigured ? p.target!.value : null, targetCov),
      metric('progress', 'Progress', targetConfigured ? p.target!.progress : null, targetCov),
    ];
    coverage = budgetConfigured || targetConfigured ? 'COMPLETE' : 'UNAVAILABLE';
    why = coverage === 'UNAVAILABLE' ? 'Set a target and budget to measure progress.' : null;
  } else if (def.widgetId === 'P02') {
    const sales = p.finance ? num(p.finance.sales) : null;
    const cov = resolveCoverage({
      eligibleCount: eligible.length,
      measuredValue: sales,
      postingComplete,
      residualIncomplete,
      forceUnavailable: !p.finance,
    });
    metrics = [
      metric('sales', 'Sales', p.finance?.sales ?? null, cov),
      metric('received', 'Received', p.finance?.received ?? null, cov),
      metric('outstanding', 'Outstanding', p.finance?.outstanding ?? null, cov),
      metric('payable', 'Payable', p.finance?.payable ?? null, cov),
    ];
    coverage = cov;
  } else if (def.widgetId === 'P03') {
    const open = p.paymentReadiness.length;
    const overdue = p.paymentReadiness.filter((r) => r.dueBucket === 'OVERDUE').length;
    metrics = [
      metric('open', 'Open', open, 'COMPLETE', 'count'),
      metric('overdue', 'Overdue', overdue, 'COMPLETE', 'count'),
    ];
    coverage = 'COMPLETE';
  } else if (def.widgetId === 'P04') {
    metrics = [
      metric('open', 'Open items', p.attention.length, 'COMPLETE', 'count'),
      metric('high', 'High priority', p.attention.filter((a) => a.severity === 'HIGH').length, 'COMPLETE', 'count'),
    ];
    coverage = 'COMPLETE';
  } else if (def.widgetId === 'P05') {
    metrics = [metric('records', 'Records', eligible.length, eligible.length === 0 ? 'ZERO' : 'COMPLETE', 'count')];
    coverage = eligible.length === 0 ? 'ZERO' : 'COMPLETE';
  } else if (def.widgetId === 'L03' || def.widgetId === 'ME02' || def.widgetId === 'M04') {
    const total = sumAmounts(eligible);
    const cov = resolveCoverage({
      eligibleCount: eligible.length,
      measuredValue: total,
      postingComplete,
      residualIncomplete,
    });
    metrics = [
      metric('total', 'Total', eligible.length === 0 ? null : money(total), cov),
      metric('records', 'Records', eligible.length, eligible.length === 0 ? 'UNAVAILABLE' : 'COMPLETE', 'count'),
    ];
    coverage = cov;
  } else if (def.widgetId === 'MKT-RESULTS') {
    const measured = marketingProgress(events, p.target?.metric || 'LEADS');
    const targetSeeded = p.target?.configured === true && eligible.length === 0 && measured.coverage === 'N/A';
    const unavailable = measured.coverage === 'N/A' && !targetSeeded;
    const cov = resolveCoverage({
      eligibleCount: unavailable ? 0 : targetSeeded ? 1 : eligible.length,
      measuredValue: unavailable ? null : targetSeeded ? 0 : measured.progress,
    });
    metrics = [metric('progress', 'Progress', unavailable ? null : targetSeeded ? 0 : measured.progress, cov)];
    coverage = cov;
    why = unavailable ? 'Result coverage is N/A (mixed units or empty).' : targetSeeded ? null : null;
  } else if (def.widgetId === 'MKT-ATTRIBUTION') {
    const sales = attributedSalesTotal(events);
    const cov = resolveCoverage({
      eligibleCount: sales == null ? 0 : 1,
      measuredValue: sales,
      postingComplete,
      residualIncomplete,
    });
    metrics = [metric('attributedSales', 'Attributed sales', sales == null ? null : money(sales), cov)];
    coverage = cov;
    why = 'Observational only — never booked as accounting revenue.';
  } else if (def.widgetId === 'DD-GST' || def.widgetId === 'P06') {
    if (financeBlocked || p.gstTracking !== 'YES') {
      metrics = [
        metric('tax', 'Tax', null, 'UNAVAILABLE'),
        metric('registration', 'Registration', p.gstRegistration || null, 'UNAVAILABLE'),
        metric('state', 'Business state', p.gstState || null, 'UNAVAILABLE'),
      ];
      coverage = 'UNAVAILABLE';
      why = 'GST tracking is off for this moment, so tax is not computed on new records.';
    } else if (p.gstPosition) {
      const pos = p.gstPosition;
      metrics = [
        metric('output', 'Output GST', pos.outputGst ?? null, 'COMPLETE'),
        metric('input', 'Input GST', pos.inputGst ?? null, 'COMPLETE'),
        metric('net', 'Net', pos.difference ?? null, 'COMPLETE'),
        metric('records', 'Taxed records', eligible.length, eligible.length === 0 ? 'PARTIAL' : 'COMPLETE', 'count'),
      ];
      coverage = eligible.length === 0 ? 'PARTIAL' : 'COMPLETE';
      why = eligible.length === 0 ? 'GST is tracked but no taxed records are posted yet.' : null;
    } else {
      metrics = [
        metric('tax', 'Tax', null, 'UNAVAILABLE'),
        metric('registration', 'Registration', p.gstRegistration || null, 'PARTIAL'),
      ];
      coverage = 'PARTIAL';
      why = 'GST is tracked; post sales or purchases to build a position.';
    }
  } else if (def.widgetId === 'DD-PEOPLE') {
    const peopleCount = p.participants?.length ?? 0;
    const channelCount = p.life?.channels?.length ?? 0;
    const peopleCov: CoverageStatus = peopleCount > 0 ? 'COMPLETE' : 'PARTIAL';
    metrics = [
      metric('people', 'People', peopleCount, peopleCov, 'count'),
      metric('channels', 'Channels', channelCount, channelCount > 0 ? 'COMPLETE' : 'PARTIAL', 'count'),
      metric('dealers', 'Network', peopleCount, peopleCov, 'count'),
    ];
    coverage = peopleCount > 0 || channelCount > 0 ? 'PARTIAL' : 'UNAVAILABLE';
    why =
      peopleCount === 0
        ? 'Add people in setup or invite routes to see your network here.'
        : channelCount === 0
          ? 'Select channels in setup to label routes and dealers.'
          : null;
  } else if (def.eligibleEventTypes.length === 0) {
    metrics = [metric('configured', 'Configured', 1, 'COMPLETE', 'flag')];
    coverage = 'COMPLETE';
  } else {
    const total = sumAmounts(eligible);
    const cov = resolveCoverage({
      eligibleCount: eligible.length,
      measuredValue: total,
      postingComplete: def.financeOnly ? postingComplete : true,
      residualIncomplete: def.financeOnly ? residualIncomplete : false,
    });
    metrics = [
      metric('total', 'Total', eligible.length === 0 ? null : money(total), cov),
      metric('records', 'Records', eligible.length, eligible.length === 0 ? 'UNAVAILABLE' : 'COMPLETE', 'count'),
    ];
    coverage = cov;
  }

  return { ...def, metrics, sourceEventIds, coverage, why };
}

export async function getMomentWidgets(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  query?: OperatingProjectionQuery
): Promise<WidgetsProjection> {
  await assertCompanyMomentAccess(client, ctx, momentId);
  const projection = await getOperatingProjection(client, ctx, momentId, query);
  if ('retired' in projection && projection.retired) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
  }
  const p = projection as OperatingProjection;

  let postingComplete = true;
  let residualIncomplete = false;
  if (p.financeVisible) {
    try {
      const ledger = await getMomentLedgerProjection(client, ctx, momentId);
      postingComplete =
        ledger.accountsReceivable.complete &&
        ledger.accountsPayable.complete &&
        ledger.inventory.complete;
      residualIncomplete = !postingComplete;
    } catch {
      postingComplete = true;
    }
  }

  const events: OperatingEventRow[] = (p.activity ?? []).map((row) => ({
    operatingEventId: row.id,
    eventType: row.eventType,
    title: row.title,
    note: row.note,
    amount: row.amount,
    currencyCode: p.currency,
    counterpartyName: row.counterpartyName,
    channelName: row.channelName,
    paymentRelevance: 'NONE',
    paymentStatus: row.paymentStatus ?? 'NONE',
    approvalStatus: row.approvalStatus ?? 'NONE',
    submittedByUserId: '',
    decidedByUserId: null,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    quantity: row.quantity ?? null,
    unit: row.unit ?? null,
    ledgerStatus: null,
  }));

  if (events.length > 0) {
    const ids = events.map((e) => e.operatingEventId);
    const st = await client.query<{ operating_event_id: string; ledger_status: string | null }>(
      `SELECT operating_event_id, payload->>'ledgerStatus' AS ledger_status
       FROM business.operating_event
       WHERE operating_event_id = ANY($1::uuid[])`,
      [ids]
    );
    const map = new Map(st.rows.map((r) => [r.operating_event_id, r.ledger_status]));
    for (const e of events) {
      e.ledgerStatus = map.get(e.operatingEventId) === 'SUPERSEDED' ? 'SUPERSEDED' : null;
    }
  }

  const widgets = manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).map((d) =>
    projectOne(d, {
      projection: p,
      events,
      postingComplete,
      residualIncomplete,
      visible: p.financeVisible,
    })
  );

  return {
    momentId,
    familyCode: p.familyCode,
    subtype: p.subtype,
    currency: p.currency,
    role: p.role,
    financeVisible: p.financeVisible,
    postingComplete,
    residualIncomplete,
    coverageMatrix: coverageMatrix(p.familyCode, p.subtype),
    widgets,
    marketingContract:
      p.familyCode === 'MARKETING_CAMPAIGNS'
        ? { widgetIds: MARKETING_WIDGET_IDS, count: MARKETING_WIDGET_IDS.length }
        : undefined,
    manufacturingContract:
      p.familyCode === 'MANUFACTURING_PRODUCTION'
        ? {
            widgetIds: MANUFACTURING_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (MANUFACTURING_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    retailContract:
      p.subtype === 'RETAIL_STORE'
        ? {
            widgetIds: RETAIL_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (RETAIL_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    restaurantContract:
      p.subtype === 'RESTAURANT_FOOD'
        ? {
            widgetIds: RESTAURANT_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (RESTAURANT_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    consumerContract:
      p.subtype === 'CONSUMER_SERVICE'
        ? {
            widgetIds: CONSUMER_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (CONSUMER_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
  };
}

/** Period + status chips for a widget's source rows (pure; `now` injectable for tests). */
export function widgetSourceInScope(
  row: { occurred_at: Date; payment_status: string; approval_status: string; due_at?: string | null },
  query?: OperatingProjectionQuery,
  now: Date = new Date()
): boolean {
  const range = resolveOperatingRange(query, now);
  const at = row.occurred_at.getTime();
  if (range.from && at < range.from.getTime()) return false;
  if (range.to && at > range.to.getTime()) return false;
  return matchesOperatingStatus(
    {
      payment_status: row.payment_status,
      approval_status: row.approval_status,
      payload: row.due_at ? { dueAt: row.due_at } : null,
    },
    query?.status,
    now
  );
}

export async function getWidgetSources(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  widgetId: string,
  query?: OperatingProjectionQuery
): Promise<WidgetSources> {
  const def = widgetById(widgetId);
  if (!def) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Widget not found.', 404);

  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  if (def.financeOnly) assertFinanceVisible(scope);

  const bundle = await getMomentWidgets(client, ctx, momentId, query);
  const canonicalId = bundle.familyCode === 'MANUFACTURING_PRODUCTION' ? canonicalManufacturingWidgetId(widgetId) : widgetId;
  const widget = bundle.widgets.find((w) => w.widgetId === widgetId || w.widgetId === canonicalId);
  if (!widget) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Widget not applicable to this Moment subtype.', 400);
  }

  const projection = await getOperatingProjection(client, ctx, momentId, query);
  if ('retired' in projection && (projection as OperatingProjection).retired) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
  }
  const p = projection as OperatingProjection;

  const rows = await client.query<{
    operating_event_id: string;
    event_type: string;
    title: string;
    amount: string | null;
    occurred_at: Date;
    payment_status: string;
    approval_status: string;
    ledger_status: string | null;
    due_at: string | null;
    attributed_sales: string | null;
    metric_code: string | null;
    hold_status: string | null;
    parked_bill_status: string | null;
  }>(
    `SELECT operating_event_id, event_type, title, amount::text, occurred_at,
            payment_status, approval_status, payload->>'ledgerStatus' AS ledger_status,
            payload->>'dueAt' AS due_at,
            payload->>'attributedSales' AS attributed_sales,
            COALESCE(payload->>'metricCode', payload->>'metric') AS metric_code,
            payload->'contract'->>'holdStatus' AS hold_status,
            payload->'contract'->>'parkedBillStatus' AS parked_bill_status
     FROM business.operating_event
     WHERE moment_id = $1
     ORDER BY occurred_at DESC
     ${widgetSourcesLimitClause(p.subtype)}`,
    [momentId]
  );

  const sources = rows.rows
    .filter((r) =>
      isEffectiveForAnalytics({
        operatingEventId: r.operating_event_id,
        eventType: r.event_type,
        amount: r.amount,
        approvalStatus: r.approval_status,
        paymentStatus: r.payment_status,
        ledgerStatus: r.ledger_status === 'SUPERSEDED' ? 'SUPERSEDED' : null,
        contract: {
          holdStatus:
            r.hold_status === 'NONE' || r.hold_status === 'HELD' || r.hold_status === 'RELEASED'
              ? r.hold_status
              : null,
          parkedBillStatus:
            r.parked_bill_status === 'PARKED' || r.parked_bill_status === 'CHARGED' || r.parked_bill_status === 'VOIDED'
              ? r.parked_bill_status
              : null,
        },
      })
    )
    .filter((r) => (def.eligibleEventTypes.length === 0 ? false : def.eligibleEventTypes.includes(r.event_type)))
    // Own Business never leaks client billing rows (SALE / INVOICE / COLLECTION) into a drill-down.
    .filter((r) => widgetSourceAllowedForSubtype(p.subtype, r.event_type))
    // View-all sheets (Period / Status chips) narrow the source rows the same way the projection does.
    .filter((r) => widgetSourceInScope(r, query))
    .flatMap((r) => {
      const base = {
        sourceEventId: r.operating_event_id,
        eventType: r.event_type,
        title: r.title,
        amount: r.amount,
        occurredAt: r.occurred_at.toISOString(),
        ledgerStatus: r.ledger_status,
      };
      if (widgetId !== 'MKT-ATTRIBUTION') return [base];
      const attribution = attributionSourceRow(r);
      return attribution ? [{ ...base, ...attribution }] : [];
    });

  let reconciledTotal: string | number | null =
    widget.metrics.find((m) =>
      ['sales', 'total', 'progress', 'attributedSales'].includes(m.key)
    )?.value ??
    (sources.length === 0
      ? null
      : money(sources.reduce((total, row) => total + num(row.amount), 0)));

  if (widgetId === 'P02' && p.finance && widget.coverage === 'COMPLETE') {
    reconciledTotal = p.finance.sales;
  }

  const manufacturingDetail =
    bundle.familyCode === 'MANUFACTURING_PRODUCTION' ? manufacturingWidgetDetail(canonicalId, p.manufacturing) : null;
  const consumerDetail = p.subtype === 'CONSUMER_SERVICE' ? consumerWidgetDetail(widgetId, p.consumerService) : null;
  return {
    widgetId,
    formula: def.formula,
    coverage: widget.coverage,
    reconciledTotal,
    sources,
    ...(manufacturingDetail ? { manufacturing: manufacturingDetail } : {}),
    ...(consumerDetail ? { consumer: consumerDetail } : {}),
  };
}

/** Pure helper for unit tests. */
export function projectWidgetsFromProjection(args: {
  projection: OperatingProjection;
  events: OperatingEventRow[];
  postingComplete?: boolean;
  residualIncomplete?: boolean;
}): WidgetsProjection {
  const p = args.projection;
  const visible = financeVisibleFor(p.role);
  const widgets = manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).map((d) =>
    projectOne(d, {
      projection: p,
      events: args.events,
      postingComplete: args.postingComplete ?? true,
      residualIncomplete: args.residualIncomplete ?? false,
      visible,
    })
  );
  return {
    momentId: 'test',
    familyCode: p.familyCode,
    subtype: p.subtype,
    currency: p.currency,
    role: p.role,
    financeVisible: visible,
    postingComplete: args.postingComplete ?? true,
    residualIncomplete: args.residualIncomplete ?? false,
    coverageMatrix: coverageMatrix(p.familyCode, p.subtype),
    widgets,
    marketingContract:
      p.familyCode === 'MARKETING_CAMPAIGNS'
        ? { widgetIds: MARKETING_WIDGET_IDS, count: MARKETING_WIDGET_IDS.length }
        : undefined,
    manufacturingContract:
      p.familyCode === 'MANUFACTURING_PRODUCTION'
        ? {
            widgetIds: MANUFACTURING_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (MANUFACTURING_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    retailContract:
      p.subtype === 'RETAIL_STORE'
        ? {
            widgetIds: RETAIL_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (RETAIL_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    restaurantContract:
      p.subtype === 'RESTAURANT_FOOD'
        ? {
            widgetIds: RESTAURANT_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (RESTAURANT_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
    consumerContract:
      p.subtype === 'CONSUMER_SERVICE'
        ? {
            widgetIds: CONSUMER_CORE_WIDGET_IDS,
            count: manufacturingWidgetsForProjection(p.familyCode, p.subtype, p.gstTracking).filter((w) =>
              (CONSUMER_CORE_WIDGET_IDS as readonly string[]).includes(w.widgetId)
            ).length,
          }
        : undefined,
  };
}
