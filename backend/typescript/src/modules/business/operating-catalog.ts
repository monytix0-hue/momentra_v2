/**
 * Four operating Business Moments. Family config drives setup, Quick Add, and
 * which Pulse figures a role may see.
 */

import {
  explicitAccepted,
  isManufacturingSubtype,
  manufacturingMeasure,
  manufacturingStock,
  manufacturingHoldActive,
  manufacturingEffectiveQuotationStatus,
  manufacturingQuoteExpiry,
  manufacturingQuoteValidityDays,
  manufacturingJobStatus,
  type ManufacturingEvent,
} from './operating-manufacturing';
import { manufacturingP1Projection, type ManufacturingP1Projection } from './operating-manufacturing-p1';
import { consumerP1Projection, consumerTodaySchedule, type ConsumerP1Projection } from './operating-consumer-service-p1';
import {
  appointmentSummary,
  budgetAttention,
  customersNetworkDetail,
  isParkedRetailSale,
  isHeldAppointmentSlot,
  isRetailSubtype,
  moneyMovingDetail,
  outcomeCoverage,
  postedSalesSummary,
  retailAttention,
  salesCoverage,
  serviceFlowSummary,
  stockPositions,
  type OperatingContract,
} from './operating-retail-contract';
import {
  buyersChannelsCoverage,
  consignmentStockHint,
  currentBusinessDetail,
  fulfilmentCoverage,
  isTradingSubtype,
  moneyMovingDetail as tradingMoneyMoving,
  ordersCommitmentsSummary,
  ordersCoverage,
  peopleNetworkDetail,
  stockCoverage,
  tradingAttention,
  tradingDueBucket,
  tradingStockPositions,
  obligationRemaining as tradingObligationRemaining,
} from './operating-trading-contract';
import { accumulateGstPosition, type GstPosition } from './operating-gst';
import { normalizeGstState, gstStateCodeOf } from './operating-gst-states';
import { validateGstin } from './operating-gstin';
import type { OperatingMasterRecord } from './operating-masters';
import { applyTradingBoardMetrics, tradingPulseMetrics } from './operating-board-metrics';
import { computeTradingFacts } from './trading-facts';
import {
  channelCoverage,
  isMarketingSubtype,
  activityClosed,
  attributedSalesTotal,
  marketingAchievement,
  marketingAttention,
  marketingCpl,
  marketingCurrentActivityStatus,
  marketingFamilyRollups,
  marketingMetricTarget,
  marketingProgress,
  marketingRoas,
  marketingStageReadiness,
  marketingTaxonomyCatalog,
  rollMarketingLedger,
  MARKETING_METRICS,
  type MarketingEvent,
} from './operating-marketing';
import {
  marketingBoardDisplayCode,
  marketingPulseGroupDisplayCode,
} from './operating-widget-catalog';

export const OPERATING_FAMILY_CODES = [
  'MARKETING_CAMPAIGNS',
  'TRADING_DISTRIBUTION',
  'RETAIL_CONSUMER',
  'MANUFACTURING_PRODUCTION',
] as const;

export type OperatingFamilyCode = (typeof OPERATING_FAMILY_CODES)[number];

export const LEGACY_BUSINESS_FAMILY_CODES = [
  'TEAM_OPERATIONS',
  'BUSINESS_RUNWAY',
  'BUSINESS_OPERATIONS',
] as const;

export type OperatingRole =
  | 'OWNER_ADMIN'
  | 'OPERATIONS_LEAD'
  | 'FINANCE'
  | 'APPROVER'
  | 'CONTRIBUTOR'
  | 'TEAM_MEMBER'
  | 'OBSERVER';

export const OPERATING_ROLES: Array<{ code: OperatingRole; label: string }> = [
  { code: 'OWNER_ADMIN', label: 'Owner / Admin' },
  { code: 'OPERATIONS_LEAD', label: 'Operations Lead' },
  { code: 'FINANCE', label: 'Finance' },
  { code: 'APPROVER', label: 'Approver' },
  { code: 'CONTRIBUTOR', label: 'Contributor' },
  { code: 'TEAM_MEMBER', label: 'Team Member' },
  { code: 'OBSERVER', label: 'Observer' },
];

export type QuickAddCode =
  | 'SPEND'
  | 'RESULT'
  | 'PAYMENT'
  | 'COLLECTION'
  | 'BUDGET'
  | 'TARGET'
  | 'UPDATE'
  | 'ISSUE'
  | 'APPROVAL'
  | 'DELIVERABLE'
  | 'VENDOR_COST'
  | 'COMPLETE'
  | 'SALE'
  | 'PURCHASE'
  | 'STOCK'
  | 'ORDER'
  | 'SHIPMENT'
  | 'SERVICE'
  | 'APPOINTMENT'
  | 'PRODUCTION'
  | 'CUSTOMER_ORDER'
  | 'DELIVERY'
  | 'RETURN'
  | 'ACTIVITY'
  | 'PROGRESS'
  | 'INVOICE'
  | 'REVISION';

export type PaymentRelevance = 'NONE' | 'PAYABLE' | 'RECEIVABLE' | 'REIMBURSEMENT' | 'SETTLEMENT';

export interface QuickAddDef {
  code: QuickAddCode;
  label: string;
  consumesBudget: boolean;
  countsTarget: boolean;
  paymentRelevance: PaymentRelevance;
  financeOnly: boolean;
  needsAmount: boolean;
}

/** Hub tile kind: WRITE posts via operating-events; NAV opens masters/sheets only. */
export type QuickAddHubKind = 'WRITE' | 'NAV';

export type QuickAddHubGroupId = 'CORE' | 'SUPPORT' | 'UTILITIES' | 'FULFILMENT' | 'JOURNEY';

export interface QuickAddHubTile {
  code: string;
  label: string;
  subtitle?: string;
  kind: QuickAddHubKind;
  /** When true, clients must not POST — open chrome/masters only. */
  chromeOnly?: boolean;
  needsAmount?: boolean;
  /** Chrome tile that opens an existing write sheet (e.g. Issue → UPDATE). */
  mapsTo?: string;
}

export interface QuickAddHubGroup {
  id: QuickAddHubGroupId;
  title: string;
  tiles: QuickAddHubTile[];
}

export interface QuickAddHub {
  groups: QuickAddHubGroup[];
}

/**
 * Own Business hub — Figma MKT-OWN-HUB `5:37135`; Core 7 WRITE; Issue→UPDATE; no Invoice /
 * Collection / Reprint (v5.1 AT-11). HOLD / TRANSFER are real utility writes (QA-11 / QA-12):
 * HOLD posts UPDATE{holdStatus} and blocks Spend only; TRANSFER posts REVISION{CHANNEL_ALLOCATION}.
 */
export function ownBusinessQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'ACTIVITY', label: 'Activity', subtitle: 'Task · brief · due', kind: 'WRITE', needsAmount: false },
          { code: 'PROGRESS', label: 'Progress', subtitle: 'Milestone update', kind: 'WRITE', needsAmount: false },
          { code: 'SPEND', label: 'Spend', subtitle: 'Media · vendor bill', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle open AP', kind: 'WRITE', needsAmount: true },
          { code: 'REVISION', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
          { code: 'RESULT', label: 'Result', subtitle: 'Campaign outcome', kind: 'WRITE', needsAmount: true },
          { code: 'APPROVAL', label: 'Approval', subtitle: 'Decision · sign-off', kind: 'WRITE', needsAmount: false },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'VENDORS_CREATORS', label: 'Vendors & creators', subtitle: 'Agencies · talent', kind: 'NAV', chromeOnly: true },
          { code: 'VENDOR_RATES', label: 'Vendor rates', subtitle: 'Media · creator rates', kind: 'NAV', chromeOnly: true },
          { code: 'CHANNELS_TEAMS', label: 'Channels & teams', subtitle: 'Media · pods', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · roles', kind: 'NAV', chromeOnly: true },
          {
            code: 'ISSUE',
            label: 'Issue',
            kind: 'NAV',
            chromeOnly: true,
            mapsTo: 'UPDATE',
            subtitle: 'Update · blocker · risk',
          },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'UPDATE', subtitle: 'Pause campaign' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: true, mapsTo: 'REVISION', subtitle: 'Move budget' },
        ],
      },
    ],
  };
}

/** Client Campaign hub — Figma MKT-HUB-v5; Invoice/Collection Client-only; HOLD/TRANSFER/REPRINT chrome-only. */
export function clientCampaignQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'ACTIVITY', label: 'Activity', subtitle: 'Task · brief · due', kind: 'WRITE', needsAmount: false },
          { code: 'PROGRESS', label: 'Progress', subtitle: 'Milestone update', kind: 'WRITE', needsAmount: false },
          { code: 'SPEND', label: 'Spend', subtitle: 'Media · vendor bill', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle open AP', kind: 'WRITE', needsAmount: true },
          { code: 'INVOICE', label: 'Invoice', subtitle: 'Client bill · GST', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'Allocate open AR', kind: 'WRITE', needsAmount: true },
          { code: 'REVISION', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
          { code: 'RESULT', label: 'Result', subtitle: 'Campaign outcome', kind: 'WRITE', needsAmount: true },
          { code: 'APPROVAL', label: 'Approval', subtitle: 'Decision · sign-off', kind: 'WRITE', needsAmount: false },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'CLIENTS_VENDORS', label: 'Clients & vendors', subtitle: 'Brands · agencies', kind: 'NAV', chromeOnly: true },
          { code: 'SERVICES_RATE_CARD', label: 'Services & rate card', subtitle: 'Retainers · rates', kind: 'NAV', chromeOnly: true },
          { code: 'CHANNELS_TEAMS', label: 'Channels & teams', subtitle: 'Media · pods', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · sales', kind: 'NAV', chromeOnly: true },
          {
            code: 'ISSUE',
            label: 'Issue',
            kind: 'NAV',
            chromeOnly: true,
            mapsTo: 'UPDATE',
            subtitle: 'Update · blocker · risk',
          },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          // Client-only real actions (approved): HOLD posts UPDATE{holdStatus}; TRANSFER posts
          // REVISION{CHANNEL_ALLOCATION}, zero spend; REPRINT reads GET .../documents/INVOICE.
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'UPDATE', subtitle: 'Pause campaign' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: true, mapsTo: 'REVISION', subtitle: 'Move budget' },
          { code: 'REPRINT', label: 'Reprint', kind: 'NAV', chromeOnly: false, mapsTo: 'INVOICE', subtitle: 'Client only' },
        ],
      },
    ],
  };
}

/**
 * Standard Production hub — Figma MFG-HUB-v3 · Forge & Form.
 * Contract: Manufacturing & MTO v3.1 (Standard column). No MTO quotation tiles.
 * HOLD posts UPDATE{holdStatus} and blocks production/stock/cost on the held work order;
 * TRANSFER posts STOCK{stockAction:TRANSFER} (no revenue); REPRINT reads invoice or job card.
 */
export function standardProductionQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'SALE', label: 'Sale', subtitle: 'Invoice · customer · GST', kind: 'WRITE', needsAmount: true },
          { code: 'PURCHASE', label: 'Purchase', subtitle: 'Materials · supplier', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'Allocate open AR', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle open AP', kind: 'WRITE', needsAmount: true },
          { code: 'SPEND', label: 'Expense', subtitle: 'Running cost · job', kind: 'WRITE', needsAmount: true },
          { code: 'STOCK', label: 'Stock', subtitle: 'Adjust · count · custody', kind: 'WRITE', needsAmount: false },
          { code: 'CUSTOMER_ORDER', label: 'Order', subtitle: 'SO · PO · work order', kind: 'WRITE', needsAmount: false },
          { code: 'PRODUCTION', label: 'Production', subtitle: 'Batch · accept / reject', kind: 'WRITE', needsAmount: false },
          { code: 'BUDGET', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'VENDORS_BUYERS', label: 'Vendors', subtitle: 'Suppliers · buyers', kind: 'NAV', chromeOnly: true },
          { code: 'PRODUCTS_BOM', label: 'Products & BOM', subtitle: 'Parts · WIP · FG', kind: 'NAV', chromeOnly: true },
          { code: 'LINES_STORES', label: 'Lines & stores', subtitle: 'Stations · floors', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · roles', kind: 'NAV', chromeOnly: true },
          {
            code: 'ISSUE',
            label: 'Issue',
            kind: 'WRITE',
            chromeOnly: false,
            mapsTo: 'UPDATE',
            needsAmount: false,
            subtitle: 'Update · blocker · risk',
          },
        ],
      },
      {
        id: 'FULFILMENT',
        title: 'Fulfilment',
        tiles: [
          { code: 'RETURN', label: 'Credit note', subtitle: 'Credit note · restock', kind: 'WRITE', needsAmount: true },
          { code: 'DELIVERY', label: 'Delivery', subtitle: 'Receipt in · dispatch out', kind: 'WRITE', needsAmount: false },
          { code: 'APPROVAL', label: 'Governed', subtitle: 'Governed decision', kind: 'WRITE', needsAmount: false },
          {
            code: 'REWORK',
            label: 'Scrap · job',
            subtitle: 'Scrap · job work',
            kind: 'WRITE',
            mapsTo: 'STOCK',
            needsAmount: false,
          },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'UPDATE', subtitle: 'Work order pause' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'STOCK', subtitle: 'Stock · WIP move' },
          { code: 'REPRINT', label: 'Reprint', kind: 'NAV', chromeOnly: false, subtitle: 'Invoice · job card' },
        ],
      },
    ],
  };
}

/**
 * Made-to-Order hub — Figma MTO-HUB · Zinc & Copper.
 * Contract: Manufacturing & MTO v3.1 (MTO column). Quotation + Journey required (RP-15 inverse).
 * HOLD posts UPDATE{holdStatus} and blocks production/stock/cost on the held job;
 * TRANSFER posts STOCK{stockAction:TRANSFER} (no revenue); REPRINT reads invoice or job card.
 */
export function madeToOrderQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'SALE', label: 'Sale', subtitle: 'Against order · GST', kind: 'WRITE', needsAmount: true },
          { code: 'PURCHASE', label: 'Purchase', subtitle: 'Materials · supplier', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'Allocate open AR', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle open AP', kind: 'WRITE', needsAmount: true },
          { code: 'SPEND', label: 'Expense', subtitle: 'Running cost · job link', kind: 'WRITE', needsAmount: true },
          { code: 'STOCK', label: 'Stock', subtitle: 'Adjust · count · custody', kind: 'WRITE', needsAmount: false },
          {
            code: 'QUOTATION',
            label: 'Quotation',
            subtitle: 'Quote → accept → job',
            kind: 'WRITE',
            mapsTo: 'CUSTOMER_ORDER',
            needsAmount: false,
          },
          { code: 'PRODUCTION', label: 'Production', subtitle: 'Against job · accept / reject', kind: 'WRITE', needsAmount: false },
          { code: 'BUDGET', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'VENDORS_BUYERS', label: 'Vendors', subtitle: 'Suppliers · buyers', kind: 'NAV', chromeOnly: true },
          { code: 'PRODUCTS_BOM', label: 'Products & BOM', subtitle: 'Parts · WIP · FG', kind: 'NAV', chromeOnly: true },
          { code: 'LINES_STORES', label: 'Lines & stores', subtitle: 'Stations · floors', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · roles', kind: 'NAV', chromeOnly: true },
          {
            code: 'ISSUE',
            label: 'Issue',
            kind: 'WRITE',
            chromeOnly: false,
            mapsTo: 'UPDATE',
            needsAmount: false,
            subtitle: 'Update · blocker · risk',
          },
        ],
      },
      {
        id: 'JOURNEY',
        title: 'Journey',
        tiles: [
          {
            code: 'CONFIRM',
            label: 'Accept order',
            subtitle: 'Confirm quote · SO',
            kind: 'WRITE',
            mapsTo: 'CUSTOMER_ORDER',
            needsAmount: false,
          },
          {
            code: 'OPEN_JOB',
            label: 'Open job',
            subtitle: 'From confirmed order',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
          {
            code: 'QUOTE_REVISE',
            label: 'Quote revise',
            subtitle: 'Version · expire',
            kind: 'WRITE',
            mapsTo: 'CUSTOMER_ORDER',
            needsAmount: false,
          },
          {
            code: 'JOB_STATUS',
            label: 'Job status',
            subtitle: 'Active · blocked · hold',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
        ],
      },
      {
        id: 'FULFILMENT',
        title: 'Fulfilment',
        tiles: [
          { code: 'RETURN', label: 'Credit note', subtitle: 'Credit note · restock', kind: 'WRITE', needsAmount: true },
          { code: 'DELIVERY', label: 'Delivery', subtitle: 'Receipt in · dispatch out', kind: 'WRITE', needsAmount: false },
          { code: 'APPROVAL', label: 'Governed', subtitle: 'Governed decision', kind: 'WRITE', needsAmount: false },
          {
            code: 'REWORK',
            label: 'Scrap · job',
            subtitle: 'Scrap · job work',
            kind: 'WRITE',
            mapsTo: 'STOCK',
            needsAmount: false,
          },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'UPDATE', subtitle: 'Job pause' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'STOCK', subtitle: 'WIP · job move' },
          { code: 'REPRINT', label: 'Reprint', kind: 'NAV', chromeOnly: false, subtitle: 'Invoice · job card' },
        ],
      },
    ],
  };
}

/**
 * Consumer Services hub — Figma SVC-HUB-v5 · BrightCare.
 * Contract: Retail Food Consumer v5 (Consumer Services column).
 * Booking / start / complete / no-show / cancel / hold never post revenue or output GST.
 * Only a finalized SERVICE charge posts revenue, AR, and output GST.
 * HOLD is a reserved-slot APPOINTMENT draft (holdStatus HELD) until Confirm or Finalize Charge.
 * TRANSFER reassigns staff/room on one open booking (never stock, never revenue).
 * REPRINT is a GET of a posted SERVICE invoice (kind INVOICE), same number, no new charge.
 */
export function consumerServiceQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'SERVICE', label: 'Charge', subtitle: 'Finalize / walk-in', kind: 'WRITE', needsAmount: true },
          { code: 'PURCHASE', label: 'Purchase', subtitle: 'Supplies · receive', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'Charge AR', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle AP', kind: 'WRITE', needsAmount: true },
          { code: 'SPEND', label: 'Expense', subtitle: 'Service running', kind: 'WRITE', needsAmount: true },
          { code: 'STOCK', label: 'Stock', subtitle: 'Supply count', kind: 'WRITE', needsAmount: false },
          { code: 'APPOINTMENT', label: 'Booking', subtitle: 'Appoint / walk-in', kind: 'WRITE', needsAmount: false },
          {
            code: 'STATUS',
            label: 'Status',
            subtitle: 'Start · complete',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
          { code: 'BUDGET', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
          { code: 'ISSUE', label: 'Issue', subtitle: 'Update · approval', kind: 'WRITE', needsAmount: false },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'CLIENTS', label: 'Clients', subtitle: 'Guests · patients', kind: 'NAV', chromeOnly: true },
          { code: 'SERVICES_RATE_CARD', label: 'Services', subtitle: 'Offerings · packages', kind: 'NAV', chromeOnly: true },
          { code: 'ROOMS_STAFF', label: 'Rooms', subtitle: 'Rooms · chairs · staff', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · roles', kind: 'NAV', chromeOnly: true },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'APPOINTMENT', subtitle: 'Pause a slot' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'UPDATE', subtitle: 'Staff · room' },
          { code: 'REPRINT', label: 'Reprint', kind: 'NAV', chromeOnly: false, mapsTo: 'INVOICE', subtitle: 'Invoice copy' },
        ],
      },
    ],
  };
}

/**
 * Retail Store hub — Figma RTL-HUB-v5 · Harbor Mart.
 * Contract: Retail Food Consumer v5 (Retail column).
 * Order = commitment; posted SALE owns revenue once; Collection/Payment allocate only.
 * HOLD parks a POS draft (SALE{holdStatus:HELD, parkedBillStatus:PARKED}) — no revenue, stock, GST, or tender until Charge.
 * TRANSFER posts STOCK{stockAction:TRANSFER} at cost (never revenue; no GST within the same GSTIN).
 * REPRINT is a GET of a posted SALE receipt (kind INVOICE), same bill number, no new sale.
 */
export function retailStoreQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'SALE', label: 'Sale', subtitle: 'Quick or itemized', kind: 'WRITE', needsAmount: true },
          { code: 'PURCHASE', label: 'Purchase', subtitle: 'Goods · receive', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'Allocate open AR', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle open AP', kind: 'WRITE', needsAmount: true },
          { code: 'SPEND', label: 'Expense', subtitle: 'Store running', kind: 'WRITE', needsAmount: true },
          { code: 'STOCK', label: 'Stock', subtitle: 'Count · damage', kind: 'WRITE', needsAmount: false },
          { code: 'ORDER', label: 'Order', subtitle: 'Optional customer', kind: 'WRITE', needsAmount: false },
          {
            code: 'STATUS',
            label: 'Status',
            subtitle: 'Dispatch / fulfil',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
          { code: 'BUDGET', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
          { code: 'ISSUE', label: 'Issue', subtitle: 'Update · approval', kind: 'WRITE', needsAmount: false },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'SUPPLIERS', label: 'Suppliers', subtitle: 'Vendors', kind: 'NAV', chromeOnly: true },
          { code: 'CATALOGUE', label: 'Catalogue', subtitle: 'SKU · UOM', kind: 'NAV', chromeOnly: true },
          { code: 'LOCATIONS', label: 'Locations', subtitle: 'Stores · aisles', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join · people · roles', kind: 'NAV', chromeOnly: true },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          { code: 'HOLD', label: 'Hold', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'SALE', subtitle: 'Park a bill' },
          { code: 'TRANSFER', label: 'Transfer', kind: 'WRITE', chromeOnly: false, needsAmount: false, mapsTo: 'STOCK', subtitle: 'Move stock' },
          { code: 'REPRINT', label: 'Reprint', kind: 'NAV', chromeOnly: false, mapsTo: 'INVOICE', subtitle: 'Receipt copy' },
          {
            code: 'PURCHASE_ORDER',
            label: 'Purchase Order',
            subtitle: 'Supplier',
            kind: 'WRITE',
            mapsTo: 'ORDER',
            needsAmount: false,
          },
        ],
      },
    ],
  };
}

/**
 * Restaurant Food hub — Figma RST-HUB-v5 · Spice Route.
 * Contract: Retail Food Consumer v5 (Food / Restaurant column).
 * Order / KOT / Status ≠ revenue; posted SALE (bill) owns revenue once.
 * KOT Reprint stays chrome-only (no printer/PDF write API).
 */
export function restaurantFoodQuickAddHub(): QuickAddHub {
  return {
    groups: [
      {
        id: 'CORE',
        title: 'Core actions',
        tiles: [
          { code: 'SALE', label: 'Sale', subtitle: 'Bill / direct sale', kind: 'WRITE', needsAmount: true },
          { code: 'PURCHASE', label: 'Purchase', subtitle: 'Ingredients', kind: 'WRITE', needsAmount: true },
          { code: 'COLLECTION', label: 'Collection', subtitle: 'AR · platform', kind: 'WRITE', needsAmount: true },
          { code: 'PAYMENT', label: 'Payment', subtitle: 'Settle AP', kind: 'WRITE', needsAmount: true },
          { code: 'SPEND', label: 'Expense', subtitle: 'Kitchen · platform', kind: 'WRITE', needsAmount: true },
          { code: 'STOCK', label: 'Stock', subtitle: 'Count · waste', kind: 'WRITE', needsAmount: false },
          { code: 'ORDER', label: 'Order', subtitle: 'Food / catering', kind: 'WRITE', needsAmount: false },
          {
            code: 'STATUS',
            label: 'Status',
            subtitle: 'Prep · fulfill',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
          { code: 'BUDGET', label: 'Budget', subtitle: 'Versioned revise', kind: 'WRITE', needsAmount: true },
          { code: 'ISSUE', label: 'Issue', subtitle: 'Update · approval', kind: 'WRITE', needsAmount: false },
        ],
      },
      {
        id: 'SUPPORT',
        title: 'Support & management',
        tiles: [
          { code: 'VENDORS', label: 'Vendors', subtitle: 'Suppliers', kind: 'NAV', chromeOnly: true },
          { code: 'MENU', label: 'Menu', subtitle: 'Items · modifiers', kind: 'NAV', chromeOnly: true },
          { code: 'STATIONS', label: 'Stations', subtitle: 'Prep · pass', kind: 'NAV', chromeOnly: true },
          { code: 'INVITE_QR', label: 'Invite & QR', subtitle: 'Join Moment', kind: 'NAV', chromeOnly: true },
        ],
      },
      {
        id: 'UTILITIES',
        title: 'Utilities',
        tiles: [
          {
            code: 'KOT_SEND',
            label: 'KOT Send',
            subtitle: 'Kitchen ticket',
            kind: 'WRITE',
            mapsTo: 'ORDER',
            needsAmount: false,
          },
          {
            code: 'KOT_FIRE',
            label: 'KOT Fire',
            subtitle: 'Release held lines',
            kind: 'WRITE',
            mapsTo: 'UPDATE',
            needsAmount: false,
          },
          { code: 'KOT_REPRINT', label: 'KOT Reprint', kind: 'NAV', chromeOnly: false, subtitle: 'Same ticket id' },
          {
            code: 'PURCHASE_ORDER',
            label: 'Purchase Order',
            subtitle: 'Supplier',
            kind: 'WRITE',
            mapsTo: 'ORDER',
            needsAmount: false,
          },
        ],
      },
    ],
  };
}

const QA = {
  SPEND: qa('SPEND', 'Add Spend', true, false, 'PAYABLE', false, true),
  RESULT: qa('RESULT', 'Add Result', false, true, 'NONE', false, true),
  PAYMENT: qa('PAYMENT', 'Add Payment', false, false, 'PAYABLE', true, true),
  COLLECTION: qa('COLLECTION', 'Add Collection', false, true, 'RECEIVABLE', true, true),
  BUDGET: qa('BUDGET', 'Revise Budget', false, false, 'NONE', true, true),
  TARGET: qa('TARGET', 'Revise Target', false, false, 'NONE', true, true),
  UPDATE: qa('UPDATE', 'Add Update', false, false, 'NONE', false, false),
  ISSUE: qa('ISSUE', 'Add Issue', false, false, 'NONE', false, false),
  APPROVAL: qa('APPROVAL', 'Request Approval', false, false, 'NONE', false, false),
  DELIVERABLE: qa('DELIVERABLE', 'Add Deliverable', false, false, 'NONE', false, false),
  VENDOR_COST: qa('VENDOR_COST', 'Add Vendor Cost', true, false, 'PAYABLE', false, true),
  COMPLETE: qa('COMPLETE', 'Mark Complete', false, false, 'NONE', false, false),
  SALE: qa('SALE', 'Record Sale', false, true, 'RECEIVABLE', false, true),
  PURCHASE: qa('PURCHASE', 'Record Purchase', true, false, 'PAYABLE', false, true),
  STOCK: qa('STOCK', 'Stock Update', false, false, 'NONE', false, false),
  ORDER: qa('ORDER', 'Order Update', false, false, 'NONE', false, false),
  SHIPMENT: qa('SHIPMENT', 'Shipment Update', false, false, 'NONE', false, false),
  SERVICE: qa('SERVICE', 'Record Service', false, true, 'RECEIVABLE', false, true),
  APPOINTMENT: qa('APPOINTMENT', 'Appointment / Job', false, false, 'NONE', false, false),
  PRODUCTION: qa('PRODUCTION', 'Record Production', false, true, 'NONE', false, true),
  CUSTOMER_ORDER: qa('CUSTOMER_ORDER', 'Customer Order', false, false, 'NONE', false, true),
  DELIVERY: qa('DELIVERY', 'Record Delivery', false, false, 'NONE', false, false),
  RETURN: qa('RETURN', 'Return / Credit Note', false, false, 'NONE', false, true),
  ACTIVITY: qa('ACTIVITY', 'Add Activity', false, false, 'NONE', false, false),
  PROGRESS: qa('PROGRESS', 'Update Progress', false, true, 'NONE', false, false),
  INVOICE: qa('INVOICE', 'Record Invoice', false, false, 'RECEIVABLE', true, true),
  REVISION: qa('REVISION', 'Budget / Target Revision', false, false, 'NONE', true, true),
} satisfies Record<QuickAddCode, QuickAddDef>;

function qa(
  code: QuickAddCode,
  label: string,
  consumesBudget: boolean,
  countsTarget: boolean,
  paymentRelevance: PaymentRelevance,
  financeOnly: boolean,
  needsAmount: boolean
): QuickAddDef {
  return { code, label, consumesBudget, countsTarget, paymentRelevance, financeOnly, needsAmount };
}

export interface OperatingSubtype {
  code: string;
  label: string;
  partyLabel: string;
  quickAdds: QuickAddCode[];
  targetMetrics: string[];
  requiresChannel: boolean;
}

export interface OperatingFamily {
  familyCode: OperatingFamilyCode;
  title: string;
  subtitle: string;
  figmaNodeId: string;
  activateLabel: string;
  subtypes: OperatingSubtype[];
}

const MARKETING_ADDS: QuickAddCode[] = [
  // v5.1 AT-01: eight shared; ISSUE writes allowed when UPDATE is permitted (hub tile QA-09).
  'ACTIVITY', 'PROGRESS', 'SPEND', 'PAYMENT', 'REVISION', 'APPROVAL', 'UPDATE', 'RESULT',
];

export const OPERATING_FAMILIES: OperatingFamily[] = [
  {
    familyCode: 'MARKETING_CAMPAIGNS',
    title: 'Marketing & Campaigns',
    subtitle: 'Run a client campaign or a campaign for your own business.',
    figmaNodeId: '2170:32721',
    activateLabel: 'Activate campaign',
    subtypes: [
      {
        code: 'CLIENT_CAMPAIGN',
        label: 'Client Campaign',
        partyLabel: 'Client',
        quickAdds: [...MARKETING_ADDS, 'INVOICE', 'COLLECTION'],
        targetMetrics: [...MARKETING_METRICS],
        requiresChannel: false,
      },
      {
        code: 'OWN_BUSINESS_CAMPAIGN',
        label: 'Own Business Campaign',
        partyLabel: 'Brand',
        quickAdds: [...MARKETING_ADDS],
        targetMetrics: MARKETING_METRICS.filter((metric) => metric !== 'CLIENT_BILLING'),
        requiresChannel: false,
      },
    ],
  },
  {
    familyCode: 'TRADING_DISTRIBUTION',
    title: 'Trading & Distribution',
    subtitle: 'Source, move, and collect across wholesale or distribution.',
    figmaNodeId: '2160:21022',
    activateLabel: 'Activate trading moment',
    subtypes: [
      {
        code: 'TRADING_WHOLESALE',
        label: 'Trading / Wholesale',
        partyLabel: 'Business',
        quickAdds: ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'BUDGET', 'TARGET', 'UPDATE', 'ISSUE', 'APPROVAL', 'STOCK', 'ORDER', 'SHIPMENT', 'RETURN'],
        targetMetrics: ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'],
        requiresChannel: false,
      },
      {
        code: 'DISTRIBUTION_DEALERSHIP',
        label: 'Distribution / Dealership',
        partyLabel: 'Principal',
        quickAdds: ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'BUDGET', 'TARGET', 'UPDATE', 'ISSUE', 'APPROVAL', 'STOCK', 'ORDER', 'SHIPMENT', 'DELIVERY', 'RETURN'],
        targetMetrics: ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'],
        requiresChannel: false,
      },
    ],
  },
  {
    familyCode: 'RETAIL_CONSUMER',
    title: 'Retail & Consumer',
    subtitle: 'Sell through a store, a food outlet, or a consumer service.',
    figmaNodeId: '2166:32567',
    activateLabel: 'Activate retail moment',
    subtypes: [
      {
        code: 'RETAIL_STORE',
        label: 'Retail Store',
        partyLabel: 'Store',
        quickAdds: ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'BUDGET', 'TARGET', 'UPDATE', 'ISSUE', 'APPROVAL', 'STOCK', 'ORDER'],
        targetMetrics: ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'],
        requiresChannel: true,
      },
      {
        code: 'RESTAURANT_FOOD',
        label: 'Restaurant / Food',
        partyLabel: 'Outlet',
        quickAdds: ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'BUDGET', 'TARGET', 'UPDATE', 'ISSUE', 'APPROVAL', 'STOCK', 'ORDER'],
        targetMetrics: ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'],
        requiresChannel: true,
      },
      {
        code: 'CONSUMER_SERVICE',
        label: 'Consumer Service',
        partyLabel: 'Service',
        // RETURN (P1): refund / credit note against a posted charge or a booking's unapplied deposit.
        quickAdds: ['SERVICE', 'APPOINTMENT', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'BUDGET', 'TARGET', 'UPDATE', 'ISSUE', 'APPROVAL', 'STOCK', 'RETURN'],
        targetMetrics: ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'],
        requiresChannel: true,
      },
    ],
  },
  {
    familyCode: 'MANUFACTURING_PRODUCTION',
    title: 'Manufacturing & Production',
    subtitle: 'Produce to stock or make to a customer order.',
    figmaNodeId: '2177:25239',
    activateLabel: 'Activate production moment',
    subtypes: [
      {
        code: 'STANDARD_PRODUCTION',
        label: 'Standard Production',
        partyLabel: 'Plant',
        quickAdds: [
          'PRODUCTION',
          'PURCHASE',
          'SPEND',
          'SALE',
          'CUSTOMER_ORDER',
          'DELIVERY',
          'PAYMENT',
          'COLLECTION',
          'BUDGET',
          'TARGET',
          'UPDATE',
          'ISSUE',
          'APPROVAL',
          'STOCK',
          'RETURN',
        ],
        targetMetrics: ['REVENUE', 'PRODUCTION_OUTPUT', 'DELIVERY_COUNT', 'ORDERS'],
        requiresChannel: false,
      },
      {
        code: 'MADE_TO_ORDER',
        label: 'Made-to-Order',
        partyLabel: 'Workshop',
        quickAdds: [
          'PRODUCTION',
          'PURCHASE',
          'SPEND',
          'SALE',
          'CUSTOMER_ORDER',
          'DELIVERY',
          'PAYMENT',
          'COLLECTION',
          'BUDGET',
          'TARGET',
          'UPDATE',
          'ISSUE',
          'APPROVAL',
          'STOCK',
          'RETURN',
        ],
        targetMetrics: ['REVENUE', 'PRODUCTION_OUTPUT', 'DELIVERY_COUNT', 'ORDERS'],
        requiresChannel: false,
      },
    ],
  },
];

export function isOperatingFamily(code: string | null | undefined): code is OperatingFamilyCode {
  return OPERATING_FAMILY_CODES.includes(String(code ?? '').toUpperCase() as OperatingFamilyCode);
}

export function isLegacyBusinessFamily(code: string | null | undefined): boolean {
  const c = String(code ?? '').toUpperCase();
  return (LEGACY_BUSINESS_FAMILY_CODES as readonly string[]).includes(c);
}

export function isOperatingSubtype(code: string | null | undefined): boolean {
  const c = String(code ?? '').toUpperCase();
  return OPERATING_FAMILIES.some((f) => f.subtypes.some((s) => s.code === c));
}

export function familyForSubtype(subtype: string): OperatingFamily | undefined {
  const c = subtype.toUpperCase();
  return OPERATING_FAMILIES.find((f) => f.subtypes.some((s) => s.code === c));
}

export function subtypeDef(familyCode: string, subtype: string): OperatingSubtype | undefined {
  const family = OPERATING_FAMILIES.find((f) => f.familyCode === familyCode.toUpperCase());
  return family?.subtypes.find((s) => s.code === subtype.toUpperCase());
}

export function quickAddDef(code: string): QuickAddDef | undefined {
  return QA[code.toUpperCase() as QuickAddCode];
}

export function quickAddsForSubtype(subtype: string): QuickAddDef[] {
  const family = familyForSubtype(subtype);
  const sub = family?.subtypes.find((s) => s.code === subtype.toUpperCase());
  if (!sub) return [];
  return sub.quickAdds.map((code) => QA[code]);
}

const FINANCE_VISIBLE = new Set<OperatingRole>(['OWNER_ADMIN', 'FINANCE', 'APPROVER']);
const APPROVER_ROLES = new Set<OperatingRole>(['OWNER_ADMIN', 'FINANCE', 'APPROVER']);
const AUTO_POST = new Set<OperatingRole>(['OWNER_ADMIN', 'FINANCE', 'OPERATIONS_LEAD']);

export function financeVisibleFor(role: OperatingRole): boolean {
  return FINANCE_VISIBLE.has(role);
}

export function canApprove(role: OperatingRole): boolean {
  return APPROVER_ROLES.has(role);
}

export function canSubmit(role: OperatingRole, def: QuickAddDef): boolean {
  if (role === 'OBSERVER') return false;
  if (def.financeOnly && !FINANCE_VISIBLE.has(role) && role !== 'OPERATIONS_LEAD') return false;
  if (role === 'TEAM_MEMBER' && (def.consumesBudget || def.financeOnly || def.paymentRelevance !== 'NONE')) {
    return false;
  }
  return true;
}

/** Controlled money actions from a non-posting role wait for a different approver. */
export function needsMakerChecker(role: OperatingRole, def: QuickAddDef): boolean {
  if (def.code === 'APPROVAL' || def.code === 'BUDGET' || def.code === 'TARGET' || def.code === 'REVISION' || def.code === 'INVOICE' || def.code === 'PAYMENT' || def.code === 'COLLECTION') {
    return !AUTO_POST.has(role);
  }
  if (def.consumesBudget || def.paymentRelevance === 'RECEIVABLE') {
    return role === 'CONTRIBUTOR' || role === 'TEAM_MEMBER';
  }
  return false;
}

export interface OperatingParticipant {
  displayName: string;
  role: OperatingRole;
  userId?: string;
}

export interface OperatingCounterparty {
  name: string;
  kind: string;
}

export type ActivationPolicy = 'NONE' | 'APPROVAL_REQUIRED';

export interface OperatingPreferences {
  subtype: string;
  identityName: string;
  partyName: string;
  description: string;
  currency: string;
  startDate: string;
  endDate: string;
  location: string;
  activationPolicy: ActivationPolicy;
  participants: OperatingParticipant[];
  counterparties: OperatingCounterparty[];
  channels: string[];
  tradeReach: string[];
  monthlyBudget: string;
  monthlyTarget: string;
  targetMetric: string;
  gstTracking: string;
  gstRegistration: string;
  /** The canonical full state name (`'Maharashtra'`), never the bare code. */
  gstState: string;
  /** The two-digit GST state code derived from `gstState`; `''` when unresolved. */
  gstStateCode: string;
  gstin: string;
  salePriceIncludesGst: string;
  purchasePriceIncludesGst: string;
  gstEffectiveFrom: string;
  clientFee: string;
  /** Optional Figma client-approved media envelope (CLIENT_CAMPAIGN). */
  clientApprovedMediaBudget: string;
  /** Optional Figma agency operating envelope (CLIENT_CAMPAIGN). */
  agencyOperatingBudget: string;
  offering: string;
  creativeApprovalRequired: string;
  reportingCadence: string;
  conversionNumerator: string;
  conversionDenominator: string;
  conversionDefinitionVersion: string;
  campaignStatus: string;
  /** Job-order (MADE_TO_ORDER) setup policy — empty for other subtypes. */
  quoteValidity: string;
  specificationTemplate: string;
  orderApproval: string;
  jobOnConfirm: string;
  productsBomNote: string;
  planMonth: string;
  /** Marketing UI extras — persisted so setup documents round-trip. */
  clientContact: string;
  billingBasis: string;
  offerType: string;
  supportingTarget: string;
  promotedProducts: string;
  /** CLIENT_CAMPAIGN client commercials (Figma 5:33148): canonical label, e.g. `Net 15`. */
  paymentTerms: string;
  /** CLIENT_CAMPAIGN default tax on the client fee: canonical label, e.g. `GST 18%`. */
  taxRate: string;
  /** COMPANY (default) = any active company member; RESTRICTED = grant/Moment membership required. */
  momentAccess: 'COMPANY' | 'RESTRICTED';
  /** Durable company logo media id from HeroCard upload; optional passthrough. */
  logoMediaId?: string;
}

const ROLE_LABEL_ALIASES: Record<string, OperatingRole> = {
  owner: 'OWNER_ADMIN',
  owners: 'OWNER_ADMIN',
  admin: 'OWNER_ADMIN',
  'owner / admin': 'OWNER_ADMIN',
  'owner/admin': 'OWNER_ADMIN',
  manager: 'OPERATIONS_LEAD',
  'plant manager': 'OPERATIONS_LEAD',
  'business manager': 'OPERATIONS_LEAD',
  'operations lead': 'OPERATIONS_LEAD',
  operations: 'OPERATIONS_LEAD',
  'campaign lead': 'OPERATIONS_LEAD',
  campaignlead: 'OPERATIONS_LEAD',
  commercial: 'OPERATIONS_LEAD',
  marketer: 'OPERATIONS_LEAD',
  executive: 'OPERATIONS_LEAD',
  delivery: 'OPERATIONS_LEAD',
  'route lead': 'OPERATIONS_LEAD',
  warehouse: 'OPERATIONS_LEAD',
  'sales exec': 'OPERATIONS_LEAD',
  'sales executive': 'OPERATIONS_LEAD',
  cashier: 'TEAM_MEMBER',
  floor: 'TEAM_MEMBER',
  kitchen: 'TEAM_MEMBER',
  waiter: 'TEAM_MEMBER',
  service: 'TEAM_MEMBER',
  specialist: 'TEAM_MEMBER',
  stylist: 'TEAM_MEMBER',
  therapist: 'TEAM_MEMBER',
  'front desk': 'TEAM_MEMBER',
  salesman: 'TEAM_MEMBER',
  'sales rep': 'TEAM_MEMBER',
  sales: 'TEAM_MEMBER',
  supervisor: 'OPERATIONS_LEAD',
  operator: 'TEAM_MEMBER',
  estimator: 'CONTRIBUTOR',
  'shop floor': 'TEAM_MEMBER',
  accounts: 'FINANCE',
  finance: 'FINANCE',
  approver: 'APPROVER',
  contributor: 'CONTRIBUTOR',
  'team member': 'TEAM_MEMBER',
  viewer: 'OBSERVER',
  'viewer / auditor': 'OBSERVER',
  observer: 'OBSERVER',
  audit: 'OBSERVER',
  auditor: 'OBSERVER',
};

function asRole(value: unknown): OperatingRole | undefined {
  const raw = String(value ?? '').trim();
  if (!raw) return undefined;
  const code = raw.toUpperCase().replace(/\s+/g, '_') as OperatingRole;
  if (OPERATING_ROLES.some((r) => r.code === code)) return code;
  const byLabel = OPERATING_ROLES.find((r) => r.label.toLowerCase() === raw.toLowerCase());
  if (byLabel) return byLabel.code;
  return ROLE_LABEL_ALIASES[raw.toLowerCase()];
}

function positiveAmount(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value.toFixed(4);
  const raw = String(value ?? '')
    .replace(/^(₹|rs\.?|inr)\s*/i, '')
    .replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,4})?$/.test(raw)) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n.toFixed(4);
}

function firstNonEmpty(...values: unknown[]): string {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

function splitList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  const raw = String(value ?? '').trim();
  if (!raw) return [];
  return raw.split(/[|,]/).map((part) => part.trim()).filter(Boolean);
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/** Coerce Figma date strings (`01 Nov 2024`, `12 October 2023`, ISO) to `YYYY-MM-DD`. */
export function coerceSetupDate(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const mdy = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (mdy) {
    const month = MONTH_INDEX[mdy[2].toLowerCase()];
    if (month != null) {
      const day = Number(mdy[1]);
      const year = Number(mdy[3]);
      if (day >= 1 && day <= 31) {
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  return '';
}

function mapGstTracking(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (['yes', 'y', 'true', '1', 'registered'].includes(raw)) return 'YES';
  if (['no', 'n', 'false', '0', 'not now', 'not_now', 'later'].includes(raw)) return 'NOT_NOW';
  return gstChoice(value, ['YES', 'NOT_NOW']);
}

function mapGstRegistration(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!raw) return '';
  if (raw === 'regular') return 'REGULAR';
  if (raw === 'composition' || raw === 'composition_scheme') return 'COMPOSITION';
  if (raw === 'unregistered') return 'UNREGISTERED';
  if (raw === 'not_sure' || raw === 'notsure' || raw === 'unsure') return 'NOT_SURE';
  return gstChoice(value, ['REGULAR', 'COMPOSITION', 'UNREGISTERED', 'NOT_SURE']);
}

/**
 * Expand Figma / reference UI keys into the closed OperatingPreferences shape
 * before strict activation validation.
 */
/** Activation validation with field keys clients can highlight. */
export class OperatingSetupFieldError extends Error {
  readonly fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string>) {
    super(message);
    this.name = 'OperatingSetupFieldError';
    this.fields = fields;
  }
}

function fieldFail(message: string, fields: Record<string, string>): never {
  throw new OperatingSetupFieldError(message, fields);
}

const RETAIL_SUBTYPES = new Set(['RETAIL_STORE', 'RESTAURANT_FOOD', 'CONSUMER_SERVICE']);

function mapSalePriceIncludesGst(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (
    raw === 'yes'
    || raw === 'y'
    || raw === 'true'
    || raw === 'prices include gst'
    || raw === 'include'
    || raw === 'included'
  ) {
    return 'YES';
  }
  if (
    raw === 'no'
    || raw === 'n'
    || raw === 'false'
    || raw === 'gst is added separately'
    || raw === 'added separately'
    || raw === 'exclude'
    || raw === 'excluded'
  ) {
    return 'NO';
  }
  const upper = raw.toUpperCase();
  return upper === 'YES' || upper === 'NO' ? upper : '';
}

/** Figma currency chips like `INR · Indian Rupee (₹)` → `INR`. */
function normalizeCurrencyCode(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const token = raw.split(/[·•|\s]/)[0]?.trim().toUpperCase() ?? '';
  return /^[A-Z]{3}$/.test(token) ? token : raw.toUpperCase();
}

export function applyOperatingSetupAliases(
  input: Record<string, unknown> | undefined
): Record<string, unknown> {
  const prefs: Record<string, unknown> = { ...(input ?? {}) };
  const subtypeUpper = String(prefs.subtype ?? '').toUpperCase();
  const isRetail = RETAIL_SUBTYPES.has(subtypeUpper);

  if (!String(prefs.outletName ?? '').trim()) {
    const restaurantName = firstNonEmpty(prefs.restaurantName);
    if (restaurantName) prefs.outletName = restaurantName;
  }

  const identityName = firstNonEmpty(
    prefs.identityName,
    prefs.title,
    prefs.campaignName,
    prefs.businessName,
    prefs.storeName,
    prefs.outletName,
    prefs.restaurantName,
    prefs.serviceName,
    prefs.plantName,
    prefs.shopName
  );
  if (identityName) prefs.identityName = identityName;

  // Retail Figma uses companyName for party; never fall back to format chips.
  // Client campaigns need an explicit client — do not treat the campaign title as the party.
  const partyName = isRetail
    ? firstNonEmpty(prefs.partyName, prefs.companyName, identityName)
    : subtypeUpper === 'CLIENT_CAMPAIGN'
      ? // Agency companyName must not satisfy the Client party requirement.
        firstNonEmpty(prefs.partyName, prefs.clientName)
      : firstNonEmpty(
          prefs.partyName,
          prefs.clientName,
          prefs.brandName,
          prefs.principalBrand,
          prefs.companyName,
          prefs.customerName,
          prefs.format,
          prefs.serviceStyle,
          prefs.bookingStyle,
          identityName
        );
  if (partyName) prefs.partyName = partyName;

  if (!String(prefs.location ?? '').trim()) {
    const location = firstNonEmpty(prefs.location, prefs.locality);
    if (location) prefs.location = location;
  }

  if (!prefs.startDate && prefs.planMonth) {
    const month = String(prefs.planMonth).trim();
    if (/^\d{4}-\d{2}$/.test(month)) {
      prefs.startDate = `${month}-01`;
    } else {
      const coerced = coerceSetupDate(month);
      if (coerced) prefs.startDate = coerced;
    }
  }

  const saleIncludes = mapSalePriceIncludesGst(
    prefs.salePriceIncludesGst ?? prefs.priceIncludesGst
  );
  if (saleIncludes) prefs.salePriceIncludesGst = saleIncludes;

  if (prefs.currency != null && String(prefs.currency).trim()) {
    prefs.currency = normalizeCurrencyCode(prefs.currency);
  }

  if (!String(prefs.marketingBudget ?? '').trim()) {
    const ownMarketingBudget = firstNonEmpty(prefs.ownMarketingBudget);
    if (ownMarketingBudget) prefs.marketingBudget = ownMarketingBudget;
  }

  if (!positiveAmount(prefs.monthlyBudget)) {
    const budget = firstNonEmpty(
      prefs.monthlyBudget,
      prefs.campaignBudget,
      prefs.monthlyExpense,
      prefs.marketingBudget,
      prefs.ownMarketingBudget,
      prefs.targetSales,
      prefs.coverTarget,
      prefs.avgTicket
    );
    if (positiveAmount(budget)) prefs.monthlyBudget = budget;
  }

  if (!String(prefs.conversionGoal ?? '').trim()) {
    const primaryTarget = firstNonEmpty(prefs.primaryTarget);
    if (primaryTarget) prefs.conversionGoal = primaryTarget;
  }

  const purpose = firstNonEmpty(prefs.offering, prefs.campaignPurpose);
  if (purpose) prefs.offering = purpose;

  const metricLabel = String(prefs.targetMetric ?? '').trim().toLowerCase();
  if (metricLabel === 'leads') prefs.targetMetric = 'LEADS';
  else if (metricLabel === 'reach') prefs.targetMetric = 'REACH';
  else if (metricLabel === 'clicks' || metricLabel === 'engagements') prefs.targetMetric = 'ENGAGEMENT';
  else if (metricLabel === 'sales' || metricLabel === 'revenue' || metricLabel === 'attributed sales') {
    prefs.targetMetric = 'REVENUE';
  } else if (metricLabel === 'client billing') prefs.targetMetric = 'CLIENT_BILLING';
  else if (
    metricLabel === 'count' ||
    metricLabel === 'custom' ||
    metricLabel === 'appointments' ||
    metricLabel === 'appointment'
  ) {
    prefs.targetMetric = 'CUSTOM_COUNT';
  } else if (/invoiced|accepted job/.test(metricLabel)) prefs.targetMetric = 'REVENUE';
  else if (/production\s*output|finished goods/.test(metricLabel)) prefs.targetMetric = 'PRODUCTION_OUTPUT';
  else if (/deliver/.test(metricLabel)) prefs.targetMetric = 'DELIVERY_COUNT';
  else if (/^orders?$/.test(metricLabel) || metricLabel === 'orders') prefs.targetMetric = 'ORDERS';

  if (!positiveAmount(prefs.monthlyTarget)) {
    const target = firstNonEmpty(
      prefs.monthlyTarget,
      prefs.monthlySalesTarget,
      prefs.monthlyChargeTarget,
      prefs.targetSales,
      prefs.leadGoal,
      prefs.primaryTarget,
      prefs.conversionGoal,
      prefs.monthlyOutput,
      prefs.monthlyJobs,
      prefs.coverTarget
    );
    if (positiveAmount(target)) prefs.monthlyTarget = target;
  }

  // Trading/MFG often only collect a sales/output target — dual-write budget↔target when empty.
  const dualWriteBudgetTarget = [
    'TRADING_WHOLESALE',
    'DISTRIBUTION_DEALERSHIP',
    'STANDARD_PRODUCTION',
    'MADE_TO_ORDER',
  ].includes(subtypeUpper);
  if (dualWriteBudgetTarget) {
    if (!positiveAmount(prefs.monthlyBudget) && positiveAmount(prefs.monthlyTarget)) {
      prefs.monthlyBudget = prefs.monthlyTarget;
    }
    if (!positiveAmount(prefs.monthlyTarget) && positiveAmount(prefs.monthlyBudget)) {
      prefs.monthlyTarget = prefs.monthlyBudget;
    }
  }

  if (!prefs.gstTracking) {
    const tracking = mapGstTracking(prefs.gstRegistered);
    if (tracking) prefs.gstTracking = tracking;
  } else {
    const tracking = mapGstTracking(prefs.gstTracking);
    if (tracking) prefs.gstTracking = tracking;
  }
  if (!prefs.gstRegistration) {
    const registration = mapGstRegistration(prefs.gstType);
    if (registration) prefs.gstRegistration = registration;
  } else {
    const registration = mapGstRegistration(prefs.gstRegistration);
    if (registration) prefs.gstRegistration = registration;
  }

  let channels = splitList(prefs.channels);
  if (channels.length === 0) {
    channels = splitList(
      firstNonEmpty(prefs.posStyle, prefs.bookingStyle, prefs.orderChannels, prefs.territory, prefs.routeStyle)
    );
  }
  if (channels.length > 0) prefs.channels = channels;

  if (prefs.tradeReach != null && !Array.isArray(prefs.tradeReach)) {
    prefs.tradeReach = splitList(prefs.tradeReach);
  }

  const startDate = coerceSetupDate(prefs.startDate) || coerceSetupDate(prefs.startedOn);
  if (startDate) prefs.startDate = startDate;
  const endDate = coerceSetupDate(prefs.endDate);
  if (endDate) prefs.endDate = endDate;
  const gstEffective = coerceSetupDate(prefs.gstEffectiveFrom);
  if (gstEffective) prefs.gstEffectiveFrom = gstEffective;

  if (prefs.currency != null) {
    prefs.currency = normalizeCurrencyCode(prefs.currency) || 'INR';
  }
  if (prefs.gstin != null) {
    prefs.gstin = String(prefs.gstin).trim().toUpperCase();
  }

  const existingParticipants = Array.isArray(prefs.participants) ? [...prefs.participants] : [];
  if (existingParticipants.length === 0) {
    const roles = splitList(prefs.roles);
    const members = splitList(prefs.teamMembers);
    const seeded: Array<{ displayName: string; role: OperatingRole }> = [];
    const count = Math.max(roles.length, members.length);
    for (let i = 0; i < count; i += 1) {
      const role = asRole(roles[i] ?? roles[0] ?? 'TEAM_MEMBER') ?? 'TEAM_MEMBER';
      const displayName = members[i] || roles[i] || `Member ${i + 1}`;
      seeded.push({ displayName, role });
    }
    if (seeded.length > 0) prefs.participants = seeded;
  }

  const counterparties = Array.isArray(prefs.counterparties) ? [...prefs.counterparties] : [];
  const networkSeeds: Array<{ key: string; kind: string }> = [
    { key: 'supplierName', kind: 'SUPPLIER' },
    { key: 'customerName', kind: 'CUSTOMER' },
    { key: 'buyerName', kind: 'BUYER' },
    { key: 'vendorName', kind: 'SUPPLIER' },
    { key: 'principalBrand', kind: 'PRINCIPAL' },
    { key: 'clientName', kind: 'CLIENT' },
  ];
  for (const seed of networkSeeds) {
    const name = String(prefs[seed.key] ?? '').trim();
    if (!name) continue;
    const exists = counterparties.some(
      (row) =>
        row
        && typeof row === 'object'
        && String((row as Record<string, unknown>).name ?? '').trim().toLowerCase() === name.toLowerCase()
    );
    if (!exists) counterparties.push({ name, kind: seed.kind });
  }
  if (counterparties.length > 0) prefs.counterparties = counterparties;

  return prefs;
}

/**
 * Normalise a setup payload into the stored preference shape.
 *
 * `options.draft` marks a half-filled setup document: a draft is incomplete by definition, so
 * the required-field guards are relaxed and every missing value is stored as empty rather than
 * rejecting the write. Activation always normalises strictly, so an incomplete setup can never
 * become an ACTIVE moment.
 */
export function normalizeOperatingPreferences(
  familyCode: OperatingFamilyCode,
  input: Record<string, unknown> | undefined,
  creator: { userId: string; displayName: string },
  options: { draft?: boolean } = {}
): OperatingPreferences {
  const draft = options.draft === true;
  const prefs = applyOperatingSetupAliases(input);
  const subtype = String(prefs.subtype ?? '').toUpperCase();
  const sub = subtypeDef(familyCode, subtype);
  if (!sub) {
    if (!draft) throw new Error(`Unknown subtype for ${familyCode}: ${subtype || '(missing)'}`);
  }
  const identityName = String(prefs.identityName ?? prefs.title ?? '').trim();
  const partyName = String(prefs.partyName ?? '').trim();
  const identityField = subtype === 'RETAIL_STORE'
    ? 'storeName'
    : subtype === 'RESTAURANT_FOOD'
      ? 'outletName'
      : subtype === 'CONSUMER_SERVICE'
        ? 'serviceName'
        : subtype === 'TRADING_WHOLESALE' || subtype === 'DISTRIBUTION_DEALERSHIP'
          ? 'businessName'
          : subtype === 'CLIENT_CAMPAIGN' || subtype === 'OWN_BUSINESS_CAMPAIGN'
            ? 'campaignName'
            : 'identityName';
  const partyField =
    subtype === 'CLIENT_CAMPAIGN'
      ? 'clientName'
      : subtype === 'OWN_BUSINESS_CAMPAIGN'
        ? 'brandName'
        : RETAIL_SUBTYPES.has(subtype)
          || subtype === 'TRADING_WHOLESALE'
          || subtype === 'DISTRIBUTION_DEALERSHIP'
          ? 'companyName'
          : 'partyName';
  if (!draft) {
    if (!identityName) {
      fieldFail('Moment name is required.', { [identityField]: 'Moment name is required.' });
    }
    if (!partyName) {
      const msg = `${sub!.partyLabel} name is required.`;
      fieldFail(msg, { [partyField]: msg });
    }
  }
  const monthlyBudget = positiveAmount(prefs.monthlyBudget) ?? '';
  const monthlyTarget = positiveAmount(prefs.monthlyTarget) ?? '';
  if (!draft) {
    if (familyCode === 'MARKETING_CAMPAIGNS') {
      if (!monthlyBudget) {
        fieldFail('Monthly budget must be a positive amount.', {
          monthlyBudget: 'Monthly budget must be a positive amount.',
        });
      }
    } else if (familyCode !== 'RETAIL_CONSUMER') {
      if (!monthlyBudget) {
        fieldFail('Monthly budget must be a positive amount.', {
          monthlyBudget: 'Monthly budget must be a positive amount.',
        });
      }
      if (!monthlyTarget) {
        fieldFail('Monthly target must be a positive amount.', {
          monthlyTarget: 'Monthly target must be a positive amount.',
        });
      }
    }
  }
  const requestedMetricRaw = String(prefs.targetMetric ?? '').trim();
  const requestedMetric = requestedMetricRaw.toUpperCase().replace(/\s+/g, '_');
  const metricAlias = requestedMetricRaw.toLowerCase() === 'revenue' ? 'REVENUE' : requestedMetric;
  const fallbackMetrics = sub?.targetMetrics ?? ['REVENUE', 'ORDERS', 'CUSTOM_COUNT'];
  const targetMetric = fallbackMetrics.includes(metricAlias) ? metricAlias : fallbackMetrics[0];
  const channels = Array.isArray(prefs.channels)
    ? prefs.channels.map((c) => String(c).trim()).filter(Boolean)
    : splitList(prefs.channels);
  const reachAllowed = new Set(['Local', 'Domestic', 'International']);
  const tradeReach = Array.isArray(prefs.tradeReach)
    ? [...new Set(prefs.tradeReach.map((item) => String(item).trim()).filter((item) => reachAllowed.has(item)))]
    : [];
  if (!draft && sub?.requiresChannel && channels.length === 0) {
    fieldFail('Select at least one channel.', { channels: 'Select at least one channel.' });
  }
  const startDate = coerceSetupDate(prefs.startDate).slice(0, 10) || String(prefs.startDate ?? '').slice(0, 10);
  const endDate = coerceSetupDate(prefs.endDate).slice(0, 10) || String(prefs.endDate ?? '').slice(0, 10);
  if (!draft && familyCode === 'MARKETING_CAMPAIGNS') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      fieldFail('Campaign start date is required.', { startDate: 'Campaign start date is required.' });
    }
    if (endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate)) {
      fieldFail('Campaign end date must be on or after the start date.', {
        endDate: 'Campaign end date must be on or after the start date.',
      });
    }
  }
  const participants: OperatingParticipant[] = [];
  if (Array.isArray(prefs.participants)) {
    for (const row of prefs.participants) {
      if (!row || typeof row !== 'object') continue;
      const rec = row as Record<string, unknown>;
      const role = asRole(rec.role);
      const displayName = String(rec.displayName ?? '').trim();
      if (!role || !displayName) continue;
      participants.push({
        displayName,
        role,
        userId: typeof rec.userId === 'string' ? rec.userId : undefined,
      });
    }
  }
  if (!participants.some((p) => p.userId === creator.userId)) {
    participants.unshift({
      displayName: creator.displayName || 'Owner',
      role: 'OWNER_ADMIN',
      userId: creator.userId,
    });
  }
  const counterparties: OperatingCounterparty[] = [];
  if (Array.isArray(prefs.counterparties)) {
    for (const row of prefs.counterparties) {
      if (!row || typeof row !== 'object') continue;
      const rec = row as Record<string, unknown>;
      const name = String(rec.name ?? '').trim();
      if (!name) continue;
      counterparties.push({ name, kind: String(rec.kind ?? 'OTHER').trim() || 'OTHER' });
    }
  }
  const logoMediaId = String(prefs.logoMediaId ?? '').trim();
  const resolvedStart =
    familyCode === 'MARKETING_CAMPAIGNS' ? startDate : String(prefs.startDate ?? '');
  const planMonthRaw = String(prefs.planMonth ?? '').trim();
  const planMonth =
    planMonthRaw
    || (/^\d{4}-\d{2}/.test(resolvedStart) ? resolvedStart.slice(0, 7) : '');
  return {
    subtype,
    identityName,
    partyName,
    description: String(prefs.description ?? '').trim(),
    currency: String(prefs.currency ?? 'INR').toUpperCase(),
    startDate: resolvedStart,
    endDate: familyCode === 'MARKETING_CAMPAIGNS' ? endDate : String(prefs.endDate ?? ''),
    location: String(prefs.location ?? '').trim(),
    activationPolicy: String(prefs.activationPolicy ?? '').toUpperCase() === 'APPROVAL_REQUIRED'
      ? 'APPROVAL_REQUIRED'
      : 'NONE',
    participants,
    counterparties,
    channels,
    tradeReach,
    monthlyBudget,
    monthlyTarget,
    targetMetric,
    planMonth,
    ...normalizeGstPreferences(familyCode, prefs, draft),
    ...normalizeMarketingPreferences(familyCode, subtype, prefs),
    ...normalizeMtoPreferences(subtype, prefs),
    momentAccess: String(prefs.momentAccess ?? prefs.accessMode ?? '').toUpperCase() === 'RESTRICTED'
      ? 'RESTRICTED'
      : 'COMPANY',
    ...(logoMediaId ? { logoMediaId } : {}),
  };
}

const TARGET_METRIC_UI_LABELS: Record<string, string> = {
  REVENUE: 'Revenue',
  ORDERS: 'Orders',
  CUSTOM_COUNT: 'Count',
  LEADS: 'Leads',
  REACH: 'Reach',
  ENGAGEMENT: 'Clicks',
  CLIENT_BILLING: 'Client billing',
  PRODUCTION_OUTPUT: 'Production output',
  DELIVERY_COUNT: 'Deliveries',
};

const GST_REGISTRATION_UI_LABELS: Record<string, string> = {
  REGULAR: 'Regular',
  COMPOSITION: 'Composition',
  UNREGISTERED: 'Unregistered',
  NOT_SURE: 'Not sure',
};

/**
 * Echo closed OperatingPreferences back as Figma document keys so setup shells
 * can prefill by exact key after GET /setup.
 *
 * `forUi: true` also remaps choice codes → chip labels (GET only). Storage keeps
 * closed codes (`YES`, `REVENUE`, `INR`) so operating Pulse/GST keep working.
 */
export function expandOperatingPreferencesForUi(
  input: OperatingPreferences | Record<string, unknown>,
  options: { forUi?: boolean } = {}
): Record<string, unknown> {
  const forUi = options.forUi === true;
  const prefs = { ...(input as Record<string, unknown>) };
  const subtype = String(prefs.subtype ?? '').toUpperCase();
  const identityName = String(prefs.identityName ?? '').trim();
  const partyName = String(prefs.partyName ?? '').trim();

  if (identityName) {
    prefs.identityName = identityName;
    switch (subtype) {
      case 'RETAIL_STORE':
        prefs.storeName = identityName;
        break;
      case 'RESTAURANT_FOOD':
        prefs.outletName = identityName;
        prefs.restaurantName = identityName;
        break;
      case 'CONSUMER_SERVICE':
        prefs.serviceName = identityName;
        break;
      case 'CLIENT_CAMPAIGN':
      case 'OWN_BUSINESS_CAMPAIGN':
        prefs.campaignName = identityName;
        break;
      case 'STANDARD_PRODUCTION':
      case 'MADE_TO_ORDER':
        prefs.businessName = identityName;
        prefs.plantName = identityName;
        break;
      default:
        prefs.businessName = identityName;
        break;
    }
  }

  if (partyName) {
    prefs.partyName = partyName;
    if (subtype === 'CLIENT_CAMPAIGN') prefs.clientName = partyName;
    else if (subtype === 'OWN_BUSINESS_CAMPAIGN') prefs.brandName = partyName;
    else prefs.companyName = partyName;
  }

  if (forUi) {
    const currency = String(prefs.currency ?? '').trim().toUpperCase();
    if (currency === 'INR') prefs.currency = 'INR · Indian Rupee (₹)';
    else if (currency && !currency.includes('·')) prefs.currency = currency;

    const gstTracking = String(prefs.gstTracking ?? '').trim().toUpperCase();
    if (gstTracking === 'YES') {
      prefs.gstTracking = 'Yes';
      prefs.gstRegistered = 'Yes';
    } else if (gstTracking === 'NOT_NOW') {
      prefs.gstTracking = 'Not now';
      prefs.gstRegistered = 'Not now';
    }

    const gstRegistration = String(prefs.gstRegistration ?? '').trim().toUpperCase();
    if (GST_REGISTRATION_UI_LABELS[gstRegistration]) {
      prefs.gstRegistration = GST_REGISTRATION_UI_LABELS[gstRegistration];
      prefs.gstType = GST_REGISTRATION_UI_LABELS[gstRegistration];
    }

    const saleIncludes = String(prefs.salePriceIncludesGst ?? '').trim().toUpperCase();
    if (saleIncludes === 'YES') {
      prefs.salePriceIncludesGst = 'Prices include GST';
      prefs.priceIncludesGst = 'Yes';
    } else if (saleIncludes === 'NO') {
      prefs.salePriceIncludesGst = 'GST is added separately';
      prefs.priceIncludesGst = 'No';
    }

    const metric = String(prefs.targetMetric ?? '').trim().toUpperCase();
    if (TARGET_METRIC_UI_LABELS[metric]) {
      prefs.targetMetric = TARGET_METRIC_UI_LABELS[metric];
    }
  } else {
    // Storage: keep MTO GST aliases as codes so reopen via expand(forUi) still works.
    const gstTracking = String(prefs.gstTracking ?? '').trim().toUpperCase();
    if (gstTracking === 'YES' || gstTracking === 'NOT_NOW') prefs.gstRegistered = gstTracking;
    const gstRegistration = String(prefs.gstRegistration ?? '').trim().toUpperCase();
    if (gstRegistration) prefs.gstType = gstRegistration;
    const saleIncludes = String(prefs.salePriceIncludesGst ?? '').trim().toUpperCase();
    if (saleIncludes === 'YES' || saleIncludes === 'NO') prefs.priceIncludesGst = saleIncludes;
  }

  const monthlyTarget = String(prefs.monthlyTarget ?? '').trim();
  if (monthlyTarget) {
    if (subtype === 'CONSUMER_SERVICE') prefs.monthlyChargeTarget = monthlyTarget;
    if (subtype === 'OWN_BUSINESS_CAMPAIGN' || subtype === 'CLIENT_CAMPAIGN') {
      prefs.conversionGoal = monthlyTarget;
      prefs.primaryTarget = monthlyTarget;
    }
  }
  const monthlyBudget = String(prefs.monthlyBudget ?? '').trim();
  if (monthlyBudget && (subtype === 'OWN_BUSINESS_CAMPAIGN' || subtype === 'CLIENT_CAMPAIGN')) {
    prefs.marketingBudget = monthlyBudget;
    prefs.ownMarketingBudget = monthlyBudget;
    if (subtype === 'CLIENT_CAMPAIGN' && !String(prefs.campaignBudget ?? '').trim()) {
      prefs.campaignBudget = monthlyBudget;
    }
  }

  const offering = String(prefs.offering ?? '').trim();
  if (offering) prefs.campaignPurpose = offering;

  const participants = Array.isArray(prefs.participants) ? prefs.participants : [];
  if (participants.length > 0) {
    const names: string[] = [];
    const roles: string[] = [];
    for (const row of participants) {
      if (!row || typeof row !== 'object') continue;
      const rec = row as Record<string, unknown>;
      const displayName = String(rec.displayName ?? '').trim();
      if (!displayName) continue;
      const roleCode = String(rec.role ?? '').trim().toUpperCase();
      const roleLabel =
        OPERATING_ROLES.find((r) => r.code === roleCode)?.label
        ?? (roleCode || 'Team Member');
      names.push(displayName);
      roles.push(roleLabel);
    }
    if (names.length > 0) {
      prefs.teamMembers = names.join(' | ');
      prefs.roles = roles.join(' | ');
    }
  }

  // Keep channels as string[] — Android/iOS prefill join List → pipe for MultiChoice.

  const planMonth = String(prefs.planMonth ?? '').trim();
  if (!planMonth) {
    const start = String(prefs.startDate ?? '').trim();
    if (/^\d{4}-\d{2}/.test(start)) prefs.planMonth = start.slice(0, 7);
  }

  return prefs;
}

function normalizeMtoPreferences(
  subtype: string,
  prefs: Record<string, unknown>
): Pick<
  OperatingPreferences,
  | 'quoteValidity'
  | 'specificationTemplate'
  | 'orderApproval'
  | 'jobOnConfirm'
  | 'productsBomNote'
> {
  const empty = {
    quoteValidity: '',
    specificationTemplate: '',
    orderApproval: '',
    jobOnConfirm: '',
    productsBomNote: '',
  };
  if (subtype !== 'MADE_TO_ORDER') return empty;
  const jobRaw = String(prefs.jobOnConfirm ?? '').trim().toUpperCase();
  let jobOnConfirm = '';
  if (jobRaw) {
    jobOnConfirm =
      jobRaw === 'NO' || jobRaw === 'N' || jobRaw === 'FALSE' || jobRaw.startsWith('OPEN JOB MANUALLY')
        ? 'NO'
        : 'YES';
  }
  return {
    quoteValidity: String(prefs.quoteValidity ?? '').trim(),
    specificationTemplate: String(prefs.specificationTemplate ?? '').trim(),
    orderApproval: String(prefs.orderApproval ?? '').trim(),
    jobOnConfirm,
    productsBomNote: String(prefs.productsBomNote ?? '').trim(),
  };
}

function normalizeMarketingPreferences(
  familyCode: OperatingFamilyCode,
  subtype: string,
  prefs: Record<string, unknown>
): Pick<
  OperatingPreferences,
  | 'clientFee'
  | 'clientApprovedMediaBudget'
  | 'agencyOperatingBudget'
  | 'offering'
  | 'creativeApprovalRequired'
  | 'reportingCadence'
  | 'conversionNumerator'
  | 'conversionDenominator'
  | 'conversionDefinitionVersion'
  | 'campaignStatus'
  | 'clientContact'
  | 'billingBasis'
  | 'offerType'
  | 'supportingTarget'
  | 'promotedProducts'
  | 'paymentTerms'
  | 'taxRate'
> {
  const empty = {
    clientFee: '',
    clientApprovedMediaBudget: '',
    agencyOperatingBudget: '',
    offering: '',
    creativeApprovalRequired: '',
    reportingCadence: '',
    conversionNumerator: '',
    conversionDenominator: '',
    conversionDefinitionVersion: '',
    campaignStatus: 'OPEN',
    clientContact: '',
    billingBasis: '',
    offerType: '',
    supportingTarget: '',
    promotedProducts: '',
    paymentTerms: '',
    taxRate: '',
  };
  if (familyCode !== 'MARKETING_CAMPAIGNS') return empty;
  const client = subtype === 'CLIENT_CAMPAIGN';
  const cadence = String(prefs.reportingCadence ?? '').trim().toUpperCase();
  return {
    clientFee: client ? positiveAmount(prefs.clientFee) ?? '' : '',
    clientApprovedMediaBudget: client ? positiveAmount(prefs.clientApprovedMediaBudget) ?? '' : '',
    agencyOperatingBudget: client ? positiveAmount(prefs.agencyOperatingBudget) ?? '' : '',
    offering: String(prefs.offering ?? prefs.campaignPurpose ?? '').trim(),
    creativeApprovalRequired: String(prefs.creativeApprovalRequired ?? '').toUpperCase() === 'YES' ? 'YES' : '',
    reportingCadence: client && ['WEEKLY', 'MONTHLY', 'CUSTOM'].includes(cadence) ? cadence : '',
    conversionNumerator: String(prefs.conversionNumerator ?? '').trim(),
    conversionDenominator: String(prefs.conversionDenominator ?? '').trim(),
    conversionDefinitionVersion: String(prefs.conversionDefinitionVersion ?? '').trim(),
    campaignStatus: String(prefs.campaignStatus ?? '').toUpperCase() === 'CLOSED' ? 'CLOSED' : 'OPEN',
    clientContact: String(prefs.clientContact ?? '').trim(),
    billingBasis: String(prefs.billingBasis ?? '').trim(),
    offerType: String(prefs.offerType ?? '').trim(),
    supportingTarget: String(prefs.supportingTarget ?? '').trim(),
    promotedProducts: String(prefs.promotedProducts ?? prefs.promotedBrand ?? '').trim(),
    paymentTerms: client ? canonicalChoice(prefs.paymentTerms, CLIENT_PAYMENT_TERMS) : '',
    taxRate: client ? canonicalChoice(prefs.taxRate, CLIENT_TAX_RATES) : '',
  };
}

/** Client Campaign payment-terms options (lockstep with iOS / Android setup chips). */
export const CLIENT_PAYMENT_TERMS = ['Due on receipt', 'Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60'] as const;
/** Client Campaign default tax options on the client fee. */
export const CLIENT_TAX_RATES = ['GST 18%', 'GST 12%', 'GST 5%', 'GST 0%', 'Exempt'] as const;

/** Case/space-insensitive match to a canonical option; unknown values are dropped (closed prefs). */
function canonicalChoice(value: unknown, allowed: readonly string[]): string {
  const key = String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!key) return '';
  return allowed.find((option) => option.toLowerCase() === key) ?? '';
}

function gstChoice(value: unknown, allowed: string[]): string {
  const code = String(value ?? '').trim().toUpperCase();
  return allowed.includes(code) ? code : '';
}

function normalizeGstPreferences(
  familyCode: OperatingFamilyCode,
  prefs: Record<string, unknown>,
  draft: boolean
): Pick<
  OperatingPreferences,
  | 'gstTracking'
  | 'gstRegistration'
  | 'gstState'
  | 'gstStateCode'
  | 'gstin'
  | 'salePriceIncludesGst'
  | 'purchasePriceIncludesGst'
  | 'gstEffectiveFrom'
> {
  // Marketing Figma v6 collects GST; keep it on prefs (was previously wiped).
  if (
    familyCode !== 'TRADING_DISTRIBUTION'
    && familyCode !== 'RETAIL_CONSUMER'
    && familyCode !== 'MANUFACTURING_PRODUCTION'
    && familyCode !== 'MARKETING_CAMPAIGNS'
  ) {
    return {
      gstTracking: '',
      gstRegistration: '',
      gstState: '',
      gstStateCode: '',
      gstin: '',
      salePriceIncludesGst: '',
      purchasePriceIncludesGst: '',
      gstEffectiveFrom: '',
    };
  }

  // The state is stored as its canonical name plus the code the jurisdiction compare needs.
  // An unknown spelling is preserved verbatim on a draft (the operator is mid-document) but
  // rejected on activation, where it would silently mis-tax every invoice.
  const requestedState = String(prefs.gstState ?? '').trim();
  const resolvedState = normalizeGstState(requestedState);
  if (requestedState && !resolvedState && !draft) {
    const msg = `"${requestedState}" is not an Indian state or union territory. Pick one from the list.`;
    fieldFail(msg, { gstState: msg });
  }

  // The GSTIN is validated strictly on activation. A draft keeps whatever has been typed so a
  // half-entered number is not lost between saves.
  const requestedGstin = String(prefs.gstin ?? '').trim().toUpperCase();
  let gstin = requestedGstin;
  if (requestedGstin && !draft) {
    const checked = validateGstin(requestedGstin, resolvedState?.code ?? null);
    if (!checked.ok) fieldFail(checked.message, { gstin: checked.message });
  }

  const effective = String(prefs.gstEffectiveFrom ?? '').trim();
  return {
    gstTracking: gstChoice(prefs.gstTracking, ['YES', 'NOT_NOW']),
    gstRegistration: gstChoice(prefs.gstRegistration, ['REGULAR', 'COMPOSITION', 'UNREGISTERED', 'NOT_SURE']),
    gstState: resolvedState?.name ?? requestedState,
    gstStateCode: resolvedState?.code ?? '',
    gstin,
    salePriceIncludesGst: gstChoice(prefs.salePriceIncludesGst, ['YES', 'NO']),
    purchasePriceIncludesGst: gstChoice(prefs.purchasePriceIncludesGst, ['YES', 'NO']),
    gstEffectiveFrom: /^\d{4}-\d{2}-\d{2}$/.test(effective) ? effective : '',
  };
}

export interface OperatingEventRow {
  operatingEventId: string;
  eventType: string;
  title: string;
  note: string | null;
  amount: string | null;
  currencyCode: string | null;
  counterpartyName: string | null;
  channelName: string | null;
  paymentRelevance: string;
  paymentStatus: string;
  approvalStatus: string;
  submittedByUserId: string;
  decidedByUserId: string | null;
  occurredAt: string;
  parentEventId?: string | null;
  quantity?: string | null;
  unit?: string | null;
  lines?: OperatingLine[];
  dueAt?: string | null;
  master?: OperatingMaster | null;
  metric?: 'LEADS' | 'CONVERSIONS' | null;
  rejectedQuantity?: string | null;
  contract?: OperatingContract | null;
  marketing?: import('./operating-marketing').MarketingFacts | null;
  idempotencyKey?: string | null;
  /** Append-only correction marker; SUPERSEDED originals stay in audit history but drop from finance. */
  ledgerStatus?: 'SUPERSEDED' | null;
  /** Payload `activityStatus` — `CANCELLED` once voided. */
  activityStatus?: string | null;
  /** Server insert time (ISO). */
  createdAt?: string | null;
  /** Optimistic-lock version of the row. */
  version?: number | null;
}

export interface OperatingLine {
  itemName: string;
  quantity?: string | null;
  unit?: string | null;
  unitPrice?: string | null;
  discount?: string | null;
  gstRate?: string | null;
  /** Line-level inclusive/exclusive when written on itemized capture. */
  taxMode?: 'INCLUSIVE' | 'EXCLUSIVE' | null;
  /** POS itemized: a tracked SKU posts one linked stock reduction on the sale. */
  tracked?: boolean | null;
  masterId?: string | null;
  baseQuantity?: string | null;
  /** Manufacturing P1: batch / lot carried on a sale or delivery line (present only when written). */
  batchNumber?: string | null;
  batchMasterId?: string | null;
  /** Consumer P1: `RETAIL` add-on line on a SERVICE charge and the item master it sells. */
  lineKind?: string | null;
  itemMasterId?: string | null;
}

export interface OperatingMaster {
  kind: string;
  name: string;
  unit?: string | null;
  dimension?: string | null;
  conversionToBase?: string | null;
  tracked?: boolean | null;
  barcode?: string | null;
  gstApplicable?: string | null;
  gstClassification?: string | null;
  gstRate?: string | null;
  priceIncludesGst?: string | null;
  salePriceIncludesGst?: string | null;
  purchasePriceIncludesGst?: string | null;
  gstEffectiveFrom?: string | null;
  hsn?: string | null;
  gstRegistration?: string | null;
  businessState?: string | null;
  billingState?: string | null;
  deliveryState?: string | null;
  gstin?: string | null;
  /** Optional commercial fields on UPDATE/SKU captures — projected for EVENT masters. */
  code?: string | null;
  sellPrice?: string | null;
  mrp?: string | null;
  purchasePrice?: string | null;
}

export interface OperatingProjection {
  retired: boolean;
  familyCode: string;
  subtype: string;
  subtypeLabel: string;
  title: string;
  partyName: string;
  role: OperatingRole;
  financeVisible: boolean;
  currency: string;
  startDate: string;
  endDate: string;
  participants: string[];
  /**
   * Manufacturing P1 (present only on Manufacturing moments): open/expired/superseded quotes,
   * master-keyed stock with per-location balances, low-stock alerts, BOM shortages, costing.
   */
  manufacturing?: ManufacturingP1Projection;
  /**
   * Consumer Services P1 (present only on CONSUMER_SERVICE moments): IST schedule + staff / room
   * slot grid, staff utilization + commission, low stock, packages, client history, win-back, credit.
   */
  consumerService?: ConsumerP1Projection;
  masters: Array<{
    id: string;
    /** MASTER rows are table-backed and editable; EVENT rows are the legacy fallback. */
    source?: 'MASTER' | 'EVENT';
    kind: string;
    name: string;
    unit: string | null;
    dimension?: string | null;
    conversionToBase?: string | null;
    tracked?: boolean | null;
    barcode?: string | null;
    gstApplicable?: string | null;
    gstClassification?: string | null;
    gstRate?: string | null;
    priceIncludesGst?: string | null;
    salePriceIncludesGst?: string | null;
    purchasePriceIncludesGst?: string | null;
    gstEffectiveFrom?: string | null;
    hsn?: string | null;
    gstRegistration?: string | null;
    businessState?: string | null;
    billingState?: string | null;
    deliveryState?: string | null;
    gstin?: string | null;
    code?: string | null;
    sellPrice?: string | null;
    mrp?: string | null;
    purchasePrice?: string | null;
    parentMasterId?: string | null;
    status?: string | null;
    momentId?: string | null;
  }>;
  location: string;
  budget: { amount: string; spent: string; remaining: string; configured: boolean } | null;
  target: { metric: string; value: string; progress: string; configured: boolean; coverage?: string | null } | null;
  finance: OperatingFinanceTotals | null;
  continuity: OperatingContinuity;
  attention: Array<{
    id: string;
    title: string;
    kind: string;
    severity?: string | null;
    amount?: string | null;
    dueAt?: string | null;
    counterpartyName?: string | null;
    sourceEventId?: string | null;
    cta?: string | null;
  }>;
  paymentReadiness: Array<{
    id: string;
    title: string;
    amount: string;
    relevance: string;
    status: string;
    counterpartyName: string | null;
    dueAt: string | null;
    dueBucket?: 'OVERDUE' | 'DUE_SOON' | 'OPEN' | null;
    occurredAt: string | null;
    total: string | null;
  }>;
  activity: Array<{
    id: string;
    title: string;
    eventType: string;
    occurredAt: string;
    amount: string | null;
    channelName: string | null;
    counterpartyName: string | null;
    paymentStatus: string | null;
    approvalStatus: string | null;
    note: string | null;
    quantity: string | null;
    unit: string | null;
    parentEventId: string | null;
    status: string | null;
    /** Marketing ACTIVITY contract — operational action (Creative, Publish, …). */
    activityType?: string | null;
    lifecycleStage?: string | null;
    activityScope?: string | null;
    channelFamily?: string | null;
    channelId?: string | null;
    ownerName?: string | null;
    orderSide: string | null;
    estimatedAmount: string | null;
    /** Row version for optimistic-concurrency edits (`expectedVersion` on PATCH). */
    version?: number;
    /** Manufacturing only (present when known): quotation / job status and live hold state. */
    quotationStatus?: string;
    productionStatus?: string;
    holdStatus?: string;
    /** Manufacturing P1 (present when known). `quotationStatus` above reads EXPIRED past expiry. */
    quoteValidUntil?: string;
    supersededByEventId?: string;
    supersedesQuotationId?: string;
    jobStatus?: string;
    orderStatus?: string;
    batchNumber?: string;
    autoOpened?: boolean;
    /** Itemized commitment / fulfilment lines (ORDER, SALE, …) for open-order prefill. */
    lines?: Array<{
      itemName: string;
      quantity?: string | null;
      unit?: string | null;
      unitPrice?: string | null;
      masterId?: string | null;
      gstRate?: string | null;
      taxMode?: string | null;
      tracked?: boolean | null;
    }>;
  }>;
  /**
   * Marketing picker slice: open ACTIVITY rows for the whole Moment (not pulse-date-filtered).
   * Clients prefer this for Depend-on / Progress / Spend / Result activity LOVs (MKT-01…03A/07).
   */
  openActivities?: Array<{
    id: string;
    title: string;
    eventType: string;
    occurredAt: string;
    amount: string | null;
    channelName: string | null;
    counterpartyName: string | null;
    paymentStatus: string | null;
    approvalStatus: string | null;
    note: string | null;
    quantity: string | null;
    unit: string | null;
    parentEventId: string | null;
    status: string | null;
    activityType?: string | null;
    lifecycleStage?: string | null;
    activityScope?: string | null;
    channelFamily?: string | null;
    channelId?: string | null;
    ownerName?: string | null;
    orderSide: string | null;
    estimatedAmount: string | null;
    version?: number;
  }>;
  life: { channels: string[]; openCommitments: number; resultProgress: string };
  memory: { revisions: Array<{ id: string; title: string; occurredAt: string }> };
  boards: {
    moments: OperatingBoardSection[];
    life: OperatingBoardSection[];
    memory: OperatingBoardSection[];
  };
  quickAdds: Array<{ code: string; label: string; needsAmount: boolean }>;
  /**
   * Own Business Campaign Figma hub groups (core write tiles + chrome-only support/utilities).
   * Null for other subtypes — clients keep using `quickAdds` for write chips.
   */
  quickAddHub: QuickAddHub | null;
  /** Marketing Own identity line (Figma “Plan. Launch. Measure.”). */
  tagline: string | null;
  gstTracking: string;
  gstRegistration: string;
  gstState: string;
  /** The two-digit GST state code behind `gstState`; `''` when the saved name is unresolved. */
  gstStateCode: string;
  gstEffectiveFrom: string;
  salePriceIncludesGst: string;
  purchasePriceIncludesGst: string;
  gstPosition: GstPosition | null;
  marketing: MarketingInsight | null;
  /** Quantified tiles for the six Pulse surfaces, keyed by section. */
  pulseMetrics?: import('./operating-board-metrics').OperatingPulseMetricGroup[] | null;
}

export interface MarketingInsight {
  cpl: string | null;
  pacing: string | null;
  coverage: string;
  reimbursable: string;
  clientContribution: string | null;
  campaignStatus: string;
  clientFee: string;
  offering: string;
  creativeApprovalRequired: string;
  reportingCadence: string;
  orderAchievement: string | null;
  salesAchievement: string | null;
  roas: string | null;
  /** v6 lifecycle stage readiness (Done / eligible / blocked / overdue). */
  stageReadiness?: ReturnType<typeof marketingStageReadiness>;
  /** v6 channel-family presentation roll-ups. */
  familyRollups?: ReturnType<typeof marketingFamilyRollups>;
  /** Shared ATY/CH catalog for clients (mirrored constants may still ship offline). */
  taxonomy?: ReturnType<typeof marketingTaxonomyCatalog>;
}

export interface OperatingBoardRow {
  id: string;
  title: string;
  eventType: string;
  occurredAt: string;
  amount: string | null;
  channelName: string | null;
  counterpartyName: string | null;
  paymentStatus: string | null;
  approvalStatus: string | null;
  note: string | null;
  /** Open / Part / Overdue / Settled / Done — the Figma status chip. */
  badge?: string | null;
  subtitle?: string | null;
}

export interface OperatingFinanceTotals {
  sales: string;
  received: string;
  outstanding: string;
  payable: string;
  eligibleCost: string;
  cashPaid: string;
}

export interface OperatingContinuity {
  payable: string | null;
  receivable: string | null;
  ordered: string;
  dispatched: string;
  delivered: string;
  pendingDelivery: string;
  planned: string;
  produced: string;
  rejected: string;
  accepted: string;
  unsoldAccepted: string;
  pendingProduction: string;
  approved: string | null;
  approvedUnspent: string | null;
  openBookings: string | null;
  leads: string;
  conversions: string;
  costPerLead: string | null;
  conversionRate: string | null;
}

export interface OperatingBoardMetric {
  key: string;
  label: string;
  value: string;
  unit: string | null;
  tone: 'NORMAL' | 'WARNING' | 'POSITIVE';
}

export interface OperatingBoardSection {
  code: string;
  title: string;
  detail: string;
  rows: OperatingBoardRow[];
  coverage?: string | null;
  /** Quantified tiles the v12 frames show instead of parsing `detail`. */
  metrics?: OperatingBoardMetric[];
  /** Figma "Why: ..." footnote. Only explains a gap, never restates the tiles. */
  why?: string | null;
  /** Figma AN-M0x / AN-L0x / AN-ME0x for marketing boards. */
  displayCode?: string | null;
}

function num(value: string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Manufacturing activity facts clients need for parent pickers and hold guards. */
type ManufacturingActivityFacts = {
  quotationStatus?: string;
  productionStatus?: string;
  holdStatus?: string;
  quoteValidUntil?: string;
  supersededByEventId?: string;
  supersedesQuotationId?: string;
  jobStatus?: string;
  orderStatus?: string;
  batchNumber?: string;
  autoOpened?: boolean;
};

function manufacturingActivityFacts(
  row: OperatingEventRow,
  events: ManufacturingEvent[],
  quote: { validityDays: number | null; asOf: Date } = { validityDays: null, asOf: new Date() }
): ManufacturingActivityFacts {
  const out: ManufacturingActivityFacts = {};
  const c = row.contract;
  if (c?.quotationStatus) {
    out.quotationStatus = manufacturingEffectiveQuotationStatus(row, quote.validityDays, quote.asOf) ?? c.quotationStatus;
    if (c.quotationStatus !== 'ACCEPTED') {
      const expiry = manufacturingQuoteExpiry(row, quote.validityDays);
      if (expiry) out.quoteValidUntil = expiry;
    }
  }
  if (c?.productionStatus) out.productionStatus = c.productionStatus;
  if (c?.supersededByEventId) out.supersededByEventId = c.supersededByEventId;
  if (c?.supersedesQuotationId) out.supersedesQuotationId = c.supersedesQuotationId;
  if (c?.orderStatus && row.eventType === 'CUSTOMER_ORDER') out.orderStatus = c.orderStatus;
  if (c?.autoOpened) out.autoOpened = true;
  const batch = c?.batchNumber ?? row.lines?.find((line) => line.batchNumber)?.batchNumber ?? null;
  if (batch) out.batchNumber = batch;
  const isJobRow =
    (row.eventType === 'UPDATE' && c?.productionStatus && !c.holdStatus && c.productionStatus === 'PLANNED' && c.updateType !== 'STATUS') ||
    (row.eventType === 'CUSTOMER_ORDER' &&
      (!c?.quotationStatus || c.quotationStatus === 'ACCEPTED') &&
      (Boolean(c?.productionStatus) ||
        String(c?.orderStatus ?? '').toUpperCase() === 'CANCELLED' ||
        events.some((e) => e.parentEventId === row.operatingEventId && (e.eventType === 'UPDATE' || e.eventType === 'PRODUCTION'))));
  if (isJobRow) {
    const status = manufacturingJobStatus(row.operatingEventId, events);
    if (status) out.jobStatus = status;
  }
  if (row.eventType === 'CUSTOMER_ORDER' || row.eventType === 'PRODUCTION') {
    if (manufacturingHoldActive(events, row.operatingEventId)) out.holdStatus = 'HELD';
  } else if (row.contract?.holdStatus === 'HELD' || row.contract?.holdStatus === 'RELEASED') {
    out.holdStatus = row.contract.holdStatus;
  }
  return out;
}

function toManufacturing(row: OperatingEventRow): ManufacturingEvent {
  return {
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    amount: row.amount,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId,
    quantity: row.quantity,
    unit: row.unit,
    counterpartyName: row.counterpartyName,
    lines: row.lines,
    contract: row.contract,
    rejectedQuantity: row.rejectedQuantity,
    ledgerStatus: row.ledgerStatus ?? null,
    activityStatus: row.activityStatus ?? null,
    createdAt: row.createdAt ?? null,
  };
}

function money(value: number): string {
  return value.toFixed(4);
}

function effective(row: OperatingEventRow): boolean {
  // P2/P3: SUPERSEDED + REVERSAL excluded from finance/analytics; retained in activity history.
  if (row.ledgerStatus === 'SUPERSEDED') return false;
  if (row.eventType === 'REVERSAL') return false;
  if (String(row.activityStatus ?? '').toUpperCase() === 'CANCELLED') return false;
  // Parked / voided Retail POS drafts are activity-only until Charged. Manufacturing / marketing
  // UPDATE holds stay effective — this filter is SALE/SERVICE only.
  if (isParkedRetailSale(row)) return false;
  if (isHeldAppointmentSlot(row)) return false;
  return row.approvalStatus !== 'PENDING' && row.approvalStatus !== 'REJECTED' && row.paymentStatus !== 'CANCELLED';
}

const PAYABLE_TYPES = new Set(['PURCHASE', 'SPEND', 'VENDOR_COST']);
const SETTLED_STATUSES = new Set(['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED']);
const REQUIRED_PARENT: Record<string, readonly string[]> = {
  PAYMENT: ['PURCHASE', 'SPEND', 'VENDOR_COST'],
  COLLECTION: ['SALE', 'SERVICE', 'CUSTOMER_ORDER', 'INVOICE'],
  SHIPMENT: ['SALE', 'PURCHASE'],
  DELIVERY: ['SALE', 'PURCHASE'],
};
const OPTIONAL_PARENT: Record<string, readonly string[]> = {
  SERVICE: ['APPOINTMENT'],
  PRODUCTION: ['CUSTOMER_ORDER', 'TARGET'],
  SALE: ['CUSTOMER_ORDER', 'ORDER', 'APPOINTMENT'],
  PROGRESS: ['ACTIVITY'],
  SPEND: ['ACTIVITY'],
  ACTIVITY: ['ACTIVITY'],
  RESULT: ['ACTIVITY'],
  /** Marketing Hold utility maps to UPDATE with optional linked ACTIVITY. */
  UPDATE: ['ACTIVITY'],
};
const MARKETING_ACTIVITY_PARENT_CHILDREN = new Set(['PROGRESS', 'SPEND', 'ACTIVITY', 'RESULT', 'UPDATE']);
const QUANTITY_CHILDREN = new Set(['SHIPMENT', 'DELIVERY', 'PRODUCTION']);

function settled(row: OperatingEventRow): boolean {
  return SETTLED_STATUSES.has(row.paymentStatus);
}

function countsTowardAllocation(row: OperatingEventRow): boolean {
  return row.approvalStatus !== 'REJECTED' && row.paymentStatus !== 'CANCELLED';
}

function childAmount(
  events: OperatingEventRow[],
  parentId: string,
  types: Set<string>,
  onlyEffective: boolean
): number {
  return events.reduce((total, row) => {
    if (!types.has(row.eventType)) return total;
    if (onlyEffective ? !effective(row) : !countsTowardAllocation(row)) return total;
    const parts = row.contract?.allocations ?? [];
    if (parts.length > 0) {
      return total + parts.reduce((sum, part) => (part.sourceId === parentId ? sum + num(part.amount) : sum), 0);
    }
    if (row.parentEventId !== parentId) return total;
    return total + num(row.amount);
  }, 0);
}

function childQuantity(events: OperatingEventRow[], parentId: string, types: Set<string>): number {
  return events.reduce((total, row) => {
    if (row.parentEventId !== parentId || !types.has(row.eventType) || !effective(row)) return total;
    return total + num(row.quantity);
  }, 0);
}

function obligationRemaining(row: OperatingEventRow, events: OperatingEventRow[], childTypes: Set<string>): number {
  if (!effective(row) || settled(row)) return 0;
  // Include RETURN so credit notes reduce open receivable/payable (QA-07).
  const types = new Set(childTypes);
  types.add('RETURN');
  const settledAmount = childAmount(events, row.operatingEventId, types, true);
  // Marketing collections: TDS withheld settles AR the same as cash (MKT-06).
  const tdsSettled = types.has('COLLECTION')
    ? events.reduce((total, child) => {
        if (child.parentEventId !== row.operatingEventId || child.eventType !== 'COLLECTION' || !effective(child)) {
          return total;
        }
        return total + num(child.marketing?.tdsAmount);
      }, 0)
    : 0;
  return Math.max(0, num(row.amount) - settledAmount - tdsSettled);
}

function producedUnits(row: OperatingEventRow): number {
  if (row.quantity != null && row.quantity !== '') return num(row.quantity);
  return num(row.amount);
}

function countedUnits(row: OperatingEventRow): number {
  if (row.quantity != null && row.quantity !== '') return num(row.quantity);
  return num(row.amount);
}

function ratio(value: number): string {
  return value.toFixed(2);
}

export function operatingContinuity(
  events: OperatingEventRow[],
  familyCode: string,
  visible: boolean
): OperatingContinuity {
  const rows = events.filter(effective);
  let payable = 0;
  let receivable = 0;
  for (const row of rows) {
    if (PAYABLE_TYPES.has(row.eventType)) {
      payable += obligationRemaining(row, events, new Set(['PAYMENT']));
    }
    if (row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'INVOICE') {
      receivable += obligationRemaining(row, events, new Set(['COLLECTION']));
    }
  }

  const orders = rows.filter((row) => row.eventType === 'ORDER' || row.eventType === 'CUSTOMER_ORDER');
  const ordered = orders.reduce((total, row) => total + num(row.quantity), 0);
  const dispatched = rows.filter((row) => row.eventType === 'SHIPMENT').reduce((total, row) => total + num(row.quantity), 0);
  const delivered = rows.filter((row) => row.eventType === 'DELIVERY').reduce((total, row) => total + num(row.quantity), 0);
  let pendingDelivery = 0;
  for (const order of orders) {
    pendingDelivery += Math.max(0, num(order.quantity) - childQuantity(events, order.operatingEventId, new Set(['DELIVERY'])));
  }

  let planned = 0;
  for (const row of rows) {
    if (row.eventType === 'TARGET' && row.quantity != null && row.quantity !== '') planned = num(row.quantity);
  }
  const produced = rows
    .filter((row) => row.eventType === 'PRODUCTION')
    .reduce((total, row) => total + producedUnits(row), 0);
  const rejected = rows
    .filter((row) => row.eventType === 'PRODUCTION')
    .reduce((total, row) => total + num(row.rejectedQuantity), 0);
  const accepted = rows
    .filter((row) => row.eventType === 'PRODUCTION')
    .reduce((total, row) => total + (explicitAccepted(toManufacturing(row)) ?? 0), 0);
  const sold = rows.filter((row) => row.eventType === 'SALE').reduce((total, row) => total + num(row.quantity), 0);
  const unsoldAccepted = Math.max(0, accepted - sold);

  let pendingProduction = 0;
  if (familyCode === 'MANUFACTURING_PRODUCTION') {
    if (orders.length > 0) {
      for (const order of orders) {
        const linked = events
          .filter((row) => row.parentEventId === order.operatingEventId && row.eventType === 'PRODUCTION' && effective(row))
          .reduce((total, row) => total + producedUnits(row), 0);
        pendingProduction += Math.max(0, num(order.quantity) - linked);
      }
    } else {
      pendingProduction = Math.max(0, planned - produced);
    }
  }

  const approved = rows.filter((row) => row.eventType === 'APPROVAL').reduce((total, row) => total + num(row.amount), 0);
  const spent = rows.reduce(
    (total, row) => total + (quickAddDef(row.eventType)?.consumesBudget ? num(row.amount) : 0),
    0
  );
  const appointments = rows.filter((row) => row.eventType === 'APPOINTMENT');
  let openBookings = 0;
  for (const appointment of appointments) {
    openBookings += Math.max(
      0,
      num(appointment.amount) - childAmount(events, appointment.operatingEventId, new Set(['SERVICE']), true)
    );
  }

  let leads = 0;
  let conversions = 0;
  for (const row of rows) {
    const code = (row.marketing?.metricCode || row.metric || '').toUpperCase();
    if (row.eventType !== 'RESULT' && row.eventType !== 'PROGRESS') continue;
    if (code === 'LEADS') leads += countedUnits(row);
    if (code === 'CONVERSIONS') conversions += countedUnits(row);
  }

  return {
    payable: visible ? money(payable) : null,
    receivable: visible ? money(receivable) : null,
    ordered: money(ordered),
    dispatched: money(dispatched),
    delivered: money(delivered),
    pendingDelivery: money(pendingDelivery),
    planned: money(planned),
    produced: money(produced),
    rejected: money(rejected),
    accepted: money(accepted),
    unsoldAccepted: money(unsoldAccepted),
    pendingProduction: money(pendingProduction),
    approved: visible ? money(approved) : null,
    approvedUnspent: visible ? money(Math.max(0, approved - spent)) : null,
    openBookings: visible ? money(openBookings) : null,
    leads: money(leads),
    conversions: money(conversions),
    costPerLead: visible && leads > 0 ? ratio(spent / leads) : null,
    conversionRate: leads > 0 ? ratio((conversions / leads) * 100) : null,
  };
}

function marketingActivityParentCycle(
  events: OperatingEventRow[],
  childId: string | null,
  parentId: string
): boolean {
  let cursor: string | null = parentId;
  const seen = new Set<string>();
  while (cursor) {
    if (childId && cursor === childId) return true;
    if (seen.has(cursor)) return true;
    seen.add(cursor);
    const row = events.find((item) => item.operatingEventId === cursor);
    if (!row || row.eventType !== 'ACTIVITY') break;
    cursor = row.parentEventId ?? null;
  }
  return false;
}

function toMarketingEventRow(row: OperatingEventRow): MarketingEvent {
  return {
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    amount: row.amount,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    marketing: row.marketing ?? null,
  };
}

export function validateOperatingAllocation(input: {
  eventType: string;
  parent: OperatingEventRow | null;
  siblings: OperatingEventRow[];
  amount: string | null;
  quantity: string | null;
  allowUnlinked?: boolean;
  /** When editing or client-preassigned ids — blocks self-link on ACTIVITY depend-on. */
  operatingEventId?: string | null;
  /** Full moment history for ACTIVITY dependency cycle checks. */
  events?: OperatingEventRow[];
}): { ok: true } | { ok: false; message: string } {
  const required = REQUIRED_PARENT[input.eventType];
  const optional = OPTIONAL_PARENT[input.eventType];
  if (required && !input.parent) {
    if (input.allowUnlinked) return { ok: true };
    return { ok: false, message: 'Choose the record this settles.' };
  }
  if (!input.parent) return { ok: true };
  const allowed = required ?? optional;
  if (!allowed?.includes(input.parent.eventType)) {
    return { ok: false, message: 'That record cannot be linked here.' };
  }
  if (input.parent.eventType === 'ACTIVITY' && MARKETING_ACTIVITY_PARENT_CHILDREN.has(input.eventType)) {
    if (input.operatingEventId && input.operatingEventId === input.parent.operatingEventId) {
      return { ok: false, message: 'An activity cannot depend on itself.' };
    }
    if (input.events?.length && input.eventType === 'ACTIVITY') {
      if (marketingActivityParentCycle(input.events, input.operatingEventId ?? null, input.parent.operatingEventId)) {
        return { ok: false, message: 'That dependency would cycle.' };
      }
    }
    const parentMarketing = toMarketingEventRow(input.parent);
    const status = marketingCurrentActivityStatus(
      parentMarketing,
      (input.events ?? [input.parent]).map(toMarketingEventRow)
    );
    if (activityClosed(status)) {
      return { ok: false, message: 'That activity is already done.' };
    }
    return { ok: true };
  }
  if (
    (input.parent.eventType === 'ORDER' || input.parent.eventType === 'APPOINTMENT') &&
    (input.eventType === 'SALE' || input.eventType === 'SERVICE')
  ) {
    return { ok: true };
  }
  if (input.parent.approvalStatus === 'REJECTED' || settled(input.parent)) {
    return { ok: false, message: 'That record is no longer open.' };
  }
  if (QUANTITY_CHILDREN.has(input.eventType)) {
    if (input.eventType !== 'PRODUCTION' && !(num(input.quantity) > 0)) {
      return { ok: false, message: 'Quantity is required.' };
    }
    if (input.eventType === 'PRODUCTION' && !(num(input.quantity) > 0)) return { ok: true };
    if (!(num(input.parent.quantity) > 0)) {
      return { ok: false, message: 'The order has no quantity.' };
    }
    const used = input.siblings
      .filter((row) => countsTowardAllocation(row) && row.eventType === input.eventType)
      .reduce((total, row) => total + num(row.quantity), 0);
    if (used + num(input.quantity) - num(input.parent.quantity) > 0.00005) {
      return { ok: false, message: 'That is more than the quantity still open.' };
    }
    return { ok: true };
  }
  if (!(num(input.amount) > 0)) {
    return { ok: false, message: 'Amount is required.' };
  }
  if (!(num(input.parent.amount) > 0)) {
    return { ok: false, message: 'That record has no amount.' };
  }
  const used = input.siblings
    .filter((row) => countsTowardAllocation(row) && row.eventType === input.eventType)
    .reduce((total, row) => total + num(row.amount), 0);
  if (used + num(input.amount) - num(input.parent.amount) > 0.00005) {
    return { ok: false, message: 'That is more than the amount still open.' };
  }
  return { ok: true };
}

function readinessAmount(row: OperatingEventRow, events: OperatingEventRow[]): number | null {
  if (PAYABLE_TYPES.has(row.eventType)) {
    return obligationRemaining(row, events, new Set(['PAYMENT']));
  }
  // INVOICE must use remaining after collections (MKT-06); never the original total alone.
  if (row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'INVOICE') {
    return obligationRemaining(row, events, new Set(['COLLECTION']));
  }
  if (row.eventType === 'CUSTOMER_ORDER') {
    const invoiced = events.some(
      (child) => child.parentEventId === row.operatingEventId && child.eventType === 'SALE' && effective(child)
    );
    if (invoiced) return null;
    return obligationRemaining(row, events, new Set(['COLLECTION']));
  }
  return num(row.amount);
}

/**
 * Table masters first, then legacy event-derived masters that have no table
 * counterpart, deduped on `(kind, lower(name))`. A moment created before V099 keeps
 * rendering its masters; a renamed event master does not shadow the table row.
 */
function companyMasters(
  masterRows: OperatingMasterRecord[] | undefined,
  events: OperatingEventRow[]
): OperatingProjection['masters'] {
  const mapped: OperatingProjection['masters'] = [];
  const seen = new Set<string>();
  const keyOf = (kind: string, name: string) => `${kind.toUpperCase()}::${name.trim().toLowerCase()}`;
  for (const row of masterRows ?? []) {
    if (row.status === 'ARCHIVED') continue;
    const key = keyOf(row.kind, row.name);
    if (seen.has(key)) continue;
    seen.add(key);
    mapped.push({
      id: row.id,
      source: 'MASTER',
      kind: row.kind,
      name: row.name,
      unit: row.unit,
      dimension: row.dimension,
      conversionToBase: row.conversionToBase,
      tracked: row.tracked,
      barcode: row.barcode,
      gstApplicable: row.gstApplicable,
      gstClassification: row.gstClassification,
      gstRate: row.gstRate,
      priceIncludesGst: row.priceIncludesGst,
      salePriceIncludesGst: row.salePriceIncludesGst,
      purchasePriceIncludesGst: row.purchasePriceIncludesGst,
      gstEffectiveFrom: row.gstEffectiveFrom,
      hsn: row.hsn,
      gstRegistration: null,
      businessState: row.businessState,
      billingState: row.billingState,
      deliveryState: row.deliveryState,
      gstin: row.gstin,
      code: row.code,
      sellPrice: row.sellPrice,
      mrp: row.mrp,
      purchasePrice: row.purchasePrice,
      parentMasterId: row.parentMasterId,
      status: row.status,
      momentId: row.momentId,
    });
  }
  for (const row of events) {
    if (!row.master || row.approvalStatus === 'REJECTED') continue;
    const key = keyOf(row.master.kind, row.master.name);
    if (seen.has(key)) continue;
    seen.add(key);
    mapped.push({
      id: row.operatingEventId,
      source: 'EVENT',
      kind: row.master.kind,
      name: row.master.name,
      unit: row.master.unit ?? null,
      dimension: row.master.dimension ?? null,
      conversionToBase: row.master.conversionToBase ?? null,
      tracked: row.master.tracked ?? null,
      barcode: row.master.barcode ?? null,
      gstApplicable: row.master.gstApplicable ?? null,
      gstClassification: row.master.gstClassification ?? null,
      gstRate: row.master.gstRate ?? null,
      priceIncludesGst: row.master.priceIncludesGst ?? null,
      salePriceIncludesGst: row.master.salePriceIncludesGst ?? null,
      purchasePriceIncludesGst: row.master.purchasePriceIncludesGst ?? null,
      gstEffectiveFrom: row.master.gstEffectiveFrom ?? null,
      hsn: row.master.hsn ?? null,
      gstRegistration: row.master.gstRegistration ?? null,
      businessState: row.master.businessState ?? null,
      billingState: row.master.billingState ?? null,
      deliveryState: row.master.deliveryState ?? null,
      gstin: row.master.gstin ?? null,
      // Same commercial fields as MASTER rows so LOV prefill can load unit price / GST.
      code: row.master.code ?? null,
      sellPrice: row.master.sellPrice ?? null,
      mrp: row.master.mrp ?? null,
      purchasePrice: row.master.purchasePrice ?? null,
      status: 'ACTIVE',
    });
  }
  return mapped;
}

export function projectOperatingMoment(args: {
  familyCode: string;
  prefs: OperatingPreferences;
  role: OperatingRole;
  events: OperatingEventRow[];
  asOf?: Date;
  /**
   * Table-backed masters for the company. Absent means the caller did not load
   * them, so the projection keeps the legacy event-derived list only.
   */
  masterRows?: OperatingMasterRecord[];
}): OperatingProjection {
  const sub = subtypeDef(args.familyCode, args.prefs.subtype);
  const visible = financeVisibleFor(args.role);
  const asOf = args.asOf ?? new Date();
  const pulseEvents = eventsInRange(args.events, args.prefs);
  let budget = num(args.prefs.monthlyBudget);
  let target = num(args.prefs.monthlyTarget);
  let budgetConfigured = budget > 0;
  let targetConfigured = target > 0;
  let spent = 0;
  let progress = 0;
  const revisions: OperatingProjection['memory']['revisions'] = [];
  for (const row of pulseEvents) {
    if (!effective(row)) continue;
    const def = quickAddDef(row.eventType);
    const amount = num(row.amount);
    if (row.eventType === 'BUDGET' && amount > 0) {
      budget = amount;
      budgetConfigured = true;
      revisions.push({ id: row.operatingEventId, title: row.title, occurredAt: row.occurredAt });
    } else if (row.eventType === 'TARGET' && amount > 0) {
      target = amount;
      targetConfigured = true;
      revisions.push({ id: row.operatingEventId, title: row.title, occurredAt: row.occurredAt });
    }
    if (def?.consumesBudget && args.familyCode !== 'MARKETING_CAMPAIGNS') spent += recognizedValue(row);
    if (args.familyCode === 'MARKETING_CAMPAIGNS') {
      // Rolled below so revisions, incremental, and cumulative series stay one ledger.
    } else if (args.familyCode === 'MANUFACTURING_PRODUCTION') {
      // Measured once below so unlike units are not added row by row.
    } else if (def?.countsTarget && row.eventType !== 'COLLECTION' && row.eventType !== 'PAYMENT') {
      progress += amount;
    }
  }
  let marketingCoverage = 'N/A';
  let marketingSupporting: Record<string, number> = {};
  if (args.familyCode === 'MARKETING_CAMPAIGNS') {
    const rolled = rollMarketingLedger(
      pulseEvents,
      { budget: num(args.prefs.monthlyBudget), target: num(args.prefs.monthlyTarget) },
      asOf.toISOString().slice(0, 10),
      args.prefs.targetMetric
    );
    budget = rolled.budget;
    target = rolled.target;
    budgetConfigured = rolled.budgetConfigured;
    targetConfigured = rolled.targetConfigured;
    spent = rolled.spent;
    marketingSupporting = rolled.supportingTargets;
    revisions.splice(0, revisions.length, ...rolled.revisions);
    const measured = marketingProgress(pulseEvents, args.prefs.targetMetric);
    progress = measured.progress;
    marketingCoverage = measured.coverage;
  }
  // Pulse recorded sales is net posted sales. Gross countsTarget amounts ignore credit notes.
  if (args.familyCode === 'TRADING_DISTRIBUTION' && args.prefs.targetMetric.toUpperCase() === 'REVENUE') {
    progress = netPostedSales(pulseEvents);
  }
  let manufacturingCoverage: string | null = null;
  if (args.familyCode === 'MANUFACTURING_PRODUCTION') {
    const measured = manufacturingMeasure(pulseEvents.map(toManufacturing), args.prefs.targetMetric);
    progress = measured.progress;
    manufacturingCoverage = measured.coverage;
  }
  const legacyAttention = pulseEvents
    .filter((row) => row.eventType === 'ISSUE' || row.approvalStatus === 'PENDING')
    .filter((row) => row.approvalStatus !== 'REJECTED')
    .map((row) => ({
      id: row.operatingEventId,
      title: row.title,
      kind: row.approvalStatus === 'PENDING' ? 'APPROVAL' : 'ISSUE',
      severity: row.approvalStatus === 'PENDING' ? 'MEDIUM' : 'LOW',
      amount: null,
      dueAt: row.dueAt ?? null,
      counterpartyName: row.counterpartyName ?? null,
      sourceEventId: row.operatingEventId,
      cta: row.approvalStatus === 'PENDING' ? 'approval' : null,
    }));
  const attention = isRetailSubtype(args.prefs.subtype)
    ? sortRetailAttention([
        ...retailAttention(pulseEvents, visible, canApprove(args.role), asOf),
        ...budgetAttention(spent, budget, budgetConfigured, visible),
      ])
    : isTradingSubtype(args.prefs.subtype)
      ? sortRetailAttention([
          ...tradingAttention(pulseEvents, visible, canApprove(args.role), asOf),
          ...budgetAttention(spent, budget, budgetConfigured, visible),
        ])
      : isMarketingSubtype(args.prefs.subtype)
        ? marketingAttention({
            events: pulseEvents,
            subtype: args.prefs.subtype,
            visible,
            canApprove: canApprove(args.role),
            asOf,
            budget,
            spent,
            budgetConfigured,
            target,
            progress,
            targetConfigured,
            progressCoverage: marketingProgress(pulseEvents, args.prefs.targetMetric).coverage,
            startDate: args.prefs.startDate,
            endDate: args.prefs.endDate,
            campaignStatus: args.prefs.campaignStatus,
          })
        : legacyAttention;
  const tradingReady = isTradingSubtype(args.prefs.subtype);
  const marketingReady = isMarketingSubtype(args.prefs.subtype);
  // Marketing open AP/AR must survive campaign date windows (MKT-04/06).
  const readinessSource = marketingReady ? args.events : pulseEvents;
  const paymentReadiness = visible
    ? readinessSource
        .filter(
          (row) =>
            effective(row) &&
            row.paymentRelevance !== 'NONE' &&
            (row.paymentStatus === 'PENDING' || row.paymentStatus === 'READY') &&
            row.approvalStatus !== 'REJECTED' &&
            row.approvalStatus !== 'PENDING'
        )
        .map((row) => {
          const remaining = readinessAmount(row, args.events);
          return remaining == null
            ? null
            : {
                id: row.operatingEventId,
                title: displayTitle(row),
                amount: money(remaining),
                relevance: row.paymentRelevance,
                status: row.paymentStatus,
                counterpartyName: row.counterpartyName,
                dueAt: row.dueAt ?? null,
                dueBucket: tradingReady ? tradingDueBucket(row.dueAt, asOf) : null,
                occurredAt: row.occurredAt ?? null,
                total: row.amount ?? null,
              };
        })
        .filter((row): row is NonNullable<typeof row> => row != null && num(row.amount) > 0)
        .sort((a, b) => {
          if (!tradingReady) return 0;
          const rank = { OVERDUE: 0, DUE_SOON: 1, OPEN: 2 } as const;
          return (rank[a.dueBucket ?? 'OPEN'] ?? 2) - (rank[b.dueBucket ?? 'OPEN'] ?? 2);
        })
    : [];
  const continuity = operatingContinuity(pulseEvents, args.familyCode, visible);
  const ownCampaign = args.prefs.subtype === 'OWN_BUSINESS_CAMPAIGN';
  const clientCampaign = args.prefs.subtype === 'CLIENT_CAMPAIGN';
  if (args.familyCode === 'MARKETING_CAMPAIGNS') {
    continuity.costPerLead = visible ? marketingCpl(pulseEvents) : null;
    if (ownCampaign) continuity.receivable = visible ? '0.0000' : null;
  }
  const visibleReadiness = ownCampaign
    ? paymentReadiness.filter((row) => row.relevance !== 'RECEIVABLE')
    : paymentReadiness;
  const finance = tradingReady
    ? tradingFinanceTotals(pulseEvents, visible)
    : financeTotals(pulseEvents, visible, continuity);
  if (ownCampaign && finance) {
    finance.sales = '0.0000';
    finance.received = '0.0000';
    finance.outstanding = '0.0000';
  }
  if (tradingReady && finance) {
    const bundle = computeTradingFacts({
      events: pulseEvents,
      financeVisible: visible,
    });
    // Align continuity AR/AP with M05/M09 when known (missing stays null).
    if (!bundle.metrics.M05.missing && bundle.metrics.M05.value != null) {
      continuity.receivable = money(bundle.metrics.M05.value);
    }
    if (!bundle.metrics.M09.missing && bundle.metrics.M09.value != null) {
      continuity.payable = money(bundle.metrics.M09.value);
    }
  }
  if (args.familyCode === 'MARKETING_CAMPAIGNS' && finance) {
    finance.eligibleCost = money(spent);
  }
  const marketingInsight: MarketingInsight | null = args.familyCode === 'MARKETING_CAMPAIGNS'
    ? {
        cpl: visible ? marketingCpl(pulseEvents) : null,
        pacing: marketingPacing(args.prefs.startDate, args.prefs.endDate, asOf, progress, target, targetConfigured),
        coverage: marketingCoverage,
        reimbursable: money(
          pulseEvents
            .filter((row) => effective(row) && (row.eventType === 'SPEND' || row.eventType === 'VENDOR_COST') && row.marketing?.costBasis === 'REIMBURSABLE')
            .reduce((total, row) => total + num(row.amount), 0)
        ),
        clientContribution: clientCampaign && visible ? money(netPostedSales(pulseEvents) - spent) : null,
        campaignStatus: args.prefs.campaignStatus || 'OPEN',
        clientFee: args.prefs.clientFee,
        offering: args.prefs.offering,
        creativeApprovalRequired: args.prefs.creativeApprovalRequired,
        reportingCadence: args.prefs.reportingCadence,
        orderAchievement: (() => {
          const orders = marketingProgress(pulseEvents, 'ORDERS');
          return marketingAchievement(
            orders.progress,
            marketingMetricTarget(args.prefs.targetMetric, target, targetConfigured, marketingSupporting, 'ORDERS'),
            orders.coverage !== 'N/A'
          );
        })(),
        salesAchievement: (() => {
          const observed = attributedSalesTotal(pulseEvents);
          const revenue = marketingProgress(pulseEvents, 'REVENUE');
          const actual = observed != null ? observed : revenue.coverage === 'N/A' ? null : revenue.progress;
          return marketingAchievement(
            actual ?? 0,
            marketingMetricTarget(args.prefs.targetMetric, target, targetConfigured, marketingSupporting, 'REVENUE'),
            actual != null
          );
        })(),
        roas: visible ? marketingRoas(pulseEvents) : null,
        stageReadiness: marketingStageReadiness(pulseEvents.map(toMarketingEventRow)),
        familyRollups: marketingFamilyRollups(pulseEvents.map(toMarketingEventRow)),
        taxonomy: marketingTaxonomyCatalog(),
      }
    : null;
  const quickAdds = (sub?.quickAdds ?? [])
    .map((code) => QA[code])
    .filter((def) => canSubmit(args.role, def))
    .map((def) => ({ code: def.code, label: def.label, needsAmount: def.needsAmount }));
  const standardProduction = args.prefs.subtype === 'STANDARD_PRODUCTION';
  const madeToOrder = args.prefs.subtype === 'MADE_TO_ORDER';
  const consumerService = args.prefs.subtype === 'CONSUMER_SERVICE';
  const retailStore = args.prefs.subtype === 'RETAIL_STORE';
  const restaurantFood = args.prefs.subtype === 'RESTAURANT_FOOD';
  const quickAddHub = ownCampaign
    ? ownBusinessQuickAddHub()
    : clientCampaign
      ? clientCampaignQuickAddHub()
      : standardProduction
        ? standardProductionQuickAddHub()
        : madeToOrder
          ? madeToOrderQuickAddHub()
          : consumerService
            ? consumerServiceQuickAddHub()
            : retailStore
              ? retailStoreQuickAddHub()
              : restaurantFood
                ? restaurantFoodQuickAddHub()
                : null;
  const tagline = ownCampaign || clientCampaign
    ? 'Plan. Launch. Measure.'
    : standardProduction
      ? 'Plan. Make. Fulfil.'
      : madeToOrder
        ? 'Quote. Confirm. Make. Invoice.'
        : consumerService
          ? 'Book. Deliver. Charge.'
          : retailStore
            ? 'Stock. Sell. Settle.'
            : restaurantFood
              ? 'Order. Serve. Collect.'
              : null;
  const manufacturingActivity = isManufacturingSubtype(args.prefs.subtype) ? args.events.map(toManufacturing) : null;
  const manufacturingQuoteClock = { validityDays: manufacturingQuoteValidityDays(args.prefs.quoteValidity), asOf };
  const manufacturingBlock: ManufacturingP1Projection | null = manufacturingActivity
    ? manufacturingP1Projection({
        events: manufacturingActivity,
        masters: args.masterRows ?? [],
        quoteValidity: args.prefs.quoteValidity,
        asOf,
        financeVisible: visible,
      })
    : null;
  const consumerBlock: ConsumerP1Projection | null =
    args.prefs.subtype === 'CONSUMER_SERVICE'
      ? consumerP1Projection({
          events: args.events,
          masters: args.masterRows ?? [],
          positions: stockPositions(args.events),
          asOf,
          financeVisible: visible,
        })
      : null;
  return {
    ...(manufacturingBlock ? { manufacturing: manufacturingBlock } : {}),
    ...(consumerBlock ? { consumerService: consumerBlock } : {}),
    retired: false,
    familyCode: args.familyCode,
    subtype: args.prefs.subtype,
    subtypeLabel: sub?.label ?? args.prefs.subtype,
    title: args.prefs.identityName,
    partyName: args.prefs.partyName,
    tagline,
    role: args.role,
    financeVisible: visible,
    currency: args.prefs.currency,
    startDate: args.prefs.startDate,
    endDate: args.prefs.endDate,
    participants: args.prefs.participants.map((person) => person.displayName),
    masters: companyMasters(args.masterRows, args.events),
    location: args.prefs.location,
    finance,
    continuity,
    budget: visible
      ? { amount: money(budget), spent: money(spent), remaining: money(budget - spent), configured: budgetConfigured }
      : null,
    target: visible
      ? {
          metric: args.prefs.targetMetric,
          value: money(target),
          progress: money(progress),
          configured: targetConfigured,
          coverage: args.familyCode === 'MARKETING_CAMPAIGNS' ? marketingCoverage : manufacturingCoverage,
        }
      : null,
    attention: [
      ...attention,
      ...(isRetailSubtype(args.prefs.subtype) || isTradingSubtype(args.prefs.subtype) || isMarketingSubtype(args.prefs.subtype)
        ? []
        : paymentReadiness.map((row) => ({
            id: `open-${row.id}`,
            title: `${row.relevance === 'RECEIVABLE' ? 'To collect' : 'To pay'} · ${row.counterpartyName ? `${row.counterpartyName} · ` : ''}${row.title}`,
            kind: row.relevance === 'RECEIVABLE' ? 'RECEIVABLE' : 'PAYABLE',
          }))),
    ],
    paymentReadiness: visibleReadiness,
    activity: (() => {
      const marketingRows =
        args.familyCode === 'MARKETING_CAMPAIGNS'
          ? pulseEvents.map(toMarketingEventRow)
          : null;
      return pulseEvents.map((row) => ({
      id: row.operatingEventId,
      title: displayTitle(row),
      eventType: row.eventType,
      occurredAt: row.occurredAt,
      amount: visible ? row.amount : null,
      channelName: row.channelName,
      counterpartyName: row.counterpartyName,
      paymentStatus: row.paymentStatus,
      approvalStatus: row.approvalStatus,
      note: row.note,
      quantity: row.quantity ?? null,
      unit: row.unit ?? row.lines?.[0]?.unit ?? null,
      parentEventId: row.parentEventId ?? null,
      status:
        args.familyCode === 'MARKETING_CAMPAIGNS' && row.eventType === 'ACTIVITY' && marketingRows
          ? marketingCurrentActivityStatus(toMarketingEventRow(row), marketingRows) ??
            row.activityStatus ??
            row.marketing?.activityStatus ??
            'OPEN'
          : row.contract?.appointmentStatus ?? row.contract?.orderStatus ?? null,
      ...(args.familyCode === 'MARKETING_CAMPAIGNS' && row.eventType === 'ACTIVITY'
        ? {
            activityType: row.marketing?.activityType ?? null,
            lifecycleStage: row.marketing?.lifecycleStage ?? null,
            activityScope: row.marketing?.activityScope ?? null,
            channelFamily: row.marketing?.channelFamily ?? null,
            channelId: row.marketing?.channelId ?? null,
            ownerName: row.marketing?.ownerName ?? null,
          }
        : {}),
      orderSide: row.contract?.orderSide ?? null,
      estimatedAmount: row.eventType === 'ORDER' ? row.contract?.estimatedAmount ?? null : null,
      ...(row.version != null ? { version: row.version } : {}),
      ...(manufacturingActivity ? manufacturingActivityFacts(row, manufacturingActivity, manufacturingQuoteClock) : {}),
      ...(row.lines?.length
        ? {
            lines: row.lines.map((line) => ({
              itemName: line.itemName,
              quantity: line.quantity ?? null,
              unit: line.unit ?? null,
              unitPrice: line.unitPrice ?? null,
              masterId: line.masterId ?? null,
              ...(line.gstRate != null ? { gstRate: line.gstRate } : {}),
              ...(line.taxMode != null ? { taxMode: line.taxMode } : {}),
              ...(line.tracked != null ? { tracked: line.tracked } : {}),
            })),
          }
        : {}),
    }));
    })(),
    openActivities: (() => {
      if (args.familyCode !== 'MARKETING_CAMPAIGNS') return undefined;
      const marketingRows = args.events.map(toMarketingEventRow);
      return args.events
        .filter((row) => row.eventType === 'ACTIVITY' && effective(row))
        .map((row) => {
          const status =
            marketingCurrentActivityStatus(toMarketingEventRow(row), marketingRows) ??
            row.activityStatus ??
            row.marketing?.activityStatus ??
            'OPEN';
          return {
            id: row.operatingEventId,
            title: displayTitle(row),
            eventType: row.eventType,
            occurredAt: row.occurredAt,
            amount: visible ? row.amount : null,
            channelName: row.channelName,
            counterpartyName: row.counterpartyName,
            paymentStatus: row.paymentStatus,
            approvalStatus: row.approvalStatus,
            note: row.note,
            quantity: row.quantity ?? null,
            unit: row.unit ?? row.lines?.[0]?.unit ?? null,
            parentEventId: row.parentEventId ?? null,
            status,
            activityType: row.marketing?.activityType ?? null,
            lifecycleStage: row.marketing?.lifecycleStage ?? null,
            activityScope: row.marketing?.activityScope ?? null,
            channelFamily: row.marketing?.channelFamily ?? null,
            channelId: row.marketing?.channelId ?? null,
            ownerName: row.marketing?.ownerName ?? null,
            orderSide: null,
            estimatedAmount: null,
            ...(row.version != null ? { version: row.version } : {}),
          };
        })
        .filter((row) => {
          const s = (row.status ?? '').toUpperCase();
          return s !== 'DONE' && s !== 'COMPLETED' && s !== 'CANCELLED';
        });
    })(),
    life: {
      channels: args.prefs.channels,
      openCommitments: pulseEvents.filter(
        (row) =>
          (row.eventType === 'ORDER' || row.eventType === 'CUSTOMER_ORDER' || row.eventType === 'DELIVERABLE' || row.eventType === 'ACTIVITY') &&
          row.approvalStatus !== 'REJECTED'
      ).length,
      resultProgress: visible ? money(progress) : '',
    },
    memory: { revisions },
    boards: operatingBoards({
      familyCode: args.familyCode,
      subtype: args.prefs.subtype,
      prefs: args.prefs,
      events: args.events,
      pulseEvents,
      visible,
      revisions,
      asOf,
    }),
    quickAdds,
    quickAddHub,
    gstTracking: args.prefs.gstTracking,
    gstRegistration: args.prefs.gstRegistration,
    gstState: args.prefs.gstState,
    gstStateCode: args.prefs.gstStateCode || gstStateCodeOf(args.prefs.gstState),
    gstEffectiveFrom: args.prefs.gstEffectiveFrom,
    salePriceIncludesGst: args.prefs.salePriceIncludesGst,
    purchasePriceIncludesGst: args.prefs.purchasePriceIncludesGst,
    gstPosition:
      visible && args.prefs.gstTracking === 'YES'
        ? accumulateGstPosition(
            pulseEvents.map((row) => ({
              id: row.operatingEventId,
              title: row.title,
              eventType: row.eventType,
              occurredAt: row.occurredAt,
              approvalStatus: row.approvalStatus,
              paymentStatus: row.paymentStatus,
              gst: row.contract?.gst,
              returnDirection: row.contract?.returnDirection,
            })),
            asOf.toISOString().slice(0, 7)
          )
        : null,
    marketing: marketingInsight,
    pulseMetrics: (() => {
      const marketing = isMarketingSubtype(args.prefs.subtype);
      if (
        !(
          isTradingSubtype(args.prefs.subtype) ||
          isRetailSubtype(args.prefs.subtype) ||
          marketing ||
          isManufacturingSubtype(args.prefs.subtype)
        )
      ) {
        return null;
      }
      const groups = tradingPulseMetrics({
        events: args.events,
        visible,
        currency: args.prefs.currency,
        asOf,
        prefs: args.prefs,
        role: args.role,
        projection: {
          budget: visible
            ? { amount: money(budget), spent: money(spent), remaining: money(budget - spent), configured: budgetConfigured }
            : null,
          target: visible
            ? { metric: args.prefs.targetMetric, value: money(target), progress: money(progress), configured: targetConfigured }
            : null,
          finance,
          attention,
          paymentReadiness,
          activity: pulseEvents.map((row) => ({ eventType: row.eventType })),
        },
      });
      if (!marketing) return groups;
      return groups.map((group) => ({
        ...group,
        displayCode: marketingPulseGroupDisplayCode(group.code),
      }));
    })(),
  };
}

function marketingPacing(
  startDate: string,
  endDate: string,
  asOf: Date,
  progress: number,
  target: number,
  targetConfigured: boolean
): string | null {
  const start = startDate.slice(0, 10);
  const end = endDate.slice(0, 10);
  if (!targetConfigured || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end <= start) return null;
  const span = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000);
  if (!(span > 0)) return null;
  const today = asOf.toISOString().slice(0, 10);
  const elapsed = Math.max(0, Math.min(span, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000)));
  const timePct = Math.round((elapsed / span) * 100);
  const resultPct = target > 0 ? Math.round((progress / target) * 100) : 0;
  return `Linear benchmark · ${timePct}% of time · ${resultPct}% of target`;
}

function emptyFacts(): Pick<OperatingBoardRow, 'channelName' | 'counterpartyName' | 'paymentStatus' | 'approvalStatus' | 'note'> {
  return {
    channelName: null,
    counterpartyName: null,
    paymentStatus: null,
    approvalStatus: null,
    note: null,
  };
}

/** Posted SALE, SERVICE, and INVOICE minus linked customer credit notes. */
function recognizedValue(row: OperatingEventRow): number {
  const taxable = row.contract?.gst?.taxableAmount;
  if (taxable != null && taxable !== '') return num(taxable);
  return num(row.amount);
}

function commercialAmount(row: OperatingEventRow): number {
  if (row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'INVOICE' || row.eventType === 'PURCHASE' || row.eventType === 'RETURN') {
    return recognizedValue(row);
  }
  return num(row.amount);
}

function netPostedSales(events: OperatingEventRow[]): number {
  const rows = events.filter(effective);
  const posted = rows.filter((row) => row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'INVOICE');
  const grossSales = posted.reduce((total, row) => total + recognizedValue(row), 0);
  const saleIds = new Set(posted.map((row) => row.operatingEventId));
  const returned = rows
    .filter(
      (row) =>
        row.eventType === 'RETURN' &&
        row.parentEventId != null &&
        saleIds.has(row.parentEventId) &&
        (row.contract?.returnDirection == null || row.contract.returnDirection === 'CUSTOMER')
    )
    .reduce((total, row) => total + recognizedValue(row), 0);
  return Math.max(0, grossSales - returned);
}

/** Trading/Distribution finance from shared M01–M18 (missing metrics → 0 string only when recorded). */
function tradingFinanceTotals(
  events: OperatingEventRow[],
  visible: boolean
): OperatingFinanceTotals | null {
  if (!visible) return null;
  const bundle = computeTradingFacts({ events, financeVisible: visible });
  const m = bundle.metrics;
  const orZero = (id: keyof typeof m) => money(m[id].missing || m[id].value == null ? 0 : m[id].value!);
  const rows = events.filter(effective);
  return {
    sales: orZero('M03'),
    received: orZero('M04'),
    outstanding: orZero('M05'),
    payable: orZero('M09'),
    eligibleCost: money(
      rows
        .filter((row) => quickAddDef(row.eventType)?.consumesBudget === true)
        .reduce((total, row) => total + recognizedValue(row), 0)
    ),
    cashPaid: orZero('M08'),
  };
}

function financeTotals(
  events: OperatingEventRow[],
  visible: boolean,
  continuity: OperatingContinuity
): OperatingFinanceTotals | null {
  if (!visible) return null;
  const rows = events.filter(effective);
  return {
    sales: money(netPostedSales(events)),
    received: money(
      rows.reduce((total, row) => {
        if (row.eventType === 'COLLECTION' && row.paymentStatus === 'COLLECTED' && row.contract?.advanceApplied !== true) return total + num(row.amount);
        if ((row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'INVOICE') && row.paymentStatus === 'COLLECTED') {
          const linked = events.some(
            (child) => child.parentEventId === row.operatingEventId && child.eventType === 'COLLECTION' && effective(child)
          );
          if (!linked) return total + num(row.amount);
        }
        return total;
      }, 0)
    ),
    outstanding: continuity.receivable ?? money(0),
    payable: continuity.payable ?? money(0),
    eligibleCost: money(rows.filter((row) => quickAddDef(row.eventType)?.consumesBudget === true).reduce((total, row) => total + recognizedValue(row), 0)),
    cashPaid: money(
      rows.reduce((total, row) => {
        if (row.eventType === 'PAYMENT' && row.paymentStatus === 'PAID') return total + num(row.amount);
        if (PAYABLE_TYPES.has(row.eventType) && row.paymentStatus === 'PAID') {
          const linked = events.some(
            (child) => child.parentEventId === row.operatingEventId && child.eventType === 'PAYMENT' && effective(child)
          );
          if (!linked) return total + num(row.amount);
        }
        return total;
      }, 0)
    ),
  };
}

function displayTitle(row: OperatingEventRow): string {
  const lines = row.lines ?? [];
  if (lines.length > 0) {
    return lines
      .map((line) => {
        const qty = line.quantity ? ` × ${trimNumber(line.quantity)}` : '';
        const unit = line.unit ? ` ${line.unit}` : '';
        const price = line.unitPrice ? ` @ ${trimNumber(line.unitPrice)}` : '';
        return `${line.itemName}${qty}${unit}${price}`;
      })
      .join(', ');
  }
  if (row.quantity) {
    const unit = row.unit ? ` ${row.unit}` : '';
    return `${row.title} · ${trimNumber(row.quantity)}${unit}`;
  }
  return row.title;
}

function trimNumber(value: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function boardRow(row: OperatingEventRow, visible: boolean): OperatingBoardRow {
  return {
    id: row.operatingEventId,
    title: displayTitle(row),
    eventType: row.eventType,
    occurredAt: row.occurredAt,
    amount: visible ? row.amount : null,
    channelName: row.channelName,
    counterpartyName: row.counterpartyName,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    note: row.note,
  };
}

function eventSection(
  code: string,
  title: string,
  events: OperatingEventRow[],
  types: string[],
  visible: boolean,
  currency: string
): OperatingBoardSection {
  const matched = events.filter(
    (row) => types.includes(row.eventType) && row.approvalStatus !== 'REJECTED' && !row.master
  );
  const rows = matched.map((row) => boardRow(row, visible));
  let detail = 'Nothing recorded yet.';
  if (rows.length > 0) {
    detail = `${rows.length} recorded`;
    if (visible) {
      const total = matched.reduce((sum, row) => sum + commercialAmount(row), 0);
      if (total > 0) detail = `${detail} · ${money(total)} ${currency}`;
    }
  }
  return { code, title, detail, rows };
}

function textSection(code: string, title: string, lines: string[]): OperatingBoardSection {
  const rows = lines.filter((line) => line.trim().length > 0).map((line, index) => ({
    id: `${code}-${index}`,
    title: line,
    eventType: code,
    occurredAt: '',
    amount: null,
    ...emptyFacts(),
  }));
  return {
    code,
    title,
    detail: rows.length > 0 ? `${rows.length} recorded` : 'Nothing recorded yet.',
    rows,
  };
}

const MONEY_MOVING_TYPES = ['SALE', 'SERVICE', 'PAYMENT', 'COLLECTION', 'SPEND', 'VENDOR_COST', 'PURCHASE'];
const MONEY_HISTORY_TYPES = ['SALE', 'SERVICE', 'PURCHASE', 'BUDGET', 'TARGET', 'SPEND', 'PAYMENT', 'COLLECTION', 'VENDOR_COST'];

type WidgetLabels = {
  m1: string;
  m3: string;
  l1: string;
  l2: string;
  l4: string;
  me3: string;
};

function widgetLabels(familyCode: string, subtype?: string): WidgetLabels {
  if (familyCode === 'MARKETING_CAMPAIGNS') {
    return {
      m1: 'Campaign Moment',
      m3: 'Network & Channels',
      l1: 'Current Campaign',
      l2: 'Channels',
      l4: 'Execution',
      me3: 'People & Activity History',
    };
  }
  if (familyCode === 'TRADING_DISTRIBUTION') {
    // Story v3 §06: Dist emphasis only — same M01–M18 facts as Trading (T17).
    const dist = (subtype ?? '').toUpperCase() === 'DISTRIBUTION_DEALERSHIP';
    return {
      m1: 'Business Moment',
      m3: dist ? 'Dealers & Channels' : 'Trade Network',
      l1: 'Current Business',
      l2: dist ? 'Dealers & Channels' : 'Buyers & Channels',
      l4: 'People & Activity',
      me3: 'People & Patterns',
    };
  }
  if (familyCode === 'MANUFACTURING_PRODUCTION') {
    return {
      m1: 'My Manufacturing Business',
      m3: 'Business Network',
      l1: 'Current Production / Business',
      l2: 'Orders / Buyers',
      l4: 'Production Operations',
      me3: 'People & Activity',
    };
  }
  return {
    m1: 'Business Moment',
    m3: 'Business Network',
    l1: 'Current Business',
    l2: 'Channel Activity',
    l4: 'Operations',
    me3: 'People & Activity',
  };
}

function commitmentTypes(familyCode: string): string[] {
  if (familyCode === 'MARKETING_CAMPAIGNS') return ['ACTIVITY'];
  if (familyCode === 'MANUFACTURING_PRODUCTION') return ['ORDER', 'CUSTOMER_ORDER', 'SHIPMENT'];
  if (familyCode === 'TRADING_DISTRIBUTION') return ['ORDER', 'SHIPMENT'];
  return ['ORDER'];
}

function executionTypes(familyCode: string): string[] {
  if (familyCode === 'MARKETING_CAMPAIGNS') return ['ACTIVITY', 'PROGRESS', 'RESULT', 'UPDATE', 'ISSUE'];
  if (familyCode === 'MANUFACTURING_PRODUCTION') return ['ISSUE', 'STOCK', 'UPDATE', 'PRODUCTION', 'DELIVERY'];
  if (familyCode === 'RETAIL_CONSUMER') return ['ISSUE', 'STOCK', 'UPDATE', 'SERVICE', 'APPOINTMENT'];
  return ['ISSUE', 'STOCK', 'UPDATE'];
}

function eventsInRange(events: OperatingEventRow[], prefs: OperatingPreferences): OperatingEventRow[] {
  const end = prefs.endDate.slice(0, 10);
  if (!end) return events;
  const start = (prefs.startDate || '0000-01-01').slice(0, 10);
  return events.filter((row) => {
    const day = row.occurredAt.slice(0, 10);
    return day >= start && day <= end;
  });
}

function operatingBoards(args: {
  familyCode: string;
  subtype: string;
  prefs: OperatingPreferences;
  events: OperatingEventRow[];
  pulseEvents: OperatingEventRow[];
  visible: boolean;
  revisions: Array<{ id: string; title: string; occurredAt: string }>;
  asOf: Date;
}): OperatingProjection['boards'] {
  const { familyCode, prefs, events, pulseEvents, visible } = args;
  const labels = widgetLabels(familyCode, args.subtype);
  const currency = prefs.currency;
  const section = (code: string, title: string, types: string[]) =>
    eventSection(code, title, events, types, visible, currency);
  const names = prefs.participants.map((person) => person.displayName);
  const network = [...prefs.counterparties.map((party) => party.name), ...prefs.channels];
  const moments = [
    textSection('M1', labels.m1, [prefs.identityName, prefs.partyName, prefs.description]),
    textSection('M2', 'People', names),
    textSection('M3', labels.m3, network),
    section('M4', 'Open Commitments', commitmentTypes(familyCode)),
    ...familyMomentSections(familyCode, args.subtype, events, visible, currency, network),
  ];
  const lifeEvents = pulseEvents;
  const lifeSection = (code: string, title: string, types: string[]) =>
    eventSection(code, title, lifeEvents, types, visible, currency);
  const life = [
    textSection('L1', labels.l1, [prefs.identityName, prefs.partyName].filter(Boolean)),
    familyCode === 'MANUFACTURING_PRODUCTION'
      ? lifeSection('L2', labels.l2, ['CUSTOMER_ORDER', 'ORDER'])
      : channelSection(labels.l2, prefs.channels, lifeEvents, visible, currency, familyCode),
    lifeSection('L3', 'Money Moving', MONEY_MOVING_TYPES),
    lifeSection('L4', labels.l4, executionTypes(familyCode)),
    peopleToday(lifeEvents, prefs),
    ...familyLifeSections(familyCode, args.subtype, lifeEvents, visible, currency, args.asOf),
  ];
  const monthly = monthlyHistory(
    pulseEvents,
    visible,
    currency,
    familyCode === 'MARKETING_CAMPAIGNS'
      ? { budget: num(prefs.monthlyBudget), target: num(prefs.monthlyTarget) }
      : undefined
  );
  const revisionRows = args.revisions.map((row) => ({
    id: row.id,
    title: row.title,
    eventType: 'REVISION',
    occurredAt: row.occurredAt,
    amount: null,
    ...emptyFacts(),
  }));
  const historyRows = [...monthly, ...revisionRows];
  const memory = [
    {
      code: 'ME1',
      title: 'Monthly History',
      detail: historyRows.length > 0 ? `${historyRows.length} recorded` : 'Nothing recorded yet.',
      rows: historyRows,
    },
    eventSection('ME2', 'Money History', pulseEvents, MONEY_HISTORY_TYPES, visible, currency),
    peopleHistory(labels.me3, pulseEvents, prefs, visible),
    eventSection('ME4', 'Patterns & Decisions', pulseEvents, ['ISSUE', 'APPROVAL'], visible, currency),
    settlementChains(pulseEvents, visible),
    ...familyMemorySections(familyCode, pulseEvents, visible, currency),
  ];
  if (isRetailSubtype(args.subtype)) decorateRetailBoards(moments, life, memory, args.events, visible, currency, args.asOf, args.subtype);
  if (isTradingSubtype(args.subtype)) {
    decorateTradingBoards(moments, life, memory, args.events, visible, currency, args.asOf, network);
    applyTradingBoardMetrics({ moments, life, memory }, args.events, visible, currency, args.asOf);
  }
  if (isMarketingSubtype(args.subtype)) decorateMarketingBoards(moments, life, memory, args.prefs, args.events);
  if (isManufacturingSubtype(args.subtype)) decorateManufacturingBoards(moments, args.events);
  return { moments, life, memory };
}

function decorateManufacturingBoards(moments: OperatingBoardSection[], events: OperatingEventRow[]): void {
  const stock = moments.find((section) => section.code === 'stock');
  const positions = manufacturingStock(events.map(toManufacturing));
  if (stock && positions.length > 0) {
    stock.detail = positions
      .map((position) => {
        const unit = position.unit ? ` ${position.unit}` : '';
        return `${position.item} · ${Number(position.onHand.toFixed(2))}${unit} ${position.kind === 'FINISHED' ? 'finished' : 'on hand'}`;
      })
      .join(' · ');
  }
  const production = moments.find((section) => section.code === 'production');
  if (production) {
    const rows = events.filter((row) => row.eventType === 'PRODUCTION' && effective(row));
    const accepted = rows.reduce((total, row) => total + (explicitAccepted(toManufacturing(row)) ?? 0), 0);
    const recorded = rows.reduce((total, row) => total + recordedFrom(row), 0);
    const acceptedKnown = rows.some((row) => explicitAccepted(toManufacturing(row)) != null);
    production.coverage = acceptedKnown ? null : 'Acceptance not recorded';
    production.detail = rows.length
      ? `Recorded output ${Number(recorded.toFixed(2))}${acceptedKnown ? ` · accepted ${Number(accepted.toFixed(2))}` : ''}`
      : production.detail;
  }
}

function recordedFrom(row: OperatingEventRow): number {
  if (row.quantity != null && row.quantity !== '') return num(row.quantity);
  return num(row.amount);
}

function decorateMarketingBoards(
  moments: OperatingBoardSection[],
  life: OperatingBoardSection[],
  memory: OperatingBoardSection[],
  prefs: OperatingPreferences,
  events: OperatingEventRow[]
): void {
  const measured = marketingProgress(events, prefs.targetMetric);
  const current = life.find((section) => section.code === 'L1');
  if (current) {
    current.coverage = measured.coverage;
    current.detail = measured.coverage === 'N/A'
      ? 'No compatible results yet.'
      : `${prefs.targetMetric} · ${measured.coverage}`;
  }
  const network = moments.find((section) => section.code === 'M3');
  if (network) network.coverage = channelCoverage(prefs.channels, events);
  const commitments = moments.find((section) => section.code === 'M4');
  if (commitments) {
    const open = events.filter(
      (row) => row.eventType === 'ACTIVITY' && row.approvalStatus !== 'REJECTED' && !activityClosed(row.marketing?.activityStatus)
    );
    if (open.length === 0 && commitments.rows.length === 0) commitments.detail = 'Nothing recorded yet.';
  }
  if (prefs.subtype === 'OWN_BUSINESS_CAMPAIGN') {
    const hide = new Set(['SALE', 'INVOICE', 'COLLECTION']);
    for (const section of [...life, ...memory]) {
      if (section.code !== 'L3' && section.code !== 'ME2') continue;
      section.rows = section.rows.filter((row) => !hide.has(row.eventType));
    }
  }
  for (const section of [...moments, ...life, ...memory]) {
    const displayCode = marketingBoardDisplayCode(section.code);
    if (displayCode) section.displayCode = displayCode;
  }
}

function decorateTradingBoards(
  moments: OperatingBoardSection[],
  life: OperatingBoardSection[],
  memory: OperatingBoardSection[],
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  asOf: Date,
  network: string[]
): void {
  const orders = moments.find((section) => section.code === 'orders');
  if (orders) {
    orders.detail = ordersCommitmentsSummary(events, visible, currency);
    orders.coverage = ordersCoverage(events);
  }
  const stock = moments.find((section) => section.code === 'stock');
  const positions = tradingStockPositions(events);
  const consignHint = consignmentStockHint(events);
  const skuCoverage = stockCoverage(events);
  if (stock) {
    if (positions.length > 0) {
      const owned = positions
        .map((position) => {
          const unit = position.unit ? ` ${position.unit}` : '';
          const low = position.reorderPoint != null && position.onHand <= position.reorderPoint ? ' · low' : '';
          return `${position.item} · ${Number(position.onHand.toFixed(2))}${unit} on hand${low}`;
        })
        .join(' · ');
      stock.detail = consignHint ? `${owned} · ${consignHint}` : owned;
    } else if (consignHint) {
      stock.detail = consignHint;
    }
    if (skuCoverage) stock.coverage = skuCoverage;
  }
  const networkBoard = moments.find((section) => section.code === 'network');
  if (networkBoard) networkBoard.detail = peopleNetworkDetail(events, network);
  const onhand = life.find((section) => section.code === 'onhand');
  if (onhand && positions.length > 0) {
    onhand.detail = positions
      .map((position) => {
        const unit = position.unit ? ` ${position.unit}` : '';
        return `${position.item} · ${Number(position.onHand.toFixed(2))}${unit}`;
      })
      .join(' · ');
  }
  const current = life.find((section) => section.code === 'L1');
  const liveDetail = currentBusinessDetail(events, visible, currency);
  if (current && liveDetail) current.detail = liveDetail;
  const buyers = life.find((section) => section.code === 'L2');
  if (buyers) {
    const channelCov = buyersChannelsCoverage(events);
    if (channelCov) buyers.coverage = channelCov;
  }
  const moving = life.find((section) => section.code === 'L3');
  const movingDetail = tradingMoneyMoving(events, visible, currency, asOf);
  if (moving) {
    // Cash-true rows only — sales/purchases are obligations, not money movement.
    moving.rows = events
      .filter(
        (row) =>
          effective(row) &&
          ((row.eventType === 'COLLECTION' && row.paymentStatus === 'COLLECTED') ||
            (row.eventType === 'PAYMENT' && row.paymentStatus === 'PAID') ||
            ((row.eventType === 'SALE' || row.eventType === 'PURCHASE' || row.eventType === 'SPEND') &&
              (row.paymentStatus === 'COLLECTED' || row.paymentStatus === 'PAID') &&
              !events.some(
                (child) =>
                  child.parentEventId === row.operatingEventId &&
                  (child.eventType === 'COLLECTION' || child.eventType === 'PAYMENT') &&
                  effective(child)
              )))
      )
      .map((row) => boardRow(row, visible));
    if (movingDetail) moving.detail = movingDetail;
  }
  const fulfilment = memory.find((section) => section.code === 'fulfilment');
  if (fulfilment) {
    const coverage = fulfilmentCoverage(events);
    if (coverage) fulfilment.coverage = coverage;
  }
  const ordersBoard = moments.find((section) => section.code === 'orders');
  if (ordersBoard && ordersBoard.coverage == null) {
    const cov = ordersCoverage(events);
    if (cov) ordersBoard.coverage = cov;
  }
  // Primary Open Commitments surface is M4 — clear the duplicate family board.
  const duplicate = moments.find((section) => section.code === 'commitments');
  if (duplicate) {
    duplicate.detail = 'See Open Commitments above.';
    duplicate.rows = [];
  }
  const commitments = moments.find((section) => section.code === 'M4');
  if (commitments) {
    const rows = events.flatMap((row) => {
      if (!effective(row)) return [];
      if (row.eventType === 'SALE') {
        const open = tradingObligationRemaining(row, events, 'COLLECTION');
        if (!(open > 0)) return [];
        return [{ ...boardRow(row, visible), title: `To collect · ${row.counterpartyName || row.title}`, amount: visible ? money(open) : null }];
      }
      if (PAYABLE_TYPES.has(row.eventType)) {
        const open = tradingObligationRemaining(row, events, 'PAYMENT');
        if (!(open > 0)) return [];
        return [{ ...boardRow(row, visible), title: `To pay · ${row.counterpartyName || row.title}`, amount: visible ? money(open) : null }];
      }
      if (row.eventType === 'ORDER' && row.contract?.orderStatus !== 'COMPLETED' && row.contract?.orderStatus !== 'CANCELLED') {
        return [{ ...boardRow(row, visible), title: `Open order · ${displayTitle(row)}` }];
      }
      if (
        (row.eventType === 'SHIPMENT' || row.eventType === 'DELIVERY') &&
        row.contract?.shipmentStatus !== 'DELIVERED' &&
        row.contract?.shipmentStatus !== 'CANCELLED'
      ) {
        return [{ ...boardRow(row, visible), title: `In transit · ${displayTitle(row)}` }];
      }
      return [];
    });
    commitments.detail = rows.length > 0 ? `${rows.length} open` : 'Nothing recorded yet.';
    commitments.rows = rows;
  }
}

function decorateRetailBoards(
  moments: OperatingBoardSection[],
  life: OperatingBoardSection[],
  memory: OperatingBoardSection[],
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  asOf: Date,
  subtype?: string
): void {
  const sales = moments.find((section) => section.code === 'sales');
  if (sales && (events.some((row) => row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'ORDER'))) {
    sales.detail = postedSalesSummary(events, visible, currency);
    sales.coverage = salesCoverage(events);
  }
  const stock = moments.find((section) => section.code === 'stock');
  const positions = stockPositions(events, { inferSaleStock: String(subtype ?? '').toUpperCase() !== 'RESTAURANT_FOOD' });
  if (stock && positions.length > 0) {
    stock.detail = positions
      .map((position) => {
        const unit = position.unit ? ` ${position.unit}` : '';
        const low = position.reorderPoint != null && position.onHand <= position.reorderPoint ? ' · low' : '';
        return `${position.item} · ${Number(position.onHand.toFixed(2))}${unit} on hand${low}`;
      })
      .join(' · ');
  }
  const appointments = moments.find((section) => section.code === 'appointments');
  const appointmentDetail = appointmentSummary(events);
  if (appointments && appointmentDetail) appointments.detail = appointmentDetail;
  const customers = moments.find((section) => section.code === 'customers');
  if (customers) {
    const channelNames = events
      .map((row) => row.channelName)
      .filter((name): name is string => Boolean(name && name.trim()));
    customers.detail = customersNetworkDetail(events, [...new Set(channelNames)]);
  }
  const services = moments.find((section) => section.code === 'services');
  if (services) {
    const charges = events.filter((row) => (row.eventType === 'SERVICE' || row.eventType === 'SALE') && effective(row));
    const pending = events.filter(
      (row) =>
        row.eventType === 'APPOINTMENT' &&
        effective(row) &&
        row.contract?.appointmentStatus === 'COMPLETED' &&
        !charges.some((charge) => charge.parentEventId === row.operatingEventId)
    ).length;
    const total = charges.reduce((sum, row) => sum + num(row.amount), 0);
    services.detail = visible
      ? `Finalized ${charges.length} · ${money(total)} ${currency} · Charge pending ${pending}`
      : `Finalized ${charges.length} · Charge pending ${pending}`;
    services.coverage = salesCoverage(events);
  }
  const moving = life.find((section) => section.code === 'L3');
  const movingDetail = moneyMovingDetail(events, visible, currency, asOf);
  if (moving && movingDetail) moving.detail = movingDetail;
  const flow = life.find((section) => section.code === 'service-flow');
  if (flow) flow.detail = serviceFlowSummary(events);
  const patterns = memory.find((section) => section.code === 'ME4');
  const outcomes = outcomeCoverage(events, asOf);
  if (patterns && outcomes) {
    patterns.coverage = outcomes;
    patterns.detail = outcomes;
  }
  const commitments = moments.find((section) => section.code === 'M4');
  if (commitments) {
    const rows = events.flatMap((row) => {
      if (!effective(row)) return [];
      if (row.eventType === 'SALE' || row.eventType === 'SERVICE') {
        const open = obligationRemaining(row, events, new Set(['COLLECTION']));
        if (!(open > 0)) return [];
        return [{ ...boardRow(row, visible), title: `To collect · ${row.counterpartyName || row.title}`, amount: visible ? money(open) : null }];
      }
      if (PAYABLE_TYPES.has(row.eventType)) {
        const open = obligationRemaining(row, events, new Set(['PAYMENT']));
        if (!(open > 0)) return [];
        return [{ ...boardRow(row, visible), title: `To pay · ${row.counterpartyName || row.title}`, amount: visible ? money(open) : null }];
      }
      if (row.eventType === 'ORDER' && row.contract?.orderStatus !== 'COMPLETED' && row.contract?.orderStatus !== 'CANCELLED') {
        return [{ ...boardRow(row, visible), title: `Open order · ${displayTitle(row)}` }];
      }
      if (row.eventType === 'APPOINTMENT' && (row.contract?.appointmentStatus === 'BOOKED' || row.contract?.appointmentStatus === 'IN_PROGRESS')) {
        return [{ ...boardRow(row, visible), title: `Open booking · ${row.title}` }];
      }
      return [];
    });
    commitments.detail = rows.length > 0 ? `${rows.length} open` : 'Nothing recorded yet.';
    commitments.rows = rows;
  }
}

function familyMomentSections(
  familyCode: string,
  subtype: string,
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  network: string[]
): OperatingBoardSection[] {
  const section = (code: string, title: string, types: string[]) =>
    eventSection(code, title, events, types, visible, currency);
  if (familyCode === 'RETAIL_CONSUMER' && subtype === 'CONSUMER_SERVICE') {
    return [
      section('services', 'Services', ['SERVICE', 'SALE']),
      section('appointments', 'Appointments / Jobs', ['APPOINTMENT']),
      section('sales', 'Sales', ['SALE']),
      section('updates', 'Updates', ['UPDATE']),
      section('issues', 'Issues', ['ISSUE']),
      section('expenses', 'Expenses', ['SPEND', 'PURCHASE']),
      section('payments', 'Payments & Collections', ['PAYMENT', 'COLLECTION']),
      textSection('customers', 'Customers & Network', network),
    ];
  }
  if (familyCode === 'RETAIL_CONSUMER') {
    return [
      section('sales', 'Sales & Orders', ['SALE', 'ORDER']),
      section('purchases', 'Purchases', ['PURCHASE']),
      section('updates', 'Updates', ['UPDATE']),
      section('stock', 'Stock & Supplies', ['STOCK']),
      section('issues', 'Issues', ['ISSUE']),
      section('expenses', 'Expenses', ['SPEND']),
      section('payments', 'Payments & Collections', ['PAYMENT', 'COLLECTION']),
      textSection('channels', 'People & Network', network),
    ];
  }
  if (familyCode === 'MANUFACTURING_PRODUCTION') {
    return [
      section('orders', 'Orders', ['CUSTOMER_ORDER', 'ORDER']),
      section('production', 'Production', ['PRODUCTION']),
      section('stock', 'Stock', ['STOCK', 'PURCHASE']),
      section('commitments', 'Open Commitments', ['CUSTOMER_ORDER', 'PURCHASE', 'SALE']),
    ];
  }
  if (familyCode === 'TRADING_DISTRIBUTION') {
    const dist = subtype.toUpperCase() === 'DISTRIBUTION_DEALERSHIP';
    return [
      section('orders', 'Orders & Commitments', ['ORDER', 'CUSTOMER_ORDER', 'SHIPMENT']),
      section(
        'stock',
        dist ? 'Stock · inbound & outward' : 'Stock & Products',
        ['STOCK', 'PURCHASE', 'SALE']
      ),
      textSection('network', dist ? 'People · Dealers & Channels' : 'People & Network', network),
      section('commitments', 'Open Commitments', ['ORDER', 'PURCHASE', 'SALE', 'SHIPMENT']),
    ];
  }
  if (familyCode === 'MARKETING_CAMPAIGNS') {
    const sections = [
      section('results', 'Results', ['RESULT', 'PROGRESS']),
      section('spend', 'Spend', ['SPEND', 'VENDOR_COST']),
      section('activity', 'Activity', ['ACTIVITY', 'UPDATE', 'ISSUE']),
    ];
    if (subtype === 'CLIENT_CAMPAIGN') sections.push(section('invoices', 'Client Invoices', ['INVOICE', 'SALE']));
    return sections;
  }
  return [];
}

function familyLifeSections(
  familyCode: string,
  subtype: string,
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  asOf: Date = new Date()
): OperatingBoardSection[] {
  if (familyCode === 'TRADING_DISTRIBUTION') {
    return [
      eventSection('transit', 'In Transit', events, ['SHIPMENT'], visible, currency),
      eventSection('onhand', 'On Hand', events, ['STOCK'], visible, currency),
    ];
  }
  if (subtype === 'CONSUMER_SERVICE') {
    // P1: the IST (Asia/Kolkata) calendar day, never UTC; no cancelled / no-show / voided / held rows.
    const rows = consumerTodaySchedule(events, asOf);
    return [
      {
        code: 'schedule',
        title: "Today's Schedule",
        detail: rows.length > 0 ? `${rows.length} recorded` : 'Nothing recorded yet.',
        rows: rows.map((row) => boardRow(row, visible)),
      },
      {
        code: 'service-flow',
        title: 'Service Flow',
        detail: serviceFlowSummary(events),
        rows: [],
      },
    ];
  }
  return [];
}

function sortRetailAttention<T extends { severity?: string | null; kind: string }>(cards: T[]): T[] {
  const severityRank: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const kindRank = (kind: string): number => {
    if (kind.startsWith('OVERDUE')) return 0;
    if (kind.startsWith('DUE')) return 1;
    if (kind === 'CONFLICT' || kind === 'CHARGE_PENDING' || kind === 'BOOKING_OVERDUE' || kind === 'STUCK') return 2;
    if (kind === 'LOW_STOCK' || kind === 'UNASSIGNED' || kind === 'BUDGET_WARNING' || kind === 'BUDGET_OVERRUN') return 3;
    if (kind === 'APPROVAL') return 4;
    return 5;
  };
  return [...cards].sort((a, b) => {
    const sev = (severityRank[a.severity ?? ''] ?? 9) - (severityRank[b.severity ?? ''] ?? 9);
    if (sev !== 0) return sev;
    return kindRank(a.kind) - kindRank(b.kind);
  });
}

function settlementChains(events: OperatingEventRow[], visible: boolean): OperatingBoardSection {
  const rows = events
    .filter((row) => (row.eventType === 'COLLECTION' || row.eventType === 'PAYMENT') && row.approvalStatus !== 'REJECTED')
    .map((row) => {
      const parent = events.find((item) => item.operatingEventId === row.parentEventId);
      const verb = row.eventType === 'COLLECTION' ? 'Collected against' : 'Paid against';
      const base = boardRow(row, visible);
      return {
        ...base,
        title: parent ? `${verb} ${displayTitle(parent)}` : displayTitle(row),
      };
    });
  return {
    code: 'chains',
    title: 'Settlement History',
    detail: rows.length > 0 ? `${rows.length} recorded` : 'Nothing recorded yet.',
    rows,
  };
}

function familyMemorySections(
  familyCode: string,
  events: OperatingEventRow[],
  visible: boolean,
  currency: string
): OperatingBoardSection[] {
  if (familyCode !== 'TRADING_DISTRIBUTION' && familyCode !== 'MANUFACTURING_PRODUCTION') return [];
  return [eventSection('fulfilment', 'Fulfilment History', events, ['ORDER', 'SHIPMENT', 'DELIVERY', 'PRODUCTION'], visible, currency)];
}

function channelSection(
  title: string,
  channels: string[],
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  familyCode: string
): OperatingBoardSection {
  const sales = events.filter((row) => {
    if (!effective(row)) return false;
    if (familyCode === 'MARKETING_CAMPAIGNS') return row.eventType === 'RESULT' || row.eventType === 'PROGRESS';
    return row.eventType === 'SALE' || row.eventType === 'SERVICE';
  });
  const known = new Set(channels);
  for (const row of sales) if (row.channelName) known.add(row.channelName);
  const lines = [...known].map((channel) => {
    const matched = sales.filter((row) => row.channelName === channel);
    if (matched.length === 0) return channel;
    if (familyCode === 'MARKETING_CAMPAIGNS') {
      const metrics = [...new Set(matched.map((row) => row.metric || 'RESULT'))].join(', ');
      return `${channel} · ${metrics} · ${matched.length}`;
    }
    const total = matched.reduce((sum, row) => sum + commercialAmount(row), 0);
    return visible && total > 0 ? `${channel} · ${matched.length} · ${money(total)} ${currency}` : `${channel} · ${matched.length}`;
  });
  return textSection('L2', title, lines);
}

function peopleToday(events: OperatingEventRow[], prefs: OperatingPreferences): OperatingBoardSection {
  const today = new Date().toISOString().slice(0, 10);
  const lines = events
    .filter((row) => row.occurredAt.slice(0, 10) === today && row.approvalStatus !== 'REJECTED')
    .map((row) => `${actorName(row, prefs)} · ${displayTitle(row)}`);
  return textSection('L5', 'People Today', lines);
}

function peopleHistory(
  title: string,
  events: OperatingEventRow[],
  prefs: OperatingPreferences,
  visible: boolean
): OperatingBoardSection {
  const rows = events
    .filter((row) => row.approvalStatus !== 'REJECTED')
    .slice(0, 30)
    .map((row) => ({
      ...boardRow(row, visible),
      title: `${actorName(row, prefs)} · ${displayTitle(row)}`,
    }));
  return {
    code: 'ME3',
    title,
    detail: rows.length > 0 ? `${rows.length} recorded` : 'Nothing recorded yet.',
    rows,
  };
}

function actorName(row: OperatingEventRow, prefs: OperatingPreferences): string {
  const match = prefs.participants.find((person) => person.userId && person.userId === row.submittedByUserId);
  return match?.displayName || row.counterpartyName || 'Recorded';
}

function monthlyHistory(
  events: OperatingEventRow[],
  visible: boolean,
  currency: string,
  marketingPlan?: { budget: number; target: number }
): OperatingBoardRow[] {
  const groups = new Map<string, OperatingEventRow[]>();
  for (const row of events) {
    if (!effective(row)) continue;
    const month = row.occurredAt.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const list = groups.get(month) ?? [];
    list.push(row);
    groups.set(month, list);
  }
  const current = new Date().toISOString().slice(0, 7);
  return [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, rows]) => {
      const sales = rows
        .filter((row) => row.eventType === 'SALE' || row.eventType === 'SERVICE')
        .reduce((sum, row) => sum + commercialAmount(row), 0);
      const costs = rows
        .filter((row) => quickAddDef(row.eventType)?.consumesBudget)
        .reduce((sum, row) => sum + commercialAmount(row), 0);
      const progress = month === current ? ' · Month in progress' : '';
      const asOfBudget = marketingPlan
        ? rollMarketingLedger(events, marketingPlan, `${month}-31`).budget
        : null;
      const budgetLine = visible && asOfBudget != null ? ` · Budget ${money(asOfBudget)} ${currency}` : '';
      const moneyLine = visible ? ` · Sales ${money(sales)} ${currency} · Costs ${money(costs)} ${currency}${budgetLine}` : '';
      return {
        id: `month-${month}`,
        title: `${month}${progress}${moneyLine}`,
        eventType: 'MONTH',
        occurredAt: `${month}-01T00:00:00.000Z`,
        amount: visible ? money(sales) : null,
        ...emptyFacts(),
      };
    });
}

export function resolveRole(
  participants: OperatingParticipant[],
  userId: string,
  membershipType: string,
  operatingRole?: string | null
): OperatingRole {
  const match = participants.find((p) => p.userId === userId);
  if (match) return match.role;
  if (membershipType === 'OWNER' || membershipType === 'ADMIN') return 'OWNER_ADMIN';
  const grant = (operatingRole ?? '').toUpperCase() as OperatingRole;
  if (
    grant === 'FINANCE' ||
    grant === 'APPROVER' ||
    grant === 'OPERATIONS_LEAD' ||
    grant === 'CONTRIBUTOR' ||
    grant === 'TEAM_MEMBER' ||
    grant === 'OBSERVER' ||
    grant === 'OWNER_ADMIN'
  ) {
    return grant;
  }
  if (membershipType.toUpperCase() === 'OBSERVER') return 'OBSERVER';
  return 'TEAM_MEMBER';
}
