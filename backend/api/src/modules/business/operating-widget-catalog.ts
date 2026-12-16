/**
 * P3 widget-to-source contracts for all nine Business Moment subtypes.
 *
 * Callers: operating-widget-service.ts (widgetsForSubtype, widgetById, coverageMatrix),
 *   tests/business-p3-widget-analytics.test.ts, tests/business-p3-marketing-at.test.ts.
 * Not a duplicate of operating-board-metrics (prose tiles) — this is the formal
 * Widget ID / formula / drill-down contract layer required by P3.
 * Reads/writes: pure catalog constants (no DB).
 * User: "Every widget must define Widget ID, eligible event types, formula,
 * period/currency, role visibility, coverage rules, drill-down, assertions."
 * User: "Do not replace industry-specific widgets with generic financial summaries."
 */
import type { WidgetDefinition } from './operating-widget-engine';

const ALL_TRADING = ['TRADING_WHOLESALE', 'DISTRIBUTION_DEALERSHIP'] as const;
const ALL_RETAIL = ['RETAIL_STORE', 'RESTAURANT_FOOD', 'CONSUMER_SERVICE'] as const;
const ALL_MFG = ['STANDARD_PRODUCTION', 'MADE_TO_ORDER'] as const;
const ALL_MKT = ['CLIENT_CAMPAIGN', 'OWN_BUSINESS_CAMPAIGN'] as const;
const ALL_NINE = [...ALL_TRADING, ...ALL_RETAIL, ...ALL_MFG, ...ALL_MKT];

function def(
  partial: Omit<WidgetDefinition, 'periodPolicy' | 'currencyPolicy' | 'historicalRule'> &
    Partial<Pick<WidgetDefinition, 'periodPolicy' | 'currencyPolicy' | 'historicalRule'>>
): WidgetDefinition {
  return {
    periodPolicy: partial.periodPolicy ?? 'AS_OF_RANGE',
    currencyPolicy: partial.currencyPolicy ?? 'MOMENT_CURRENCY',
    historicalRule:
      partial.historicalRule ??
      'Null/unavailable when eligible posting coverage is incomplete or backfill residual > 0; genuine zero only when eligible sources exist and sum to 0.',
    ...partial,
  };
}

const PULSE: WidgetDefinition[] = [
  def({
    widgetId: 'P01',
    screen: 'PULSE',
    title: 'Target & Budget',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['BUDGET', 'TARGET', 'REVISION', 'SALE', 'SERVICE', 'INVOICE', 'SPEND', 'PURCHASE', 'RESULT', 'PROGRESS', 'PRODUCTION'],
    financeOnly: true,
    formula: 'Effective budget/target from prefs + REVISION(effectiveFrom≤asOf); progress from industry target basis',
  }),
  def({
    widgetId: 'P02',
    screen: 'PULSE',
    title: 'Finance',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'SERVICE', 'INVOICE', 'COLLECTION', 'PAYMENT', 'SPEND', 'PURCHASE', 'VENDOR_COST', 'RETURN'],
    financeOnly: true,
    formula: 'Net posted sales − credits; received=collections; AR/AP from open obligations; exclude SUPERSEDED/REVERSAL',
  }),
  def({
    widgetId: 'P03',
    screen: 'PULSE',
    title: 'Payment Readiness',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'SERVICE', 'INVOICE', 'SPEND', 'PURCHASE', 'VENDOR_COST', 'CUSTOMER_ORDER'],
    financeOnly: true,
    formula: 'Open PENDING/READY payables & receivables with due buckets',
  }),
  def({
    widgetId: 'P04',
    screen: 'PULSE',
    title: 'Attention',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['ACTIVITY', 'APPROVAL', 'ISSUE', 'SPEND', 'SALE', 'INVOICE', 'PURCHASE'],
    financeOnly: false,
    formula: 'Industry attention cards (ATT-*); counts of high/open/approvals/overdue',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'P05',
    screen: 'PULSE',
    title: 'Activity',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'PURCHASE', 'STOCK', 'PRODUCTION', 'ACTIVITY', 'RESULT', 'PROGRESS', 'SERVICE', 'ORDER'],
    financeOnly: false,
    formula: 'Count of effective operating events in period by type',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'P06',
    screen: 'PULSE',
    title: 'GST Position',
    familyCodes: ['MANUFACTURING_PRODUCTION', 'RETAIL_CONSUMER'],
    subtypes: [...ALL_MFG, 'RETAIL_STORE', 'RESTAURANT_FOOD', 'CONSUMER_SERVICE'],
    eligibleEventTypes: ['SALE', 'PURCHASE', 'INVOICE', 'RETURN', 'SERVICE'],
    financeOnly: true,
    formula: 'GST snapshots from posted sales/purchases; hidden when gstTracking is not YES; UNAVAILABLE when no snapshots',
  }),
];

const MOMENTS: WidgetDefinition[] = [
  def({
    widgetId: 'M01',
    screen: 'MOMENTS',
    title: 'Moment Identity',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: [],
    financeOnly: false,
    formula: 'Setup identity/party/description (prefs)',
    currencyPolicy: 'NA',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'M02',
    screen: 'MOMENTS',
    title: 'People',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: [],
    financeOnly: false,
    formula: 'Setup participants',
    currencyPolicy: 'NA',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'M03',
    screen: 'MOMENTS',
    title: 'Network & Channels',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'PURCHASE', 'ACTIVITY', 'RESULT'],
    financeOnly: false,
    formula: 'Counterparties + channels from prefs and events',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'M04',
    screen: 'MOMENTS',
    title: 'Open Commitments',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['ORDER', 'SHIPMENT', 'CUSTOMER_ORDER', 'ACTIVITY', 'SALE', 'SPEND', 'PURCHASE', 'APPOINTMENT'],
    financeOnly: true,
    formula: 'Open orders/activities/AR/AP commitments (industry-specific)',
  }),
];

const LIFE: WidgetDefinition[] = [
  def({
    widgetId: 'L01',
    screen: 'LIFE',
    title: 'Current Business',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: [],
    financeOnly: false,
    formula: 'Identity snapshot for the active period',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'L02',
    screen: 'LIFE',
    title: 'Channels / Orders',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'ORDER', 'CUSTOMER_ORDER', 'ACTIVITY', 'RESULT', 'SERVICE', 'APPOINTMENT'],
    financeOnly: false,
    formula: 'Channel activity or open orders (industry-specific)',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'L03',
    screen: 'LIFE',
    title: 'Money Moving',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'SERVICE', 'PAYMENT', 'COLLECTION', 'SPEND', 'VENDOR_COST', 'PURCHASE', 'INVOICE'],
    financeOnly: true,
    formula: 'Period money-moving events (exclude SUPERSEDED/REVERSAL)',
  }),
  def({
    widgetId: 'L04',
    screen: 'LIFE',
    title: 'Operations / Execution',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['ISSUE', 'STOCK', 'UPDATE', 'PRODUCTION', 'DELIVERY', 'ACTIVITY', 'PROGRESS', 'RESULT', 'SERVICE', 'APPOINTMENT'],
    financeOnly: false,
    formula: 'Execution events for the industry',
    currencyPolicy: 'NA',
  }),
];

const MEMORY: WidgetDefinition[] = [
  def({
    widgetId: 'ME01',
    screen: 'MEMORY',
    title: 'Monthly History',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'INVOICE', 'SPEND', 'PURCHASE', 'BUDGET', 'TARGET', 'REVISION', 'RESULT', 'SERVICE'],
    financeOnly: true,
    formula: 'Month buckets of net sales/costs from effective events',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'ME02',
    screen: 'MEMORY',
    title: 'Money History',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'SERVICE', 'PURCHASE', 'BUDGET', 'TARGET', 'SPEND', 'PAYMENT', 'COLLECTION', 'VENDOR_COST', 'INVOICE'],
    financeOnly: true,
    formula: 'Historical money events (effective only)',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'ME03',
    screen: 'MEMORY',
    title: 'People & Patterns',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['SALE', 'ACTIVITY', 'UPDATE', 'ISSUE', 'PAYMENT', 'COLLECTION'],
    financeOnly: false,
    formula: 'Actor × event history',
    currencyPolicy: 'NA',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'ME04',
    screen: 'MEMORY',
    title: 'Patterns & Decisions',
    familyCodes: ['TRADING_DISTRIBUTION', 'RETAIL_CONSUMER', 'MANUFACTURING_PRODUCTION', 'MARKETING_CAMPAIGNS'],
    subtypes: '*',
    eligibleEventTypes: ['ISSUE', 'APPROVAL', 'REVISION'],
    financeOnly: false,
    formula: 'Issues, approvals, revisions',
    currencyPolicy: 'NA',
    periodPolicy: 'ALL_TIME',
  }),
];

const INDUSTRY_EXTRA: WidgetDefinition[] = [
  def({
    widgetId: 'TW-ORDERS',
    screen: 'MOMENTS',
    title: 'Orders & Commitments',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['TRADING_WHOLESALE'],
    eligibleEventTypes: ['ORDER', 'CUSTOMER_ORDER', 'SHIPMENT', 'DELIVERY'],
    financeOnly: false,
    formula: 'Open/dispatched/delivered order quantities',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'TW-STOCK',
    screen: 'MOMENTS',
    title: 'Stock & Products',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['TRADING_WHOLESALE'],
    eligibleEventTypes: ['STOCK', 'PURCHASE', 'SALE'],
    financeOnly: false,
    formula: 'On-hand from stock + purchase receipts − sale issues; null when no movements',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'DD-ORDERS',
    screen: 'MOMENTS',
    title: 'Orders & Fulfilment',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: ['ORDER', 'SHIPMENT', 'DELIVERY'],
    financeOnly: false,
    formula: 'Dealership fulfilment pipeline',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'DD-STOCK',
    screen: 'MOMENTS',
    title: 'Stock & Consignment',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: ['STOCK', 'PURCHASE', 'SALE'],
    financeOnly: false,
    formula: 'Owned vs consignment positions when recorded',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'DD-ATTENTION',
    screen: 'PULSE',
    title: 'Distribution Attention',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: ['ACTIVITY', 'APPROVAL', 'ISSUE', 'ORDER', 'SHIPMENT', 'DELIVERY'],
    financeOnly: false,
    formula: 'Dealership ATT-* cards — routes, fulfilment, overdue; null when no eligible events',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'DD-GST',
    screen: 'PULSE',
    title: 'GST Position',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: ['SALE', 'PURCHASE', 'INVOICE', 'RETURN'],
    financeOnly: true,
    formula: 'GST snapshots from posted sales/purchases; UNAVAILABLE when gstTracking off or no snapshots',
  }),
  def({
    widgetId: 'DD-COMMITMENTS',
    screen: 'MOMENTS',
    title: 'Open Commitments',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: ['ORDER', 'SHIPMENT', 'DELIVERY', 'CUSTOMER_ORDER'],
    financeOnly: true,
    formula: 'Open dealership orders and in-flight fulfilment; missing coverage ≠ zero AR',
  }),
  def({
    widgetId: 'DD-PEOPLE',
    screen: 'MOMENTS',
    title: 'People & Network',
    familyCodes: ['TRADING_DISTRIBUTION'],
    subtypes: ['DISTRIBUTION_DEALERSHIP'],
    eligibleEventTypes: [],
    financeOnly: false,
    formula: 'Setup participants, routes, dealer network from prefs',
    currencyPolicy: 'NA',
    periodPolicy: 'ALL_TIME',
  }),
  def({
    widgetId: 'RT-SALES',
    screen: 'MOMENTS',
    title: 'Sales & Orders',
    familyCodes: ['RETAIL_CONSUMER'],
    subtypes: ['RETAIL_STORE', 'RESTAURANT_FOOD'],
    eligibleEventTypes: ['SALE', 'ORDER'],
    financeOnly: true,
    formula: 'Posted retail/restaurant sales (commitments excluded until SALE)',
  }),
  def({
    widgetId: 'RT-STOCK',
    screen: 'MOMENTS',
    title: 'Stock & Supplies',
    familyCodes: ['RETAIL_CONSUMER'],
    subtypes: ['RETAIL_STORE', 'RESTAURANT_FOOD'],
    eligibleEventTypes: ['STOCK', 'PURCHASE'],
    financeOnly: false,
    formula: 'Explicit stock + received purchases only',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'CS-SERVICES',
    screen: 'MOMENTS',
    title: 'Services',
    familyCodes: ['RETAIL_CONSUMER'],
    subtypes: ['CONSUMER_SERVICE'],
    eligibleEventTypes: ['SERVICE', 'SALE'],
    financeOnly: true,
    formula: 'Finalized service charges only',
  }),
  def({
    widgetId: 'CS-APPOINTMENTS',
    screen: 'MOMENTS',
    title: 'Appointments / Jobs',
    familyCodes: ['RETAIL_CONSUMER'],
    subtypes: ['CONSUMER_SERVICE'],
    eligibleEventTypes: ['APPOINTMENT'],
    financeOnly: false,
    formula: 'Bookings are commitments until SERVICE/SALE',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'MFG-ORDERS',
    screen: 'MOMENTS',
    title: 'Orders',
    familyCodes: ['MANUFACTURING_PRODUCTION'],
    subtypes: [...ALL_MFG],
    eligibleEventTypes: ['CUSTOMER_ORDER', 'ORDER'],
    financeOnly: false,
    formula: 'Customer orders are not revenue/AR/stock',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'MFG-PRODUCTION',
    screen: 'MOMENTS',
    title: 'Production',
    familyCodes: ['MANUFACTURING_PRODUCTION'],
    subtypes: [...ALL_MFG],
    eligibleEventTypes: ['PRODUCTION'],
    financeOnly: false,
    formula: 'QUICK=recorded work; ITEMIZED accepted qty stocks finished goods',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'MFG-STOCK',
    screen: 'MOMENTS',
    title: 'Stock',
    familyCodes: ['MANUFACTURING_PRODUCTION'],
    subtypes: [...ALL_MFG],
    eligibleEventTypes: ['STOCK', 'PURCHASE', 'PRODUCTION'],
    financeOnly: false,
    formula: 'Materials + finished from receipts/issues; null when no movements',
    currencyPolicy: 'NA',
  }),
  def({
    widgetId: 'MKT-RESULTS',
    screen: 'MOMENTS',
    title: 'Campaign Results',
    familyCodes: ['MARKETING_CAMPAIGNS'],
    subtypes: [...ALL_MKT],
    eligibleEventTypes: ['RESULT', 'PROGRESS'],
    financeOnly: false,
    formula: 'Incremental sum / cumulative delta; mixed units → UNAVAILABLE',
    currencyPolicy: 'NA',
    periodPolicy: 'CAMPAIGN_WINDOW',
  }),
  def({
    widgetId: 'MKT-ATTRIBUTION',
    screen: 'MOMENTS',
    title: 'Attributed Sales (observational)',
    familyCodes: ['MARKETING_CAMPAIGNS'],
    subtypes: ['OWN_BUSINESS_CAMPAIGN'],
    eligibleEventTypes: ['RESULT', 'PROGRESS'],
    financeOnly: true,
    formula: 'Sum attributedSales — never booked as accounting revenue',
    periodPolicy: 'CAMPAIGN_WINDOW',
  }),
];

export const WIDGET_CATALOG: WidgetDefinition[] = [
  ...PULSE,
  ...MOMENTS,
  ...LIFE,
  ...MEMORY,
  ...INDUSTRY_EXTRA,
];

export const MARKETING_WIDGET_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05',
  'M01', 'M02', 'M03', 'M04',
  'L01', 'L02', 'L03', 'L04',
  'ME01', 'ME02', 'ME03', 'ME04',
] as const;

/**
 * Figma AN-* section codes for Marketing Pulse/Moments/Life/Memory.
 * Pulse follows Harbor & Loom / Brightline visual order (Needs Attention first),
 * not the evaluation widgetId number. Evaluation keeps P01/M01/… unchanged.
 */
const MARKETING_DISPLAY_CODES: Record<string, string> = {
  P04: 'AN-P01', // Needs Attention
  P01: 'AN-P02', // Target & Budget
  P03: 'AN-P03', // Payment Readiness
  P02: 'AN-P04', // Finance
  P05: 'AN-P05', // Activity
  M01: 'AN-M01',
  M02: 'AN-M02',
  M03: 'AN-M03',
  M04: 'AN-M04',
  L01: 'AN-L01',
  L02: 'AN-L02',
  L03: 'AN-L03',
  L04: 'AN-L04',
  ME01: 'AN-ME01',
  ME02: 'AN-ME02',
  ME03: 'AN-ME03',
  ME04: 'AN-ME04',
};

/** Board section codes use M1/L1/ME1; map to the same AN-* frame labels. */
const MARKETING_BOARD_DISPLAY_CODES: Record<string, string> = {
  M1: 'AN-M01',
  M2: 'AN-M02',
  M3: 'AN-M03',
  M4: 'AN-M04',
  L1: 'AN-L01',
  L2: 'AN-L02',
  L3: 'AN-L03',
  L4: 'AN-L04',
  ME1: 'AN-ME01',
  ME2: 'AN-ME02',
  ME3: 'AN-ME03',
  ME4: 'AN-ME04',
};

/** Pulse metric group codes → Figma AN-P0x (same visual order as widgets). */
const MARKETING_PULSE_GROUP_DISPLAY_CODES: Record<string, string> = {
  ATTENTION: 'AN-P01',
  TARGET_BUDGET: 'AN-P02',
  PAYMENT_READINESS: 'AN-P03',
  FINANCE: 'AN-P04',
  ACTIVITY: 'AN-P05',
};

export function marketingWidgetDisplayCode(widgetId: string): string | null {
  return MARKETING_DISPLAY_CODES[widgetId] ?? null;
}

export function marketingBoardDisplayCode(sectionCode: string): string | null {
  return MARKETING_BOARD_DISPLAY_CODES[sectionCode] ?? null;
}

export function marketingPulseGroupDisplayCode(groupCode: string): string | null {
  return MARKETING_PULSE_GROUP_DISPLAY_CODES[groupCode] ?? null;
}

/** Memory H01–H04 are the manufacturing aliases of ME01–ME04 (same sources). */
export const MANUFACTURING_MEMORY_ALIASES: Record<string, string> = {
  H01: 'ME01',
  H02: 'ME02',
  H03: 'ME03',
  H04: 'ME04',
};

export const MANUFACTURING_CORE_WIDGET_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05', 'P06',
  'M01', 'M02', 'M03', 'M04',
  'L01', 'L02', 'L03', 'L04',
  'H01', 'H02', 'H03', 'H04',
] as const;

const STANDARD_WIDGET_TITLES: Record<string, string> = {
  P01: 'Target & Budget',
  P02: 'Finance',
  P03: 'Payment Readiness',
  P04: 'Needs Attention',
  P05: 'Activity',
  P06: 'GST Position',
  M01: 'My Manufacturing Business',
  M02: 'People',
  M03: 'Business Network',
  M04: 'Open Commitments',
  L01: 'Current Production',
  L02: 'Orders / Buyers',
  L03: 'Money Moving',
  L04: 'Production Operations',
  H01: 'Monthly History',
  H02: 'Money History',
  H03: 'People & Activity',
  H04: 'Patterns & Decisions',
  ME01: 'Monthly History',
  ME02: 'Money History',
  ME03: 'People & Activity',
  ME04: 'Patterns & Decisions',
};

const MTO_WIDGET_TITLES: Record<string, string> = {
  ...STANDARD_WIDGET_TITLES,
  L01: 'Current Jobs',
  L02: 'Orders / Buyers',
  L04: 'Job Operations',
  M01: 'My Manufacturing Business',
};

export function manufacturingWidgetTitle(widgetId: string, subtype: string): string | null {
  const titles = String(subtype).toUpperCase() === 'MADE_TO_ORDER' ? MTO_WIDGET_TITLES : STANDARD_WIDGET_TITLES;
  return titles[widgetId] ?? null;
}

/** 18 Retail View-alls (P01–P06, M01–M04, L01–L04, ME01–ME04). RT-* extras may still appear. */
export const RETAIL_CORE_WIDGET_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05', 'P06',
  'M01', 'M02', 'M03', 'M04',
  'L01', 'L02', 'L03', 'L04',
  'ME01', 'ME02', 'ME03', 'ME04',
] as const;

/** Harbor Mart View-all titles — never Trading "Dealers & Channels". */
export const RETAIL_WIDGET_TITLES: Record<string, string> = {
  P01: 'Target & Budget',
  P02: 'Finance',
  P03: 'Payment Readiness',
  P04: 'Needs Attention',
  P05: 'Activity',
  P06: 'GST Position',
  M01: 'My Retail Business',
  M02: 'People',
  M03: 'Business Network',
  M04: 'Open Commitments',
  L01: 'Current Business',
  L02: 'Sales & Orders',
  L03: 'Money Moving',
  L04: 'Operations / Stock',
  ME01: 'Monthly Memory',
  ME02: 'Money Memory',
  ME03: 'People & Activity',
  ME04: 'Patterns & Decisions',
};

export function retailWidgetTitle(widgetId: string, subtype?: string): string | null {
  if (subtype && String(subtype).toUpperCase() !== 'RETAIL_STORE') return null;
  return RETAIL_WIDGET_TITLES[widgetId] ?? null;
}

/** 18 Restaurant View-alls (P01–P06, M01–M04, L01–L04, ME01–ME04). Figma `5:91345`–`5:93015`. */
export const RESTAURANT_CORE_WIDGET_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05', 'P06',
  'M01', 'M02', 'M03', 'M04',
  'L01', 'L02', 'L03', 'L04',
  'ME01', 'ME02', 'ME03', 'ME04',
] as const;

/** Spice Route View-all titles — never Retail "My Retail Business" or Trading dealers. */
export const RESTAURANT_WIDGET_TITLES: Record<string, string> = {
  P01: 'Target & Budget',
  P02: 'Finance',
  P03: 'Payment Readiness',
  P04: 'Needs Attention',
  P05: 'Activity',
  P06: 'GST Position',
  M01: 'My Restaurant',
  M02: 'People',
  M03: 'Business Network',
  M04: 'Open Commitments',
  L01: 'Current Service',
  L02: 'Sales & Orders',
  L03: 'Money Moving',
  L04: 'Operations / Stock',
  ME01: 'Monthly Memory',
  ME02: 'Money Memory',
  ME03: 'People & Activity',
  ME04: 'Patterns & Decisions',
};

export function restaurantWidgetTitle(widgetId: string, subtype?: string): string | null {
  if (subtype && String(subtype).toUpperCase() !== 'RESTAURANT_FOOD') return null;
  return RESTAURANT_WIDGET_TITLES[widgetId] ?? null;
}

/** 18 Consumer Services View-alls (P01–P06, M01–M04, L01–L04, ME01–ME04). Figma `5:72028`–`5:73586`. */
export const CONSUMER_CORE_WIDGET_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05', 'P06',
  'M01', 'M02', 'M03', 'M04',
  'L01', 'L02', 'L03', 'L04',
  'ME01', 'ME02', 'ME03', 'ME04',
] as const;

/** BrightCare View-all titles — never Retail or Restaurant wording. */
export const CONSUMER_WIDGET_TITLES: Record<string, string> = {
  P01: 'Target & Budget',
  P02: 'Finance',
  P03: 'Payment Readiness',
  P04: 'Needs Attention',
  P05: 'Activity',
  P06: 'GST Position',
  M01: 'My Services Business',
  M02: 'People',
  M03: 'Business Network',
  M04: 'Open Commitments',
  L01: 'Current Studio',
  L02: 'Bookings & Charges',
  L03: 'Money Moving',
  L04: 'Operations',
  ME01: 'Monthly Memory',
  ME02: 'Money Memory',
  ME03: 'People & Activity',
  ME04: 'Patterns & Decisions',
};

export function consumerWidgetTitle(widgetId: string, subtype?: string): string | null {
  if (subtype && String(subtype).toUpperCase() !== 'CONSUMER_SERVICE') return null;
  return CONSUMER_WIDGET_TITLES[widgetId] ?? null;
}

export function canonicalManufacturingWidgetId(widgetId: string): string {
  return MANUFACTURING_MEMORY_ALIASES[widgetId] ?? widgetId;
}

export function widgetsForSubtype(familyCode: string, subtype: string): WidgetDefinition[] {
  const widgets = WIDGET_CATALOG.filter((w) => {
    if (!w.familyCodes.includes(familyCode)) return false;
    if (w.subtypes === '*') return true;
    return w.subtypes.includes(subtype);
  }).map((w) => {
    if (familyCode === 'MARKETING_CAMPAIGNS') {
      const displayCode = marketingWidgetDisplayCode(w.widgetId);
      return displayCode ? { ...w, displayCode } : w;
    }
    if (familyCode === 'MANUFACTURING_PRODUCTION') {
      const title = manufacturingWidgetTitle(w.widgetId, subtype);
      return title ? { ...w, title } : w;
    }
    if (familyCode === 'RETAIL_CONSUMER' && String(subtype).toUpperCase() === 'RETAIL_STORE') {
      const title = retailWidgetTitle(w.widgetId, subtype);
      return title ? { ...w, title } : w;
    }
    if (familyCode === 'RETAIL_CONSUMER' && String(subtype).toUpperCase() === 'RESTAURANT_FOOD') {
      const title = restaurantWidgetTitle(w.widgetId, subtype);
      return title ? { ...w, title } : w;
    }
    if (familyCode === 'RETAIL_CONSUMER' && String(subtype).toUpperCase() === 'CONSUMER_SERVICE') {
      const title = consumerWidgetTitle(w.widgetId, subtype);
      return title ? { ...w, title } : w;
    }
    return w;
  });
  if (familyCode !== 'MANUFACTURING_PRODUCTION') return widgets;
  // Expose H01–H04 as aliases of ME01–ME04 so plant/job View-alls can request either id.
  const memory = widgets.filter((w) => w.widgetId in { ME01: 1, ME02: 1, ME03: 1, ME04: 1 });
  const aliases = memory.map((w) => {
    const alias = Object.entries(MANUFACTURING_MEMORY_ALIASES).find(([, canonical]) => canonical === w.widgetId)?.[0];
    if (!alias) return w;
    const title = manufacturingWidgetTitle(alias, subtype) ?? w.title;
    return { ...w, widgetId: alias, title };
  });
  return [...widgets, ...aliases];
}

export function widgetById(widgetId: string): WidgetDefinition | undefined {
  const direct = WIDGET_CATALOG.find((w) => w.widgetId === widgetId);
  if (direct) return direct;
  const canonical = canonicalManufacturingWidgetId(widgetId);
  const mapped = WIDGET_CATALOG.find((w) => w.widgetId === canonical);
  if (!mapped) return undefined;
  return { ...mapped, widgetId, title: manufacturingWidgetTitle(widgetId, 'STANDARD_PRODUCTION') ?? mapped.title };
}

export function coverageMatrix(familyCode: string, subtype: string) {
  return widgetsForSubtype(familyCode, subtype).map((w) => ({
    widgetId: w.widgetId,
    displayCode: w.displayCode ?? null,
    screen: w.screen,
    title: w.title,
    eligibleEventTypes: w.eligibleEventTypes,
    financeOnly: w.financeOnly,
    formula: w.formula,
  }));
}

export const NINE_SUBTYPES = ALL_NINE;
