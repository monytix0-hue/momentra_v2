import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { insertAudit, insertDomainEventAndOutbox } from '../../platform/events/outbox';
import { assertCompanyMomentAccess } from './membership';
import {
  canApprove,
  canSubmit,
  familyForSubtype,
  isLegacyBusinessFamily,
  isOperatingFamily,
  isOperatingSubtype,
  needsMakerChecker,
  normalizeOperatingPreferences,
  projectOperatingMoment,
  quickAddDef,
  resolveRole,
  validateOperatingAllocation,
  type OperatingEventRow,
  type OperatingPreferences,
  type OperatingProjection,
  type OperatingRole,
} from './operating-catalog';
import {
  isParkedRetailSale,
  isRetailSubtype,
  parseOperatingContract,
  retailDocumentKindCheck,
  restaurantDocumentKindCheck,
  consumerDocumentKindCheck,
  kotReprintFields,
  currentHeldLines,
  retailFieldErrors,
  RETAIL_UTILITIES,
  RESTAURANT_UTILITIES,
  CONSUMER_UTILITIES,
  validateRetailWrite,
  isHeldAppointmentSlot,
  isLiveRetailRow,
  appliedAdvance,
  consumerVoidDependents,
  consumerVoidBlockMessage,
  type OperatingContract,
} from './operating-retail-contract';
import {
  isTradingSubtype,
  stockReasonNeedsApproval,
  tradingFieldErrors,
  validateTradingWrite,
  type TradingMasterRef,
} from './operating-trading-contract';
import { PAYMENT_METHODS, STOCK_REASONS } from './operating-retail-contract';
import { listMastersForCompany, resolveMasterRefs } from './operating-masters';
import { uomDimension } from './operating-trading-lov';
import { type GstPostingContract } from './operating-gst';
import { gstStateCodeOf } from './operating-gst-states';
import { buildGstrSummary, type GstrSummary } from './operating-gstr';
import {
  isMarketingSubtype,
  observationDelta,
  parseMarketingFacts,
  validateMarketingWrite,
  marketingFieldErrors,
  normalizeMarketingActivityContract,
  normalizeMarketingPaymentState,
  nextMarketingInvoiceNumber,
  prepareMarketingSpend,
  priceMarketingClientInvoice,
  MARKETING_UTILITIES,
  marketingClientOnlyCheck,
  MARKETING_DECISION_ACTIONS,
  MARKETING_REVISION_KINDS,
  MARKETING_SEVERITIES,
  MARKETING_UPDATE_TYPES,
  type MarketingClientContract,
  type MarketingWrite,
} from './operating-marketing';
import {
  isManufacturingSubtype,
  validateManufacturingWrite,
  MANUFACTURING_UTILITIES,
  manufacturingFieldErrors,
  manufacturingVoidDependents,
  manufacturingVoidBlockMessage,
  clearManufacturingStockFields,
  manufacturingStockFieldsChanged,
  manufacturingReceiptCompletion,
  manufacturingQuoteValidityDays,
  manufacturingConfirmExpiredQuoteError,
  manufacturingOrderCancelBlockers,
  manufacturingJobStatus,
  manufacturingJobTransitionError,
  ORDER_CANCEL_BLOCK_MESSAGE,
  isLiveManufacturingRow,
} from './operating-manufacturing';
import { manufacturingChallan } from './operating-manufacturing-p1';
import {
  applyConsumerBookingDefaults,
  consumerCancelDependents,
  consumerInvoiceExtras,
  type ConsumerInvoiceExtras,
  type ConsumerMasterLike,
} from './operating-consumer-service-p1';
import { syncFinancialEffectsFromOperatingEvent } from './finance-bridge';
import {
  reverseInventoryForSource,
  syncInventoryFromOperatingEvent,
  syncManufacturingInventory,
} from './inventory-bridge';
import {
  appendCorrectionForOperatingEvent,
  eventHasLedgerEffects,
  financialFieldsChanged,
} from './ledger-corrections';

const amountSchema = z.string().regex(/^\d+(\.\d{1,4})?$/);

export const recordOperatingEventSchema = z
  .object({
    eventType: z.string().min(1).max(40),
    title: z.string().min(1).max(240),
    note: z.string().max(2000).optional(),
    amount: amountSchema.optional(),
    counterpartyName: z.string().max(200).optional(),
    channelName: z.string().max(120).optional(),
    paymentStatus: z.enum(['NONE', 'PENDING', 'READY', 'PAID', 'COLLECTED']).optional(),
    occurredAt: z.string().datetime({ offset: true }).nullish(),
    parentEventId: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? null : v),
      z.string().uuid().nullish()
    ),
    quantity: amountSchema.nullish(),
    unit: z.string().max(24).nullish(),
    dueAt: z.string().max(40).nullish(),
    lines: z
      .array(
        z.object({
          itemName: z.string().min(1).max(160),
          quantity: amountSchema.nullish(),
          unit: z.string().max(24).nullish(),
          unitPrice: amountSchema.nullish(),
          tracked: z.boolean().nullish(),
          masterId: z.string().max(80).nullish(),
          baseQuantity: amountSchema.nullish(),
          discount: amountSchema.nullish(),
          taxMode: z.enum(['INCLUSIVE', 'EXCLUSIVE']).nullish(),
          gstRate: amountSchema.nullish(),
          /** Manufacturing P1: production batch / lot carried on a sale or delivery line. */
          batchNumber: z.string().max(80).nullish(),
          batchMasterId: z.string().max(80).nullish(),
          /** Consumer P1: `RETAIL` add-on line + the item master it sells (stock issues post-approval). */
          lineKind: z.enum(['SERVICE', 'RETAIL']).nullish(),
          itemMasterId: z.string().max(80).nullish(),
        })
      )
      .max(12)
      .nullish(),
    master: z
      .object({
        /** Link to an existing company master instead of re-declaring it. */
        masterId: z.string().uuid().nullish(),
        kind: z.string().min(1).max(40),
        name: z.string().min(1).max(160),
        unit: z.string().max(24).nullish(),
        dimension: z.enum(['count', 'mass', 'volume', 'length', 'area']).nullish(),
        conversionToBase: amountSchema.nullish(),
        tracked: z.boolean().nullish(),
        barcode: z.string().max(80).nullish(),
        gstApplicable: z.enum(['YES', 'NO', 'NOT_SURE']).nullish(),
        gstClassification: z.enum(['TAXABLE', 'EXEMPT', 'NIL', 'NON_GST']).nullish(),
        gstRate: amountSchema.nullish(),
        priceIncludesGst: z.enum(['YES', 'NO']).nullish(),
        salePriceIncludesGst: z.enum(['YES', 'NO']).nullish(),
        purchasePriceIncludesGst: z.enum(['YES', 'NO']).nullish(),
        gstEffectiveFrom: z.string().max(10).nullish(),
        hsn: z.string().max(16).nullish(),
        sellPrice: amountSchema.nullish(),
        purchasePrice: amountSchema.nullish(),
        mrp: amountSchema.nullish(),
        gstRegistration: z.enum(['REGISTERED', 'COMPOSITION', 'UNREGISTERED', 'NOT_SURE']).nullish(),
        businessState: z.string().max(80).nullish(),
        billingState: z.string().max(80).nullish(),
        deliveryState: z.string().max(80).nullish(),
        gstin: z.string().max(20).nullish(),
      })
      .nullish(),
    metric: z.enum(['LEADS', 'CONVERSIONS']).optional(),
    reportingMode: z.enum(['INCREMENTAL', 'CUMULATIVE']).optional(),
    metricCode: z.string().max(40).optional(),
    budgetCategory: z.string().max(80).optional(),
    /** UNPAID is the Client sheet's chip label; it is stored as PAY_LATER. */
    paymentState: z.enum(['PAID', 'PART_PAID', 'PAY_LATER', 'UNPAID']).optional(),
    activityStatus: z.enum(['OPEN', 'DONE', 'IN_PROGRESS', 'BLOCKED', 'POSTPONED', 'COMPLETED', 'CANCELLED']).optional(),
    attributedSales: amountSchema.optional(),
    revisionKind: z.enum(MARKETING_REVISION_KINDS).optional(),
    effectiveAt: z.string().max(40).optional(),
    costBasis: z.enum(['AGENCY', 'REIMBURSABLE']).optional(),
    overlapDeduped: z.boolean().optional(),
    resultSource: z.string().max(160).optional(),
    periodStart: z.string().max(40).optional(),
    periodEnd: z.string().max(40).optional(),
    supersedesEventId: z.string().max(80).optional(),
    creativeVersion: z.string().max(40).optional(),
    effectiveFrom: z.string().max(40).optional(),
    evidenceUrl: z.string().max(500).optional(),
    plannedStart: z.string().max(40).optional(),
    blockedById: z.string().max(80).optional(),
    bookingReference: z.string().max(80).optional(),
    deliverableType: z.string().max(80).optional(),
    repeatRule: z.string().max(80).optional(),
    idempotencyKey: z.string().max(80).optional(),
    /** Optimistic concurrency on PATCH: the event `version` the client edited; stale → 409. */
    expectedVersion: z.number().int().nonnegative().optional(),
    rejectedQuantity: amountSchema.optional(),
    contract: z
      .object({
        entryMode: z.enum(['QUICK', 'ITEMIZED']).nullish(),
        paymentState: z.enum(['RECEIVED', 'PART_PAID', 'PAY_LATER', 'PAID']).nullish(),
        receiptState: z.enum(['RECEIVED', 'PART_RECEIVED', 'AWAITING']).nullish(),
        receivedAmount: amountSchema.nullish(),
        quantityReceived: amountSchema.nullish(),
        stockAction: z.enum(['SET', 'ADD', 'REDUCE', 'TRANSFER']).nullish(),
        stockReason: z.enum(STOCK_REASONS).nullish(),
        /** DST-PICKER Payment method (`43:16820`). UPI / cheque need a reference. */
        paymentMethod: z.enum(PAYMENT_METHODS).nullish(),
        paymentReference: z.string().max(80).nullish(),
        /** DST-QA-05 Detailed expense (`5:12276`). */
        expenseSubcategory: z.string().max(80).nullish(),
        purpose: z.string().max(200).nullish(),
        /** DST-QA-08 Budget / Target revision period (`5:6839`). */
        budgetPeriodKind: z.enum(['MONTH', 'QUARTER']).nullish(),
        /** HOLD (TRD-QA-HOLD): frozen order or dispatch, released explicitly. */
        holdStatus: z.enum(['NONE', 'HELD', 'RELEASED']).nullish(),
        holdReason: z.string().max(200).nullish(),
        /** Retail park-bill lifecycle (RTL-QA-HOLD). */
        parkedBillStatus: z.enum(['PARKED', 'CHARGED', 'VOIDED']).nullish(),
        billNumber: z.string().max(80).nullish(),
        receiptNumber: z.string().max(80).nullish(),
        /** TRANSFER (TRD-QA-TRANSFER): quantity moves between two locations. */
        transferFromMasterId: z.string().max(80).nullish(),
        transferToMasterId: z.string().max(80).nullish(),
        transferFromName: z.string().max(160).nullish(),
        transferToName: z.string().max(160).nullish(),
        expenseCategory: z.string().max(80).nullish(),
        appointmentStatus: z.enum(['BOOKED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).nullish(),
        appointmentAction: z.enum(['RESCHEDULE', 'CANCEL', 'NO_SHOW', 'START', 'COMPLETE', 'CONFIRM', 'RELEASE']).nullish(),
        orderStatus: z
          .enum([
            'PLACED',
            'PREPARING',
            'READY',
            'CONFIRMED',
            'COMPLETED',
            'CANCELLED',
            'ACCEPTED',
            'FULFILLED',
            'SERVED',
            'CANCELED',
          ])
          .nullish(),
        orderSide: z.enum(['SALES', 'PURCHASE']).nullish(),
        goodsStatus: z.enum(['DELIVERED', 'PARTIAL', 'LATER']).nullish(),
        clientKey: z.string().max(80).nullish(),
        allocations: z.array(z.object({ sourceId: z.string().min(1).max(80), amount: amountSchema })).max(12).nullish(),
        reorderPoint: amountSchema.nullish(),
        priorTimes: z.array(z.string().max(40)).max(20).nullish(),
        startedAt: z.string().max(40).nullish(),
        completedAt: z.string().max(40).nullish(),
        endsAt: z.string().max(40).nullish(),
        declaredQuantity: amountSchema.nullish(),
        staffName: z.string().max(120).nullish(),
        staffMasterId: z.string().max(80).nullish(),
        roomName: z.string().max(160).nullish(),
        roomMasterId: z.string().max(80).nullish(),
        locationName: z.string().max(160).nullish(),
        followUp: z.boolean().nullish(),
        estimatedAmount: amountSchema.nullish(),
        ownership: z.enum(['OWNED', 'CONSIGNMENT']).nullish(),
        shipmentStatus: z.enum(['PLACED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']).nullish(),
        promisedAt: z.string().max(40).nullish(),
        taxMode: z.enum(['INCLUSIVE', 'EXCLUSIVE', 'NOT_CONFIGURED']).nullish(),
        taxAmount: amountSchema.nullish(),
        gstRate: amountSchema.nullish(),
        discount: amountSchema.nullish(),
        taxJurisdiction: z.enum(['INTRA', 'INTER']).nullish(),
        placeOfSupply: z.string().max(80).nullish(),
        originalCurrency: z.string().max(8).nullish(),
        fxRate: amountSchema.nullish(),
        convertedAmount: amountSchema.nullish(),
        returnDirection: z.enum(['CUSTOMER', 'SUPPLIER']).nullish(),
        goodsOutcome: z.enum(['TO_STOCK', 'NOT_RETURNED', 'PENDING_INSPECTION']).nullish(),
        returnReason: z.string().max(80).nullish(),
        acceptedQuantity: amountSchema.nullish(),
        productionStatus: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'BLOCKED', 'CANCELLED']).nullish(),
        deliveryStatus: z.enum(['PLANNED', 'DISPATCHED', 'DELIVERED', 'ACCEPTED', 'RETURNED']).nullish(),
        quotationStatus: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']).nullish(),
        scrapQuantity: amountSchema.nullish(),
        quantityDispatched: amountSchema.nullish(),
        advanceApplied: z.boolean().nullish(),
        bomLines: z.array(z.object({ itemName: z.string().min(1).max(160), quantity: amountSchema.nullish(), unit: z.string().max(40).nullish() })).max(20).nullish(),
        /** Marketing client quick adds (v5.1 QA-01…QA-10) — persisted in payload, no migration. */
        updateType: z.enum([...MARKETING_UPDATE_TYPES, 'STAFF_ROOM', 'ISSUE']).nullish(),
        severity: z.enum(MARKETING_SEVERITIES).nullish(),
        assigneeName: z.string().max(160).nullish(),
        activityType: z.string().max(80).nullish(),
        lifecycleStage: z.string().max(40).nullish(),
        activityScope: z.enum(['CAMPAIGN', 'CHANNEL', 'CAMPAIGN_LEVEL', 'CHANNEL_SPECIFIC']).nullish(),
        channelId: z.string().max(120).nullish(),
        channelFamily: z.string().max(40).nullish(),
        platformMethod: z.string().max(40).nullish(),
        templateKey: z.string().max(80).nullish(),
        templateVersion: z.string().max(40).nullish(),
        milestone: z.string().max(160).nullish(),
        ownerName: z.string().max(160).nullish(),
        percentComplete: z.number().min(0).max(100).nullish(),
        proofRequired: z.boolean().nullish(),
        asOf: z.string().max(40).nullish(),
        attributionWindow: z.string().max(40).nullish(),
        attributionModel: z.string().max(40).nullish(),
        metricRows: z
          .array(z.object({ metricCode: z.string().min(1).max(40), value: amountSchema, unit: z.string().min(1).max(24) }).strict())
          .max(12)
          .nullish(),
        invoiceNumber: z.string().max(40).nullish(),
        invoiceDate: z.string().max(40).nullish(),
        tdsAmount: amountSchema.nullish(),
        decisionAction: z.enum(MARKETING_DECISION_ACTIONS).nullish(),
        delegateTo: z.string().max(160).nullish(),
        decideBy: z.string().max(40).nullish(),
        channelMoves: z
          .array(z.object({ channelName: z.string().min(1).max(120), amount: z.string().regex(/^-?\d+(\.\d{1,4})?$/) }).strict())
          .max(12)
          .nullish(),
        /** Restaurant POS / KOT (JSON only, no migration). tableNumber aliases tableName. */
        tableName: z.string().max(80).nullish(),
        tableNumber: z.string().max(80).nullish(),
        covers: amountSchema.nullish(),
        kotId: z.string().max(80).nullish(),
        kotAction: z.enum(['SEND', 'FIRE', 'REPRINT']).nullish(),
        heldLines: z
          .array(
            z
              .object({
                itemName: z.string().min(1).max(160),
                quantity: amountSchema.nullish(),
                unit: z.string().max(40).nullish(),
                note: z.string().max(200).nullish(),
                station: z.string().max(80).nullish(),
                held: z.boolean().nullish(),
              })
              .strict()
          )
          .max(40)
          .nullish(),
        platformOrderId: z.string().max(80).nullish(),
        packaging: z.string().max(80).nullish(),
        serviceCharge: amountSchema.nullish(),
        /** Split tender instruments; amounts must sum to receivedAmount. */
        payments: z.array(z.object({ method: z.string().max(40), amount: amountSchema })).max(12).nullish(),
        /** Explicit operator-entered cess ₹ — never from HSN tables. */
        cessAmount: amountSchema.nullish(),
        /** Explicit operator-entered cess % of taxable. */
        cessRate: amountSchema.nullish(),
        /** Manufacturing scrap / rework / job work action on a line. */
        stockDisposition: z.enum(['SCRAP', 'REWORK', 'JOB_WORK', 'RESERVE', 'RELEASE']).nullish(),
        /** Production consumption lines for made-to-order jobs. */
        consumptionLines: z
          .array(
            z.object({
              itemName: z.string().min(1).max(160),
              quantity: amountSchema.nullish(),
              unit: z.string().max(40).nullish(),
              /** P1: material master consumed (stock keys by it) and an explicit cost override. */
              masterId: z.string().max(80).nullish(),
              unitCost: amountSchema.nullish(),
            })
          )
          .max(50)
          .nullish(),
        /** Manufacturing P1 quote lifecycle: explicit expiry day and the prior quote this order replaces. */
        quoteValidUntil: z.string().max(40).nullish(),
        supersedesQuotationId: z.string().uuid().nullish(),
        /** Manufacturing P1 master-keyed stock / warehouse / batch tags. */
        productMasterId: z.string().max(80).nullish(),
        locationMasterId: z.string().max(80).nullish(),
        batchNumber: z.string().max(80).nullish(),
        batchMasterId: z.string().max(80).nullish(),
        /** Consumer Services P1 (JSON only, no migration). Server-owned splits / issues are never input. */
        serviceMasterId: z.string().max(80).nullish(),
        holdExpiresAt: z.string().max(40).nullish(),
        tipAmount: amountSchema.nullish(),
        billDiscountAmount: amountSchema.nullish(),
        splitPayments: z.array(z.object({ method: z.enum(PAYMENT_METHODS), amount: amountSchema }).strict()).max(6).nullish(),
        packageGrant: z
          .object({
            packageMasterId: z.string().max(80).nullish(),
            totalSessions: z.number().int().min(1).max(500).nullish(),
            validUntil: z.string().max(40).nullish(),
          })
          .strict()
          .nullish(),
        packageRedemption: z
          .object({ grantEventId: z.string().uuid(), sessionNumber: z.number().int().min(1).max(500).nullish() })
          .strict()
          .nullish(),
        customerCreditApplied: amountSchema.nullish(),
        cancellationFee: amountSchema.nullish(),
        noShowFee: amountSchema.nullish(),
        depositDisposition: z.enum(['FORFEIT', 'REFUND', 'CREDIT']).nullish(),
        refundDisposition: z.enum(['CASH_REFUND', 'CUSTOMER_CREDIT']).nullish(),
        sacCode: z.string().max(8).nullish(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const decideOperatingEventSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED']),
    reason: z.string().max(500).optional(),
  })
  .strict();

export type RecordOperatingEventInput = z.infer<typeof recordOperatingEventSchema>;
export type DecideOperatingEventInput = z.infer<typeof decideOperatingEventSchema>;

interface SetupRow {
  family_code: string;
  title: string;
  preferences: OperatingPreferences;
  company_id: string;
}

async function loadSetup(client: PoolClient, momentId: string): Promise<SetupRow | null> {
  const row = await client.query<SetupRow>(
    `SELECT family_code, title, preferences, company_id
     FROM business.business_system_setup
     WHERE moment_id = $1 AND status = 'ACTIVE'
     ORDER BY updated_at DESC
     LIMIT 1`,
    [momentId]
  );
  return row.rows[0] ?? null;
}

export type OperatingProjectionQuery = {
  period?: 'this_month' | 'last_month' | 'custom';
  from?: string;
  to?: string;
  status?: 'all' | 'open' | 'done' | 'overdue' | 'settled';
};

/**
 * Query-string → projection query. Accepts the chip spellings the sheets send
 * (`THIS_MONTH` / `this_month`, `OPEN` / `open`); unknown values are dropped.
 */
export function parseOperatingProjectionQuery(raw: Record<string, unknown>): OperatingProjectionQuery {
  const lower = (value: unknown): string => (typeof value === 'string' ? value.trim().toLowerCase() : '');
  const periodRaw = lower(raw.period);
  const statusRaw = lower(raw.status);
  const period =
    periodRaw === 'this_month' || periodRaw === 'last_month' || periodRaw === 'custom' ? periodRaw : undefined;
  const status =
    statusRaw === 'all' || statusRaw === 'open' || statusRaw === 'done' || statusRaw === 'overdue' || statusRaw === 'settled'
      ? statusRaw
      : undefined;
  return {
    period,
    status,
    from: typeof raw.from === 'string' ? raw.from : undefined,
    to: typeof raw.to === 'string' ? raw.to : undefined,
  };
}

export function resolveOperatingRange(query?: OperatingProjectionQuery, now: Date = new Date()): { from?: Date; to?: Date } {
  // No period → unscoped window (historic default). Only chip-driven fetches narrow the range.
  if (!query?.period) return {};
  if (query.period === 'this_month') {
    return { from: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), to: now };
  }
  if (query.period === 'last_month') {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
    return { from, to };
  }
  const from = query.from ? new Date(query.from) : undefined;
  const to = query.to ? new Date(query.to) : undefined;
  return {
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
  };
}

export function matchesOperatingStatus(
  row: {
    payment_status: string;
    approval_status: string;
    payload: Record<string, unknown> | null;
  },
  status?: OperatingProjectionQuery['status'],
  now: Date = new Date()
): boolean {
  if (!status || status === 'all') return true;
  const payment = (row.payment_status ?? '').toUpperCase();
  const approval = (row.approval_status ?? '').toUpperCase();
  const dueAt = typeof row.payload?.dueAt === 'string' ? row.payload.dueAt : null;
  const overdue = dueAt != null && !Number.isNaN(Date.parse(dueAt)) && Date.parse(dueAt) < now.getTime();
  switch (status) {
    case 'settled':
      return payment === 'PAID' || payment === 'COLLECTED' || approval === 'APPROVED';
    case 'done':
      return approval === 'APPROVED' || payment === 'PAID' || payment === 'COLLECTED';
    case 'overdue':
      return overdue || payment === 'OVERDUE';
    case 'open':
      return !(payment === 'PAID' || payment === 'COLLECTED') && approval !== 'REJECTED';
    default:
      return true;
  }
}

async function loadEvents(
  client: PoolClient,
  momentId: string,
  query?: OperatingProjectionQuery,
  options?: { unbounded?: boolean }
): Promise<OperatingEventRow[]> {
  const range = resolveOperatingRange(query);
  const values: unknown[] = [momentId];
  const clauses = ['moment_id = $1'];
  if (range.from) {
    values.push(range.from.toISOString());
    clauses.push(`occurred_at >= $${values.length}`);
  }
  if (range.to) {
    values.push(range.to.toISOString());
    clauses.push(`occurred_at <= $${values.length}`);
  }
  const rows = await client.query<{
    operating_event_id: string;
    event_type: string;
    title: string;
    note: string | null;
    amount: string | null;
    currency_code: string | null;
    counterparty_name: string | null;
    channel_name: string | null;
    payment_relevance: string;
    payment_status: string;
    approval_status: string;
    submitted_by_user_id: string;
    decided_by_user_id: string | null;
    occurred_at: Date;
    parent_event_id: string | null;
    quantity: string | null;
    payload: Record<string, unknown> | null;
    created_at: Date | null;
    version: number | null;
  }>(
    `SELECT operating_event_id, event_type, title, note, amount::text, currency_code,
            counterparty_name, channel_name, payment_relevance, payment_status, approval_status,
            submitted_by_user_id, decided_by_user_id, occurred_at, parent_event_id, quantity::text,
            payload, created_at, version
     FROM business.operating_event
     WHERE ${clauses.join(' AND ')}
     ORDER BY occurred_at DESC, created_at DESC
     ${operatingEventsLimitClause(options)}`,
    values
  );
  return rows.rows
    .filter((r) => matchesOperatingStatus(r, query?.status))
    .map((r) => {
    const payload = r.payload ?? {};
    const metric = payload.metric === 'LEADS' || payload.metric === 'CONVERSIONS' ? payload.metric : null;
    const rejected = payload.rejectedQuantity;
    const lines = Array.isArray(payload.lines)
      ? payload.lines.flatMap((line) => {
          if (!line || typeof line !== 'object') return [];
          const rec = line as Record<string, unknown>;
          const itemName = String(rec.itemName ?? '').trim();
          if (!itemName) return [];
          return [{
            itemName,
            quantity: rec.quantity == null ? null : String(rec.quantity),
            unit: rec.unit == null ? null : String(rec.unit),
            unitPrice: rec.unitPrice == null ? null : String(rec.unitPrice),
            tracked: rec.tracked === true ? true : rec.tracked === false ? false : null,
            masterId: rec.masterId == null ? null : String(rec.masterId),
            baseQuantity: rec.baseQuantity == null ? null : String(rec.baseQuantity),
            discount: rec.discount == null ? null : String(rec.discount),
            taxMode:
              rec.taxMode === 'INCLUSIVE' || rec.taxMode === 'EXCLUSIVE'
                ? (rec.taxMode as 'INCLUSIVE' | 'EXCLUSIVE')
                : null,
            gstRate: rec.gstRate == null ? null : String(rec.gstRate),
            ...(rec.batchNumber == null || String(rec.batchNumber).trim() === '' ? {} : { batchNumber: String(rec.batchNumber).trim() }),
            ...(rec.batchMasterId == null || String(rec.batchMasterId).trim() === '' ? {} : { batchMasterId: String(rec.batchMasterId).trim() }),
            ...(rec.lineKind == null || String(rec.lineKind).trim() === '' ? {} : { lineKind: String(rec.lineKind).trim().toUpperCase() }),
            ...(rec.itemMasterId == null || String(rec.itemMasterId).trim() === '' ? {} : { itemMasterId: String(rec.itemMasterId).trim() }),
          }];
        })
      : [];
    const masterRaw = payload.master;
    const masterRec = masterRaw && typeof masterRaw === 'object' ? (masterRaw as Record<string, unknown>) : null;
    const master = masterRec
      ? {
          kind: String(masterRec.kind ?? ''),
          name: String(masterRec.name ?? ''),
          unit: masterRec.unit == null ? null : String(masterRec.unit),
          dimension: masterRec.dimension == null ? null : String(masterRec.dimension),
          conversionToBase: masterRec.conversionToBase == null ? null : String(masterRec.conversionToBase),
          tracked: masterRec.tracked === true ? true : masterRec.tracked === false ? false : null,
          barcode: masterRec.barcode == null ? null : String(masterRec.barcode),
          gstApplicable: masterRec.gstApplicable == null ? null : String(masterRec.gstApplicable),
          gstClassification: masterRec.gstClassification == null ? null : String(masterRec.gstClassification),
          gstRate: masterRec.gstRate == null ? null : String(masterRec.gstRate),
          priceIncludesGst: masterRec.priceIncludesGst == null ? null : String(masterRec.priceIncludesGst),
          salePriceIncludesGst: masterRec.salePriceIncludesGst == null ? null : String(masterRec.salePriceIncludesGst),
          purchasePriceIncludesGst:
            masterRec.purchasePriceIncludesGst == null ? null : String(masterRec.purchasePriceIncludesGst),
          gstEffectiveFrom: masterRec.gstEffectiveFrom == null ? null : String(masterRec.gstEffectiveFrom),
          hsn: masterRec.hsn == null ? null : String(masterRec.hsn),
          gstRegistration: masterRec.gstRegistration == null ? null : String(masterRec.gstRegistration),
          businessState: masterRec.businessState == null ? null : String(masterRec.businessState),
          billingState: masterRec.billingState == null ? null : String(masterRec.billingState),
          deliveryState: masterRec.deliveryState == null ? null : String(masterRec.deliveryState),
          gstin: masterRec.gstin == null ? null : String(masterRec.gstin),
          // Commercial fields so Sale/Purchase LOV can prefill unit price from EVENT masters.
          code: masterRec.code == null ? null : String(masterRec.code),
          sellPrice: masterRec.sellPrice == null ? null : String(masterRec.sellPrice),
          mrp: masterRec.mrp == null ? null : String(masterRec.mrp),
          purchasePrice: masterRec.purchasePrice == null ? null : String(masterRec.purchasePrice),
        }
      : null;
    return {
      operatingEventId: r.operating_event_id,
      eventType: r.event_type,
      title: r.title,
      note: r.note,
      amount: r.amount,
      currencyCode: r.currency_code,
      counterpartyName: r.counterparty_name,
      channelName: r.channel_name,
      paymentRelevance: r.payment_relevance,
      paymentStatus: r.payment_status,
      approvalStatus: r.approval_status,
      submittedByUserId: r.submitted_by_user_id,
      decidedByUserId: r.decided_by_user_id,
      occurredAt: r.occurred_at.toISOString(),
      parentEventId: r.parent_event_id,
      quantity: r.quantity,
      unit: payload.unit == null ? lines[0]?.unit ?? null : String(payload.unit),
      lines,
      dueAt: payload.dueAt == null ? null : String(payload.dueAt),
      master: master && master.kind && master.name ? master : null,
      contract: parseOperatingContract(payload.contract),
      metric,
      marketing: parseMarketingFacts(payload, metric),
      rejectedQuantity: rejected == null || rejected === '' ? null : String(rejected),
      idempotencyKey: payload.idempotencyKey == null ? null : String(payload.idempotencyKey),
      ledgerStatus: payload.ledgerStatus === 'SUPERSEDED' ? 'SUPERSEDED' : null,
      activityStatus: payload.activityStatus == null ? null : String(payload.activityStatus),
      createdAt: r.created_at ? r.created_at.toISOString() : null,
      version: r.version == null ? null : Number(r.version),
    };
  });
}

/**
 * Serialises Manufacturing writes on one moment until the transaction ends, so caps
 * (receipts, credits, advances, invoice vs order), holds, and stock replay see every
 * committed sibling. Transaction-scoped: released on COMMIT / ROLLBACK.
 */
export async function lockOperatingMoment(client: PoolClient, momentId: string): Promise<void> {
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`operating-moment:${momentId}`]);
}

/**
 * Moments whose writes, projections and reprints must see the whole history (never a
 * 200-row page) and serialise on the per-moment advisory lock: Manufacturing and
 * Consumer Services (deposit caps, double-bill guard, CS06 overlap, stock replay).
 */
export function needsFullOperatingHistory(subtype: string | null | undefined): boolean {
  return isManufacturingSubtype(subtype) || String(subtype ?? '').toUpperCase() === 'CONSUMER_SERVICE';
}

/** SQL tail of the event loader: paged at 200 rows unless the moment needs its full history. */
export function operatingEventsLimitClause(options?: { unbounded?: boolean }): string {
  return options?.unbounded ? '' : 'LIMIT 200';
}

/** Full (unpaged) history for Manufacturing validation and stock replay. */
async function loadManufacturingHistory(client: PoolClient, momentId: string): Promise<OperatingEventRow[]> {
  return loadEvents(client, momentId, undefined, { unbounded: true });
}

/**
 * After a Manufacturing write: post exactly the stock movements the board replays for the
 * event, and refresh the derived "fully received" marker on its purchase.
 */
async function afterManufacturingWrite(
  client: PoolClient,
  args: { companyId: string | null; momentId: string; eventId: string; reparentFrom?: string | null }
): Promise<void> {
  if (args.reparentFrom) {
    // Children of a corrected row follow the live correction (allocations stay keyed by id).
    await client.query(
      `UPDATE business.operating_event
          SET parent_event_id = $3, version = version + 1
        WHERE moment_id = $1 AND parent_event_id = $2
          AND operating_event_id <> $3 AND event_type <> 'REVERSAL'`,
      [args.momentId, args.reparentFrom, args.eventId]
    );
  }
  const history = await loadManufacturingHistory(client, args.momentId);
  if (args.companyId) {
    await syncManufacturingInventory(client, {
      companyId: args.companyId,
      momentId: args.momentId,
      eventId: args.eventId,
      history,
    });
  }
  const patch = manufacturingReceiptCompletion(args.eventId, history);
  if (patch) {
    await client.query(
      `UPDATE business.operating_event
          SET payload = jsonb_set(COALESCE(payload, '{}'::jsonb), '{contract}',
                COALESCE(payload->'contract', '{}'::jsonb) || $2::jsonb, true),
              version = version + 1
        WHERE operating_event_id = $1 AND moment_id = $3`,
      [patch.eventId, JSON.stringify(patch.contract), args.momentId]
    );
  }
}

/**
 * PATCH contract merge: only keys present on the raw body replace the stored contract, so a
 * partial edit (e.g. just `productionStatus`) never wipes lines, GST, or quantities.
 */
export function mergeOperatingContract(
  current: OperatingContract | null | undefined,
  raw: unknown
): OperatingContract | undefined {
  const parsed = parseOperatingContract(raw);
  if (!parsed) return current ?? undefined;
  if (!current) return parsed;
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const merged: Record<string, unknown> = { ...current };
  const next = parsed as Record<string, unknown>;
  for (const key of Object.keys(rec)) {
    if (rec[key] === undefined) continue;
    merged[key] = next[key];
  }
  return merged as OperatingContract;
}

/** Optimistic concurrency: refuse a PATCH built on a stale version. */
export function assertExpectedVersion(expected: number | null | undefined, actual: number | null | undefined): void {
  if (expected == null || actual == null) return;
  if (Number(expected) !== Number(actual)) {
    throw new AppError(
      ErrorCode.VERSION_CONFLICT,
      'This record changed since you opened it. Refresh and try again.',
      409,
      { expectedVersion: expected, currentVersion: actual }
    );
  }
}

function prefsOf(raw: OperatingPreferences | Record<string, unknown>): OperatingPreferences {
  return raw as OperatingPreferences;
}

function tradingGstContext(prefs: OperatingPreferences) {
  const tracking = String(prefs.gstTracking ?? '').trim().toUpperCase().replace(/\s+/g, '_');
  const registration = String(prefs.gstRegistration ?? '').trim().toUpperCase().replace(/\s+/g, '_');
  const yesNo = (value: string | undefined): boolean | null => {
    const raw = String(value ?? '').trim().toLowerCase();
    if (['yes', 'y', 'true', 'prices include gst', 'include', 'included'].includes(raw)) return true;
    if (['no', 'n', 'false', 'gst is added separately', 'added separately', 'exclude', 'excluded'].includes(raw)) {
      return false;
    }
    return null;
  };
  return {
    enabled: (tracking === 'YES' || tracking === 'Y') && (registration === 'REGULAR'),
    businessState: prefs.gstState ?? '',
    businessStateCode: prefs.gstStateCode || gstStateCodeOf(prefs.gstState),
    saleIncludesGst: yesNo(prefs.salePriceIncludesGst),
    purchaseIncludesGst: yesNo(prefs.purchasePriceIncludesGst),
    registration: prefs.gstRegistration ?? '',
  };
}

export async function viewerRole(
  client: PoolClient,
  userId: string,
  _momentId: string,
  companyId: string | null,
  prefs: OperatingPreferences,
  knownMembership?: string | null,
  knownOperatingRole?: string | null
): Promise<OperatingRole> {
  if (!companyId) {
    return resolveRole(prefs.participants ?? [], userId, 'MEMBER');
  }
  if (knownMembership) {
    return resolveRole(prefs.participants ?? [], userId, knownMembership, knownOperatingRole);
  }
  const membership = await client.query<{ membership_type: string; operating_role: string | null }>(
    `SELECT membership_type, operating_role FROM business.company_membership
     WHERE company_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
    [companyId, userId]
  );
  return resolveRole(
    prefs.participants ?? [],
    userId,
    membership.rows[0]?.membership_type ?? 'MEMBER',
    membership.rows[0]?.operating_role ?? null
  );
}

export async function getOperatingProjection(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  query?: OperatingProjectionQuery
): Promise<OperatingProjection | { retired: true; familyCode: string; title: string }> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  if (isLegacyBusinessFamily(scope.businessFamily) || !isOperatingFamily(scope.businessFamily)) {
    const title = await client.query<{ title: string }>(
      `SELECT title FROM core.moment WHERE moment_id = $1`,
      [momentId]
    );
    return {
      retired: true,
      familyCode: scope.businessFamily,
      title: title.rows[0]?.title ?? 'Business moment',
    };
  }
  const setup = await loadSetup(client, momentId);
  const prefs = setup ? prefsOf(setup.preferences) : null;
  if (!prefs?.subtype) {
    return { retired: true, familyCode: scope.businessFamily, title: 'Business moment' };
  }
  const role = await viewerRole(
    client,
    ctx.userId,
    momentId,
    scope.companyId,
    prefs,
    scope.membershipType,
    scope.operatingRole
  );
  // Manufacturing stock is a replay of the whole history: never page it at 200 rows.
  const events = await loadEvents(client, momentId, query, { unbounded: needsFullOperatingHistory(prefs.subtype) });
  // Table masters are the authority; event-derived masters remain a read fallback.
  const masterRows = scope.companyId
    ? await listMastersForCompany(client, scope.companyId).catch((err) => {
        console.warn('[operating] listMastersForCompany failed; falling back to EVENT masters', err);
        return [];
      })
    : [];
  return projectOperatingMoment({
    familyCode: scope.businessFamily,
    prefs,
    role,
    events,
    masterRows,
  });
}

/**
 * The GSTR summaries for one month.
 *
 * A read model over the posted GST snapshots — the same rows the trading GST position walks —
 * grouped the way GSTR-1 and GSTR-3B group them. Nothing is filed; `note` says so on every
 * figure. Month is `YYYY-MM` and defaults to the latest month with a recorded event.
 */
export async function getOperatingGstReturns(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  month?: string
): Promise<GstrSummary & { month: string }> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  if (isLegacyBusinessFamily(scope.businessFamily) || !isOperatingFamily(scope.businessFamily)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'GST returns are only available for operating moments.', 400);
  }
  const events = await loadEvents(client, momentId);

  // Counterparty GSTINs decide the B2B / B2C split in GSTR-1.
  const partyNames = [...new Set(events.map((row) => (row.counterpartyName ?? '').trim()).filter(Boolean))];
  const gstinByName = new Map<string, boolean>();
  if (scope.companyId && partyNames.length > 0) {
    const parties = await client
      .query<{ name: string; has_gstin: boolean }>(
        `SELECT lower(btrim(name)) AS name, (gstin IS NOT NULL AND btrim(gstin) <> '') AS has_gstin
         FROM business.operating_master
         WHERE company_id = $1
           AND kind IN ('CUSTOMER', 'BUYER', 'SUPPLIER', 'PRINCIPAL', 'DEALER', 'VENDOR', 'PARTY')`,
        [scope.companyId]
      )
      .catch(() => ({ rows: [] as Array<{ name: string; has_gstin: boolean }> }));
    for (const row of parties.rows) gstinByName.set(row.name, row.has_gstin);
  }

  const resolvedMonth = month?.trim() ||
    [...events]
      .map((row) => row.occurredAt.slice(0, 7))
      .filter(Boolean)
      .sort()
      .reverse()[0] ||
    '';

  const scoped = resolvedMonth
    ? events.filter((row) => row.occurredAt.slice(0, 7) === resolvedMonth)
    : events;

  const summary = buildGstrSummary(
    scoped.map((row) => ({
      eventType: row.eventType,
      approvalStatus: row.approvalStatus,
      paymentStatus: row.paymentStatus,
      counterpartyHasGstin: row.counterpartyName
        ? gstinByName.get(row.counterpartyName.trim().toLowerCase()) === true
        : false,
      returnDirection: row.contract?.returnDirection,
      gst: row.contract?.gst ?? null,
    })),
    resolvedMonth
  );
  return { ...summary, month: resolvedMonth };
}

/**
 * Master references carried by one write, resolved against the company's table.
 * Lines reference masters by `masterId`; a body-level `master` may also name an
 * existing master so the event links instead of re-declaring the name.
 */
async function loadTradingMasterRefs(
  client: PoolClient,
  companyId: string | null,
  body: { lines?: Array<{ masterId?: string | null }> | null; master?: { masterId?: string | null } | null }
): Promise<Map<string, TradingMasterRef>> {
  const refs = new Map<string, TradingMasterRef>();
  if (!companyId) return refs;
  const ids = [
    ...(body.lines ?? []).flatMap((line) => (line.masterId ? [line.masterId] : [])),
    ...(body.master?.masterId ? [body.master.masterId] : []),
  ];
  if (ids.length === 0) return refs;
  const found = await resolveMasterRefs(client, companyId, ids);
  for (const [id, master] of found) {
    refs.set(id, {
      id: master.id,
      kind: master.kind,
      name: master.name,
      unit: master.unit,
      dimension: master.dimension,
      conversionToBase: master.conversionToBase,
      gstApplicable: master.gstApplicable,
      gstClassification: master.gstClassification,
      gstRate: master.gstRate,
      priceIncludesGst: master.priceIncludesGst,
      salePriceIncludesGst: master.salePriceIncludesGst,
      purchasePriceIncludesGst: master.purchasePriceIncludesGst,
      sellPrice: master.sellPrice,
      purchasePrice: master.purchasePrice,
      businessState: master.businessState,
      billingState: master.billingState,
      deliveryState: master.deliveryState,
    });
  }
  return refs;
}

export async function recordOperatingEvent(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: RecordOperatingEventInput,
  idempotencyKey?: string
): Promise<{ eventId: string; approvalStatus: string; projection: OperatingProjection }> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  if (!isOperatingFamily(scope.businessFamily)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quick Add is only available on an operating moment.', 400);
  }
  const setup = await loadSetup(client, momentId);
  if (!setup) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating setup was not found.', 400);
  }
  const prefs = prefsOf(setup.preferences);
  const requestedType = body.eventType.toUpperCase();
  // AT-11: Own Business never books client invoices / collections / sales or reprints → 403 CLIENT_ONLY.
  const clientOnly = marketingClientOnlyCheck(prefs.subtype, requestedType);
  if (!clientOnly.ok) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, clientOnly.message, 403, { reason: clientOnly.reason });
  }
  // Marketing hub utilities (HOLD / TRANSFER) post as real events on Client and Own campaigns.
  const clientUtility = isMarketingSubtype(prefs.subtype) ? MARKETING_UTILITIES[requestedType] : undefined;
  if (clientUtility) {
    const contract = { ...(body.contract ?? {}) };
    if (requestedType === 'HOLD') {
      contract.holdStatus = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
      contract.updateType = 'HOLD';
    }
    body.contract = contract;
    if (clientUtility.revisionKind) body.revisionKind = clientUtility.revisionKind;
  }
  // Manufacturing utilities: HOLD → UPDATE{holdStatus}; TRANSFER → STOCK{TRANSFER}. Never touch marketing mapping.
  const manufacturingUtility = isManufacturingSubtype(prefs.subtype) ? MANUFACTURING_UTILITIES[requestedType] : undefined;
  if (manufacturingUtility) {
    const contract = { ...(body.contract ?? {}) };
    if (requestedType === 'HOLD') {
      contract.holdStatus = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
    }
    if (requestedType === 'TRANSFER') {
      contract.stockAction = 'TRANSFER';
    }
    if (requestedType === 'ISSUE') {
      contract.updateType = contract.updateType || 'ISSUE';
    }
    body.contract = contract;
  }
  // Retail utilities (RETAIL_STORE only): HOLD → SALE{holdStatus:HELD, parkedBillStatus:PARKED};
  // TRANSFER → STOCK{stockAction:TRANSFER}. Restaurant uses its own KOT utilities below.
  const retailUtility =
    prefs.subtype === 'RETAIL_STORE' ? RETAIL_UTILITIES[requestedType] : undefined;
  if (retailUtility) {
    const contract = { ...(body.contract ?? {}) };
    if (requestedType === 'HOLD') {
      if (contract.parkedBillStatus !== 'VOIDED' && contract.parkedBillStatus !== 'CHARGED') {
        contract.holdStatus = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
        if (contract.holdStatus === 'HELD') contract.parkedBillStatus = 'PARKED';
      }
    }
    if (requestedType === 'TRANSFER') {
      contract.stockAction = 'TRANSFER';
      if (!contract.stockReason) contract.stockReason = 'TRANSFER';
    }
    body.contract = contract;
  }
  // Restaurant utilities (RESTAURANT_FOOD only): KOT_SEND → ORDER, KOT_FIRE → UPDATE.
  // KOT_REPRINT is a GET, never a write. Neither send nor fire posts revenue or stock.
  const restaurantUtility =
    prefs.subtype === 'RESTAURANT_FOOD' ? RESTAURANT_UTILITIES[requestedType] : undefined;
  if (restaurantUtility) {
    const contract = { ...(body.contract ?? {}) };
    if (requestedType === 'KOT_SEND') {
      contract.kotAction = contract.kotAction ?? 'SEND';
    }
    if (requestedType === 'KOT_FIRE') {
      contract.kotAction = 'FIRE';
    }
    body.contract = contract;
  }
  // Consumer Services utilities (CONSUMER_SERVICE only): HOLD → APPOINTMENT{holdStatus:HELD};
  // TRANSFER → UPDATE{updateType:STAFF_ROOM} (never stock, never revenue). REPRINT is a GET.
  const consumerUtility =
    prefs.subtype === 'CONSUMER_SERVICE' ? CONSUMER_UTILITIES[requestedType] : undefined;
  if (consumerUtility) {
    const contract = { ...(body.contract ?? {}) };
    if (requestedType === 'HOLD') {
      if (contract.appointmentAction !== 'CONFIRM' && contract.appointmentAction !== 'RELEASE') {
        contract.holdStatus = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
      }
    }
    if (requestedType === 'TRANSFER') {
      (contract as { updateType?: string }).updateType = 'STAFF_ROOM';
    }
    body.contract = contract;
  }
  if (isMarketingSubtype(prefs.subtype) && body.paymentState) {
    body.paymentState = normalizeMarketingPaymentState(body.paymentState) ?? undefined;
  }
  const postedType = clientUtility
    ? clientUtility.eventType
    : manufacturingUtility
      ? manufacturingUtility.eventType
      : retailUtility
        ? retailUtility.eventType
        : restaurantUtility
          ? restaurantUtility.eventType
          : consumerUtility
            ? consumerUtility.eventType
            : requestedType === 'SALE' && prefs.subtype === 'CLIENT_CAMPAIGN'
              ? 'INVOICE'
              : body.eventType;
  const def = quickAddDef(postedType);
  const subtypeAdds = familyForSubtype(prefs.subtype)?.subtypes.find((s) => s.code === prefs.subtype)?.quickAdds ?? [];
  const allowed = def && (
    subtypeAdds.includes(def.code)
    || (def.code === 'ISSUE' && subtypeAdds.includes('UPDATE'))
    || (prefs.subtype === 'CLIENT_CAMPAIGN' && body.eventType.toUpperCase() === 'SALE')
  );
  if (!def || !allowed) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `This moment does not include ${body.eventType}.`, 400);
  }
  const role = await viewerRole(client, ctx.userId, momentId, scope.companyId, prefs, scope.membershipType, scope.operatingRole);
  if (!canSubmit(role, def)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Your role cannot add this.', 403);
  }
  const quantityCoversAmount =
    Boolean(body.quantity) &&
    (def.code === 'RESULT' ||
      def.code === 'PROGRESS' ||
      def.code === 'TARGET' ||
      def.code === 'ORDER' ||
      def.code === 'SHIPMENT' ||
      def.code === 'DELIVERY' ||
      def.code === 'PRODUCTION' ||
      // Manufacturing goods receipt against a purchase: quantity only, no new amount.
      (def.code === 'PURCHASE' && Boolean(body.parentEventId) && isManufacturingSubtype(prefs.subtype)));
  if (def.needsAmount && !body.amount && !quantityCoversAmount && !(body.lines?.length) && def.code !== 'UPDATE') {
    if (def.consumesBudget || def.countsTarget || def.code === 'BUDGET' || def.code === 'TARGET' || def.code === 'PAYMENT' || def.code === 'COLLECTION') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Amount is required.', 400);
    }
  }
  const checker = needsMakerChecker(role, def);
  let approvalStatus: 'PENDING' | 'NONE' = checker || def.code === 'APPROVAL' ? 'PENDING' : 'NONE';
  let paymentStatus: 'NONE' | 'PENDING' | 'READY' | 'PAID' | 'COLLECTED' = body.paymentStatus ?? 'NONE';
  if (def.paymentRelevance !== 'NONE' && paymentStatus === 'NONE') {
    paymentStatus = 'PENDING';
  }
  if (def.paymentRelevance === 'NONE') paymentStatus = 'NONE';
  const lineTotal = (body.lines ?? []).reduce(
    (total, line) => total + Number(line.quantity ?? 1) * Number(line.unitPrice ?? 0),
    0
  );
  let amount = body.amount ?? (lineTotal > 0 ? lineTotal.toFixed(4) : null);
  const manufacturingMoment = isManufacturingSubtype(prefs.subtype);
  const consumerMoment = prefs.subtype === 'CONSUMER_SERVICE';
  const fullHistory = needsFullOperatingHistory(prefs.subtype);
  if (fullHistory) await lockOperatingMoment(client, momentId);
  const existing = fullHistory ? await loadManufacturingHistory(client, momentId) : await loadEvents(client, momentId);
  const idempotency = (body.idempotencyKey ?? idempotencyKey ?? '').trim();
  if (idempotency) {
    const prior = existing.find((row) => row.idempotencyKey === idempotency || row.marketing?.idempotencyKey === idempotency);
    if (prior) {
      const projection = await getOperatingProjection(client, ctx, momentId);
      if ('retired' in projection && projection.retired) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
      }
      return { eventId: prior.operatingEventId, approvalStatus: prior.approvalStatus, projection: projection as OperatingProjection };
    }
  }
  const retailGoverned =
    isRetailSubtype(prefs.subtype) &&
    (['SALE', 'SERVICE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'STOCK', 'ORDER', 'APPOINTMENT'].includes(def.code) ||
      (prefs.subtype === 'RESTAURANT_FOOD' && def.code === 'UPDATE') ||
      (prefs.subtype === 'CONSUMER_SERVICE' && (def.code === 'UPDATE' || def.code === 'RETURN')));
  const tradingGoverned =
    isTradingSubtype(prefs.subtype) &&
    ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'STOCK', 'ORDER', 'SHIPMENT', 'DELIVERY', 'RETURN'].includes(
      def.code
    );
  const manufacturingGoverned =
    isManufacturingSubtype(prefs.subtype) &&
    ['PRODUCTION', 'PURCHASE', 'SPEND', 'SALE', 'CUSTOMER_ORDER', 'DELIVERY', 'PAYMENT', 'COLLECTION', 'STOCK', 'RETURN', 'UPDATE', 'ISSUE'].includes(def.code);
  let retailContract: OperatingContract | null = null;
  let marketingContract: MarketingClientContract | null = null;
  let settleChild: { type: 'COLLECTION' | 'PAYMENT'; amount: string } | null = null;
  let parentEventId = body.parentEventId ?? null;
  let quantity = body.quantity ?? null;
  if (retailGoverned || tradingGoverned || manufacturingGoverned) {
    const writeContract = parseOperatingContract(body.contract) ?? undefined;
    // Consumer P1: SERVICE masters drive duration / SAC / package / recipe; STAFF commission.
    const consumerMasters: ConsumerMasterLike[] =
      consumerMoment && scope.companyId && ['APPOINTMENT', 'SERVICE', 'RETURN'].includes(def.code)
        ? await listMastersForCompany(client, scope.companyId).catch(() => [])
        : [];
    if (consumerMoment && def.code === 'APPOINTMENT' && writeContract) {
      applyConsumerBookingDefaults({
        occurredAt: body.occurredAt ?? null,
        title: body.title,
        masterId: body.master?.masterId ?? null,
        contract: writeContract,
        masters: consumerMasters,
      });
    }
    if (consumerMoment && def.code === 'RETURN' && !body.counterpartyName && parentEventId) {
      body.counterpartyName = existing.find((row) => row.operatingEventId === parentEventId)?.counterpartyName ?? undefined;
    }
    const checked = retailGoverned
      ? validateRetailWrite(
          {
            eventType: def.code,
            title: body.title,
            amount,
            counterpartyName: body.counterpartyName,
            channelName: body.channelName,
            occurredAt: body.occurredAt,
            parentEventId,
            quantity: body.quantity,
            dueAt: body.dueAt,
            lines: body.lines,
            contract: writeContract,
            gst: tradingGstContext(prefs),
            subtype: prefs.subtype,
            consumerMasters,
          },
          existing
        )
      : tradingGoverned
        ? validateTradingWrite(
          {
            eventType: def.code,
            title: body.title,
            amount,
            counterpartyName: body.counterpartyName,
            channelName: body.channelName,
            occurredAt: body.occurredAt,
            parentEventId,
            quantity: body.quantity,
            dueAt: body.dueAt,
            lines: body.lines,
            contract: writeContract,
            channelTracking: (prefs.channels?.length ?? 0) > 0,
            gst: tradingGstContext(prefs),
            masterRefs: await loadTradingMasterRefs(client, scope.companyId, body),
          },
          existing
        )
        : validateManufacturingWrite(
          {
            eventType: def.code,
            title: body.title,
            amount,
            counterpartyName: body.counterpartyName,
            channelName: body.channelName,
            occurredAt: body.occurredAt,
            parentEventId,
            quantity: body.quantity,
            dueAt: body.dueAt,
            lines: body.lines,
            contract: writeContract,
            unit: body.unit,
            rejectedQuantity: body.rejectedQuantity,
            gst: tradingGstContext(prefs),
            subtype: prefs.subtype,
            quoteValidityDays: manufacturingQuoteValidityDays(prefs.quoteValidity),
          },
          existing
        );
    if (!checked.ok) {
      // Plain message stays the contract; `details.fieldErrors` lets clients paint the field (`33:16306`).
      const fieldErrors = retailGoverned
        ? retailFieldErrors(checked.message)
        : tradingGoverned
          ? tradingFieldErrors(checked.message)
        : manufacturingGoverned
          ? manufacturingFieldErrors(checked.message)
          : null;
      throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
    }
    paymentStatus = checked.paymentStatus as typeof paymentStatus;
    amount = checked.amount;
    parentEventId = checked.parentEventId;
    quantity = checked.quantity;
    retailContract = checked.contract;
    settleChild = checked.settleChild;
    // Loss / theft is approval-gated (DST-PICKER Stock reason `43:16950`: "Needs approval").
    if (stockReasonNeedsApproval(def.code, retailContract)) approvalStatus = 'PENDING';
    if (retailContract.clientKey) {
      const prior = await client.query<{ operating_event_id: string; approval_status: string }>(
        `SELECT operating_event_id, approval_status
         FROM business.operating_event
         WHERE moment_id = $1 AND payload->>'clientKey' = $2
         LIMIT 1`,
        [momentId, retailContract.clientKey]
      );
      const found = prior.rows[0];
      if (found) {
        const projection = await getOperatingProjection(client, ctx, momentId);
        if ('retired' in projection && projection.retired) {
          throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
        }
        return { eventId: found.operating_event_id, approvalStatus: found.approval_status, projection: projection as OperatingProjection };
      }
    }
  } else {
    const parent = parentEventId ? existing.find((row) => row.operatingEventId === parentEventId) ?? null : null;
    if (parentEventId && !parent) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Choose a record on this moment.', 400);
    }
    const wanted = def.code === 'PAYMENT' || def.code === 'COLLECTION'
      ? (def.code === 'COLLECTION' ? ['SALE', 'SERVICE', 'CUSTOMER_ORDER', 'INVOICE'] : ['PURCHASE', 'SPEND', 'VENDOR_COST'])
      : [];
    const openParent = existing.some(
      (row) =>
        wanted.includes(row.eventType) &&
        row.approvalStatus !== 'REJECTED' &&
        row.paymentStatus !== 'PAID' &&
        row.paymentStatus !== 'COLLECTED' &&
        row.paymentStatus !== 'SETTLED' &&
        row.paymentStatus !== 'CANCELLED'
    );
    const allocation = validateOperatingAllocation({
      eventType: def.code,
      parent,
      siblings: parent ? existing.filter((row) => row.parentEventId === parent.operatingEventId) : [],
      amount,
      quantity: body.quantity ?? null,
      allowUnlinked: !openParent,
      events: existing,
    });
    if (!allocation.ok) {
      const fieldErrors = isMarketingSubtype(prefs.subtype) ? marketingFieldErrors(allocation.message) : null;
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        allocation.message,
        400,
        fieldErrors ? { fieldErrors } : undefined
      );
    }
    if (isMarketingSubtype(prefs.subtype)) {
      const postedType = def.code === 'INVOICE' && body.eventType.toUpperCase() === 'SALE' ? 'INVOICE' : def.code;
      if (postedType === 'INVOICE' && !body.counterpartyName) body.counterpartyName = prefs.partyName;
      marketingContract = normalizeMarketingActivityContract({
        eventType: postedType,
        channelName: body.channelName,
        contract: pickMarketingContract(body.contract),
      });
      if (def.code === 'SPEND' || def.code === 'VENDOR_COST') {
        const spend = prepareMarketingSpend({
          eventType: def.code,
          amount,
          paymentState: body.paymentState,
          receivedAmount: body.contract?.receivedAmount,
          dueAt: body.dueAt,
        });
        if (!spend.ok) {
          const fieldErrors = marketingFieldErrors(spend.message);
          throw new AppError(ErrorCode.VALIDATION_FAILED, spend.message, 400, fieldErrors ? { fieldErrors } : undefined);
        }
        paymentStatus = spend.value.paymentStatus;
        amount = spend.value.amount;
        settleChild = spend.value.settleChild;
        body.paymentState = spend.value.paymentState;
        body.contract = { ...(body.contract ?? {}), receivedAmount: spend.value.receivedAmount };
      }
      if (postedType === 'INVOICE' && prefs.subtype === 'CLIENT_CAMPAIGN') {
        const rawMode = body.contract?.taxMode;
        const taxMode: GstPostingContract['taxMode'] =
          rawMode === 'INCLUSIVE' || rawMode === 'EXCLUSIVE' || rawMode === 'NOT_CONFIGURED'
            ? rawMode
            : body.contract?.gstRate
              ? 'EXCLUSIVE'
              : null;
        const rawJurisdiction = body.contract?.taxJurisdiction;
        const taxContract: GstPostingContract = {
          taxMode,
          gstRate: body.contract?.gstRate ?? null,
          taxJurisdiction: rawJurisdiction === 'INTRA' || rawJurisdiction === 'INTER' ? rawJurisdiction : null,
          placeOfSupply: body.contract?.placeOfSupply ?? null,
          discount: body.contract?.discount ?? null,
        };
        const priced = priceMarketingClientInvoice({
          subtype: prefs.subtype,
          gst: tradingGstContext(prefs),
          title: body.title,
          amount,
          lines: (body.lines ?? []).map((line) => ({
            itemName: line.itemName,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            gstRate: line.gstRate,
            taxMode: line.taxMode === 'INCLUSIVE' || line.taxMode === 'EXCLUSIVE' ? line.taxMode : null,
          })),
          contract: taxContract,
          partyState: body.contract?.placeOfSupply ?? null,
        });
        if (!priced.ok) {
          const fieldErrors = marketingFieldErrors(priced.message);
          throw new AppError(ErrorCode.VALIDATION_FAILED, priced.message, 400, fieldErrors ? { fieldErrors } : undefined);
        }
        amount = priced.amount;
        body.contract = { ...(body.contract ?? {}), ...priced.contract };
      }
      if (def.code === 'REVISION' && body.revisionKind === 'CHANNEL_ALLOCATION' && !amount && marketingContract.channelMoves?.length) {
        const moved = marketingContract.channelMoves.reduce((total, move) => total + Math.max(0, Number(move.amount)), 0);
        amount = moved > 0 ? moved.toFixed(4) : null;
      }
      const checked = validateMarketingWrite(
        {
          eventType: postedType,
          subtype: prefs.subtype,
          amount,
          quantity: body.quantity ?? null,
          unit: body.unit ?? null,
          parentEventId,
          metricCode: body.metricCode ?? body.metric ?? null,
          reportingMode: body.reportingMode ?? null,
          revisionKind: body.revisionKind ?? null,
          activityStatus: body.activityStatus ?? null,
          attributedSales: body.attributedSales ?? null,
          costBasis: body.costBasis ?? null,
          creativeVersion: body.creativeVersion ?? null,
          idempotencyKey: idempotency || null,
          counterpartyName: body.counterpartyName ?? null,
          campaignClient: prefs.partyName,
          channelName: body.channelName ?? null,
          resultSource: body.resultSource ?? null,
          periodStart: body.periodStart ?? null,
          periodEnd: body.periodEnd ?? null,
          supersedesEventId: body.supersedesEventId ?? null,
          contract: marketingContract,
          evidenceUrl: body.evidenceUrl ?? null,
          note: body.note ?? marketingContract.holdReason ?? null,
          dueAt: body.dueAt ?? null,
          occurredAt: body.occurredAt ?? null,
        },
        existing
      );
      if (!checked.ok) {
        const fieldErrors = marketingFieldErrors(checked.message);
        throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
      }
      if (postedType === 'INVOICE' && prefs.subtype === 'CLIENT_CAMPAIGN') {
        // Server owns the sequence: a blank number gets the next unique INV-xxxx for this moment.
        marketingContract.invoiceNumber = marketingContract.invoiceNumber?.trim() || nextMarketingInvoiceNumber(existing);
        marketingContract.invoiceDate = (marketingContract.invoiceDate ?? body.occurredAt ?? new Date().toISOString()).slice(0, 10);
      }
    }
    const lineQuantity = body.lines?.reduce((total, line) => total + Number(line.quantity ?? 0), 0) ?? 0;
    quantity = body.quantity ?? (lineQuantity > 0 ? lineQuantity.toFixed(4) : null);
  }
  const payload: Record<string, unknown> = {};
  if (body.metric) payload.metric = body.metric;
  if (body.metricCode) payload.metricCode = body.metricCode;
  if (body.reportingMode) payload.reportingMode = body.reportingMode;
  if (body.budgetCategory) payload.budgetCategory = body.budgetCategory;
  if (body.paymentState) payload.paymentState = body.paymentState;
  if (body.activityStatus) payload.activityStatus = body.activityStatus;
  if (body.attributedSales) payload.attributedSales = body.attributedSales;
  if (body.revisionKind) payload.revisionKind = body.revisionKind;
  if (body.effectiveAt) payload.effectiveAt = body.effectiveAt;
  if (body.effectiveFrom || body.effectiveAt) payload.effectiveFrom = (body.effectiveFrom ?? body.effectiveAt ?? '').slice(0, 10);
  if (body.costBasis) payload.costBasis = body.costBasis;
  if (body.overlapDeduped) payload.overlapDeduped = true;
  if (body.resultSource) payload.resultSource = body.resultSource;
  if (body.periodStart) payload.periodStart = body.periodStart.slice(0, 10);
  if (body.periodEnd) payload.periodEnd = body.periodEnd.slice(0, 10);
  if (body.supersedesEventId) payload.supersedesEventId = body.supersedesEventId;
  if (body.creativeVersion) payload.creativeVersion = body.creativeVersion;
  if (body.evidenceUrl) payload.evidenceUrl = body.evidenceUrl;
  if (body.plannedStart) payload.plannedStart = body.plannedStart;
  if (body.blockedById) payload.blockedById = body.blockedById;
  if (body.bookingReference) payload.bookingReference = body.bookingReference;
  if (body.deliverableType) payload.deliverableType = body.deliverableType;
  if (body.repeatRule) payload.repeatRule = body.repeatRule;
  if (idempotency) payload.idempotencyKey = idempotency;
  if (isMarketingSubtype(prefs.subtype) && (def.code === 'RESULT' || def.code === 'PROGRESS') && (body.reportingMode ?? 'INCREMENTAL') === 'CUMULATIVE') {
    const delta = observationDelta(existing, {
      operatingEventId: 'next',
      eventType: def.code,
      title: body.title,
      amount,
      quantity,
      unit: body.unit ?? null,
      channelName: body.channelName ?? null,
      paymentStatus,
      approvalStatus,
      occurredAt: body.occurredAt ?? new Date().toISOString(),
      metric: body.metric ?? null,
      marketing: {
        reportingMode: 'CUMULATIVE',
        metricCode: body.metricCode ?? body.metric ?? null,
        budgetCategory: null,
        paymentState: null,
        activityStatus: null,
        attributedSales: null,
        revisionKind: null,
        resultSource: body.resultSource ?? null,
        periodStart: body.periodStart?.slice(0, 10) ?? null,
        periodEnd: body.periodEnd?.slice(0, 10) ?? null,
        supersedesEventId: body.supersedesEventId ?? null,
      },
    });
    payload.normalizedDelta = delta.toFixed(4);
  }
  if (body.rejectedQuantity) payload.rejectedQuantity = body.rejectedQuantity;
  if (body.lines?.length) payload.lines = body.lines;
  if (body.unit) payload.unit = body.unit;
  if (body.dueAt) payload.dueAt = body.dueAt;
  if (body.master) {
    // Link to an existing master instead of re-declaring the name, so a rename in
    // master data reaches every event that references it.
    if (body.master.masterId && scope.companyId) {
      const linked = await resolveMasterRefs(client, scope.companyId, [body.master.masterId]);
      const found = linked.get(body.master.masterId);
      if (!found) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Choose a master from this company.', 400);
      }
      payload.masterId = found.id;
      payload.master = {
        kind: found.kind,
        name: found.name,
        unit: found.unit,
        dimension: found.dimension,
        conversionToBase: found.conversionToBase,
        tracked: found.tracked,
        barcode: found.barcode,
        gstApplicable: found.gstApplicable,
        gstClassification: found.gstClassification,
        gstRate: found.gstRate,
        priceIncludesGst: found.priceIncludesGst,
        salePriceIncludesGst: found.salePriceIncludesGst,
        purchasePriceIncludesGst: found.purchasePriceIncludesGst,
        gstEffectiveFrom: found.gstEffectiveFrom,
        hsn: found.hsn,
        gstin: found.gstin,
        businessState: found.businessState,
        billingState: found.billingState,
        deliveryState: found.deliveryState,
        // Keep LOV prefill fields on the event snapshot when linking a table master.
        code: found.code,
        sellPrice: found.sellPrice,
        mrp: found.mrp,
        purchasePrice: found.purchasePrice,
      };
    } else {
      const dimension = body.master.dimension ?? (body.master.unit ? uomDimension(body.master.unit) : null);
      payload.master = dimension ? { ...body.master, dimension } : body.master;
    }
  }
  if (retailContract) {
    payload.contract = retailContract;
    if (retailContract.clientKey) payload.clientKey = retailContract.clientKey;
  }
  if (marketingContract) {
    Object.assign(payload, marketingContractPayload(marketingContract));
    if (body.contract) payload.contract = body.contract;
  }
  const title = body.master?.name || body.title;
  const inserted = await client.query<{ operating_event_id: string }>(
    `INSERT INTO business.operating_event (
       moment_id, company_id, actor_user_id, event_type, title, note, amount, currency_code,
       counterparty_name, channel_name, payment_relevance, payment_status, approval_status,
       submitted_by_user_id, occurred_at, parent_event_id, quantity, payload
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$3,
       COALESCE($14::timestamptz, now()), $15, $16, $17::jsonb
     )
     RETURNING operating_event_id`,
    [
      momentId,
      scope.companyId,
      ctx.userId,
      def.code,
      title,
      body.note ?? null,
      amount,
      prefs.currency,
      body.counterpartyName ?? null,
      body.channelName ?? null,
      def.paymentRelevance,
      paymentStatus,
      approvalStatus,
      body.occurredAt ?? null,
      parentEventId,
      quantity,
      JSON.stringify(payload),
    ]
  );
  const eventId = inserted.rows[0]!.operating_event_id;
  const companyId = scope.companyId;
  if (
    consumerMoment &&
    def.code === 'UPDATE' &&
    retailContract?.updateType === 'STAFF_ROOM' &&
    parentEventId &&
    approvalStatus !== 'PENDING'
  ) {
    // A pending transfer never moves the booking; approval applies it (decideOperatingEvent).
    await applyConsumerStaffRoomTransfer(client, momentId, parentEventId, retailContract);
  }
  if (consumerMoment && def.code === 'SERVICE' && parentEventId && approvalStatus !== 'PENDING') {
    // A finalized charge closes its booking: COMPLETED (held slot released), version bumped.
    await completeConsumerBooking(client, momentId, parentEventId, existing, body.occurredAt ?? null);
  }
  const parkedRetailDraft =
    isParkedRetailSale({ eventType: def.code, contract: retailContract }) ||
    isHeldAppointmentSlot({ eventType: def.code, contract: retailContract });
  if (companyId && !parkedRetailDraft) {
    await syncFinancialEffectsFromOperatingEvent(client, {
      companyId,
      momentId,
      eventId,
      eventType: def.code,
      amount,
      currencyCode: prefs.currency,
      paymentStatus,
      approvalStatus,
      parentEventId,
      dueAt: body.dueAt ?? null,
      allocations: body.contract?.allocations?.map((a) => ({ sourceId: a.sourceId, amount: a.amount })) ?? null,
    });
    if (manufacturingMoment) {
      await afterManufacturingWrite(client, { companyId, momentId, eventId });
      if (def.code === 'CUSTOMER_ORDER') {
        await afterManufacturingLifecycleWrite(client, ctx, {
          companyId,
          momentId,
          eventId,
          prefs,
          wasConfirmed: false,
        });
      }
    } else {
      await syncInventoryFromOperatingEvent(client, {
        companyId,
        momentId,
        eventId,
        eventType: def.code,
        quantity,
        unit: body.unit ?? null,
        occurredAt: body.occurredAt ?? null,
        payload,
        // Stock moves only once approved — a pending row posts nothing until the checker approves.
        approvalStatus,
        momentSubtype: prefs.subtype,
        parentEventId,
      });
    }
    if (settleChild && approvalStatus !== 'PENDING') {
      const childId = await ensureSettlement(client, ctx, momentId, companyId, prefs.currency, {
        eventId,
        eventType: def.code,
        title,
        amount: settleChild.amount,
        paymentStatus: settleChild.type === 'COLLECTION' ? 'COLLECTED' : 'PAID',
        approvalStatus,
        counterpartyName: body.counterpartyName ?? null,
        occurredAt: body.occurredAt ?? null,
      });
      if (childId) {
        await syncFinancialEffectsFromOperatingEvent(client, {
          companyId,
          momentId,
          eventId: childId,
          eventType: settleChild.type,
          amount: settleChild.amount,
          currencyCode: prefs.currency,
          paymentStatus: settleChild.type === 'COLLECTION' ? 'COLLECTED' : 'PAID',
          approvalStatus,
          parentEventId: eventId,
        });
      }
    }
    // Consumer charge: the explicit settle child (balance above deposits / part paid) is the whole
    // new cash; a deposit-covered charge posts no second COLLECTION (no double-counted cash).
    const skipGenericSettlement =
      (isMarketingSubtype(prefs.subtype) && Boolean(settleChild)) ||
      (consumerMoment &&
        ((def.code === 'SERVICE' &&
          (Boolean(settleChild) || retailContract?.advanceApplied === true || Number(retailContract?.customerCreditApplied ?? 0) > 0)) ||
          def.code === 'RETURN'));
    const childId = skipGenericSettlement
      ? null
      : await ensureSettlement(client, ctx, momentId, companyId, prefs.currency, {
          eventId,
          eventType: def.code,
          title,
          amount,
          paymentStatus,
          approvalStatus,
          counterpartyName: body.counterpartyName ?? null,
          occurredAt: body.occurredAt ?? null,
        });
    if (childId) {
      const childType =
        (def.code === 'SALE' || def.code === 'SERVICE') && paymentStatus === 'COLLECTED'
          ? 'COLLECTION'
          : (def.code === 'PURCHASE' || def.code === 'SPEND' || def.code === 'VENDOR_COST') &&
              paymentStatus === 'PAID'
            ? 'PAYMENT'
            : null;
      if (childType) {
        await syncFinancialEffectsFromOperatingEvent(client, {
          companyId,
          momentId,
          eventId: childId,
          eventType: childType,
          amount,
          currencyCode: prefs.currency,
          paymentStatus: childType === 'COLLECTION' ? 'COLLECTED' : 'PAID',
          approvalStatus,
          parentEventId: eventId,
        });
      }
    }
  }
  if (approvalStatus !== 'PENDING' && (def.code === 'BUDGET' || def.code === 'TARGET') && body.amount) {
    await applyPlanRevision(client, momentId, def.code, body.amount);
  }
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'OperatingEventRecorded',
    domainCode: 'BUSINESS',
    aggregateType: 'OPERATING_EVENT',
    aggregateId: eventId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { eventId, eventType: def.code, momentId, approvalStatus },
  });
  await insertAudit(client, ctx, 'OPERATING_EVENT_RECORD', 'OPERATING_EVENT', eventId, domainEventId, {
    momentId,
    eventType: def.code,
    approvalStatus,
  });
  const projection = await getOperatingProjection(client, ctx, momentId);
  if ('retired' in projection && projection.retired) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
  }
  return { eventId, approvalStatus, projection: projection as OperatingProjection };
}

async function applyPlanRevision(
  client: PoolClient,
  momentId: string,
  code: 'BUDGET' | 'TARGET',
  amount: string
): Promise<void> {
  const key = code === 'BUDGET' ? 'monthlyBudget' : 'monthlyTarget';
  await client.query(
    `UPDATE business.business_system_setup
     SET preferences = jsonb_set(preferences, $2::text[], to_jsonb($3::text), true),
         version = version + 1,
         updated_at = now()
     WHERE moment_id = $1 AND status = 'ACTIVE'`,
    [momentId, `{${key}}`, amount]
  );
}

export async function decideOperatingEvent(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  eventId: string,
  body: DecideOperatingEventInput
): Promise<{ eventId: string; approvalStatus: string }> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  const setup = await loadSetup(client, momentId);
  if (!setup || !isOperatingFamily(scope.businessFamily)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating setup was not found.', 400);
  }
  const prefs = prefsOf(setup.preferences);
  const role = await viewerRole(client, ctx.userId, momentId, scope.companyId, prefs, scope.membershipType, scope.operatingRole);
  if (!canApprove(role)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Your role cannot approve this.', 403);
  }
  const manufacturingMoment = isManufacturingSubtype(prefs.subtype);
  const consumerMoment = prefs.subtype === 'CONSUMER_SERVICE';
  if (needsFullOperatingHistory(prefs.subtype)) await lockOperatingMoment(client, momentId);
  const existing = await client.query<{
    submitted_by_user_id: string;
    approval_status: string;
    event_type: string;
    amount: string | null;
    payment_status: string;
    parent_event_id: string | null;
    quantity: string | null;
    payload: Record<string, unknown> | null;
    occurred_at: Date;
  }>(
    `SELECT submitted_by_user_id, approval_status, event_type, amount::text,
            payment_status, parent_event_id, quantity::text, payload, occurred_at
     FROM business.operating_event
     WHERE operating_event_id = $1 AND moment_id = $2`,
    [eventId, momentId]
  );
  const row = existing.rows[0];
  if (!row) throw new AppError(ErrorCode.VALIDATION_FAILED, 'Event was not found.', 404);
  if (row.approval_status !== 'PENDING') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'This event is not waiting for approval.', 400);
  }
  if (row.submitted_by_user_id === ctx.userId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'You cannot approve an action you submitted.', 403);
  }
  const marketing = isMarketingSubtype(prefs.subtype);
  const decisionCheck = marketingDecisionCheck(marketing, body);
  if (!decisionCheck.ok) {
    const fieldErrors = marketingFieldErrors(decisionCheck.message);
    throw new AppError(ErrorCode.VALIDATION_FAILED, decisionCheck.message, 400, fieldErrors ? { fieldErrors } : undefined);
  }
  // approval_status has no CHANGES_REQUESTED value (no migration): it is stored REJECTED with
  // the outcome on the payload, so the item leaves the queue and the maker resubmits.
  const storedDecision = decisionCheck.stored;
  await client.query(
    `UPDATE business.operating_event
     SET approval_status = $2, decided_by_user_id = $3, version = version + 1,
         payload = COALESCE(payload, '{}'::jsonb) || $4::jsonb
     WHERE operating_event_id = $1`,
    [
      eventId,
      storedDecision,
      ctx.userId,
      JSON.stringify(
        marketing ? { decisionOutcome: body.decision, decisionReason: body.reason?.trim() || null } : {}
      ),
    ]
  );
  if (body.decision === 'APPROVED' && (row.event_type === 'BUDGET' || row.event_type === 'TARGET') && row.amount) {
    await applyPlanRevision(client, momentId, row.event_type, row.amount);
  }
  if (body.decision === 'APPROVED' && scope.companyId) {
    await syncFinancialEffectsFromOperatingEvent(client, {
      companyId: scope.companyId,
      momentId,
      eventId,
      eventType: row.event_type,
      amount: row.amount,
      currencyCode: prefs.currency,
      paymentStatus: row.payment_status,
      approvalStatus: 'APPROVED',
      parentEventId: row.parent_event_id,
    });
    if (manufacturingMoment) {
      await afterManufacturingWrite(client, { companyId: scope.companyId, momentId, eventId });
    } else {
      await syncInventoryFromOperatingEvent(client, {
        companyId: scope.companyId,
        momentId,
        eventId,
        eventType: row.event_type,
        quantity: row.quantity,
        occurredAt: row.occurred_at.toISOString(),
        payload: row.payload,
        approvalStatus: 'APPROVED',
        momentSubtype: prefs.subtype,
        parentEventId: row.parent_event_id,
      });
    }
    if (consumerMoment) {
      await afterConsumerApproval(client, ctx, {
        companyId: scope.companyId,
        momentId,
        eventId,
        currency: prefs.currency,
      });
    }
  }
  if (storedDecision !== 'APPROVED' && (manufacturingMoment || consumerMoment) && scope.companyId) {
    // A rejected Manufacturing row never moves stock; undo anything an older build posted early.
    await reverseInventoryForSource(client, {
      companyId: scope.companyId,
      momentId,
      sourceEventId: eventId,
      reason: 'Rejected',
    });
  }
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'OperatingEventDecided',
    domainCode: 'BUSINESS',
    aggregateType: 'OPERATING_EVENT',
    aggregateId: eventId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { eventId, decision: body.decision, momentId },
  });
  await insertAudit(client, ctx, 'OPERATING_EVENT_DECIDE', 'OPERATING_EVENT', eventId, domainEventId, {
    decision: body.decision,
    reason: body.reason ?? null,
  });
  return { eventId, approvalStatus: body.decision };
}

/**
 * QA-08 decision rules. Marketing Reject / Changes need a reason; CHANGES_REQUESTED is stored
 * as REJECTED. Other families keep their shipped behaviour (CHANGES_REQUESTED is marketing-only).
 */
export function marketingDecisionCheck(
  marketing: boolean,
  body: DecideOperatingEventInput
): { ok: true; stored: 'APPROVED' | 'REJECTED' } | { ok: false; message: string } {
  if (body.decision === 'CHANGES_REQUESTED' && !marketing) {
    return { ok: false, message: 'Changes can only be requested on a marketing approval.' };
  }
  if (marketing && body.decision !== 'APPROVED' && !(body.reason ?? '').trim()) {
    return { ok: false, message: 'Add a reason for this decision.' };
  }
  return { ok: true, stored: body.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED' };
}

const MARKETING_CONTRACT_KEYS = [
  'updateType',
  'severity',
  'assigneeName',
  'activityType',
  'lifecycleStage',
  'activityScope',
  'channelId',
  'channelFamily',
  'platformMethod',
  'templateKey',
  'templateVersion',
  'legacyUnclassified',
  'milestone',
  'ownerName',
  'percentComplete',
  'proofRequired',
  'asOf',
  'attributionWindow',
  'attributionModel',
  'metricRows',
  'invoiceNumber',
  'invoiceDate',
  'tdsAmount',
  'decisionAction',
  'delegateTo',
  'decideBy',
  'holdStatus',
  'holdReason',
  'transferFromName',
  'transferToName',
  'channelMoves',
] as const;

/** The marketing quick-add contract subset of a write body. */
export function pickMarketingContract(contract: RecordOperatingEventInput['contract']): MarketingClientContract {
  const out: Record<string, unknown> = {};
  if (!contract) return out as MarketingClientContract;
  for (const key of MARKETING_CONTRACT_KEYS) {
    const value = (contract as Record<string, unknown>)[key];
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out as MarketingClientContract;
}

/** Flat payload keys `parseMarketingFacts` reads back (dates trimmed to the day). */
export function marketingContractPayload(contract: MarketingClientContract): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of MARKETING_CONTRACT_KEYS) {
    const value = (contract as Record<string, unknown>)[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'boolean') {
      out[key] = value;
      continue;
    }
    out[key] = (key === 'invoiceDate' || key === 'asOf' || key === 'decideBy') && typeof value === 'string' ? value.slice(0, 10) : value;
  }
  return out;
}

export type OperatingDocumentKind = 'INVOICE' | 'CHALLAN' | 'JOB_CARD' | 'KOT';

export function parseOperatingDocumentKind(raw: string | undefined | null): OperatingDocumentKind {
  const kindRaw = String(raw ?? 'INVOICE').toUpperCase();
  if (kindRaw === 'CHALLAN') return 'CHALLAN';
  if (kindRaw === 'JOB_CARD') return 'JOB_CARD';
  if (kindRaw === 'KOT') return 'KOT';
  return 'INVOICE';
}


/**
 * REPRINT for marketing: only a Client campaign invoice prints. Own-business campaigns never
 * book invoices, so the document read is refused with 403 `CLIENT_ONLY` (v5.1 AT-11).
 */
export function marketingReprintCheck(
  subtype: string,
  eventType: string,
  kind: OperatingDocumentKind
): { ok: true } | { ok: false; message: string; status?: 403; reason?: 'CLIENT_ONLY' } {
  if (!isMarketingSubtype(subtype)) return { ok: true };
  if (subtype !== 'CLIENT_CAMPAIGN') {
    return { ok: false, message: 'Own-business campaigns do not print invoices.', status: 403, reason: 'CLIENT_ONLY' };
  }
  if (kind !== 'INVOICE' || eventType !== 'INVOICE') {
    return { ok: false, message: 'Only a client invoice can be reprinted.' };
  }
  return { ok: true };
}


/**
 * Manufacturing reprint: invoice = posted SALE; job card = production run, job, or work order;
 * challan (delivery note, P1) = itemized DELIVERY.
 */
export function manufacturingDocumentKindCheck(
  eventType: string,
  kind: OperatingDocumentKind,
  contract?: Pick<OperatingContract, 'entryMode'> | null
): { ok: true } | { ok: false; message: string } {
  const type = String(eventType ?? '').toUpperCase();
  if (kind === 'CHALLAN') {
    if (type === 'DELIVERY' && contract?.entryMode === 'ITEMIZED') return { ok: true };
    return { ok: false, message: 'Only a detailed delivery can be printed as a challan.' };
  }
  if (kind === 'JOB_CARD') {
    if (type === 'PRODUCTION' || type === 'CUSTOMER_ORDER' || type === 'UPDATE') return { ok: true };
    return { ok: false, message: 'Only a production job or work order can be reprinted as a job card.' };
  }
  if (kind === 'INVOICE') {
    if (type === 'SALE' || type === 'INVOICE') return { ok: true };
    return { ok: false, message: 'Only a posted invoice can be reprinted.' };
  }
  return { ok: false, message: 'Choose invoice, job card, or challan.' };
}

export interface OperatingDocument {
  kind: OperatingDocumentKind;
  eventId: string;
  momentId: string;
  documentNumber: string;
  issuedAt: string;
  currency: string;
  seller: {
    name: string;
    gstin: string | null;
    state: string | null;
  };
  buyer: {
    name: string;
    gstin: string | null;
    state: string | null;
    billingState: string | null;
    deliveryState: string | null;
  } | null;
  lines: Array<{
    itemName: string;
    quantity: string | null;
    unit: string | null;
    unitPrice: string | null;
    discount: string | null;
    gstRate: string | null;
    masterId: string | null;
    masterName: string | null;
    /** Manufacturing P1: batch / lot on the line (present only when recorded). */
    batchNumber?: string | null;
  }>;
  tax: {
    jurisdiction: 'INTRA' | 'INTER' | null;
    placeOfSupply: string | null;
    taxableAmount: string | null;
    cgst: string | null;
    sgst: string | null;
    igst: string | null;
    total: string | null;
  };
  totals: { subTotal: string; discount: string; tax: string; grandTotal: string };
  notes: string | null;
  /** Present on JOB_CARD reprints — quantities from the production/job event, never a sale amount. */
  jobCard?: {
    jobOrWorkOrderId: string | null;
    productName: string;
    produced: string | null;
    accepted: string | null;
    rejected: string | null;
    productionStatus: string | null;
    /** P1: batch number of the production run (present only when recorded). */
    batchNumber?: string | null;
  } | null;
  /** Present on Manufacturing CHALLAN reprints (P1) — delivery note; never an invoice or a posting. */
  challan?: {
    deliveryStatus: string | null;
    orderId: string | null;
    saleId: string | null;
    customerName: string | null;
    batchNumbers: string[];
  } | null;
  /** Present on KOT reprints — same kotId, never a new order or a posting. */
  kot?: {
    kotId: string;
    tableName: string | null;
    covers: string | null;
    platformOrderId: string | null;
    packaging: string | null;
    kotAction: string | null;
    heldLines: Array<{
      itemName: string;
      quantity?: string | null;
      unit?: string | null;
      note?: string | null;
      station?: string | null;
      held?: boolean | null;
    }>;
  } | null;
  /**
   * Consumer Services P1 invoice extras: sequential `SVC-YYYY-0001` number, SAC per service,
   * deposit applied, tip, bill discount, split tender, package, customer credit, refunds.
   */
  serviceInvoice?: ConsumerInvoiceExtras;
  /** Re-print is a read: no stock, ledger, or GST movement happens here. */
  reprint: true;
}

/**
 * Structured document for TRD-QA-REPRINT. The server never renders a PDF: the device
 * prints and shares, so the response is the data a reprint needs.
 */
export async function getOperatingDocument(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  eventId: string,
  kind: OperatingDocumentKind
): Promise<OperatingDocument> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  const setup = await loadSetup(client, momentId);
  if (!setup) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating setup was not found.', 400);
  }
  const prefs = prefsOf(setup.preferences);
  // AT-11: Own Business never reprints a client invoice — refuse before touching any record.
  const ownReprint = marketingClientOnlyCheck(prefs.subtype, 'REPRINT');
  if (!ownReprint.ok) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, ownReprint.message, 403, { reason: ownReprint.reason });
  }
  // Reprints look the record up in the full history: an older invoice is never pushed out of a 200-row page.
  if (needsFullOperatingHistory(prefs.subtype)) await lockOperatingMoment(client, momentId);
  const events = await loadEvents(client, momentId, undefined, { unbounded: needsFullOperatingHistory(prefs.subtype) });
  const event = events.find((row) => row.operatingEventId === eventId);
  if (!event) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Record was not found.', 404);
  if (prefs.subtype === 'CONSUMER_SERVICE' && (event.ledgerStatus === 'SUPERSEDED' || event.activityStatus === 'CANCELLED')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'A voided or corrected charge cannot be reprinted — reprint the latest version.', 400);
  }
  if (event.approvalStatus === 'REJECTED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'A rejected record cannot be reprinted.', 400);
  }
  const reprintCheck = marketingReprintCheck(prefs.subtype, event.eventType, kind);
  if (!reprintCheck.ok) {
    if (reprintCheck.status === 403) {
      throw new AppError(ErrorCode.GOVERNANCE_DENIED, reprintCheck.message, 403, { reason: reprintCheck.reason });
    }
    throw new AppError(ErrorCode.VALIDATION_FAILED, reprintCheck.message, 400);
  }
  if (isManufacturingSubtype(prefs.subtype)) {
    const manufacturingKind = manufacturingDocumentKindCheck(event.eventType, kind, event.contract);
    if (!manufacturingKind.ok) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, manufacturingKind.message, 400);
    }
  }
  if (prefs.subtype === 'RETAIL_STORE') {
    const retailKind = retailDocumentKindCheck(event.eventType, kind, event.contract);
    if (!retailKind.ok) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, retailKind.message, 400);
    }
  }
  if (prefs.subtype === 'RESTAURANT_FOOD') {
    const restaurantKind = restaurantDocumentKindCheck(event.eventType, kind, event.contract);
    if (!restaurantKind.ok) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, restaurantKind.message, 400);
    }
  }
  if (prefs.subtype === 'CONSUMER_SERVICE') {
    const consumerKind = consumerDocumentKindCheck(event.eventType, kind, event.contract);
    if (!consumerKind.ok) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, consumerKind.message, 400);
    }
  }
  const serviceInvoice: ConsumerInvoiceExtras | null =
    prefs.subtype === 'CONSUMER_SERVICE' && event.eventType === 'SERVICE'
      ? consumerInvoiceExtras(
          event,
          events,
          scope.companyId ? await listMastersForCompany(client, scope.companyId).catch(() => []) : []
        )
      : null;
  const marketingClient = prefs.subtype === 'CLIENT_CAMPAIGN';
  const challanFacts =
    kind === 'CHALLAN' && isManufacturingSubtype(prefs.subtype) ? manufacturingChallan(event, events) : null;
  const buyerName = event.counterpartyName || challanFacts?.customerName || (marketingClient ? prefs.partyName : '') || '';
  const masterIds = [
    ...(event.lines ?? []).flatMap((line) => (line.masterId ? [line.masterId] : [])),
    ...(challanFacts?.lines ?? []).flatMap((line) => (line.masterId ? [line.masterId] : [])),
  ].filter((id) => id.length > 0);
  const masters = scope.companyId ? await resolveMasterRefs(client, scope.companyId, masterIds) : new Map();
  const party = await client.query<{
    gstin: string | null;
    billing_state: string | null;
    delivery_state: string | null;
    business_state: string | null;
  }>(
    `SELECT gstin, billing_state, delivery_state, business_state
     FROM business.operating_master
     WHERE company_id = $1
       AND kind IN ('CUSTOMER', 'BUYER', 'SUPPLIER', 'PRINCIPAL', 'DEALER', 'VENDOR', 'PARTY')
       AND lower(btrim(name)) = lower(btrim($2))
     ORDER BY (status = 'ACTIVE') DESC
     LIMIT 1`,
    [scope.companyId, buyerName]
  ).catch(() => ({ rows: [] as Array<{ gstin: string | null; billing_state: string | null; delivery_state: string | null; business_state: string | null }> }));
  const partyRow = party.rows[0] ?? null;

  const lines = (event.lines ?? []).map((line) => {
    const master = line.masterId ? masters.get(line.masterId) ?? null : null;
    return {
      itemName: line.itemName,
      quantity: line.quantity ?? null,
      unit: line.unit ?? master?.unit ?? null,
      unitPrice: line.unitPrice ?? null,
      discount: line.discount ?? null,
      gstRate: line.gstRate ?? master?.gstRate ?? event.contract?.gstRate ?? null,
      masterId: line.masterId ?? null,
      masterName: master?.name ?? null,
      ...(line.batchNumber ? { batchNumber: line.batchNumber } : {}),
      ...(serviceInvoice
        ? {
            lineKind: line.lineKind ?? null,
            sacCode: serviceInvoice.lineSacCodes.find((row) => row.itemName === line.itemName)?.sacCode ?? null,
          }
        : {}),
    };
  });
  const gst = event.contract?.gst ?? null;
  const subTotal = lines.reduce(
    (total, line) => total + Number(line.quantity ?? 0) * Number(line.unitPrice ?? 0),
    0
  );
  const discount = lines.reduce((total, line) => total + Number(line.discount ?? 0), 0);
  const grandTotal = Number(event.amount ?? 0);

  const contractDocNo =
    typeof event.contract === 'object' && event.contract
      ? String(
          (event.contract as { invoiceNumber?: string; billNumber?: string; receiptNumber?: string }).invoiceNumber ||
            (event.contract as { billNumber?: string }).billNumber ||
            (event.contract as { receiptNumber?: string }).receiptNumber ||
            ''
        )
      : '';
  const kotHeld =
    kind === 'KOT' && event.contract?.kotId
      ? currentHeldLines(events, String(event.contract.kotId))
      : null;
  const kotFields = kind === 'KOT' ? kotReprintFields(event, kotHeld) : null;
  const kotLines =
    kind === 'KOT' && lines.length === 0
      ? (kotFields?.kot.heldLines ?? []).map((line) => ({
          itemName: line.itemName,
          quantity: line.quantity ?? null,
          unit: line.unit ?? null,
          unitPrice: null,
          discount: null,
          gstRate: null,
          masterId: null,
          masterName: null,
        }))
      : lines;
  const documentNumber =
    (kind === 'KOT' && kotFields?.documentNumber) ||
    serviceInvoice?.invoiceNumber ||
    contractDocNo ||
    event.marketing?.invoiceNumber ||
    event.operatingEventId.slice(0, 8).toUpperCase();
  const jobCard =
    kind === 'JOB_CARD'
      ? {
          jobOrWorkOrderId: event.parentEventId ?? event.operatingEventId,
          productName: event.title,
          produced: event.quantity ?? null,
          accepted: event.contract?.acceptedQuantity ?? null,
          rejected: event.rejectedQuantity ?? event.contract?.scrapQuantity ?? null,
          productionStatus: event.contract?.productionStatus ?? null,
          ...(event.contract?.batchNumber ? { batchNumber: event.contract.batchNumber } : {}),
        }
      : null;
  const challanLines = challanFacts
    ? challanFacts.lines.map((line) => {
        const master = line.masterId ? masters.get(line.masterId) ?? null : null;
        return {
          itemName: line.itemName,
          quantity: line.quantity,
          unit: line.unit ?? master?.unit ?? null,
          unitPrice: null,
          discount: null,
          gstRate: null,
          masterId: line.masterId,
          masterName: master?.name ?? null,
          ...(line.batchNumber ? { batchNumber: line.batchNumber } : {}),
        };
      })
    : null;
  return {
    kind,
    eventId,
    momentId,
    documentNumber,
    issuedAt: event.occurredAt,
    currency: prefs.currency || 'INR',
    seller: {
      name: prefs.identityName || 'Business',
      gstin: prefs.gstin || null,
      state: prefs.gstState || null,
    },
    buyer: buyerName
      ? {
          name: buyerName,
          gstin: partyRow?.gstin ?? null,
          state: partyRow?.business_state ?? null,
          billingState: partyRow?.billing_state ?? null,
          deliveryState: partyRow?.delivery_state ?? null,
        }
      : null,
    lines: challanLines ?? kotLines,
    tax: {
      jurisdiction: event.contract?.taxJurisdiction ?? null,
      placeOfSupply: event.contract?.placeOfSupply ?? null,
      taxableAmount: gst?.taxableAmount ?? null,
      cgst: gst?.cgstAmount ?? null,
      sgst: gst?.sgstAmount ?? null,
      igst: gst?.igstAmount ?? null,
      total: gst?.gstTotal ?? event.contract?.taxAmount ?? null,
    },
    totals: {
      subTotal: subTotal.toFixed(4),
      discount: discount.toFixed(4),
      tax: String(gst?.gstTotal ?? event.contract?.taxAmount ?? '0.0000'),
      grandTotal: grandTotal.toFixed(4),
    },
    notes: event.note,
    jobCard,
    kot: kotFields?.kot ?? null,
    ...(serviceInvoice ? { serviceInvoice } : {}),
    ...(challanFacts
      ? {
          challan: {
            deliveryStatus: challanFacts.deliveryStatus,
            orderId: challanFacts.orderId,
            saleId: challanFacts.saleId,
            customerName: challanFacts.customerName,
            batchNumbers: challanFacts.batchNumbers,
          },
        }
      : {}),
    reprint: true,
  };
}

export async function reviseOperatingEvent(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  eventId: string,
  body: RecordOperatingEventInput
): Promise<{
  eventId: string;
  approvalStatus: string;
  projection: OperatingProjection;
  correctionEventId?: string;
  reversalEventId?: string;
}> {
  const scope = await assertCompanyMomentAccess(client, ctx, momentId);
  const setup = await loadSetup(client, momentId);
  if (!setup || !isOperatingFamily(scope.businessFamily)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating setup was not found.', 400);
  }
  const prefs = prefsOf(setup.preferences);
  const role = await viewerRole(client, ctx.userId, momentId, scope.companyId, prefs, scope.membershipType, scope.operatingRole);
  const manufacturingMoment = isManufacturingSubtype(prefs.subtype);
  const consumerMoment = prefs.subtype === 'CONSUMER_SERVICE';
  const fullHistory = needsFullOperatingHistory(prefs.subtype);
  if (fullHistory) await lockOperatingMoment(client, momentId);
  const existing = fullHistory ? await loadManufacturingHistory(client, momentId) : await loadEvents(client, momentId);
  const current = existing.find((row) => row.operatingEventId === eventId);
  if (!current) throw new AppError(ErrorCode.VALIDATION_FAILED, 'Event was not found.', 404);
  if (current.eventType === 'REVERSAL') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Reversal events are append-only.', 400);
  }
  assertExpectedVersion(body.expectedVersion, current.version);
  if ((manufacturingMoment || consumerMoment) && current.ledgerStatus === 'SUPERSEDED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'This record was corrected — edit the latest version.', 409);
  }
  const def = quickAddDef(current.eventType) ?? quickAddDef(body.eventType);
  if (!def || !canSubmit(role, def)) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Your role cannot edit this.', 403);
  }
  const payload: Record<string, unknown> = { ...(current.contract ? { contract: current.contract } : {}) };
  if (body.lines?.length) payload.lines = body.lines;
  if (body.unit) payload.unit = body.unit;
  if (body.dueAt) payload.dueAt = body.dueAt;
  if (body.metric) payload.metric = body.metric;
  if (body.metricCode) payload.metricCode = body.metricCode;
  if (body.reportingMode) payload.reportingMode = body.reportingMode;
  if (body.revisionKind) payload.revisionKind = body.revisionKind;
  if (body.activityStatus) payload.activityStatus = body.activityStatus;
  let revisedAmount = body.amount ?? current.amount;
  let revisedStatus: 'NONE' | 'PENDING' | 'READY' | 'PAID' | 'COLLECTED' =
    body.paymentStatus ?? (current.paymentStatus as 'NONE' | 'PENDING' | 'READY' | 'PAID' | 'COLLECTED');
  let revisedQuantity = body.quantity ?? current.quantity;
  let revisedParent = body.parentEventId ?? current.parentEventId;

  // Void / reverse: amount 0 (or CANCELLED activity) skips commercial validators so
  // append-only REVERSAL + zero CORRECTION can run for posted ledger events.
  const voiding =
    (body.amount != null && Number(body.amount) === 0) ||
    body.activityStatus === 'CANCELLED';
  if (voiding) {
    revisedAmount = '0';
    revisedQuantity = body.quantity ?? '0';
    revisedStatus = 'NONE';
    payload.activityStatus = 'CANCELLED';
    if (manufacturingMoment) {
      const dependents = manufacturingVoidDependents(eventId, existing);
      if (dependents.length) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, manufacturingVoidBlockMessage(dependents), 409, {
          dependentEventIds: dependents.map((row) => row.operatingEventId),
        });
      }
      // A voided row can never move stock again (replay and bridge both read these fields).
      payload.contract = {
        ...clearManufacturingStockFields(current.contract),
        ...(current.eventType === 'CUSTOMER_ORDER' ? { orderStatus: 'CANCELLED' as const } : {}),
      };
      payload.lines = [];
    } else if (consumerMoment) {
      assertConsumerNoDependents(eventId, existing);
      if (current.eventType === 'APPOINTMENT') {
        // A voided booking is cancelled: it no longer blocks a slot or shows as booked / unbilled.
        payload.contract = {
          ...(current.contract ?? {}),
          appointmentStatus: 'CANCELLED',
          ...(current.contract?.holdStatus === 'HELD' ? { holdStatus: 'RELEASED' } : {}),
        };
      }
    } else if (
      current.eventType === 'ORDER' ||
      current.eventType === 'CUSTOMER_ORDER' ||
      current.eventType === 'SHIPMENT' ||
      current.eventType === 'DELIVERY'
    ) {
      // Trading / restaurant commitments: cancel the contract status so Pulse/open lists drop the row.
      payload.contract = {
        ...(current.contract ?? {}),
        ...(current.eventType === 'ORDER' || current.eventType === 'CUSTOMER_ORDER'
          ? { orderStatus: 'CANCELLED' as const }
          : {}),
        ...(current.eventType === 'SHIPMENT' ? { shipmentStatus: 'CANCELLED' as const } : {}),
        ...(current.eventType === 'DELIVERY' ? { deliveryStatus: 'CANCELLED' as const } : {}),
      };
      payload.lines = [];
    }
  } else if (manufacturingMoment) {
    // Corrections are rebuilt from payload, so carry the stored lines / unit unless replaced.
    if (!body.lines?.length && current.lines?.length) payload.lines = current.lines;
    if (!body.unit && current.unit) payload.unit = current.unit;
  }

  if (
    !voiding &&
    isRetailSubtype(prefs.subtype) &&
    (body.contract || current.contract) &&
    (['SALE', 'SERVICE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'STOCK', 'ORDER', 'APPOINTMENT'].includes(current.eventType) ||
      (consumerMoment && current.eventType === 'RETURN'))
  ) {
    const consumerMasters: ConsumerMasterLike[] =
      consumerMoment && scope.companyId && ['APPOINTMENT', 'SERVICE', 'RETURN'].includes(current.eventType)
        ? await listMastersForCompany(client, scope.companyId).catch(() => [])
        : [];
    const checked = validateRetailWrite(
      {
        eventType: current.eventType,
        title: body.title,
        amount: body.amount ?? current.amount,
        counterpartyName: body.counterpartyName ?? current.counterpartyName,
        channelName: body.channelName ?? current.channelName,
        occurredAt: body.occurredAt ?? current.occurredAt,
        parentEventId: body.parentEventId ?? current.parentEventId,
        quantity: body.quantity ?? current.quantity,
        dueAt: body.dueAt ?? current.dueAt,
        lines: body.lines ?? current.lines,
        contract: consumerMoment
          ? consumerRevisionContract(current, body.contract)
          : { ...(current.contract ?? {}), ...(parseOperatingContract(body.contract) ?? {}) },
        revisingId: eventId,
        gst: tradingGstContext(prefs),
        subtype: prefs.subtype,
        consumerMasters,
      },
      existing
    );
    if (
      checked.ok &&
      consumerMoment &&
      current.eventType === 'APPOINTMENT' &&
      checked.contract.appointmentStatus === 'CANCELLED' &&
      current.contract?.appointmentStatus !== 'CANCELLED'
    ) {
      // Cancelling a booking that holds a deposit or a charge would orphan them — unless an
      // explicit deposit disposition (refund / credit / forfeit) settles the deposit (P1).
      const dependents = consumerCancelDependents(checked.contract, consumerVoidDependents(eventId, existing));
      if (dependents.length) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, consumerVoidBlockMessage(dependents), 409, {
          dependentEventIds: dependents.map((row) => row.operatingEventId),
        });
      }
    }
    if (!checked.ok) {
      const fieldErrors = retailFieldErrors(checked.message);
      throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
    }
    revisedAmount = checked.amount;
    revisedStatus = checked.paymentStatus as typeof revisedStatus;
    revisedQuantity = checked.quantity;
    payload.contract = checked.contract;
  } else if (
    !voiding &&
    isTradingSubtype(prefs.subtype) &&
    (body.contract || current.contract) &&
    ['SALE', 'PURCHASE', 'SPEND', 'PAYMENT', 'COLLECTION', 'STOCK', 'ORDER', 'SHIPMENT', 'DELIVERY', 'RETURN'].includes(
      current.eventType
    )
  ) {
    const checked = validateTradingWrite(
      {
        eventType: current.eventType,
        title: body.title,
        amount: body.amount ?? current.amount,
        counterpartyName: body.counterpartyName ?? current.counterpartyName,
        channelName: body.channelName ?? current.channelName,
        occurredAt: body.occurredAt ?? current.occurredAt,
        parentEventId: body.parentEventId ?? current.parentEventId,
        quantity: body.quantity ?? current.quantity,
        dueAt: body.dueAt ?? current.dueAt,
        lines: body.lines ?? current.lines,
        contract: parseOperatingContract(body.contract) ?? current.contract ?? undefined,
        revisingId: eventId,
        channelTracking: (prefs.channels?.length ?? 0) > 0,
        gst: tradingGstContext(prefs),
      },
      existing
    );
    if (!checked.ok) {
      const fieldErrors = tradingFieldErrors(checked.message);
      throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
    }
    revisedAmount = checked.amount;
    revisedStatus = checked.paymentStatus as typeof revisedStatus;
    revisedQuantity = checked.quantity;
    payload.contract = checked.contract;
  } else if (!voiding && isMarketingSubtype(prefs.subtype)) {
    const siblings = existing.filter((row) => row.operatingEventId !== eventId);
    const marketingContract = normalizeMarketingActivityContract({
      eventType: current.eventType,
      channelName: body.channelName ?? current.channelName,
      contract: pickMarketingContract(
        mergeOperatingContract(current.contract, body.contract) as RecordOperatingEventInput['contract']
      ),
    });
    const mf = current.marketing ?? parseMarketingFacts({ contract: current.contract ?? {} }, null);
    const checked = validateMarketingWrite(
      {
        eventType: current.eventType,
        subtype: prefs.subtype ?? '',
        amount: revisedAmount ?? null,
        quantity: body.quantity ?? current.quantity ?? null,
        unit: body.unit ?? current.unit ?? null,
        parentEventId: body.parentEventId ?? current.parentEventId ?? null,
        metricCode: body.metricCode ?? body.metric ?? mf?.metricCode ?? null,
        reportingMode: (body.reportingMode ?? mf?.reportingMode ?? null) as MarketingWrite['reportingMode'],
        revisionKind: (body.revisionKind ?? null) as MarketingWrite['revisionKind'],
        activityStatus: (body.activityStatus ?? current.activityStatus ?? null) as MarketingWrite['activityStatus'],
        attributedSales: body.attributedSales ?? null,
        costBasis: body.costBasis ?? null,
        creativeVersion: body.creativeVersion ?? null,
        counterpartyName: body.counterpartyName ?? current.counterpartyName ?? null,
        campaignClient: prefs.partyName,
        channelName: body.channelName ?? current.channelName ?? null,
        resultSource: body.resultSource ?? null,
        periodStart: body.periodStart ?? null,
        periodEnd: body.periodEnd ?? null,
        supersedesEventId: eventId,
        contract: marketingContract,
        evidenceUrl: body.evidenceUrl ?? null,
        note: body.note ?? null,
        dueAt: body.dueAt ?? current.dueAt ?? null,
        occurredAt: body.occurredAt ?? current.occurredAt ?? null,
        idempotencyKey: body.idempotencyKey ?? null,
      },
      siblings
    );
    if (!checked.ok) {
      const fieldErrors = marketingFieldErrors(checked.message);
      throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
    }
    revisedQuantity = body.quantity ?? current.quantity ?? null;
    Object.assign(payload, marketingContractPayload(marketingContract));
    revisedParent = body.parentEventId ?? current.parentEventId ?? null;
  } else if (
    !voiding &&
    isManufacturingSubtype(prefs.subtype) &&
    ['PRODUCTION', 'PURCHASE', 'SPEND', 'SALE', 'CUSTOMER_ORDER', 'DELIVERY', 'PAYMENT', 'COLLECTION', 'STOCK', 'RETURN', 'UPDATE', 'ISSUE'].includes(
      current.eventType
    )
  ) {
    assertManufacturingLifecyclePatch(current, existing, body, prefs);
    const checked = validateManufacturingWrite(
      {
        eventType: current.eventType,
        title: body.title,
        amount: body.amount ?? current.amount,
        counterpartyName: body.counterpartyName ?? current.counterpartyName,
        channelName: body.channelName ?? current.channelName,
        occurredAt: body.occurredAt ?? current.occurredAt,
        parentEventId: body.parentEventId ?? current.parentEventId,
        quantity: body.quantity ?? current.quantity,
        dueAt: body.dueAt ?? current.dueAt,
        lines: body.lines ?? current.lines,
        contract: mergeOperatingContract(current.contract, body.contract),
        unit: body.unit ?? current.unit,
        rejectedQuantity: body.rejectedQuantity ?? current.rejectedQuantity,
        gst: tradingGstContext(prefs),
        subtype: prefs.subtype,
        quoteValidityDays: manufacturingQuoteValidityDays(prefs.quoteValidity),
        selfId: eventId,
      },
      existing.filter((row) => row.operatingEventId !== eventId)
    );
    if (!checked.ok) {
      const fieldErrors = manufacturingFieldErrors(checked.message);
      throw new AppError(ErrorCode.VALIDATION_FAILED, checked.message, 400, fieldErrors ? { fieldErrors } : undefined);
    }
    revisedAmount = checked.amount;
    revisedStatus = checked.paymentStatus as typeof revisedStatus;
    revisedQuantity = checked.quantity;
    payload.contract = checked.contract;
    if (body.rejectedQuantity) payload.rejectedQuantity = body.rejectedQuantity;
  }

  const stockChanged =
    manufacturingMoment &&
    manufacturingStockFieldsChanged(current, {
      contract: (payload.contract as OperatingContract | undefined) ?? current.contract ?? null,
      lines: (payload.lines as OperatingEventRow['lines'] | undefined) ?? current.lines,
      unit: body.unit ?? current.unit,
    });
  const moneyChanged = stockChanged || financialFieldsChanged(
    {
      amount: current.amount,
      quantity: current.quantity ?? null,
      paymentStatus: current.paymentStatus,
      parentEventId: current.parentEventId ?? null,
      eventType: current.eventType,
    },
    {
      amount: revisedAmount ?? null,
      quantity: revisedQuantity ?? null,
      paymentStatus: revisedStatus,
      parentEventId: revisedParent ?? null,
    }
  );
  const hasEffects = await eventHasLedgerEffects(client, eventId);

  // Append-only when financial fields change on a posted ledger event.
  if (moneyChanged && hasEffects) {
    if (!scope.companyId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Company-bound moment required for ledger corrections.', 409);
    }
    const { reversalEventId, correctionEventId } = await appendCorrectionForOperatingEvent(client, ctx, {
      companyId: scope.companyId,
      momentId,
      currencyCode: prefs.currency,
      keepTopLevel: manufacturingMoment || consumerMoment,
      syncCorrectionInventory: manufacturingMoment
        ? (correctionEventId: string) =>
            afterManufacturingWrite(client, {
              companyId: scope.companyId,
              momentId,
              eventId: correctionEventId,
              reparentFrom: eventId,
            })
        : undefined,
      original: {
        eventId,
        eventType: current.eventType,
        title: current.title,
        amount: current.amount,
        quantity: current.quantity ?? null,
        paymentStatus: current.paymentStatus,
        approvalStatus: current.approvalStatus,
        parentEventId: current.parentEventId ?? null,
        counterpartyName: current.counterpartyName,
        channelName: current.channelName,
        payload: (current.contract ? { contract: current.contract } : {}) as Record<string, unknown>,
        occurredAt: current.occurredAt,
      },
      correction: {
        title: body.title,
        note: body.note ?? null,
        amount: revisedAmount ?? null,
        quantity: revisedQuantity ?? null,
        paymentStatus: revisedStatus,
        parentEventId: revisedParent ?? null,
        counterpartyName: body.counterpartyName ?? current.counterpartyName,
        channelName: body.channelName ?? current.channelName,
        dueAt: body.dueAt ?? current.dueAt ?? null,
        payload,
        occurredAt: body.occurredAt ?? null,
      },
    });
    if (consumerMoment) {
      // Collections / deposits follow the live correction, so its open balance stays truthful.
      // (Stock was already reversed against the REVERSAL row by appendCorrectionForOperatingEvent.)
      await reparentConsumerChildren(client, momentId, eventId, correctionEventId);
    }
    const projection = await getOperatingProjection(client, ctx, momentId);
    if ('retired' in projection && projection.retired) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
    }
    return {
      eventId, // original id preserved for clients
      approvalStatus: current.approvalStatus,
      correctionEventId,
      reversalEventId,
      projection: projection as OperatingProjection,
    };
  }

  if (moneyChanged && !hasEffects) {
    // Pre-ledger or non-effecting event: still refuse mutating posted amount columns when
    // a future effect path exists; allow update only for non-ledger metadata.
    // Here no effects yet — allow in-place update for draft-like rows.
  } else if (moneyChanged === false) {
    // title/note-only updates stay in place
  }

  // Non-financial metadata update (or unposted event): may update title/note/channel only when
  // financial fields are unchanged; when unchanged financially, update metadata on original.
  if (moneyChanged) {
    await client.query(
      `UPDATE business.operating_event
       SET title = $3,
           note = $4,
           amount = $5,
           counterparty_name = $6,
           channel_name = $7,
           payment_status = COALESCE($8, payment_status),
           quantity = $9,
           payload = COALESCE(payload, '{}'::jsonb) || $10::jsonb,
           occurred_at = COALESCE($11::timestamptz, occurred_at),
           parent_event_id = COALESCE($12, parent_event_id),
           version = version + 1
       WHERE operating_event_id = $1 AND moment_id = $2`,
      [
        eventId,
        momentId,
        body.title,
        body.note ?? null,
        revisedAmount,
        // Omitted on PATCH = keep (never null the customer / supplier on an amount edit).
        body.counterpartyName ?? current.counterpartyName ?? null,
        body.channelName ?? current.channelName ?? null,
        revisedStatus,
        revisedQuantity,
        JSON.stringify(payload),
        body.occurredAt ?? null,
        revisedParent ?? null,
      ]
    );
  } else {
    await client.query(
      `UPDATE business.operating_event
       SET title = $3,
           note = COALESCE($4, note),
           counterparty_name = COALESCE($5, counterparty_name),
           channel_name = COALESCE($6, channel_name),
           payload = COALESCE(payload, '{}'::jsonb) || $7::jsonb,
           occurred_at = COALESCE($8::timestamptz, occurred_at),
           version = version + 1
       WHERE operating_event_id = $1 AND moment_id = $2`,
      [
        eventId,
        momentId,
        body.title,
        body.note ?? null,
        body.counterpartyName ?? null,
        body.channelName ?? null,
        JSON.stringify(payload),
        // A Consumer booking reschedule moves the slot itself (validated for CS06 above).
        consumerMoment &&
        current.eventType === 'APPOINTMENT' &&
        !voiding &&
        ['RESCHEDULE', 'CONFIRM'].includes(String((payload.contract as OperatingContract | undefined)?.appointmentAction ?? ''))
          ? body.occurredAt ?? null
          : null,
      ]
    );
  }

  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'OperatingEventRevised',
    domainCode: 'BUSINESS',
    aggregateType: 'OPERATING_EVENT',
    aggregateId: eventId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { eventId, momentId, moneyChanged },
  });
  await insertAudit(client, ctx, 'OPERATING_EVENT_REVISE', 'OPERATING_EVENT', eventId, domainEventId, {
    momentId,
    eventType: current.eventType,
    moneyChanged,
  });
  const stillParkedRetail = isParkedRetailSale({
    eventType: current.eventType,
    contract: (payload.contract as OperatingContract | undefined) ?? current.contract ?? null,
  });
  const chargingParkedRetail = isParkedRetailSale(current) && !stillParkedRetail;
  if (scope.companyId && !stillParkedRetail && (moneyChanged || chargingParkedRetail)) {
    await syncFinancialEffectsFromOperatingEvent(client, {
      companyId: scope.companyId,
      momentId,
      eventId,
      eventType: current.eventType,
      amount: revisedAmount ?? null,
      currencyCode: prefs.currency,
      paymentStatus: revisedStatus,
      approvalStatus: current.approvalStatus,
      parentEventId: revisedParent ?? null,
      dueAt: body.dueAt ?? current.dueAt ?? null,
    });
    if (manufacturingMoment) {
      await afterManufacturingWrite(client, { companyId: scope.companyId, momentId, eventId });
    } else {
      await syncInventoryFromOperatingEvent(client, {
        companyId: scope.companyId,
        momentId,
        eventId,
        eventType: current.eventType,
        quantity: revisedQuantity ?? null,
        unit: body.unit ?? current.unit ?? null,
        occurredAt: body.occurredAt ?? current.occurredAt,
        payload,
        approvalStatus: current.approvalStatus,
        momentSubtype: prefs.subtype,
        parentEventId: revisedParent ?? current.parentEventId ?? null,
      });
    }
  } else if (manufacturingMoment && voiding) {
    await afterManufacturingWrite(client, { companyId: scope.companyId, momentId, eventId });
  }
  if (consumerMoment && voiding && scope.companyId) {
    // A voided Consumer row (set-stock, consumable reduce, purchase receipt) never keeps its stock.
    await reverseInventoryForSource(client, { companyId: scope.companyId, momentId, sourceEventId: eventId, reason: 'Voided' });
  }
  if (manufacturingMoment && !voiding && current.eventType === 'CUSTOMER_ORDER') {
    await afterManufacturingLifecycleWrite(client, ctx, {
      companyId: scope.companyId,
      momentId,
      eventId,
      prefs,
      wasConfirmed: isConfirmedOrderRow(current),
    });
  }
  const projection = await getOperatingProjection(client, ctx, momentId);
  if ('retired' in projection && projection.retired) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Operating projection unavailable.', 400);
  }
  return { eventId, approvalStatus: current.approvalStatus, projection: projection as OperatingProjection };
}


function isConfirmedOrderRow(row: Pick<OperatingEventRow, 'eventType' | 'contract'>): boolean {
  if (row.eventType !== 'CUSTOMER_ORDER') return false;
  const order = String(row.contract?.orderStatus ?? '').toUpperCase();
  if (order === 'CANCELLED' || order === 'CANCELED') return false;
  const quote = row.contract?.quotationStatus;
  return !quote || quote === 'ACCEPTED';
}

/**
 * Manufacturing P1 PATCH guards (before the write validators):
 * - confirming an expired quote needs an explicit revision (new `quoteValidUntil` or value);
 * - `orderStatus: CANCELLED` is refused while live invoices / deliveries exist (409);
 * - a job / work-order row's own `productionStatus` follows the lifecycle map.
 */
function assertManufacturingLifecyclePatch(
  current: OperatingEventRow,
  existing: OperatingEventRow[],
  body: { amount?: string | null; contract?: unknown },
  prefs: OperatingPreferences
): void {
  const patch = (body.contract && typeof body.contract === 'object' ? body.contract : {}) as Partial<OperatingContract>;
  if (current.eventType === 'CUSTOMER_ORDER') {
    const expired = manufacturingConfirmExpiredQuoteError(
      current,
      { amount: body.amount ?? null, contract: patch },
      manufacturingQuoteValidityDays(prefs.quoteValidity),
      new Date()
    );
    if (expired) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, expired, 400, { fieldErrors: { quotationStatus: expired } });
    }
    const cancelling = String(patch.orderStatus ?? '').toUpperCase();
    const already = String(current.contract?.orderStatus ?? '').toUpperCase();
    if ((cancelling === 'CANCELLED' || cancelling === 'CANCELED') && already !== 'CANCELLED' && already !== 'CANCELED') {
      const blockers = manufacturingOrderCancelBlockers(current.operatingEventId, existing);
      if (blockers.length > 0) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, ORDER_CANCEL_BLOCK_MESSAGE, 409, {
          reason: 'ORDER_HAS_DEPENDENTS',
          dependents: blockers.map((row) => ({ eventId: row.operatingEventId, eventType: row.eventType })),
          fieldErrors: { orderStatus: ORDER_CANCEL_BLOCK_MESSAGE },
        });
      }
    }
  }
  if ((current.eventType === 'UPDATE' || current.eventType === 'CUSTOMER_ORDER') && patch.productionStatus) {
    const from = manufacturingJobStatus(current.operatingEventId, existing);
    const message = manufacturingJobTransitionError(from, patch.productionStatus, prefs.subtype);
    if (message) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, message, 400, { fieldErrors: { productionStatus: message } });
    }
  }
}

/**
 * Manufacturing P1 after a CUSTOMER_ORDER write (same transaction):
 * - close the quote it supersedes (`supersededByEventId`, `quoteClosedAt`) so it leaves open-quote counts;
 * - `jobOnConfirm = YES` (Made-to-order): on first confirmation, open one PLANNED job (UPDATE child,
 *   `autoOpened: true`) unless a live job already hangs off the order. Idempotent.
 */
async function afterManufacturingLifecycleWrite(
  client: PoolClient,
  ctx: RequestContext,
  args: { companyId: string | null; momentId: string; eventId: string; prefs: OperatingPreferences; wasConfirmed: boolean }
): Promise<void> {
  const history = await loadManufacturingHistory(client, args.momentId);
  const row = history.find((event) => event.operatingEventId === args.eventId);
  if (!row || row.eventType !== 'CUSTOMER_ORDER' || !isLiveManufacturingRow(row)) return;
  const priorId = row.contract?.supersedesQuotationId ?? null;
  if (priorId) {
    const prior = history.find((event) => event.operatingEventId === priorId);
    if (prior && !prior.contract?.supersededByEventId) {
      await client.query(
        `UPDATE business.operating_event
            SET payload = jsonb_set(COALESCE(payload, '{}'::jsonb), '{contract}',
                  COALESCE(payload->'contract', '{}'::jsonb) || $2::jsonb, true),
                version = version + 1
          WHERE operating_event_id = $1 AND moment_id = $3`,
        [priorId, JSON.stringify({ supersededByEventId: args.eventId, quoteClosedAt: new Date().toISOString() }), args.momentId]
      );
    }
  }
  if (args.prefs.subtype !== 'MADE_TO_ORDER' || args.prefs.jobOnConfirm !== 'YES') return;
  if (args.wasConfirmed || !isConfirmedOrderRow(row)) return;
  const hasJob = history.some(
    (event) =>
      event.eventType === 'UPDATE' &&
      event.parentEventId === row.operatingEventId &&
      isLiveManufacturingRow(event) &&
      Boolean(event.contract?.productionStatus) &&
      !event.contract?.holdStatus
  );
  if (hasJob) return;
  const contract: OperatingContract = {
    productionStatus: 'PLANNED',
    autoOpened: true,
    ...(row.contract?.productMasterId ? { productMasterId: row.contract.productMasterId } : {}),
  };
  await client.query(
    `INSERT INTO business.operating_event (
       moment_id, company_id, actor_user_id, event_type, title, note, amount, currency_code,
       counterparty_name, channel_name, payment_relevance, payment_status, approval_status,
       submitted_by_user_id, occurred_at, parent_event_id, quantity, payload
     ) VALUES (
       $1,$2,$3,'UPDATE',$4,NULL,NULL,$5,$6,NULL,'NONE','NONE','NONE',$3,
       COALESCE($7::timestamptz, now()), $8, $9, $10::jsonb
     )`,
    [
      args.momentId,
      args.companyId,
      ctx.userId,
      `Job · ${row.title}`.slice(0, 240),
      args.prefs.currency || 'INR',
      row.counterpartyName ?? null,
      row.occurredAt ?? null,
      row.operatingEventId,
      row.quantity ?? null,
      JSON.stringify({ contract }),
    ]
  );
}

/** 409 with `dependentEventIds` when voiding / cancelling would orphan deposits, charges, or collections. */
export function assertConsumerNoDependents(eventId: string, existing: OperatingEventRow[]): void {
  const dependents = consumerVoidDependents(eventId, existing);
  if (dependents.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, consumerVoidBlockMessage(dependents), 409, {
      dependentEventIds: dependents.map((row) => row.operatingEventId),
    });
  }
}

/**
 * Consumer PATCH contract: only keys present on the body replace the stored contract (never wipe
 * staff / room / endsAt / estimate), and a booking's `appointmentAction` is never replayed from
 * the stored row — only the action this request sends counts.
 */
export function consumerRevisionContract(
  current: Pick<OperatingEventRow, 'eventType' | 'contract'>,
  raw: unknown
): OperatingContract {
  const merged: OperatingContract = { ...(mergeOperatingContract(current.contract, raw) ?? {}) };
  if (current.eventType === 'APPOINTMENT') {
    const sent = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).appointmentAction : undefined;
    merged.appointmentAction = (parseOperatingContract({ appointmentAction: sent })?.appointmentAction ?? null) as OperatingContract['appointmentAction'];
  }
  return merged;
}

async function applyConsumerStaffRoomTransfer(
  client: PoolClient,
  momentId: string,
  bookingId: string,
  contract: OperatingContract
): Promise<void> {
  await client.query(
    `UPDATE business.operating_event
        SET payload = jsonb_set(
          COALESCE(payload, '{}'::jsonb),
          '{contract}',
          COALESCE(payload->'contract', '{}'::jsonb) || $2::jsonb,
          true
        ),
            version = version + 1
      WHERE operating_event_id = $1 AND moment_id = $3 AND event_type = 'APPOINTMENT'`,
    [
      bookingId,
      JSON.stringify({
        staffName: contract.staffName ?? null,
        staffMasterId: contract.staffMasterId ?? null,
        roomName: contract.roomName ?? null,
        roomMasterId: contract.roomMasterId ?? null,
        locationName: contract.locationName ?? contract.roomName ?? null,
      }),
      momentId,
    ]
  );
}

/** Contract patch a finalized charge applies to its booking (null when nothing changes). */
export function consumerCompletionPatch(
  booking: Pick<OperatingEventRow, 'eventType' | 'contract'> | null | undefined,
  completedAt: string
): Record<string, unknown> | null {
  if (!booking || booking.eventType !== 'APPOINTMENT') return null;
  const status = booking.contract?.appointmentStatus;
  if (status === 'CANCELLED' || status === 'NO_SHOW') return null;
  const held = booking.contract?.holdStatus === 'HELD';
  if (status === 'COMPLETED' && !held) return null;
  return {
    appointmentStatus: 'COMPLETED',
    completedAt: booking.contract?.completedAt ?? completedAt,
    ...(held ? { holdStatus: 'RELEASED' } : {}),
  };
}

async function completeConsumerBooking(
  client: PoolClient,
  momentId: string,
  bookingId: string,
  existing: OperatingEventRow[],
  occurredAt: string | null
): Promise<void> {
  const booking = existing.find((row) => row.operatingEventId === bookingId) ?? null;
  const patch = consumerCompletionPatch(booking, occurredAt ?? new Date().toISOString());
  if (!patch) return;
  await client.query(
    `UPDATE business.operating_event
        SET payload = jsonb_set(
          COALESCE(payload, '{}'::jsonb),
          '{contract}',
          COALESCE(payload->'contract', '{}'::jsonb) || $2::jsonb,
          true
        ),
            version = version + 1
      WHERE operating_event_id = $1 AND moment_id = $3 AND event_type = 'APPOINTMENT'`,
    [bookingId, JSON.stringify(patch), momentId]
  );
}

/** Children (collections, deposits, credits) of a corrected row move to the live correction. */
async function reparentConsumerChildren(
  client: PoolClient,
  momentId: string,
  fromId: string,
  toId: string
): Promise<void> {
  await client.query(
    `UPDATE business.operating_event
        SET parent_event_id = $3,
            payload = CASE
              WHEN jsonb_typeof(payload->'contract'->'allocations') = 'array' THEN jsonb_set(
                payload,
                '{contract,allocations}',
                (SELECT COALESCE(jsonb_agg(
                   CASE WHEN a->>'sourceId' = $2 THEN jsonb_set(a, '{sourceId}', to_jsonb($3::text)) ELSE a END
                 ), '[]'::jsonb)
                 FROM jsonb_array_elements(payload->'contract'->'allocations') a),
                true
              )
              ELSE payload
            END,
            version = version + 1
      WHERE moment_id = $1 AND parent_event_id = $2
        AND operating_event_id <> $3 AND event_type <> 'REVERSAL'`,
    [momentId, fromId, toId]
  );
}

/**
 * Settlement a just-approved Consumer SERVICE charge still needs: balance received above any
 * applied deposit, the part-paid amount, or the whole charge when received in full.
 */
export function consumerApprovalSettlement(
  row: OperatingEventRow,
  history: OperatingEventRow[]
): string | null {
  if (row.eventType !== 'SERVICE' || isParkedRetailSale(row)) return null;
  const amount = Number(row.amount ?? 0);
  if (!(amount > 0)) return null;
  const received = Number(row.contract?.receivedAmount ?? (row.paymentStatus === 'COLLECTED' ? amount : 0));
  const advance = appliedAdvance(row, history);
  const already = history
    .filter((child) => child.eventType === 'COLLECTION' && child.parentEventId === row.operatingEventId && isLiveRetailRow(child))
    .reduce((total, child) => total + Number(child.amount ?? 0), 0);
  const credit = Number(row.contract?.customerCreditApplied ?? 0);
  const due = Math.min(amount, received) - advance - credit - already;
  return due > 0.00005 ? due.toFixed(4) : null;
}

async function afterConsumerApproval(
  client: PoolClient,
  ctx: RequestContext,
  args: { companyId: string; momentId: string; eventId: string; currency: string }
): Promise<void> {
  const history = await loadManufacturingHistory(client, args.momentId);
  const row = history.find((event) => event.operatingEventId === args.eventId);
  if (!row) return;
  if (row.eventType === 'UPDATE' && row.contract?.updateType === 'STAFF_ROOM' && row.parentEventId) {
    await applyConsumerStaffRoomTransfer(client, args.momentId, row.parentEventId, row.contract);
    return;
  }
  if (row.eventType !== 'SERVICE') return;
  const settle = consumerApprovalSettlement(row, history);
  if (settle) {
    const childId = await ensureSettlement(client, ctx, args.momentId, args.companyId, args.currency, {
      eventId: row.operatingEventId,
      eventType: 'SERVICE',
      title: row.title,
      amount: settle,
      paymentStatus: 'COLLECTED',
      approvalStatus: 'APPROVED',
      counterpartyName: row.counterpartyName ?? null,
      occurredAt: row.occurredAt,
    });
    if (childId) {
      await syncFinancialEffectsFromOperatingEvent(client, {
        companyId: args.companyId,
        momentId: args.momentId,
        eventId: childId,
        eventType: 'COLLECTION',
        amount: settle,
        currencyCode: args.currency,
        paymentStatus: 'COLLECTED',
        approvalStatus: 'APPROVED',
        parentEventId: row.operatingEventId,
      });
    }
  }
  if (row.parentEventId) {
    await completeConsumerBooking(client, args.momentId, row.parentEventId, history, row.occurredAt);
  }
}

async function ensureSettlement(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  companyId: string,
  currency: string,
  source: {
    eventId: string;
    eventType: string;
    title: string;
    amount: string | null;
    paymentStatus: string;
    approvalStatus: string;
    counterpartyName: string | null;
    occurredAt: string | null;
  }
): Promise<string | null> {
  if (source.approvalStatus === 'PENDING' || source.approvalStatus === 'REJECTED' || !source.amount) return null;
  const childType =
    (source.eventType === 'SALE' || source.eventType === 'SERVICE') && source.paymentStatus === 'COLLECTED'
      ? 'COLLECTION'
      : (source.eventType === 'PURCHASE' || source.eventType === 'SPEND' || source.eventType === 'VENDOR_COST') &&
          source.paymentStatus === 'PAID'
        ? 'PAYMENT'
        : null;
  if (!childType) return null;
  const found = await client.query<{ operating_event_id: string }>(
    `SELECT operating_event_id FROM business.operating_event
     WHERE moment_id = $1 AND parent_event_id = $2 AND event_type = $3
     LIMIT 1`,
    [momentId, source.eventId, childType]
  );
  if (found.rows[0]) return found.rows[0].operating_event_id;
  const inserted = await client.query<{ operating_event_id: string }>(
    `INSERT INTO business.operating_event (
       moment_id, company_id, actor_user_id, event_type, title, note, amount, currency_code,
       counterparty_name, channel_name, payment_relevance, payment_status, approval_status,
       submitted_by_user_id, occurred_at, parent_event_id, quantity, payload
     ) VALUES (
       $1,$2,$3,$4,$5,NULL,$6,$7,$8,NULL,$9,$10,'NONE',$3,
       COALESCE($11::timestamptz, now()), $12, NULL, '{}'::jsonb
     )
     RETURNING operating_event_id`,
    [
      momentId,
      companyId,
      ctx.userId,
      childType,
      childType === 'COLLECTION' ? `Collected · ${source.title}` : `Paid · ${source.title}`,
      source.amount,
      currency,
      source.counterpartyName,
      childType === 'COLLECTION' ? 'RECEIVABLE' : 'PAYABLE',
      childType === 'COLLECTION' ? 'COLLECTED' : 'PAID',
      source.occurredAt,
      source.eventId,
    ]
  );
  return inserted.rows[0]?.operating_event_id ?? null;
}

export function assertOperatingActivate(familyCode: string): void {
  if (isLegacyBusinessFamily(familyCode)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Team & Work, Money & Cash Flow, and Daily Business are retired. Create a Marketing, Trading, Retail, or Manufacturing moment.',
      400
    );
  }
  if (!isOperatingFamily(familyCode)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown business setup: ${familyCode}`, 400);
  }
}

export async function insertReportingCadenceActivity(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  companyId: string,
  prefs: OperatingPreferences
): Promise<void> {
  if (prefs.subtype !== 'CLIENT_CAMPAIGN' || !prefs.reportingCadence) return;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(prefs.startDate) ? prefs.startDate : new Date().toISOString().slice(0, 10);
  const shift = prefs.reportingCadence === 'WEEKLY' ? 7 : prefs.reportingCadence === 'MONTHLY' ? 30 : 14;
  const due = new Date(`${start}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + shift);
  const dueAt = due.toISOString().slice(0, 10);
  await client.query(
    `INSERT INTO business.operating_event (
       moment_id, company_id, actor_user_id, event_type, title, note, currency_code,
       payment_relevance, payment_status, approval_status, submitted_by_user_id, occurred_at, payload
     ) VALUES (
       $1,$2,$3,'ACTIVITY',$4,$5,$6,'NONE','NONE','NONE',$3, now(), $7::jsonb
     )`,
    [
      momentId,
      companyId,
      ctx.userId,
      'Client report',
      `${prefs.reportingCadence.toLowerCase()} reporting reminder. This does not submit a report.`,
      prefs.currency || 'INR',
      JSON.stringify({ activityStatus: 'OPEN', dueAt, reportingCadence: prefs.reportingCadence }),
    ]
  );
}

export function momentTypeForActivate(familyCode: string, requested: string | undefined, subtype: string): string {
  const code = (requested ?? subtype).toUpperCase();
  if (!isOperatingSubtype(code) || familyForSubtype(code)?.familyCode !== familyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Subtype does not belong to this moment.', 400);
  }
  return code;
}

export { normalizeOperatingPreferences };
