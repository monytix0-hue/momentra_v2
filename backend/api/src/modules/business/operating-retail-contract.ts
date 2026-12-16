/**
 * Retail, restaurant, and consumer-service rules on the existing operating event.
 * Orders and bookings stay commitments. Only a posted sale or finalized charge is revenue.
 */

import { parseGstSnapshot, stampPostedGst, type GstPostingContext } from './operating-gst';
import {
  applyConsumerDepositDisposition,
  consumerChargePrecheck,
  consumerHoldExpired,
  finalizeConsumerCharge,
  isConsumerSubtype,
  linesWithBillDiscount,
  parseConsumerP1Contract,
  validateConsumerReturn,
  type ConsumerMasterLike,
  type ConsumerP1ContractFields,
} from './operating-consumer-service-p1';

export const RETAIL_SUBTYPES = ['RETAIL_STORE', 'RESTAURANT_FOOD', 'CONSUMER_SERVICE'] as const;

export const EXPENSE_CATEGORIES = [
  'Rent/lease',
  'Utilities',
  'Electricity',
  'Water',
  'Repairs',
  'Cleaning',
  'Security',
  'Wages/salaries',
  'Contract labour',
  'Staff welfare',
  'Training',
  'Travel',
  'Advertising',
  'Promotions',
  'Commissions',
  'Packaging',
  'Delivery/shipping',
  'Marketplace/platform fees',
  'Office supplies',
  'Consumables',
  'Kitchen supplies',
  'Disposables',
  'Laundry',
  'Uniforms',
  'Software/subscriptions',
  'Telecom/internet',
  'POS/payment gateway fees',
  'Equipment maintenance',
  'Professional fees',
  'Licences',
  'Insurance',
  'Bank charges',
  'Taxes/levies',
  'Cleaning materials',
  'Service equipment maintenance',
  'Field travel',
  'Outsourced service',
  'Gas/fuel',
  'Kitchen equipment',
  'Food wastage',
  'Hygiene/pest control',
  'Aggregator fees',
  'Miscellaneous',
] as const;

export const STOCK_REASONS = [
  'opening',
  'stocktake',
  'damage',
  'waste',
  'return',
  'correction',
  'TRANSFER',
  'loss',
  'expiry',
] as const;
/** Settlement methods (DST-PICKER Payment method `43:16820`). */
export const PAYMENT_METHODS = ['CASH', 'UPI', 'BANK', 'CHEQUE', 'CARD', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Shared Retail + Food order statuses. CONFIRMED is Retail Sales Order (Food keeps PREPARING / READY). */
export const RETAIL_FOOD_ORDER_STATUSES = ['PLACED', 'PREPARING', 'READY', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export type RetailFoodOrderStatus = (typeof RETAIL_FOOD_ORDER_STATUSES)[number];
export const KOT_ACTIONS = ['SEND', 'FIRE', 'REPRINT'] as const;
export type KotAction = (typeof KOT_ACTIONS)[number];

/** Client aliases (Accepted / Fulfilled) map onto the canonical Food statuses. CONFIRMED stays Retail-only. */
const ORDER_STATUS_ALIASES: Record<string, RetailFoodOrderStatus> = {
  PLACED: 'PLACED',
  ACCEPTED: 'PLACED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  CONFIRMED: 'CONFIRMED',
  COMPLETED: 'COMPLETED',
  FULFILLED: 'COMPLETED',
  SERVED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  CANCELED: 'CANCELLED',
};

export function normalizeOrderStatus(value: string | null | undefined): RetailFoodOrderStatus | null {
  const key = String(value ?? '').trim().toUpperCase();
  return ORDER_STATUS_ALIASES[key] ?? null;
}

export function parseHeldLines(raw: unknown): KotHeldLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((line) => {
    if (!line || typeof line !== 'object') return [];
    const row = line as Record<string, unknown>;
    const itemName = String(row.itemName ?? '').trim();
    if (!itemName) return [];
    return [{
      itemName,
      quantity: row.quantity == null ? null : String(row.quantity),
      unit: row.unit == null ? null : String(row.unit),
      note: row.note == null ? null : String(row.note),
      station: row.station == null ? null : String(row.station),
      held: row.held === true ? true : row.held === false ? false : null,
    }];
  });
}

export function assignKotId(existing: Array<{ contract?: OperatingContract | null }>, provided?: string | null): string {
  const given = String(provided ?? '').trim();
  if (given) return given;
  const used = new Set(
    existing.map((row) => String(row.contract?.kotId ?? '').trim()).filter((id) => id.length > 0)
  );
  let n = used.size + 1;
  let id = `KOT-${String(n).padStart(3, '0')}`;
  while (used.has(id)) {
    n += 1;
    id = `KOT-${String(n).padStart(3, '0')}`;
  }
  return id;
}

const DUE_SOON_DAYS = 3;

export interface OperatingAllocation {
  sourceId: string;
  amount: string;
}

export interface OperatingContract extends ConsumerP1ContractFields {
  entryMode?: 'QUICK' | 'ITEMIZED' | null;
  paymentState?: 'RECEIVED' | 'PART_PAID' | 'PAY_LATER' | 'PAID' | null;
  receiptState?: 'RECEIVED' | 'PART_RECEIVED' | 'AWAITING' | null;
  receivedAmount?: string | null;
  quantityReceived?: string | null;
  stockAction?: 'SET' | 'ADD' | 'REDUCE' | 'TRANSFER' | null;
  stockReason?: (typeof STOCK_REASONS)[number] | null;
  /** HOLD sheet (TRD-QA-HOLD): a held order/shipment is frozen until released. */
  holdStatus?: 'NONE' | 'HELD' | 'RELEASED' | null;
  holdReason?: string | null;
  /**
   * Retail park-bill lifecycle (RTL-QA-HOLD). PARKED + holdStatus=HELD is a non-posting
   * POS draft — excluded from sales, stock, GST, and tender until CHARGED. VOIDED discards
   * the draft. JSON-only; no new table.
   */
  parkedBillStatus?: 'PARKED' | 'CHARGED' | 'VOIDED' | null;
  /** ISSUE and other UPDATE writes (manufacturing ISSUE maps to UPDATE). */
  updateType?: string | null;
  /** TRANSFER sheet (TRD-QA-TRANSFER): moves quantity between two locations. */
  transferFromMasterId?: string | null;
  transferToMasterId?: string | null;
  transferFromName?: string | null;
  transferToName?: string | null;
  /** Which location a stock record belongs to. Empty means the single default store. */
  locationName?: string | null;
  expenseCategory?: string | null;
  expenseSubcategory?: string | null;
  purpose?: string | null;
  paymentMethod?: PaymentMethod | null;
  paymentReference?: string | null;
  budgetPeriodKind?: 'MONTH' | 'QUARTER' | null;
  /** Stock SET: on-hand before this count, so clients show prior → delta → result. */
  priorQuantity?: string | null;
  appointmentStatus?: 'BOOKED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | null;
  appointmentAction?: 'RESCHEDULE' | 'CANCEL' | 'NO_SHOW' | 'START' | 'COMPLETE' | 'CONFIRM' | 'RELEASE' | null;
  orderStatus?: 'PLACED' | 'PREPARING' | 'READY' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | null;
  orderSide?: 'SALES' | 'PURCHASE' | null;
  goodsStatus?: 'DELIVERED' | 'PARTIAL' | 'LATER' | null;
  clientKey?: string | null;
  allocations?: OperatingAllocation[];
  reorderPoint?: string | null;
  priorTimes?: string[];
  startedAt?: string | null;
  completedAt?: string | null;
  endsAt?: string | null;
  declaredQuantity?: string | null;
  staffName?: string | null;
  staffMasterId?: string | null;
  /** Consumer Services room assignment (JSON only; a LOCATION master may also be linked). */
  roomName?: string | null;
  roomMasterId?: string | null;
  followUp?: boolean | null;
  estimatedAmount?: string | null;
  ownership?: 'OWNED' | 'CONSIGNMENT' | null;
  shipmentStatus?: 'PLACED' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | null;
  promisedAt?: string | null;
  taxMode?: 'INCLUSIVE' | 'EXCLUSIVE' | 'NOT_CONFIGURED' | null;
  taxAmount?: string | null;
  gstRate?: string | null;
  discount?: string | null;
  taxJurisdiction?: 'INTRA' | 'INTER' | null;
  placeOfSupply?: string | null;
  taxStatus?: 'CALCULATED' | 'NOT_CONFIGURED' | null;
  gst?: import('./operating-gst').GstSnapshot | null;
  gstEstimate?: import('./operating-gst').GstSnapshot | null;
  /**
   * The IRN block. Absent on every invoice written before e-invoice support existed, and
   * `NOT_CONFIGURED` on every invoice written without a GSP account.
   */
  eInvoice?: import('./operating-einvoice').EInvoiceSnapshot | null;
  originalCurrency?: string | null;
  fxRate?: string | null;
  convertedAmount?: string | null;
  returnDirection?: 'CUSTOMER' | 'SUPPLIER' | null;
  goodsOutcome?: 'TO_STOCK' | 'NOT_RETURNED' | 'PENDING_INSPECTION' | null;
  returnReason?: string | null;
  acceptedQuantity?: string | null;
  /** Manufacturing work order / job / batch status. BLOCKED and CANCELLED are job states (no stock effect). */
  productionStatus?: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'BLOCKED' | 'CANCELLED' | null;
  /** QA-14 disposition on STOCK / PRODUCTION — never a sale, never implicit BOM consumption. */
  stockDisposition?: 'REWORK' | 'SCRAP' | 'JOB_WORK' | 'RESERVE' | 'RELEASE' | null;
  /** Explicit material consumption (BOM preview `bomLines` never posts stock). */
  consumptionLines?: Array<ManufacturingConsumptionLine> | null;
  deliveryStatus?: 'PLANNED' | 'DISPATCHED' | 'DELIVERED' | 'ACCEPTED' | 'RETURNED' | null;
  quotationStatus?: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | null;
  scrapQuantity?: string | null;
  quantityDispatched?: string | null;
  advanceApplied?: boolean | null;
  /** Server-set on a Manufacturing purchase once its receipts reach the ordered quantity. */
  receiptComplete?: boolean | null;
  bomLines?: Array<{ itemName: string; quantity?: string | null; unit?: string | null }> | null;
  /**
   * Restaurant POS / KOT (RST-QA-01 / RST-QA-KOT). JSON-only; no new table.
   * `tableNumber` is an input alias for `tableName` (iOS/Android parity).
   * Recipe auto-consumption is never inferred from a bill or KOT.
   */
  tableName?: string | null;
  tableNumber?: string | null;
  covers?: string | null;
  kotId?: string | null;
  kotAction?: 'SEND' | 'FIRE' | 'REPRINT' | null;
  heldLines?: KotHeldLine[] | null;
  platformOrderId?: string | null;
  packaging?: string | null;
  serviceCharge?: string | null;
  /**
   * Manufacturing P1 (JSON-only, no migration). Present only when written.
   * - `quoteValidUntil`: explicit quote expiry day (YYYY-MM-DD); else `occurredAt + prefs.quoteValidity` days.
   * - `supersedesQuotationId`: client link from a revised/confirmed order to the prior quote it replaces.
   * - `supersededByEventId` / `quoteClosedAt`: server-owned stamp on the replaced quote (never client input).
   * - `productMasterId`: SKU/PRODUCT master of a production run, job, or stock row (stock keys by it).
   * - `locationMasterId`: warehouse/location master of a location-tagged movement.
   * - `batchNumber` / `batchMasterId`: production batch / lot on PRODUCTION, SALE, DELIVERY.
   * - `autoOpened`: server-set on the PLANNED job auto-created by `jobOnConfirm = YES`.
   */
  quoteValidUntil?: string | null;
  supersedesQuotationId?: string | null;
  supersededByEventId?: string | null;
  quoteClosedAt?: string | null;
  productMasterId?: string | null;
  locationMasterId?: string | null;
  batchNumber?: string | null;
  batchMasterId?: string | null;
  autoOpened?: boolean | null;
}

/** Explicit material consumption on a Manufacturing batch. `masterId` / `unitCost` are optional (P1). */
export interface ManufacturingConsumptionLine {
  itemName: string;
  quantity?: string | null;
  unit?: string | null;
  masterId?: string | null;
  unitCost?: string | null;
}

/** A KOT line that can stay held until Fire. Fire never posts revenue or stock. */
export interface KotHeldLine {
  itemName: string;
  quantity?: string | null;
  unit?: string | null;
  note?: string | null;
  station?: string | null;
  held?: boolean | null;
}

export interface RetailLine {
  itemName: string;
  quantity?: string | null;
  unit?: string | null;
  unitPrice?: string | null;
  /** POS itemized: a tracked SKU posts one linked stock reduction on the sale. */
  tracked?: boolean | null;
  masterId?: string | null;
  baseQuantity?: string | null;
  discount?: string | null;
  taxMode?: 'INCLUSIVE' | 'EXCLUSIVE' | null;
  gstRate?: string | null;
  /** Consumer P1: `RETAIL` marks a retail add-on line on a SERVICE charge (stock issues post-approval). */
  lineKind?: string | null;
  /** Consumer P1: the retail / consumable item master a RETAIL add-on line sells. */
  itemMasterId?: string | null;
}

export interface RetailEvent {
  operatingEventId: string;
  eventType: string;
  title: string;
  amount: string | null;
  paymentStatus: string;
  approvalStatus: string;
  occurredAt: string;
  parentEventId?: string | null;
  quantity?: string | null;
  unit?: string | null;
  counterpartyName?: string | null;
  channelName?: string | null;
  dueAt?: string | null;
  lines?: RetailLine[];
  contract?: OperatingContract | null;
  note?: string | null;
  /** `SUPERSEDED` once an append-only correction replaced this row (never live). */
  ledgerStatus?: string | null;
  /** Payload `activityStatus` — `CANCELLED` once voided (never live). */
  activityStatus?: string | null;
  /** Optimistic-lock version. */
  version?: number | null;
  master?: {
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
  } | null;
}

export interface RetailWrite {
  eventType: string;
  title: string;
  amount: string | null;
  counterpartyName?: string | null;
  channelName?: string | null;
  occurredAt?: string | null;
  parentEventId?: string | null;
  quantity?: string | null;
  dueAt?: string | null;
  lines?: RetailLine[] | null;
  contract?: OperatingContract | null;
  revisingId?: string | null;
  gst?: GstPostingContext | null;
  /** Clock for hold expiry (CS06). Defaults to now; tests pin it. */
  asOf?: string | null;
  /** Moment subtype; `CONSUMER_SERVICE` turns on the Consumer P1 rules. */
  subtype?: string | null;
  /** Consumer P1: company masters (SERVICE duration / SAC / package / recipe, STAFF, CONSUMABLE). */
  consumerMasters?: ConsumerMasterLike[] | null;
}

export interface RetailAttention {
  id: string;
  title: string;
  kind: string;
  severity: string;
  amount: string | null;
  dueAt: string | null;
  counterpartyName: string | null;
  sourceEventId: string | null;
  cta: string | null;
}

export interface StockPosition {
  item: string;
  unit: string | null;
  onHand: number;
  reorderPoint: number | null;
  locationName?: string | null;
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function money(value: number): string {
  return value.toFixed(4);
}

function day(value: string | null | undefined): string {
  return String(value ?? '').slice(0, 10);
}

/**
 * One live() filter for every Retail / Restaurant / Consumer write validator and projection
 * helper — the same rows widgets and Story count: never pending, rejected, cancelled,
 * superseded (append-only corrected), reversal, voided, parked, or held.
 */
function effective(row: RetailEvent): boolean {
  if (!notVoidedOrSuperseded(row)) return false;
  return (
    row.approvalStatus !== 'PENDING' &&
    row.approvalStatus !== 'REJECTED' &&
    row.paymentStatus !== 'CANCELLED' &&
    !isParkedRetailSale(row) &&
    !isHeldAppointmentSlot(row)
  );
}

/** Superseded / reversed / REVERSAL / voided rows are never live (pending rows still may be). */
function notVoidedOrSuperseded(row: RetailEvent): boolean {
  const ledger = String(row.ledgerStatus ?? '').toUpperCase();
  if (ledger === 'SUPERSEDED' || ledger === 'REVERSED') return false;
  if (String(row.eventType ?? '').toUpperCase() === 'REVERSAL') return false;
  if (String(row.activityStatus ?? '').toUpperCase() === 'CANCELLED') return false;
  return true;
}

/** Exported live() for Consumer Services write paths and tests. */
export function isLiveRetailRow(row: RetailEvent): boolean {
  return effective(row);
}

/** Parked or voided POS drafts never count as posted sales, stock, GST, or tender. */
export function isParkedRetailSale(row: {
  eventType?: string | null;
  contract?: OperatingContract | null;
}): boolean {
  const type = String(row.eventType ?? '').toUpperCase();
  if (type !== 'SALE' && type !== 'SERVICE') return false;
  if (row.contract?.parkedBillStatus === 'VOIDED' || row.contract?.parkedBillStatus === 'PARKED') return true;
  return row.contract?.holdStatus === 'HELD';
}

/**
 * Consumer appointment hold: a reserved-slot draft (`APPOINTMENT` + holdStatus HELD).
 * Excluded from bookings, revenue, GST, and widget sources until Confirm → BOOKED
 * or a finalized SERVICE charge. Release / a past endsAt discards it (no auto-write).
 */
export function isHeldAppointmentSlot(row: {
  eventType?: string | null;
  contract?: OperatingContract | null;
}): boolean {
  return String(row.eventType ?? '').toUpperCase() === 'APPOINTMENT' && row.contract?.holdStatus === 'HELD';
}

function namedParty(value: string | null | undefined): boolean {
  const name = String(value ?? '').trim().toLowerCase();
  return name.length > 0 && !['walk-in', 'anonymous', 'guest', 'walk in'].includes(name);
}

function itemKey(value: string): string {
  return value.trim().toLowerCase();
}

export function isRetailSubtype(subtype: string | null | undefined): boolean {
  return (RETAIL_SUBTYPES as readonly string[]).includes(String(subtype ?? '').toUpperCase());
}

export function parseOperatingContract(raw: unknown): OperatingContract | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const allocations = Array.isArray(rec.allocations)
    ? rec.allocations.flatMap((row) => {
        if (!row || typeof row !== 'object') return [];
        const part = row as Record<string, unknown>;
        const sourceId = String(part.sourceId ?? '').trim();
        const amount = String(part.amount ?? '').trim();
        if (!sourceId || !amount) return [];
        return [{ sourceId, amount }];
      })
    : [];
  const contract: OperatingContract = {
    entryMode: rec.entryMode === 'QUICK' || rec.entryMode === 'ITEMIZED' ? rec.entryMode : null,
    paymentState:
      rec.paymentState === 'RECEIVED' || rec.paymentState === 'PART_PAID' || rec.paymentState === 'PAY_LATER' || rec.paymentState === 'PAID'
        ? rec.paymentState
        : null,
    receiptState:
      rec.receiptState === 'RECEIVED' || rec.receiptState === 'PART_RECEIVED' || rec.receiptState === 'AWAITING'
        ? rec.receiptState
        : null,
    receivedAmount: rec.receivedAmount == null ? null : String(rec.receivedAmount),
    quantityReceived: rec.quantityReceived == null ? null : String(rec.quantityReceived),
    stockAction:
      rec.stockAction === 'SET' ||
      rec.stockAction === 'ADD' ||
      rec.stockAction === 'REDUCE' ||
      rec.stockAction === 'TRANSFER'
        ? rec.stockAction
        : null,
    stockReason: STOCK_REASONS.includes(rec.stockReason as (typeof STOCK_REASONS)[number])
      ? (rec.stockReason as (typeof STOCK_REASONS)[number])
      : null,
    holdStatus:
      rec.holdStatus === 'NONE' || rec.holdStatus === 'HELD' || rec.holdStatus === 'RELEASED'
        ? rec.holdStatus
        : null,
    holdReason: rec.holdReason == null ? null : String(rec.holdReason),
    parkedBillStatus:
      rec.parkedBillStatus === 'PARKED' || rec.parkedBillStatus === 'CHARGED' || rec.parkedBillStatus === 'VOIDED'
        ? rec.parkedBillStatus
        : null,
    updateType: rec.updateType == null ? null : String(rec.updateType),
    transferFromMasterId: rec.transferFromMasterId == null ? null : String(rec.transferFromMasterId),
    transferToMasterId: rec.transferToMasterId == null ? null : String(rec.transferToMasterId),
    transferFromName: rec.transferFromName == null ? null : String(rec.transferFromName),
    transferToName: rec.transferToName == null ? null : String(rec.transferToName),
    locationName: rec.locationName == null ? null : String(rec.locationName),
    expenseCategory: rec.expenseCategory == null ? null : String(rec.expenseCategory),
    expenseSubcategory: rec.expenseSubcategory == null ? null : String(rec.expenseSubcategory),
    purpose: rec.purpose == null ? null : String(rec.purpose),
    paymentMethod: PAYMENT_METHODS.includes(rec.paymentMethod as PaymentMethod) ? (rec.paymentMethod as PaymentMethod) : null,
    paymentReference: rec.paymentReference == null ? null : String(rec.paymentReference),
    budgetPeriodKind: rec.budgetPeriodKind === 'MONTH' || rec.budgetPeriodKind === 'QUARTER' ? rec.budgetPeriodKind : null,
    priorQuantity: rec.priorQuantity == null ? null : String(rec.priorQuantity),
    appointmentStatus:
      rec.appointmentStatus === 'BOOKED' ||
      rec.appointmentStatus === 'IN_PROGRESS' ||
      rec.appointmentStatus === 'COMPLETED' ||
      rec.appointmentStatus === 'CANCELLED' ||
      rec.appointmentStatus === 'NO_SHOW'
        ? rec.appointmentStatus
        : null,
    appointmentAction:
      rec.appointmentAction === 'RESCHEDULE' ||
      rec.appointmentAction === 'CANCEL' ||
      rec.appointmentAction === 'NO_SHOW' ||
      rec.appointmentAction === 'START' ||
      rec.appointmentAction === 'COMPLETE' ||
      rec.appointmentAction === 'CONFIRM' ||
      rec.appointmentAction === 'RELEASE'
        ? rec.appointmentAction
        : null,
    orderStatus: normalizeOrderStatus(rec.orderStatus == null ? null : String(rec.orderStatus)),
    clientKey: rec.clientKey == null ? null : String(rec.clientKey),
    allocations,
    reorderPoint: rec.reorderPoint == null ? null : String(rec.reorderPoint),
    priorTimes: Array.isArray(rec.priorTimes) ? rec.priorTimes.map((item) => String(item)) : [],
    startedAt: rec.startedAt == null ? null : String(rec.startedAt),
    completedAt: rec.completedAt == null ? null : String(rec.completedAt),
    endsAt: rec.endsAt == null ? null : String(rec.endsAt),
    declaredQuantity: rec.declaredQuantity == null ? null : String(rec.declaredQuantity),
    staffName: rec.staffName == null ? null : String(rec.staffName),
    staffMasterId: rec.staffMasterId == null ? null : String(rec.staffMasterId),
    roomName: rec.roomName == null ? null : String(rec.roomName),
    roomMasterId: rec.roomMasterId == null ? null : String(rec.roomMasterId),
    followUp: rec.followUp === true,
    estimatedAmount: rec.estimatedAmount == null ? null : String(rec.estimatedAmount),
    ownership: rec.ownership === 'OWNED' || rec.ownership === 'CONSIGNMENT' ? rec.ownership : null,
    shipmentStatus:
      rec.shipmentStatus === 'PLACED' ||
      rec.shipmentStatus === 'IN_TRANSIT' ||
      rec.shipmentStatus === 'DELIVERED' ||
      rec.shipmentStatus === 'CANCELLED'
        ? rec.shipmentStatus
        : null,
    promisedAt: rec.promisedAt == null ? null : String(rec.promisedAt),
    taxMode:
      rec.taxMode === 'INCLUSIVE' || rec.taxMode === 'EXCLUSIVE' || rec.taxMode === 'NOT_CONFIGURED'
        ? rec.taxMode
        : null,
    taxAmount: rec.taxAmount == null ? null : String(rec.taxAmount),
    gstRate: rec.gstRate == null ? null : String(rec.gstRate),
    discount: rec.discount == null ? null : String(rec.discount),
    taxJurisdiction: rec.taxJurisdiction === 'INTRA' || rec.taxJurisdiction === 'INTER' ? rec.taxJurisdiction : null,
    placeOfSupply: rec.placeOfSupply == null ? null : String(rec.placeOfSupply),
    taxStatus: rec.taxStatus === 'CALCULATED' || rec.taxStatus === 'NOT_CONFIGURED' ? rec.taxStatus : null,
    gst: parseGstSnapshot(rec.gst),
    gstEstimate: parseGstSnapshot(rec.gstEstimate),
    originalCurrency: rec.originalCurrency == null ? null : String(rec.originalCurrency).toUpperCase(),
    fxRate: rec.fxRate == null ? null : String(rec.fxRate),
    convertedAmount: rec.convertedAmount == null ? null : String(rec.convertedAmount),
    returnDirection: rec.returnDirection === 'CUSTOMER' || rec.returnDirection === 'SUPPLIER' ? rec.returnDirection : null,
    goodsOutcome:
      rec.goodsOutcome === 'TO_STOCK' ||
      rec.goodsOutcome === 'NOT_RETURNED' ||
      rec.goodsOutcome === 'PENDING_INSPECTION'
        ? rec.goodsOutcome
        : null,
    orderSide: rec.orderSide === 'SALES' || rec.orderSide === 'PURCHASE' ? rec.orderSide : null,
    goodsStatus: rec.goodsStatus === 'DELIVERED' || rec.goodsStatus === 'PARTIAL' || rec.goodsStatus === 'LATER' ? rec.goodsStatus : null,
    returnReason: rec.returnReason == null ? null : String(rec.returnReason),
    acceptedQuantity: rec.acceptedQuantity == null ? null : String(rec.acceptedQuantity),
    productionStatus:
      rec.productionStatus === 'PLANNED' ||
      rec.productionStatus === 'IN_PROGRESS' ||
      rec.productionStatus === 'COMPLETED' ||
      rec.productionStatus === 'ON_HOLD' ||
      rec.productionStatus === 'BLOCKED' ||
      rec.productionStatus === 'CANCELLED'
        ? rec.productionStatus
        : null,
    stockDisposition:
      rec.stockDisposition === 'REWORK' ||
      rec.stockDisposition === 'SCRAP' ||
      rec.stockDisposition === 'JOB_WORK' ||
      rec.stockDisposition === 'RESERVE' ||
      rec.stockDisposition === 'RELEASE'
        ? rec.stockDisposition
        : null,
    deliveryStatus:
      rec.deliveryStatus === 'PLANNED' ||
      rec.deliveryStatus === 'DISPATCHED' ||
      rec.deliveryStatus === 'DELIVERED' ||
      rec.deliveryStatus === 'ACCEPTED' ||
      rec.deliveryStatus === 'RETURNED'
        ? rec.deliveryStatus
        : null,
    quotationStatus:
      rec.quotationStatus === 'DRAFT' ||
      rec.quotationStatus === 'SENT' ||
      rec.quotationStatus === 'ACCEPTED' ||
      rec.quotationStatus === 'REJECTED' ||
      rec.quotationStatus === 'EXPIRED'
        ? rec.quotationStatus
        : null,
    scrapQuantity: rec.scrapQuantity == null ? null : String(rec.scrapQuantity),
    quantityDispatched: rec.quantityDispatched == null ? null : String(rec.quantityDispatched),
    advanceApplied: rec.advanceApplied === true,
    receiptComplete: rec.receiptComplete === true ? true : null,
    bomLines: Array.isArray(rec.bomLines)
      ? rec.bomLines.flatMap((line) => {
          if (!line || typeof line !== 'object') return [];
          const row = line as Record<string, unknown>;
          const itemName = String(row.itemName ?? '').trim();
          if (!itemName) return [];
          return [{ itemName, quantity: row.quantity == null ? null : String(row.quantity), unit: row.unit == null ? null : String(row.unit) }];
        })
      : [],
    consumptionLines: Array.isArray(rec.consumptionLines)
      ? rec.consumptionLines.flatMap((line) => {
          if (!line || typeof line !== 'object') return [];
          const row = line as Record<string, unknown>;
          const itemName = String(row.itemName ?? '').trim();
          if (!itemName) return [];
          const masterId = row.masterId == null || String(row.masterId).trim() === '' ? null : String(row.masterId).trim();
          const unitCost = row.unitCost == null || String(row.unitCost).trim() === '' ? null : String(row.unitCost);
          return [{
            itemName,
            quantity: row.quantity == null ? null : String(row.quantity),
            unit: row.unit == null ? null : String(row.unit),
            ...(masterId ? { masterId } : {}),
            ...(unitCost ? { unitCost } : {}),
          }];
        })
      : [],
    tableName: rec.tableName == null && rec.tableNumber == null
      ? null
      : String(rec.tableName ?? rec.tableNumber ?? '').trim() || null,
    tableNumber: rec.tableNumber == null && rec.tableName == null
      ? null
      : String(rec.tableNumber ?? rec.tableName ?? '').trim() || null,
    covers: rec.covers == null || rec.covers === '' ? null : String(rec.covers),
    kotId: rec.kotId == null || String(rec.kotId).trim() === '' ? null : String(rec.kotId).trim(),
    kotAction:
      rec.kotAction === 'SEND' || rec.kotAction === 'FIRE' || rec.kotAction === 'REPRINT' ? rec.kotAction : null,
    heldLines: parseHeldLines(rec.heldLines),
    platformOrderId:
      rec.platformOrderId == null || String(rec.platformOrderId).trim() === ''
        ? null
        : String(rec.platformOrderId).trim(),
    packaging: rec.packaging == null || String(rec.packaging).trim() === '' ? null : String(rec.packaging).trim(),
    serviceCharge: rec.serviceCharge == null || rec.serviceCharge === '' ? null : String(rec.serviceCharge),
  };
  // Manufacturing P1 keys are written only when present so other verticals' contracts stay byte-identical.
  for (const key of ['quoteValidUntil', 'supersedesQuotationId', 'supersededByEventId', 'quoteClosedAt', 'productMasterId', 'locationMasterId', 'batchNumber', 'batchMasterId'] as const) {
    const value = rec[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) contract[key] = text;
  }
  if (rec.autoOpened === true) contract.autoOpened = true;
  // Consumer P1 keys, also written only when present.
  parseConsumerP1Contract(rec, contract);
  if (contract.tableName && !contract.tableNumber) contract.tableNumber = contract.tableName;
  if (contract.tableNumber && !contract.tableName) contract.tableName = contract.tableNumber;
  return contract;
}

function shareAgainst(row: RetailEvent, parentId: string): number {
  const parts = row.contract?.allocations ?? [];
  if (parts.length > 0) {
    return parts.reduce((total, part) => (part.sourceId === parentId ? total + num(part.amount) : total), 0);
  }
  return row.parentEventId === parentId ? num(row.amount) : 0;
}

export function obligationRemaining(row: RetailEvent, events: RetailEvent[], childType: 'COLLECTION' | 'PAYMENT'): number {
  if (!effective(row) || ['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED'].includes(row.paymentStatus)) return 0;
  const used = events.reduce((total, child) => {
    if (child.eventType !== childType || !effective(child)) return total;
    return total + shareAgainst(child, row.operatingEventId);
  }, 0);
  // QA-07: credit notes / returns reduce open balance without inventing revenue or cost.
  const credited = events.reduce((total, child) => {
    if (child.eventType !== 'RETURN' || !effective(child)) return total;
    if (child.parentEventId !== row.operatingEventId) return total;
    // Consumer P1 refunds (cash refund / customer credit) return money already taken — never open AR.
    if (child.contract?.refundDisposition) return total;
    return total + num(child.amount);
  }, 0);
  // A charge that applied a booking deposit (advanceApplied) is already covered by that deposit,
  // and a recorded receivedAmount whose settlement child is not posted yet (pending approval) is
  // still money received — never let a pay-later balance be over-collected.
  const advance = appliedAdvance(row, events);
  const covered = Math.max(used + advance + num(row.contract?.customerCreditApplied), num(row.contract?.receivedAmount));
  return Math.max(0, num(row.amount) - covered - credited);
}

/** Live booking deposits (allocation share, not raw collection amount). */
export function bookingDepositTotal(bookingId: string, events: RetailEvent[], excludeId?: string | null): number {
  return events.reduce((total, row) => {
    if (row.eventType !== 'COLLECTION' || !effective(row)) return total;
    if (excludeId && row.operatingEventId === excludeId) return total;
    return total + shareAgainst(row, bookingId);
  }, 0);
}

/** Deposit portion a booking-linked SERVICE charge consumed (capped at the charge). */
export function appliedAdvance(row: RetailEvent, events: RetailEvent[]): number {
  if (row.eventType !== 'SERVICE' || row.contract?.advanceApplied !== true || !row.parentEventId) return 0;
  const parent = events.find((other) => other.operatingEventId === row.parentEventId);
  if (!parent || parent.eventType !== 'APPOINTMENT') return 0;
  return Math.min(num(row.amount), bookingDepositTotal(parent.operatingEventId, events));
}

/**
 * A charge that already bills a booking: live, or still waiting for approval (a second charge
 * must not double-bill while the first is pending). Rejected / voided / superseded rows never count.
 */
export function bookingCharges(bookingId: string, events: RetailEvent[], excludeId?: string | null): RetailEvent[] {
  return events.filter(
    (row) =>
      row.parentEventId === bookingId &&
      (row.eventType === 'SALE' || row.eventType === 'SERVICE') &&
      row.operatingEventId !== excludeId &&
      row.approvalStatus !== 'REJECTED' &&
      row.paymentStatus !== 'CANCELLED' &&
      notVoidedOrSuperseded(row) &&
      !isParkedRetailSale(row)
  );
}

/**
 * Rows that must be voided first before a booking or charge can be voided / cancelled
 * (Consumer Services; mirrors Manufacturing `dependentEventIds`).
 * - APPOINTMENT: live deposits + live or pending charges.
 * - SERVICE / SALE: live collections against it.
 */
export function consumerVoidDependents(eventId: string, events: RetailEvent[]): RetailEvent[] {
  const target = events.find((row) => row.operatingEventId === eventId);
  if (!target) return [];
  if (target.eventType === 'APPOINTMENT') {
    const deposits = events.filter(
      (row) => row.eventType === 'COLLECTION' && effective(row) && shareAgainst(row, eventId) > 0
    );
    return [...deposits, ...bookingCharges(eventId, events), ...liveRefunds(eventId, events)];
  }
  if (target.eventType === 'SERVICE' || target.eventType === 'SALE') {
    return [
      ...events.filter((row) => row.eventType === 'COLLECTION' && effective(row) && shareAgainst(row, eventId) > 0),
      ...liveRefunds(eventId, events),
    ];
  }
  return [];
}

/** Consumer P1 refunds / credit notes against a charge or booking deposit (block its void). */
function liveRefunds(eventId: string, events: RetailEvent[]): RetailEvent[] {
  return events.filter(
    (row) => row.eventType === 'RETURN' && row.parentEventId === eventId && effective(row) && Boolean(row.contract?.refundDisposition)
  );
}

export function consumerVoidBlockMessage(dependents: RetailEvent[]): string {
  const deposits = dependents.filter((row) => row.eventType === 'COLLECTION').length;
  const refunds = dependents.filter((row) => row.eventType === 'RETURN').length;
  const charges = dependents.length - deposits - refunds;
  const parts: string[] = [];
  if (deposits) parts.push(`${deposits} collection${deposits === 1 ? '' : 's'}`);
  if (charges) parts.push(`${charges} charge${charges === 1 ? '' : 's'}`);
  if (refunds) parts.push(`${refunds} refund${refunds === 1 ? '' : 's'}`);
  return `Void the linked ${parts.join(' and ')} first.`;
}

function lineTotal(lines: RetailLine[] | null | undefined): number {
  return (lines ?? []).reduce((total, line) => total + num(line.quantity ?? 1) * num(line.unitPrice), 0);
}

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

export interface RetailWriteResult {
  ok: true;
  paymentStatus: string;
  amount: string | null;
  parentEventId: string | null;
  quantity: string | null;
  contract: OperatingContract;
  settleChild: { type: 'COLLECTION' | 'PAYMENT'; amount: string } | null;
}

export function validateRetailWrite(input: RetailWrite, existing: RetailEvent[]): RetailWriteResult | { ok: false; message: string } {
  const contract: OperatingContract = { ...(input.contract ?? {}) };
  const current = input.revisingId ? existing.find((row) => row.operatingEventId === input.revisingId) ?? null : null;
  if (input.eventType === 'APPOINTMENT' && input.revisingId) {
    return validateAppointmentRevision(input, current, contract, existing);
  }
  if (input.eventType === 'ORDER' && input.revisingId) {
    return validateOrderRevision(input, current, contract);
  }
  if ((input.eventType === 'UPDATE' || input.eventType === 'ORDER') && contract.kotAction === 'FIRE') {
    return validateKotFire(input, existing, contract);
  }
  if (input.eventType === 'UPDATE' && contract.updateType === 'STAFF_ROOM') {
    return validateStaffRoomTransfer(input, existing, contract);
  }
  if (input.eventType === 'HOLD') {
    const park = applyRetailHoldContract(contract);
    return validateSale({ ...input, eventType: 'SALE', contract: park }, existing, park);
  }
  if (input.eventType === 'TRANSFER') {
    contract.stockAction = 'TRANSFER';
    return validateStock({ ...input, eventType: 'STOCK' }, contract);
  }
  if (input.eventType === 'SALE' || input.eventType === 'SERVICE') return validateSale(input, existing, contract);
  if (input.eventType === 'PURCHASE') return validatePurchase(input, existing, contract);
  if (input.eventType === 'SPEND') return validateExpense(input, existing, contract);
  if (input.eventType === 'COLLECTION' || input.eventType === 'PAYMENT') return validateSettlement(input, existing, contract);
  if (input.eventType === 'STOCK') return validateStock(input, contract, existing);
  if (input.eventType === 'ORDER') return validateOrder(input, existing, contract);
  if (input.eventType === 'APPOINTMENT') return validateBooking(input, contract, existing);
  if (input.eventType === 'RETURN' && isConsumerSubtype(input.subtype)) {
    const checked = validateConsumerReturn({
      amount: input.amount,
      counterpartyName: input.counterpartyName,
      parentEventId: input.parentEventId,
      revisingId: input.revisingId ?? null,
      contract,
      existing,
    });
    if (!checked.ok) return checked;
    return {
      ok: true,
      paymentStatus: checked.paymentStatus,
      amount: checked.amount,
      parentEventId: checked.parentEventId,
      quantity: null,
      contract: checked.contract,
      settleChild: null,
    };
  }
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: input.amount,
    parentEventId: input.parentEventId ?? null,
    quantity: input.quantity ?? null,
    contract,
    settleChild: null,
  };
}

function partySupplyState(name: string | null | undefined, existing: RetailEvent[]): string {
  const key = String(name ?? '').trim().toLowerCase();
  if (!key) return '';
  const party = existing.find((row) => row.master && row.master.name.trim().toLowerCase() === key);
  return String(party?.master?.deliveryState || party?.master?.billingState || party?.master?.businessState || '').trim();
}

function withPostedGst(
  input: RetailWrite,
  existing: RetailEvent[],
  contract: OperatingContract,
  side: 'SALE' | 'PURCHASE',
  entered: number,
  lines: RetailLine[]
): { ok: true; amount: number } | { ok: false; message: string } {
  return stampPostedGst({
    gst: input.gst,
    side,
    entered,
    title: input.title,
    lines: lines.map((line) => ({
      ...line,
      master: existing.find((row) => (line.masterId && row.operatingEventId === line.masterId) || (row.master && row.master.name.trim().toLowerCase() === line.itemName.trim().toLowerCase()))?.master ?? null,
    })),
    partyState: contract.placeOfSupply || partySupplyState(input.counterpartyName, existing),
    contract,
  });
}

export function matchingIdempotency<T extends { idempotencyKey?: string | null }>(
  events: T[],
  key: string | null | undefined
): T | undefined {
  const trimmed = String(key ?? '').trim();
  if (!trimmed) return undefined;
  return events.find((row) => row.idempotencyKey === trimmed);
}

function applyRetailHoldContract(contract: OperatingContract): OperatingContract {
  if (contract.parkedBillStatus === 'VOIDED') {
    contract.holdStatus = contract.holdStatus === 'HELD' ? 'RELEASED' : contract.holdStatus ?? 'RELEASED';
    return contract;
  }
  if (contract.parkedBillStatus === 'CHARGED') {
    contract.holdStatus = contract.holdStatus === 'HELD' ? 'RELEASED' : contract.holdStatus ?? 'RELEASED';
    return contract;
  }
  contract.holdStatus = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
  if (contract.holdStatus === 'HELD') contract.parkedBillStatus = 'PARKED';
  return contract;
}

function isParkDraft(contract: OperatingContract): boolean {
  return contract.holdStatus === 'HELD' || contract.parkedBillStatus === 'PARKED';
}

function isVoidPark(contract: OperatingContract): boolean {
  return contract.parkedBillStatus === 'VOIDED';
}

function wasParkedDraft(row: RetailEvent | null | undefined): boolean {
  return Boolean(row && isParkedRetailSale(row));
}

function validateSale(input: RetailWrite, existing: RetailEvent[], contract: OperatingContract): RetailWriteResult | { ok: false; message: string } {
  const current = input.revisingId ? existing.find((row) => row.operatingEventId === input.revisingId) ?? null : null;
  if (isVoidPark(contract)) {
    if (!wasParkedDraft(current) && !isParkedRetailSale({ eventType: 'SALE', contract })) {
      return fail('Only a parked bill can be voided.');
    }
    contract.parkedBillStatus = 'VOIDED';
    contract.holdStatus = 'RELEASED';
    const preview = (input.lines ?? []).length > 0 ? lineTotal(input.lines ?? []) : num(input.amount);
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: preview > 0 ? money(preview) : input.amount,
      parentEventId: input.parentEventId ?? current?.parentEventId ?? null,
      quantity: input.quantity ?? current?.quantity ?? null,
      contract,
      settleChild: null,
    };
  }
  if (isParkDraft(contract) && contract.parkedBillStatus !== 'CHARGED') {
    const lines = input.lines ?? [];
    if (lines.length === 0 && !(num(input.amount) > 0)) return fail('Park a draft cart with lines or an amount.');
    if (lines.length > 0) {
      for (const line of lines) {
        if (!line.itemName.trim() || !(num(line.quantity) > 0)) return fail('Each parked line needs a name and quantity.');
      }
    }
    if (!contract.entryMode) contract.entryMode = lines.length > 0 ? 'ITEMIZED' : 'QUICK';
    contract.holdStatus = 'HELD';
    contract.parkedBillStatus = 'PARKED';
    const preview = lines.length > 0 ? lineTotal(lines) : num(input.amount);
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: preview > 0 ? money(preview) : null,
      parentEventId: input.parentEventId ?? null,
      quantity: lines.length > 0 ? money(lines.reduce((total, line) => total + num(line.quantity), 0)) : input.quantity ?? null,
      contract,
      settleChild: null,
    };
  }
  if (wasParkedDraft(current) && contract.parkedBillStatus !== 'PARKED') {
    contract.parkedBillStatus = 'CHARGED';
    contract.holdStatus = 'RELEASED';
  }
  const mode = contract.entryMode;
  if (mode !== 'QUICK' && mode !== 'ITEMIZED') return fail('Choose quick amount or itemized.');
  if (!String(input.channelName ?? '').trim()) return fail('Sales channel is required.');
  const lines = input.lines ?? [];
  let amount = num(input.amount);
  // Consumer P1 (tips, bill discount, split tender, packages, credit, retail add-ons) — CONSUMER_SERVICE only.
  const consumerP1 = isConsumerSubtype(input.subtype) && input.eventType === 'SERVICE';
  if (consumerP1) {
    const pre = consumerChargePrecheck({ contract, lines, mode });
    if (!pre.ok) return pre;
  }
  if (mode === 'ITEMIZED') {
    if (lines.length === 0) return fail('Add at least one item.');
    for (const line of lines) {
      if (!line.itemName.trim() || !(num(line.quantity) > 0) || !String(line.unit ?? '').trim() || !(num(line.unitPrice) > 0)) {
        return fail('Each item needs a name, quantity, unit, and price.');
      }
    }
    amount = lineTotal(lines);
  }
  let entered = amount;
  let gstLines = lines;
  if (consumerP1) {
    // A bill discount lowers the taxable value (spread over lines so GST follows it).
    const discount = num(contract.billDiscountAmount);
    if (discount - amount > 0.00005) return fail('Bill discount cannot be more than the bill.');
    contract.grossAmount = money(amount);
    if (discount > 0) {
      contract.billDiscountAmount = money(discount);
      entered = amount - discount;
      gstLines = mode === 'ITEMIZED' ? linesWithBillDiscount(lines, discount) : lines;
    } else delete contract.billDiscountAmount;
  }
  const stamped = withPostedGst(input, existing, contract, 'SALE', entered, gstLines);
  if (!stamped.ok) return stamped;
  amount = stamped.amount;
  const service = num(contract.serviceCharge);
  if (contract.serviceCharge != null && contract.serviceCharge !== '' && service < 0) {
    return fail('Service charge cannot be negative.');
  }
  if (mode === 'ITEMIZED' && service > 0) amount += service;
  if (contract.serviceCharge != null && contract.serviceCharge !== '') contract.serviceCharge = money(service);
  if (consumerP1) {
    // A tip is paid with the bill but is never GST taxable value or sales.
    const tip = num(contract.tipAmount);
    if (tip > 0) {
      contract.tipAmount = money(tip);
      amount += tip;
    } else delete contract.tipAmount;
  }
  const zeroAllowed = consumerP1 && (Boolean(contract.packageRedemption) || num(contract.billDiscountAmount) > 0);
  if (!(amount > 0) && !zeroAllowed) return fail('Amount is required.');
  const state = contract.paymentState;
  if (state !== 'RECEIVED' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose received, part paid, or pay later.');
  let received = state === 'RECEIVED' ? amount : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (state === 'PART_PAID' && !(received > 0 && received < amount)) return fail('Part paid must be more than zero and less than the total.');
  if (received < amount && !namedParty(input.counterpartyName)) return fail('A named customer is required when a balance remains.');
  const consumerResult = (parent: RetailEvent | null): RetailWriteResult | { ok: false; message: string } => {
    const done = finalizeConsumerCharge({
      title: input.title,
      counterpartyName: input.counterpartyName,
      occurredAt: input.occurredAt,
      revisingId: input.revisingId ?? null,
      asOf: input.asOf ?? null,
      amount,
      mode,
      lines,
      contract,
      parent,
      existing,
      masters: input.consumerMasters ?? [],
      named: namedParty(input.counterpartyName),
    });
    if (!done.ok) return done;
    return {
      ok: true,
      paymentStatus: done.paymentStatus,
      amount: done.amount,
      parentEventId: done.parentEventId,
      quantity: mode === 'ITEMIZED' ? money(lines.reduce((total, line) => total + num(line.quantity), 0)) : null,
      contract: done.contract,
      settleChild: done.settleChild,
    };
  };
  if (input.parentEventId) {
    const parent = existing.find((row) => row.operatingEventId === input.parentEventId);
    if (!parent) return fail('Choose a record on this moment.');
    const allowed = input.eventType === 'SERVICE' ? ['APPOINTMENT'] : ['ORDER', 'APPOINTMENT'];
    if (!allowed.includes(parent.eventType)) return fail('That record cannot be linked here.');
    if (parent.eventType === 'APPOINTMENT') {
      const status = parent.contract?.appointmentStatus;
      if (!notVoidedOrSuperseded(parent) || status === 'CANCELLED' || status === 'NO_SHOW') {
        return fail('This booking is closed and cannot take a charge.');
      }
    }
    // Self is never "already billed" on an edit; a pending-approval charge already bills it.
    const billed = bookingCharges(parent.operatingEventId, existing, input.revisingId ?? null).length > 0;
    if (billed) return fail('This already has a posted charge.');
    if (consumerP1) return consumerResult(parent);
    if (input.eventType === 'SERVICE' && parent.eventType === 'APPOINTMENT') {
      const deposits = bookingDepositTotal(parent.operatingEventId, existing);
      if (!(deposits > 0)) contract.advanceApplied = null;
      if (deposits > 0) {
        contract.advanceApplied = true;
        const extra = state === 'RECEIVED' ? Math.max(0, amount - deposits) : state === 'PAY_LATER' ? 0 : received;
        received = Math.min(amount, deposits + extra);
        contract.receivedAmount = money(received);
        const paymentStatus = received >= amount - 0.00005 ? 'COLLECTED' : 'PENDING';
        if (state === 'RECEIVED' && received < amount - 0.00005 && !namedParty(input.counterpartyName)) {
          return fail('A named customer is required when a balance remains.');
        }
        return {
          ok: true,
          paymentStatus,
          amount: money(amount),
          parentEventId: parent.operatingEventId,
          quantity: mode === 'ITEMIZED' ? money(lines.reduce((total, line) => total + num(line.quantity), 0)) : null,
          contract,
          settleChild: extra > 0 ? { type: 'COLLECTION', amount: money(extra) } : null,
        };
      }
    }
  }
  if (consumerP1) return consumerResult(null);
  contract.receivedAmount = money(received);
  const paymentStatus = state === 'RECEIVED' ? 'COLLECTED' : 'PENDING';
  return {
    ok: true,
    paymentStatus,
    amount: money(amount),
    parentEventId: input.parentEventId ?? null,
    quantity: mode === 'ITEMIZED' ? money(lines.reduce((total, line) => total + num(line.quantity), 0)) : null,
    contract,
    settleChild: state === 'PART_PAID' ? { type: 'COLLECTION', amount: money(received) } : null,
  };
}

function validatePurchase(input: RetailWrite, existing: RetailEvent[], contract: OperatingContract): RetailWriteResult | { ok: false; message: string } {
  if (!namedParty(input.counterpartyName)) return fail('Supplier is required.');
  const lines = input.lines ?? [];
  let amount = lines.length > 0 && lineTotal(lines) > 0 ? lineTotal(lines) : num(input.amount);
  const stamped = withPostedGst(input, existing, contract, 'PURCHASE', amount, lines);
  if (!stamped.ok) return stamped;
  amount = stamped.amount;
  if (!(amount > 0)) return fail('Amount is required.');
  if (contract.receiptState !== 'RECEIVED' && contract.receiptState !== 'PART_RECEIVED' && contract.receiptState !== 'AWAITING') {
    return fail('Choose whether goods were received.');
  }
  if (contract.receiptState === 'PART_RECEIVED' && !(num(contract.quantityReceived) > 0)) return fail('Quantity received is required.');
  // Receipt quantity reconciles with the ordered lines: RECEIVED = every line; PART_RECEIVED ≤ ordered.
  const ordered = lines.length > 0 ? lines.reduce((total, line) => total + num(line.quantity), 0) : num(input.quantity);
  if (contract.receiptState === 'PART_RECEIVED' && ordered > 0 && num(contract.quantityReceived) - ordered > 0.00005) {
    return fail('Quantity received cannot exceed the quantity ordered.');
  }
  if (contract.receiptState === 'RECEIVED' && ordered > 0) contract.quantityReceived = money(ordered);
  const state = contract.paymentState === 'PAID' || contract.paymentState === 'RECEIVED' ? 'PAID' : contract.paymentState;
  if (state !== 'PAID' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose paid, part paid, or pay later.');
  const paid = state === 'PAID' ? amount : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (paid - amount > 0.00005) return fail('Paid amount cannot exceed the total.');
  if (state === 'PART_PAID' && !(paid > 0 && paid < amount)) return fail('Part paid must be more than zero and less than the total.');
  contract.paymentState = state;
  contract.receivedAmount = money(paid);
  return {
    ok: true,
    paymentStatus: state === 'PAID' ? 'PAID' : 'PENDING',
    amount: money(amount),
    parentEventId: null,
    quantity: contract.receiptState === 'AWAITING' ? '0.0000' : contract.quantityReceived ?? input.quantity ?? null,
    contract,
    settleChild: state === 'PART_PAID' ? { type: 'PAYMENT', amount: money(paid) } : null,
  };
}

function validateExpense(input: RetailWrite, existing: RetailEvent[], contract: OperatingContract): RetailWriteResult | { ok: false; message: string } {
  const category = String(contract.expenseCategory ?? '').trim();
  if (!category) return fail('Expense category is required.');
  const stamped = withPostedGst(input, existing, contract, 'PURCHASE', num(input.amount), input.lines ?? []);
  if (!stamped.ok) return stamped;
  const amount = stamped.amount;
  if (!(amount > 0)) return fail('Amount is required.');
  const state = contract.paymentState === 'RECEIVED' ? 'PAID' : contract.paymentState;
  if (state !== 'PAID' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose paid, part paid, or pay later.');
  const paid = state === 'PAID' ? amount : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (state !== 'PAID' && !namedParty(input.counterpartyName)) return fail('Payee is required when the expense is not fully paid.');
  if (state === 'PART_PAID' && !(paid > 0 && paid < amount)) return fail('Part paid must be more than zero and less than the total.');
  contract.expenseCategory = category;
  contract.paymentState = state;
  contract.receivedAmount = money(paid);
  return {
    ok: true,
    paymentStatus: state === 'PAID' ? 'PAID' : 'PENDING',
    amount: money(amount),
    parentEventId: null,
    quantity: null,
    contract,
    settleChild: state === 'PART_PAID' ? { type: 'PAYMENT', amount: money(paid) } : null,
  };
}

function validateSettlement(
  input: RetailWrite,
  existing: RetailEvent[],
  contract: OperatingContract
): RetailWriteResult | { ok: false; message: string } {
  const amount = num(input.amount);
  if (!(amount > 0)) return fail('Amount is required.');
  const childType = input.eventType === 'COLLECTION' ? 'COLLECTION' : 'PAYMENT';
  const parts = contract.allocations?.length
    ? contract.allocations
    : input.parentEventId
      ? [{ sourceId: input.parentEventId, amount: money(amount) }]
      : [];
  if (parts.length === 0) return fail('Choose the open record this settles.');
  const allocated = parts.reduce((total, part) => total + num(part.amount), 0);
  if (Math.abs(allocated - amount) > 0.00005) return fail('Allocations must add up to the amount.');
  // On an edit the row being revised never counts against its own open balance / deposit cap.
  const others = input.revisingId ? existing.filter((row) => row.operatingEventId !== input.revisingId) : existing;
  const seen = new Set<string>();
  for (const part of parts) {
    if (seen.has(part.sourceId)) return fail('Each open record can be selected once.');
    seen.add(part.sourceId);
    const source = existing.find((row) => row.operatingEventId === part.sourceId);
    if (!source) return fail('Choose an open posted record.');
    if (childType === 'COLLECTION' && isHeldAppointmentSlot(source)) return fail('A held slot cannot take a deposit.');
    if (!effective(source)) return fail('Choose an open posted record.');
    const allowed = childType === 'COLLECTION' ? ['SALE', 'SERVICE', 'APPOINTMENT'] : ['PURCHASE', 'SPEND', 'VENDOR_COST'];
    if (!allowed.includes(source.eventType)) return fail('That record cannot be settled here.');
    if (source.eventType === 'APPOINTMENT') {
      const status = source.contract?.appointmentStatus;
      if (status !== 'BOOKED' && status !== 'IN_PROGRESS') {
        return fail('Choose an open booking for this deposit.');
      }
      if (bookingCharges(source.operatingEventId, others).length > 0) {
        return fail('This booking is already charged — collect against the charge instead.');
      }
      const estimate = num(source.contract?.estimatedAmount) || num(source.amount);
      if (estimate > 0) {
        const held = bookingDepositTotal(source.operatingEventId, others);
        if (held + num(part.amount) - estimate > 0.00005) return fail('Deposit is more than the booking estimate.');
      }
      continue;
    }
    const open = obligationRemaining(source, others, childType);
    if (num(part.amount) - open > 0.00005) return fail('That is more than the amount still open.');
  }
  contract.allocations = parts.map((part) => ({ sourceId: part.sourceId, amount: money(num(part.amount)) }));
  return {
    ok: true,
    paymentStatus: childType === 'COLLECTION' ? 'COLLECTED' : 'PAID',
    amount: money(amount),
    parentEventId: parts[0]!.sourceId,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validateStock(
  input: RetailWrite,
  contract: OperatingContract,
  existing: RetailEvent[] = []
): RetailWriteResult | { ok: false; message: string } {
  if (!input.title.trim()) return fail('Choose an item.');
  if (
    contract.stockAction !== 'SET' &&
    contract.stockAction !== 'ADD' &&
    contract.stockAction !== 'REDUCE' &&
    contract.stockAction !== 'TRANSFER'
  ) {
    return fail('Choose set, add, reduce, or transfer.');
  }
  if (contract.stockAction === 'TRANSFER') {
    const from = String(contract.transferFromName ?? '').trim();
    const to = String(contract.transferToName ?? '').trim();
    if (!from) return fail('Choose a from location.');
    if (!to) return fail('Choose a to location.');
    if (from.toLowerCase() === to.toLowerCase() && String(contract.transferFromMasterId ?? '') === String(contract.transferToMasterId ?? '')) {
      return fail('From and to locations must be different.');
    }
    if (!(num(input.quantity) > 0)) return fail('Quantity is required.');
    contract.stockAction = 'TRANSFER';
    if (!contract.stockReason) contract.stockReason = 'TRANSFER';
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: null,
      parentEventId: input.parentEventId ?? null,
      quantity: money(num(input.quantity)),
      contract,
      settleChild: null,
    };
  }
  if (!(num(input.quantity) >= 0) || (contract.stockAction !== 'SET' && !(num(input.quantity) > 0))) {
    return fail('Quantity is required.');
  }
  if (!contract.stockReason) return fail('Choose a reason.');
  if (contract.stockAction === 'SET') {
    contract.declaredQuantity = money(num(input.quantity));
    // Server-owned on-hand before the count so the stock bridge posts the delta, never |X|.
    const others = input.revisingId ? existing.filter((row) => row.operatingEventId !== input.revisingId) : existing;
    const key = itemKey(input.title);
    const loc = itemKey(String(contract.locationName ?? ''));
    const prior = stockPositions(others).find(
      (position) => itemKey(position.item) === key && itemKey(String(position.locationName ?? '')) === loc
    );
    contract.priorQuantity = money(prior?.onHand ?? 0);
  }
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: null,
    quantity: money(num(input.quantity)),
    contract,
    settleChild: null,
  };
}

function validateOrderRevision(
  input: RetailWrite,
  current: RetailEvent | null,
  contract: OperatingContract
): RetailWriteResult | { ok: false; message: string } {
  if (!current || current.eventType !== 'ORDER') return fail('Choose the order to update.');
  const status = normalizeOrderStatus(contract.orderStatus ?? current.contract?.orderStatus ?? 'PLACED');
  if (!status) return fail('Choose an order status.');
  contract.orderStatus = status;
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: null,
    quantity: input.quantity ?? current.quantity ?? null,
    contract,
    settleChild: null,
  };
}

function validateOrder(
  input: RetailWrite,
  existing: RetailEvent[],
  contract: OperatingContract
): RetailWriteResult | { ok: false; message: string } {
  if (!String(input.channelName ?? '').trim()) return fail('Order channel is required.');
  const aliased = normalizeOrderStatus(contract.orderStatus);
  if (contract.orderStatus && !aliased) return fail('Choose an order status.');
  contract.orderStatus = aliased ?? 'PLACED';
  if (input.amount) contract.estimatedAmount = input.amount;
  const isKot = contract.kotAction === 'SEND' || Boolean(contract.kotId) || (contract.heldLines ?? []).length > 0;
  if (isKot) {
    contract.kotAction = contract.kotAction ?? 'SEND';
    contract.kotId = assignKotId(existing, contract.kotId);
    if (contract.heldLines && contract.heldLines.length > 0) {
      for (const line of contract.heldLines) {
        if (!line.itemName.trim()) return fail('Each KOT line needs a name.');
      }
    }
  }
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: input.parentEventId ?? null,
    quantity: input.quantity ?? null,
    contract,
    settleChild: null,
  };
}

export function currentHeldLines(existing: RetailEvent[], kotId: string): KotHeldLine[] {
  const related = existing.filter((row) => String(row.contract?.kotId ?? '') === kotId);
  const ordered = [...related].sort((a, b) => {
    const byTime = a.occurredAt.localeCompare(b.occurredAt);
    if (byTime !== 0) return byTime;
    if (a.eventType === b.eventType) return a.operatingEventId.localeCompare(b.operatingEventId);
    if (a.eventType === 'ORDER') return -1;
    if (b.eventType === 'ORDER') return 1;
    return a.operatingEventId.localeCompare(b.operatingEventId);
  });

  let lines: KotHeldLine[] = [];
  for (const row of ordered) {
    if (row.contract?.heldLines && row.contract.heldLines.length > 0) {
      lines = row.contract.heldLines.map((line) => ({ ...line }));
    }
  }
  return lines;
}

function validateKotFire(
  input: RetailWrite,
  existing: RetailEvent[],
  contract: OperatingContract
): RetailWriteResult | { ok: false; message: string } {
  const parentId = input.parentEventId ?? input.revisingId ?? null;
  const parent = parentId
    ? existing.find((row) => row.operatingEventId === parentId) ?? null
    : existing.find((row) => String(row.contract?.kotId ?? '') === String(contract.kotId ?? '').trim() && row.eventType === 'ORDER') ?? null;
  if (!parent || (parent.eventType !== 'ORDER' && !parent.contract?.kotId)) {
    return fail('Choose the kitchen ticket to fire.');
  }
  const kotId = String(contract.kotId ?? parent.contract?.kotId ?? '').trim();
  if (!kotId) return fail('Choose the kitchen ticket to fire.');
  contract.kotAction = 'FIRE';
  contract.kotId = kotId;
  contract.tableName = contract.tableName ?? parent.contract?.tableName ?? null;
  contract.tableNumber = contract.tableNumber ?? contract.tableName ?? parent.contract?.tableNumber ?? null;
  const current = currentHeldLines(existing, kotId);
  const requested = (contract.heldLines ?? []).map((line) => itemKey(line.itemName)).filter(Boolean);
  const fireKeys = requested.length > 0 ? new Set(requested) : new Set(current.filter((line) => line.held !== false).map((line) => itemKey(line.itemName)));
  const stillHeld = current.filter((line) => line.held !== false);
  if (stillHeld.length === 0) return fail('No held lines to fire.');
  if (requested.length > 0 && stillHeld.every((line) => !fireKeys.has(itemKey(line.itemName)))) {
    return fail('No held lines to fire.');
  }
  contract.heldLines = (current.length > 0 ? current : (contract.heldLines ?? [])).map((line) => ({
    ...line,
    held: fireKeys.has(itemKey(line.itemName)) ? false : line.held,
  }));
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: parent.operatingEventId,
    quantity: null,
    contract,
    settleChild: null,
  };
}


function sameStaff(a: { contract?: OperatingContract | null }, b: { contract?: OperatingContract | null }): boolean {
  const idA = String(a.contract?.staffMasterId ?? '').trim();
  const idB = String(b.contract?.staffMasterId ?? '').trim();
  if (idA && idB) return idA === idB;
  const nameA = String(a.contract?.staffName ?? '').trim().toLowerCase();
  const nameB = String(b.contract?.staffName ?? '').trim().toLowerCase();
  return Boolean(nameA) && nameA === nameB;
}

function sameRoom(a: { contract?: OperatingContract | null }, b: { contract?: OperatingContract | null }): boolean {
  const idA = String(a.contract?.roomMasterId ?? '').trim();
  const idB = String(b.contract?.roomMasterId ?? '').trim();
  if (idA && idB) return idA === idB;
  const nameA = String(a.contract?.roomName ?? '').trim().toLowerCase();
  const nameB = String(b.contract?.roomName ?? '').trim().toLowerCase();
  return Boolean(nameA) && nameA === nameB;
}

/** Legacy callers that never sent `endsAt` get a sensible 60-minute slot (CS06 needs a window). */
export const DEFAULT_APPOINTMENT_MS = 60 * 60 * 1000;

function appointmentEnd(row: { occurredAt: string; contract?: OperatingContract | null }): number {
  const start = Date.parse(row.occurredAt);
  const end = Date.parse(row.contract?.endsAt || '');
  if (Number.isFinite(end) && end > start) return end;
  return start + DEFAULT_APPOINTMENT_MS;
}

/** Validate / default an appointment window: `endsAt` must be after the start; omitted → +60 min. */
export function appointmentWindow(
  occurredAt: string | null | undefined,
  endsAt: string | null | undefined
): { ok: true; endsAt: string } | { ok: false; message: string } {
  const start = Date.parse(String(occurredAt ?? ''));
  if (!Number.isFinite(start)) return fail('Appointment time is required.');
  if (endsAt == null || String(endsAt).trim() === '') {
    return { ok: true, endsAt: new Date(start + DEFAULT_APPOINTMENT_MS).toISOString() };
  }
  const end = Date.parse(String(endsAt));
  if (!Number.isFinite(end)) return fail('End time is not a valid time.');
  if (!(end > start)) return fail('End time must be after the start time.');
  return { ok: true, endsAt: new Date(end).toISOString() };
}

/**
 * Busy for CS06: a live BOOKED / IN_PROGRESS appointment, or an active (not expired, not
 * rejected, not voided) HELD slot. CANCELLED / NO_SHOW / COMPLETED / voided / superseded never block.
 */
export function appointmentBusy(row: RetailEvent, asOf: number): boolean {
  if (row.eventType !== 'APPOINTMENT') return false;
  if (isHeldAppointmentSlot(row)) {
    return row.approvalStatus !== 'REJECTED' && notVoidedOrSuperseded(row) && appointmentEnd(row) > asOf && !consumerHoldExpired(row, asOf);
  }
  if (!effective(row)) return false;
  const status = row.contract?.appointmentStatus;
  return status === 'BOOKED' || status === 'IN_PROGRESS';
}

/** CS06: first staff or room clash for a candidate slot, or null when free. */
export function slotConflict(
  candidate: { occurredAt: string; contract?: OperatingContract | null },
  existing: RetailEvent[],
  options: { excludeId?: string | null; asOf?: string | null } = {}
): string | null {
  const asOf = options.asOf ? Date.parse(options.asOf) : Date.now();
  const start = Date.parse(candidate.occurredAt);
  if (!Number.isFinite(start)) return null;
  const end = appointmentEnd(candidate);
  for (const row of existing) {
    if (options.excludeId && row.operatingEventId === options.excludeId) continue;
    if (!appointmentBusy(row, Number.isFinite(asOf) ? asOf : Date.now())) continue;
    const otherStart = Date.parse(row.occurredAt);
    if (!Number.isFinite(otherStart)) continue;
    if (!(start < appointmentEnd(row) && otherStart < end)) continue;
    if (sameStaff(candidate as RetailEvent, row)) return 'This staff member already has an overlapping appointment.';
    if (sameRoom(candidate, row)) return 'This room is already booked for an overlapping time.';
  }
  return null;
}

/**
 * Consumer TRANSFER: reassign staff and/or room on one open APPOINTMENT.
 * Never stock, never revenue. CS06 blocks overlapping staff with fieldErrors.
 */
function validateStaffRoomTransfer(
  input: RetailWrite,
  existing: RetailEvent[],
  contract: OperatingContract
): RetailWriteResult | { ok: false; message: string } {
  const appointmentId = input.parentEventId ?? input.revisingId ?? null;
  const current = appointmentId ? existing.find((row) => row.operatingEventId === appointmentId) ?? null : null;
  if (!current || current.eventType !== 'APPOINTMENT') return fail('Choose the booking to reassign.');
  if (isHeldAppointmentSlot(current)) return fail('Confirm this held slot before reassigning staff or room.');
  const status = current.contract?.appointmentStatus;
  if (status !== 'BOOKED' && status !== 'IN_PROGRESS') return fail('Only an open booking can be reassigned.');
  const hasStaff = Boolean(String(contract.staffName ?? '').trim() || String(contract.staffMasterId ?? '').trim());
  const hasRoom = Boolean(String(contract.roomName ?? '').trim() || String(contract.roomMasterId ?? '').trim());
  if (!hasStaff && !hasRoom) return fail('Choose a staff member or a room to reassign.');
  contract.updateType = 'STAFF_ROOM';
  contract.staffName = hasStaff ? (String(contract.staffName ?? '').trim() || current.contract?.staffName || null) : (current.contract?.staffName ?? null);
  contract.staffMasterId = hasStaff
    ? (String(contract.staffMasterId ?? '').trim() || current.contract?.staffMasterId || null)
    : (current.contract?.staffMasterId ?? null);
  contract.roomName = hasRoom ? (String(contract.roomName ?? '').trim() || current.contract?.roomName || null) : (current.contract?.roomName ?? null);
  contract.roomMasterId = hasRoom
    ? (String(contract.roomMasterId ?? '').trim() || current.contract?.roomMasterId || null)
    : (current.contract?.roomMasterId ?? null);
  contract.locationName = contract.locationName ?? contract.roomName ?? current.contract?.locationName ?? current.contract?.roomName ?? null;
  contract.appointmentStatus = current.contract?.appointmentStatus ?? null;
  contract.endsAt = contract.endsAt ?? current.contract?.endsAt ?? null;
  contract.startedAt = contract.startedAt ?? current.contract?.startedAt ?? null;
  {
    const candidate = {
      occurredAt: current.occurredAt,
      contract: {
        ...(current.contract ?? {}),
        ...contract,
        // Only the dimension being reassigned is checked; the other stays as booked.
        ...(hasStaff ? {} : { staffName: null, staffMasterId: null }),
        ...(hasRoom ? {} : { roomName: null, roomMasterId: null }),
      },
    };
    const clash = slotConflict(candidate, existing, { excludeId: current.operatingEventId, asOf: input.asOf ?? null });
    if (clash) return fail(clash);
  }
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: current.operatingEventId,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validateBooking(
  input: RetailWrite,
  contract: OperatingContract,
  existing: RetailEvent[] = []
): RetailWriteResult | { ok: false; message: string } {
  if (!input.title.trim()) return fail('Service is required.');
  if (!input.occurredAt) return fail('Appointment time is required.');
  if (input.amount) contract.estimatedAmount = input.amount;
  const window = appointmentWindow(input.occurredAt, contract.endsAt);
  if (!window.ok) return window;
  contract.endsAt = window.endsAt;
  const clash = slotConflict(
    { occurredAt: input.occurredAt, contract },
    existing,
    { excludeId: input.revisingId ?? null, asOf: input.asOf ?? null }
  );
  if (clash) return fail(clash);
  if (contract.holdStatus === 'HELD') {
    // Reserved-slot draft: not a booking, not revenue, not GST until Confirm or Finalize Charge.
    contract.appointmentStatus = null;
    contract.holdStatus = 'HELD';
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: null,
      parentEventId: null,
      quantity: null,
      contract,
      settleChild: null,
    };
  }
  if (!namedParty(input.counterpartyName)) return fail('A named client is required for a booking.');
  contract.appointmentStatus = 'BOOKED';
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: null,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validateAppointmentRevision(
  input: RetailWrite,
  current: RetailEvent | null,
  contract: OperatingContract,
  existing: RetailEvent[] = []
): RetailWriteResult | { ok: false; message: string } {
  if (!current || current.eventType !== 'APPOINTMENT') return fail('Choose the booking to update.');
  const action = contract.appointmentAction;
  if (!action) return fail('Choose what changed on this booking.');
  if (isHeldAppointmentSlot(current)) {
    if (action === 'CONFIRM') {
      const clientName = input.counterpartyName ?? current.counterpartyName;
      if (!namedParty(clientName)) return fail('A named client is required for a booking.');
      contract.appointmentStatus = 'BOOKED';
      contract.holdStatus = 'RELEASED';
      contract.staffName = contract.staffName ?? current.contract?.staffName ?? null;
      contract.staffMasterId = contract.staffMasterId ?? current.contract?.staffMasterId ?? null;
      contract.roomName = contract.roomName ?? current.contract?.roomName ?? null;
      contract.roomMasterId = contract.roomMasterId ?? current.contract?.roomMasterId ?? null;
      contract.locationName = contract.locationName ?? contract.roomName ?? current.contract?.locationName ?? null;
      const start = input.occurredAt || current.occurredAt;
      const window = appointmentWindow(start, contract.endsAt ?? current.contract?.endsAt ?? null);
      if (!window.ok) return window;
      contract.endsAt = window.endsAt;
      contract.estimatedAmount = contract.estimatedAmount ?? current.contract?.estimatedAmount ?? null;
      const clash = slotConflict({ occurredAt: start, contract }, existing, {
        excludeId: current.operatingEventId,
        asOf: input.asOf ?? null,
      });
      if (clash) return fail(clash);
      return {
        ok: true,
        paymentStatus: 'NONE',
        amount: null,
        parentEventId: null,
        quantity: null,
        contract,
        settleChild: null,
      };
    }
    if (action === 'RELEASE') {
      contract.appointmentStatus = 'CANCELLED';
      contract.holdStatus = 'RELEASED';
      contract.staffName = contract.staffName ?? current.contract?.staffName ?? null;
      contract.staffMasterId = contract.staffMasterId ?? current.contract?.staffMasterId ?? null;
      contract.roomName = contract.roomName ?? current.contract?.roomName ?? null;
      contract.roomMasterId = contract.roomMasterId ?? current.contract?.roomMasterId ?? null;
      contract.endsAt = contract.endsAt ?? current.contract?.endsAt ?? null;
      return {
        ok: true,
        paymentStatus: 'NONE',
        amount: null,
        parentEventId: null,
        quantity: null,
        contract,
        settleChild: null,
      };
    }
    return fail('Confirm or release this held slot first.');
  }
  const prior = current.contract?.appointmentStatus ?? 'BOOKED';
  if (action === 'CONFIRM' || action === 'RELEASE') return fail('Only a held slot can be confirmed or released.');
  if (['CANCELLED', 'NO_SHOW', 'COMPLETED'].includes(prior)) return fail('This booking is already closed.');
  let status = prior;
  if (action === 'RESCHEDULE') {
    if (prior !== 'BOOKED') return fail('Only a booked appointment can be rescheduled.');
    if (!input.occurredAt) return fail('A new appointment time is required.');
    status = 'BOOKED';
    contract.priorTimes = [...(current.contract?.priorTimes ?? []), day(current.occurredAt) || current.occurredAt];
    // Keep the booked duration unless the caller sends a new end time.
    // The revise path merges the stored contract, so an unchanged endsAt is not an explicit new end.
    const sentEnd = input.contract?.endsAt ?? null;
    const explicitEnd = sentEnd && sentEnd !== (current.contract?.endsAt ?? null) ? sentEnd : null;
    const startMs = Date.parse(current.occurredAt);
    const endMs = Date.parse(current.contract?.endsAt || '');
    const duration = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs ? endMs - startMs : DEFAULT_APPOINTMENT_MS;
    const shifted = Number.isFinite(Date.parse(input.occurredAt))
      ? new Date(Date.parse(input.occurredAt) + duration).toISOString()
      : null;
    const window = appointmentWindow(input.occurredAt, explicitEnd ?? shifted);
    if (!window.ok) return window;
    contract.endsAt = window.endsAt;
    const clash = slotConflict(
      { occurredAt: input.occurredAt, contract: { ...(current.contract ?? {}), ...contract } },
      existing,
      { excludeId: current.operatingEventId, asOf: input.asOf ?? null }
    );
    if (clash) return fail(clash);
  } else if (action === 'CANCEL' || action === 'NO_SHOW') {
    status = action === 'CANCEL' ? 'CANCELLED' : 'NO_SHOW';
    if (isConsumerSubtype(input.subtype)) {
      // Consumer P1: optional fee + explicit deposit disposition (FORFEIT / REFUND / CREDIT).
      const settled = applyConsumerDepositDisposition({ bookingId: current.operatingEventId, action, contract, existing });
      if (!settled.ok) return settled;
    }
  }
  else if (action === 'START') {
    if (prior !== 'BOOKED') return fail('Start a booked appointment.');
    status = 'IN_PROGRESS';
    contract.startedAt = input.occurredAt || new Date().toISOString();
  } else if (action === 'COMPLETE') {
    if (prior !== 'BOOKED' && prior !== 'IN_PROGRESS') return fail('Complete a booked or in-progress appointment.');
    status = 'COMPLETED';
    contract.completedAt = input.occurredAt || new Date().toISOString();
    contract.startedAt = current.contract?.startedAt ?? null;
  }
  contract.appointmentStatus = status as OperatingContract['appointmentStatus'];
  contract.staffName = contract.staffName ?? current.contract?.staffName ?? null;
  contract.staffMasterId = contract.staffMasterId ?? current.contract?.staffMasterId ?? null;
  contract.roomName = contract.roomName ?? current.contract?.roomName ?? null;
  contract.roomMasterId = contract.roomMasterId ?? current.contract?.roomMasterId ?? null;
  contract.locationName = contract.locationName ?? contract.roomName ?? current.contract?.locationName ?? null;
  contract.endsAt = contract.endsAt ?? current.contract?.endsAt ?? null;
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: null,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function lineIsTracked(line: RetailLine, events: RetailEvent[]): boolean {
  if (line.tracked === true) return true;
  if (line.tracked === false) return false;
  const name = itemKey(line.itemName);
  const masterId = String(line.masterId ?? '');
  return events.some((row) => {
    const master = row.master;
    if (!master || master.tracked !== true) return false;
    if (masterId && row.operatingEventId === masterId) return true;
    return itemKey(master.name) === name;
  });
}

function stockAlreadyReduced(events: RetailEvent[], saleId: string, itemName: string): boolean {
  const key = itemKey(itemName);
  return events.some(
    (row) =>
      effective(row) &&
      row.eventType === 'STOCK' &&
      row.parentEventId === saleId &&
      (row.contract?.stockAction === 'REDUCE' || row.contract?.stockAction === 'SET') &&
      itemKey(row.title) === key
  );
}

export function stockPositions(
  events: RetailEvent[],
  options?: { inferSaleStock?: boolean }
): StockPosition[] {
  const inferSaleStock = options?.inferSaleStock !== false;
  const ordered = events
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => effective(row))
    .sort((a, b) => a.row.occurredAt.localeCompare(b.row.occurredAt) || a.index - b.index);
  const positions = new Map<string, StockPosition>();
  const touch = (name: string, unit: string | null, location?: string | null) => {
    const loc = String(location ?? '').trim();
    const key = `${itemKey(name)}::${itemKey(loc)}`;
    const current = positions.get(key) ?? { item: name.trim(), unit, onHand: 0, reorderPoint: null, locationName: loc || null };
    if (unit && !current.unit) current.unit = unit;
    positions.set(key, current);
    return current;
  };
  for (const { row } of ordered) {
    const reorder = row.contract?.reorderPoint;
    if (row.eventType === 'STOCK' && row.contract?.stockAction === 'TRANSFER') {
      const qty = num(row.quantity);
      if (!(qty > 0)) continue;
      const from = row.contract.transferFromName ?? '';
      const to = row.contract.transferToName ?? '';
      const unit = row.unit ?? null;
      touch(row.title, unit, from).onHand -= qty;
      const dest = touch(row.title, unit, to);
      dest.onHand += qty;
      if (reorder != null) dest.reorderPoint = num(reorder);
      continue;
    }
    if (row.eventType === 'STOCK' && row.contract?.stockAction) {
      const position = touch(row.title, row.unit ?? null, row.contract.locationName);
      if (reorder != null) position.reorderPoint = num(reorder);
      const qty = num(row.contract.declaredQuantity ?? row.quantity);
      if (row.contract.stockAction === 'SET') position.onHand = qty;
      else if (row.contract.stockAction === 'ADD') position.onHand += num(row.quantity);
      else position.onHand -= num(row.quantity);
      continue;
    }
    if (row.eventType === 'PURCHASE' && row.contract?.receiptState && row.contract.receiptState !== 'AWAITING') {
      const lines = row.lines ?? [];
      if (lines.length === 0) continue;
      const received = row.contract.receiptState === 'PART_RECEIVED' ? num(row.contract.quantityReceived) : lines.reduce((total, line) => total + num(line.quantity), 0);
      let left = received;
      for (const line of lines) {
        const take = row.contract.receiptState === 'PART_RECEIVED' ? Math.min(num(line.quantity) || left, left) : num(line.quantity);
        if (!(take > 0)) continue;
        touch(line.itemName, line.unit ?? null, row.contract.locationName).onHand += take;
        left -= take;
      }
      continue;
    }
    if (inferSaleStock && row.eventType === 'SALE' && row.contract?.entryMode === 'ITEMIZED') {
      for (const line of row.lines ?? []) {
        if (!(num(line.quantity) > 0) || !lineIsTracked(line, events)) continue;
        if (stockAlreadyReduced(events, row.operatingEventId, line.itemName)) continue;
        touch(line.itemName, line.unit ?? null, row.contract.locationName).onHand -= num(line.quantity);
      }
      continue;
    }
    if (row.eventType === 'RETURN' && row.contract?.goodsOutcome === 'TO_STOCK') {
      for (const line of row.lines ?? []) {
        if (num(line.quantity) > 0) touch(line.itemName, line.unit ?? null, row.contract?.locationName).onHand += num(line.quantity);
      }
    }
  }
  return [...positions.values()];
}

function addDays(dayText: string, days: number): string {
  const date = new Date(`${dayText}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function billed(parentId: string, events: RetailEvent[]): boolean {
  return events.some(
    (row) => row.parentEventId === parentId && (row.eventType === 'SALE' || row.eventType === 'SERVICE') && effective(row)
  );
}

export function retailAttention(events: RetailEvent[], visible: boolean, canApprove: boolean, asOf: Date): RetailAttention[] {
  const today = asOf.toISOString().slice(0, 10);
  const soon = addDays(today, DUE_SOON_DAYS);
  const cards: RetailAttention[] = [];
  const push = (card: RetailAttention) => cards.push(card);
  for (const row of events) {
    if (row.approvalStatus === 'PENDING' && canApprove) {
      push({
        id: row.operatingEventId,
        title: row.title,
        kind: 'APPROVAL',
        severity: 'MEDIUM',
        amount: visible ? row.amount : null,
        dueAt: row.dueAt ?? null,
        counterpartyName: row.counterpartyName ?? null,
        sourceEventId: row.operatingEventId,
        cta: 'approval',
      });
      continue;
    }
    if (row.eventType === 'ISSUE' && row.approvalStatus !== 'REJECTED' && row.approvalStatus !== 'PENDING') {
      push({
        id: row.operatingEventId,
        title: row.title,
        kind: 'ISSUE',
        severity: 'LOW',
        amount: null,
        dueAt: row.dueAt ?? null,
        counterpartyName: null,
        sourceEventId: row.operatingEventId,
        cta: null,
      });
    }
  }
  if (visible) {
    for (const row of events) {
      if (!effective(row)) continue;
      const receivable = row.eventType === 'SALE' || row.eventType === 'SERVICE';
      const payable = row.eventType === 'PURCHASE' || row.eventType === 'SPEND' || row.eventType === 'VENDOR_COST';
      if (!receivable && !payable) continue;
      const open = obligationRemaining(row, events, receivable ? 'COLLECTION' : 'PAYMENT');
      if (!(open > 0)) continue;
      const due = day(row.dueAt);
      const party = row.counterpartyName || 'Unnamed';
      const amount = money(open);
      // Open undated balances belong in Open Commitments, not Needs Attention (ALL-07).
      if (!due) continue;
      if (due < today) {
        push({
          id: `open-${row.operatingEventId}`,
          title: receivable ? `${party} is overdue` : `${party} payment is overdue`,
          kind: receivable ? 'OVERDUE_RECEIVABLE' : 'OVERDUE_PAYABLE',
          severity: 'HIGH',
          amount,
          dueAt: due,
          counterpartyName: row.counterpartyName ?? null,
          sourceEventId: row.operatingEventId,
          cta: receivable ? 'collect' : 'pay',
        });
      } else if (due <= soon) {
        push({
          id: `open-${row.operatingEventId}`,
          title: receivable ? `${party} is due soon` : `${party} payment is due soon`,
          kind: receivable ? 'DUE_RECEIVABLE' : 'DUE_PAYABLE',
          severity: 'MEDIUM',
          amount,
          dueAt: due,
          counterpartyName: row.counterpartyName ?? null,
          sourceEventId: row.operatingEventId,
          cta: receivable ? 'collect' : 'pay',
        });
      }
    }
  }
  for (const position of stockPositions(events)) {
    if (position.reorderPoint == null || position.onHand > position.reorderPoint) continue;
    const unit = position.unit ? ` ${position.unit}` : '';
    push({
      id: `stock-${itemKey(position.item)}`,
      title: `${position.item} is low: ${trim(position.onHand)}${unit}`,
      kind: 'LOW_STOCK',
      severity: 'MEDIUM',
      amount: null,
      dueAt: null,
      counterpartyName: null,
      sourceEventId: null,
      cta: 'stock',
    });
  }
  const active = events.filter((row) => row.eventType === 'APPOINTMENT' && effective(row) && row.contract?.appointmentStatus);
  for (const row of active) {
    const status = row.contract?.appointmentStatus;
    const when = row.occurredAt;
    const startDay = day(when);
    if ((status === 'BOOKED' || status === 'IN_PROGRESS') && startDay && startDay < today) {
      push({
        id: `booking-${row.operatingEventId}`,
        title: `${row.title} needs a status update`,
        kind: 'BOOKING_OVERDUE',
        severity: 'HIGH',
        amount: null,
        dueAt: startDay,
        counterpartyName: row.counterpartyName ?? null,
        sourceEventId: row.operatingEventId,
        cta: 'booking',
      });
    } else if (status === 'BOOKED' && when > asOf.toISOString() && Date.parse(when) - asOf.getTime() <= 24 * 60 * 60 * 1000) {
      push({
        id: `upcoming-${row.operatingEventId}`,
        title: `${row.title} is coming up`,
        kind: 'UPCOMING',
        severity: 'LOW',
        amount: null,
        dueAt: startDay,
        counterpartyName: row.counterpartyName ?? null,
        sourceEventId: row.operatingEventId,
        cta: 'booking',
      });
      if (!String(row.contract?.staffName ?? '').trim()) {
        push({
          id: `staff-${row.operatingEventId}`,
          title: `${row.title} needs a person assigned`,
          kind: 'UNASSIGNED',
          severity: 'MEDIUM',
          amount: null,
          dueAt: startDay,
          counterpartyName: null,
          sourceEventId: row.operatingEventId,
          cta: 'booking',
        });
      }
    }
    if (status === 'COMPLETED' && !billed(row.operatingEventId, events)) {
      push({
        id: `charge-${row.operatingEventId}`,
        title: `${row.title} is completed and still needs a charge`,
        kind: 'CHARGE_PENDING',
        severity: 'HIGH',
        amount: null,
        dueAt: null,
        counterpartyName: row.counterpartyName ?? null,
        sourceEventId: row.operatingEventId,
        cta: visible ? 'charge' : null,
      });
    }
    if (status === 'NO_SHOW' && row.contract?.followUp) {
      push({
        id: `noshow-${row.operatingEventId}`,
        title: `Follow up on missed ${row.title}`,
        kind: 'NO_SHOW',
        severity: 'LOW',
        amount: null,
        dueAt: null,
        counterpartyName: row.counterpartyName ?? null,
        sourceEventId: row.operatingEventId,
        cta: 'booking',
      });
    }
    if (status === 'IN_PROGRESS' && row.contract?.endsAt && row.contract.endsAt < asOf.toISOString()) {
      push({
        id: `stuck-${row.operatingEventId}`,
        title: `${row.title} is still in progress`,
        kind: 'STUCK',
        severity: 'MEDIUM',
        amount: null,
        dueAt: null,
        counterpartyName: null,
        sourceEventId: row.operatingEventId,
        cta: 'booking',
      });
    }
  }
  const staffed = active.filter((row) => (row.contract?.staffName || row.contract?.staffMasterId) && row.contract.appointmentStatus !== 'CANCELLED' && row.contract.appointmentStatus !== 'NO_SHOW' && row.contract.appointmentStatus !== 'COMPLETED');
  for (let i = 0; i < staffed.length; i += 1) {
    for (let j = i + 1; j < staffed.length; j += 1) {
      const a = staffed[i]!;
      const b = staffed[j]!;
      if (!sameStaff(a, b)) continue;
      if (!overlaps(a, b)) continue;
      push({
        id: `conflict-${a.operatingEventId}`,
        title: `${a.contract?.staffName} has overlapping appointments`,
        kind: 'CONFLICT',
        severity: 'HIGH',
        amount: null,
        dueAt: null,
        counterpartyName: null,
        sourceEventId: a.operatingEventId,
        cta: 'booking',
      });
      break;
    }
  }
  return sortAttention(cards);
}

const SEVERITY_RANK: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

function sortAttention(cards: RetailAttention[]): RetailAttention[] {
  const kindRank = (kind: string): number => {
    if (kind.startsWith('OVERDUE')) return 0;
    if (kind.startsWith('DUE')) return 1;
    if (kind === 'CONFLICT' || kind === 'CHARGE_PENDING' || kind === 'BOOKING_OVERDUE' || kind === 'STUCK') return 2;
    if (kind === 'LOW_STOCK' || kind === 'UNASSIGNED' || kind === 'BUDGET_WARNING' || kind === 'BUDGET_OVERRUN') return 3;
    if (kind === 'APPROVAL') return 4;
    return 5;
  };
  return [...cards].sort((a, b) => {
    const sev = (SEVERITY_RANK[a.severity ?? ''] ?? 9) - (SEVERITY_RANK[b.severity ?? ''] ?? 9);
    if (sev !== 0) return sev;
    return kindRank(a.kind) - kindRank(b.kind);
  });
}

function overlaps(a: RetailEvent, b: RetailEvent): boolean {
  const startA = Date.parse(a.occurredAt);
  const startB = Date.parse(b.occurredAt);
  if (!Number.isFinite(startA) || !Number.isFinite(startB)) return false;
  // A missing endsAt is a default-length slot, never a zero-length one that can never overlap.
  const endA = appointmentEnd(a);
  const endB = appointmentEnd(b);
  return startA < endB && startB < endA;
}

function trim(value: number): string {
  return Number(value.toFixed(2)).toString();
}

export function salesCoverage(events: RetailEvent[]): string | null {
  const sales = events.filter((row) => (row.eventType === 'SALE' || row.eventType === 'SERVICE') && effective(row));
  if (sales.length === 0) return null;
  const itemized = sales.filter((row) => row.contract?.entryMode === 'ITEMIZED').length;
  if (itemized === 0) return 'Product mix not recorded';
  if (itemized === sales.length) return null;
  return `Product mix covers ${itemized} of ${sales.length} posted sales`;
}

export function postedSalesSummary(events: RetailEvent[], visible: boolean, currency: string): string {
  const rows = events.filter((row) => row.approvalStatus !== 'REJECTED');
  const sales = rows.filter((row) => (row.eventType === 'SALE' || row.eventType === 'SERVICE') && effective(row));
  const openOrders = rows.filter((row) => row.eventType === 'ORDER' && row.contract?.orderStatus !== 'CANCELLED' && row.contract?.orderStatus !== 'COMPLETED');
  const total = sales.reduce((sum, row) => sum + num(row.amount), 0);
  const moneyText = visible ? ` · ${money(total)} ${currency}` : '';
  return `Posted sales ${sales.length}${moneyText} · Open orders ${openOrders.length}`;
}

export function appointmentSummary(events: RetailEvent[]): string | null {
  const rows = events.filter((row) => row.eventType === 'APPOINTMENT' && row.approvalStatus !== 'REJECTED' && row.contract?.appointmentStatus);
  if (rows.length === 0) return null;
  const count = (status: string) => rows.filter((row) => row.contract?.appointmentStatus === status).length;
  return `Booked ${count('BOOKED')} · In progress ${count('IN_PROGRESS')} · Completed ${count('COMPLETED')} · Cancelled ${count('CANCELLED')} · No-show ${count('NO_SHOW')}`;
}

export function outcomeCoverage(events: RetailEvent[], asOf: Date): string | null {
  const today = asOf.toISOString().slice(0, 10);
  // Eligible = scheduled time has passed; reschedule keeps one identity (current occurredAt).
  const rows = events.filter(
    (row) =>
      row.eventType === 'APPOINTMENT' &&
      effective(row) &&
      row.contract?.appointmentStatus &&
      day(row.occurredAt) &&
      day(row.occurredAt)! <= today
  );
  if (rows.length === 0) return null;
  const known = rows.filter((row) => ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(row.contract?.appointmentStatus ?? ''));
  const unresolved = rows.length - known.length;
  if (known.length === 0 || known.length < Math.ceil(rows.length * 0.5)) {
    return unresolved > 0
      ? `Insufficient recorded outcomes · ${known.length} of ${rows.length} known`
      : 'Insufficient recorded outcomes';
  }
  const completed = known.filter((row) => row.contract?.appointmentStatus === 'COMPLETED').length;
  const missed = known.filter((row) => row.contract?.appointmentStatus === 'NO_SHOW').length;
  const coverage =
    unresolved > 0
      ? ` · Coverage ${known.length} of ${rows.length}`
      : '';
  return `Completion ${completed} of ${known.length} · No-show ${missed} of ${known.length}${coverage}`;
}

/** Service Flow counts for Consumer Services Life (Booked → … → Finalized). */
export function serviceFlowSummary(events: RetailEvent[]): string {
  const appts = events.filter((row) => row.eventType === 'APPOINTMENT' && effective(row) && row.contract?.appointmentStatus);
  const count = (status: string) => appts.filter((row) => row.contract?.appointmentStatus === status).length;
  const completed = appts.filter((row) => row.contract?.appointmentStatus === 'COMPLETED');
  const chargePending = completed.filter(
    (row) =>
      !events.some(
        (child) =>
          child.parentEventId === row.operatingEventId &&
          (child.eventType === 'SERVICE' || child.eventType === 'SALE') &&
          effective(child)
      )
  ).length;
  const finalized = events.filter(
    (row) => (row.eventType === 'SERVICE' || row.eventType === 'SALE') && effective(row) && row.parentEventId
  ).length;
  return `Booked ${count('BOOKED')} · In progress ${count('IN_PROGRESS')} · Completed ${count('COMPLETED')} · Charge pending ${chargePending} · Finalized ${finalized}`;
}

export function customersNetworkDetail(events: RetailEvent[], channels: string[]): string {
  const named = new Set<string>();
  let walkIns = 0;
  for (const row of events) {
    if (!effective(row)) continue;
    if (!(row.eventType === 'SALE' || row.eventType === 'SERVICE' || row.eventType === 'APPOINTMENT' || row.eventType === 'COLLECTION')) {
      continue;
    }
    if (namedParty(row.counterpartyName)) named.add(String(row.counterpartyName).trim());
    else if (row.counterpartyName || row.eventType === 'SALE' || row.eventType === 'SERVICE') walkIns += 1;
  }
  const channelText = channels.length > 0 ? ` · Channels ${channels.join(', ')}` : '';
  return `Named customers ${named.size} · Walk-ins ${walkIns}${channelText}`;
}

export function moneyMovingDetail(events: RetailEvent[], visible: boolean, currency: string, asOf: Date): string | null {
  if (!visible) return null;
  const today = asOf.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  let todayIn = 0;
  let monthIn = 0;
  let todayOut = 0;
  let monthOut = 0;
  for (const row of events) {
    if (!effective(row)) continue;
    const stamp = day(row.occurredAt);
    const inflow =
      row.eventType === 'COLLECTION' && row.paymentStatus === 'COLLECTED'
        ? num(row.amount)
        : (row.eventType === 'SALE' || row.eventType === 'SERVICE') && row.paymentStatus === 'COLLECTED' && !events.some((child) => child.parentEventId === row.operatingEventId && child.eventType === 'COLLECTION' && effective(child))
          ? num(row.amount)
          : 0;
    const outflow =
      row.eventType === 'PAYMENT' && row.paymentStatus === 'PAID'
        ? num(row.amount)
        : (row.eventType === 'PURCHASE' || row.eventType === 'SPEND') && row.paymentStatus === 'PAID' && !events.some((child) => child.parentEventId === row.operatingEventId && child.eventType === 'PAYMENT' && effective(child))
          ? num(row.amount)
          : 0;
    if (stamp === today) {
      todayIn += inflow;
      todayOut += outflow;
    }
    if (stamp.slice(0, 7) === month) {
      monthIn += inflow;
      monthOut += outflow;
    }
  }
  return `Today received ${money(todayIn)} ${currency} · Month received ${money(monthIn)} ${currency} · Today paid ${money(todayOut)} ${currency} · Month paid ${money(monthOut)} ${currency}`;
}

export function budgetAttention(spent: number, budget: number, configured: boolean, visible: boolean): RetailAttention[] {
  if (!visible || !configured || !(budget > 0)) return [];
  if (spent > budget) {
    return [{
      id: 'budget-over',
      title: 'Budget is over the current plan',
      kind: 'BUDGET_OVERRUN',
      severity: 'HIGH',
      amount: money(spent - budget),
      dueAt: null,
      counterpartyName: null,
      sourceEventId: null,
      cta: 'budget',
    }];
  }
  if (spent / budget >= 0.8) {
    return [{
      id: 'budget-threshold',
      title: 'Budget is above 80% of the current plan',
      kind: 'BUDGET_WARNING',
      severity: 'MEDIUM',
      amount: money(budget - spent),
      dueAt: null,
      counterpartyName: null,
      sourceEventId: null,
      cta: 'budget',
    }];
  }
  return [];
}

/** HOLD parks a POS draft as SALE{holdStatus:HELD}; TRANSFER posts STOCK{stockAction:TRANSFER}. REPRINT is a read. */
export const RETAIL_UTILITIES: Record<string, { eventType: string }> = {
  HOLD: { eventType: 'SALE' },
  TRANSFER: { eventType: 'STOCK' },
};

/**
 * Consumer Services utilities (CONSUMER_SERVICE only).
 * HOLD → APPOINTMENT{holdStatus:HELD} reserved-slot draft (not BOOKED, not revenue).
 * TRANSFER → UPDATE{updateType:STAFF_ROOM} reassigns staff/room on one open booking.
 * REPRINT is a GET of a posted SERVICE invoice, same number, never a new charge.
 */
export const CONSUMER_UTILITIES: Record<string, { eventType: string }> = {
  HOLD: { eventType: 'APPOINTMENT' },
  TRANSFER: { eventType: 'UPDATE' },
};

/** Restaurant utilities (RESTAURANT_FOOD only). KOT Reprint is a GET, not a write. */
export const RESTAURANT_UTILITIES: Record<string, { eventType: string }> = {
  KOT_SEND: { eventType: 'ORDER' },
  KOT_FIRE: { eventType: 'UPDATE' },
};

export type RetailFieldKey =
  | 'holdStatus'
  | 'transferFromName'
  | 'transferToName'
  | 'quantity'
  | 'channelName'
  | 'counterpartyName'
  | 'entryMode'
  | 'paymentState'
  | 'title'
  | 'tableName'
  | 'covers'
  | 'kotId'
  | 'heldLines'
  | 'platformOrderId'
  | 'serviceCharge'
  | 'staffName'
  | 'staffMasterId'
  | 'roomName'
  | 'roomMasterId'
  | 'appointmentAction'
  | 'tipAmount'
  | 'billDiscountAmount'
  | 'splitPayments'
  | 'packageRedemption'
  | 'packageGrant'
  | 'customerCreditApplied'
  | 'refundDisposition'
  | 'depositDisposition'
  | 'lines';

const RETAIL_FIELD_FOR_MESSAGE: Array<[RegExp, RetailFieldKey]> = [
  [/park a draft cart/i, 'holdStatus'],
  [/only a parked bill can be voided/i, 'holdStatus'],
  [/choose a from location/i, 'transferFromName'],
  [/choose a to location/i, 'transferToName'],
  [/from and to locations must be different/i, 'transferToName'],
  [/quantity is required/i, 'quantity'],
  [/sales channel is required/i, 'channelName'],
  [/named customer is required/i, 'counterpartyName'],
  [/quick amount or itemized/i, 'entryMode'],
  [/received, part paid, or pay later/i, 'paymentState'],
  [/service charge cannot be negative/i, 'serviceCharge'],
  [/choose the kitchen ticket/i, 'kotId'],
  [/no held lines to fire/i, 'heldLines'],
  [/each kot line needs a name/i, 'heldLines'],
  [/named client is required/i, 'counterpartyName'],
  [/choose a staff member or a room/i, 'staffName'],
  [/this staff member already has an overlapping appointment/i, 'staffName'],
  [/this room is already booked/i, 'roomName'],
  [/confirm or release this held slot/i, 'appointmentAction'],
  [/confirm this held slot before reassigning/i, 'holdStatus'],
  [/a held slot cannot take a deposit/i, 'holdStatus'],
  [/only a held slot can be confirmed or released/i, 'appointmentAction'],
  [/choose the booking to reassign/i, 'staffName'],
  [/only an open booking can be reassigned/i, 'staffName'],
  [/tip cannot be negative/i, 'tipAmount'],
  [/bill discount/i, 'billDiscountAmount'],
  [/split payment/i, 'splitPayments'],
  [/package (validity|needs)|sell a package|to sell a package/i, 'packageGrant'],
  [/package|session/i, 'packageRedemption'],
  [/refund, credit, or forfeit|fee must be/i, 'depositDisposition'],
  [/cash refund or customer credit/i, 'refundDisposition'],
  [/customer credit/i, 'customerCreditApplied'],
  [/refund/i, 'refundDisposition'],
  [/retail add-on/i, 'lines'],
];

export function retailFieldErrors(
  message: string | null | undefined
): Partial<Record<RetailFieldKey, string>> | null {
  const text = String(message ?? '').trim();
  if (!text) return null;
  if (/this staff member already has an overlapping appointment/i.test(text)) {
    return { staffName: text, staffMasterId: text };
  }
  if (/this room is already booked/i.test(text)) {
    return { roomName: text, roomMasterId: text };
  }
  const hit = RETAIL_FIELD_FOR_MESSAGE.find(([pattern]) => pattern.test(text));
  return hit ? { [hit[1]]: text } : null;
}

/** Retail reprint: only a posted (not parked) SALE receipt, kind INVOICE. */
export function retailDocumentKindCheck(
  eventType: string,
  kind: string,
  contract?: OperatingContract | null
): { ok: true } | { ok: false; message: string } {
  if (kind !== 'INVOICE') return { ok: false, message: 'Only a posted sale receipt can be reprinted.' };
  if (String(eventType ?? '').toUpperCase() !== 'SALE') {
    return { ok: false, message: 'Only a posted sale receipt can be reprinted.' };
  }
  if (isParkedRetailSale({ eventType: 'SALE', contract: contract ?? null })) {
    return { ok: false, message: 'A parked bill has no receipt until it is charged.' };
  }
  return { ok: true };
}

/** Consumer reprint: only a posted (not held) SERVICE invoice, kind INVOICE. Same number, never a new charge. */
export function consumerDocumentKindCheck(
  eventType: string,
  kind: string,
  contract?: OperatingContract | null
): { ok: true } | { ok: false; message: string } {
  if (kind !== 'INVOICE') return { ok: false, message: 'Only a posted service invoice can be reprinted.' };
  if (String(eventType ?? '').toUpperCase() !== 'SERVICE') {
    return { ok: false, message: 'Only a posted service invoice can be reprinted.' };
  }
  if (isParkedRetailSale({ eventType: 'SERVICE', contract: contract ?? null })) {
    return { ok: false, message: 'A held or parked charge has no invoice until it is finalized.' };
  }
  return { ok: true };
}

/** Restaurant reprint: only an existing kitchen ticket, kind KOT, same kotId. Never a new order. */
export function restaurantDocumentKindCheck(
  eventType: string,
  kind: string,
  contract?: OperatingContract | null
): { ok: true } | { ok: false; message: string } {
  if (kind !== 'KOT') return { ok: false, message: 'Only a kitchen ticket can be reprinted.' };
  const type = String(eventType ?? '').toUpperCase();
  if (type !== 'ORDER' && type !== 'UPDATE') {
    return { ok: false, message: 'Only a kitchen ticket can be reprinted.' };
  }
  if (!String(contract?.kotId ?? '').trim()) {
    return { ok: false, message: 'Only a kitchen ticket can be reprinted.' };
  }
  return { ok: true };
}

/** Structured KOT reprint payload — same kotId, never a new order or a posting. */
export function kotReprintFields(
  event: { contract?: OperatingContract | null },
  heldLines?: KotHeldLine[] | null
): {
  documentNumber: string;
  kot: {
    kotId: string;
    tableName: string | null;
    covers: string | null;
    platformOrderId: string | null;
    packaging: string | null;
    kotAction: 'SEND' | 'FIRE' | 'REPRINT' | null;
    heldLines: KotHeldLine[];
  };
} {
  const kotId = String(event.contract?.kotId ?? '').trim();
  return {
    documentNumber: kotId,
    kot: {
      kotId,
      tableName: event.contract?.tableName ?? event.contract?.tableNumber ?? null,
      covers: event.contract?.covers ?? null,
      platformOrderId: event.contract?.platformOrderId ?? null,
      packaging: event.contract?.packaging ?? null,
      kotAction: event.contract?.kotAction ?? null,
      heldLines: heldLines ?? event.contract?.heldLines ?? [],
    },
  };
}
