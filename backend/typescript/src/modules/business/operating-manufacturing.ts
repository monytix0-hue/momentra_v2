/**
 * Standard production and made-to-order rules on the existing operating event.
 * An order is not a sale. Recorded output is not accepted stock. A receipt is not a purchase twice.
 */

import type { OperatingContract } from './operating-retail-contract';
import { stampPostedGst, type GstPostingContext } from './operating-gst';

export const MANUFACTURING_SUBTYPES = ['STANDARD_PRODUCTION', 'MADE_TO_ORDER'] as const;

export interface ManufacturingLine {
  itemName: string;
  quantity?: string | null;
  unit?: string | null;
  unitPrice?: string | null;
  masterId?: string | null;
  /** P1: batch / lot carried on a sale or delivery line. */
  batchNumber?: string | null;
  batchMasterId?: string | null;
}

export interface ManufacturingEvent {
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
  lines?: ManufacturingLine[] | null;
  contract?: OperatingContract | null;
  rejectedQuantity?: string | null;
  dueAt?: string | null;
  /** `SUPERSEDED` after an append-only correction; never live. */
  ledgerStatus?: string | null;
  /** `CANCELLED` once voided; never live. */
  activityStatus?: string | null;
  /** Server insert time — hold ordering uses this, never the back-datable `occurredAt`. */
  createdAt?: string | null;
  version?: number | null;
}

export interface ManufacturingWrite {
  eventType: string;
  title: string;
  amount: string | null;
  counterpartyName?: string | null;
  channelName?: string | null;
  occurredAt?: string | null;
  parentEventId?: string | null;
  quantity?: string | null;
  dueAt?: string | null;
  lines?: ManufacturingLine[] | null;
  contract?: OperatingContract | null;
  unit?: string | null;
  rejectedQuantity?: string | null;
  gst?: GstPostingContext | null;
  subtype?: string | null;
  /** P1: `prefs.quoteValidity` parsed to days (null = no default expiry). */
  quoteValidityDays?: number | null;
  /** P1: "now" for quote expiry (ISO); defaults to the wall clock. */
  asOf?: string | null;
  /** P1: id of the row being revised (PATCH), so its own supersede link re-validates cleanly. */
  selfId?: string | null;
}

export interface ManufacturingWriteResult {
  ok: true;
  paymentStatus: string;
  amount: string | null;
  parentEventId: string | null;
  quantity: string | null;
  contract: OperatingContract;
  settleChild: { type: 'COLLECTION' | 'PAYMENT'; amount: string } | null;
  /** Server-owned contract patch for the parent (e.g. a purchase fully received by its receipts). */
  parentPatch?: { eventId: string; contract: Partial<OperatingContract> } | null;
}

export interface ManufacturingStock {
  item: string;
  unit: string | null;
  kind: 'MATERIAL' | 'FINISHED';
  onHand: number;
  /** P1: present when the position is keyed by a master (legacy name-only rows fold into it). */
  masterId?: string;
  /** P1: per-location balances; present only once a movement for this position is location-tagged. */
  locations?: ManufacturingLocationBalance[];
}

export interface ManufacturingLocationBalance {
  /** Location master id, or null for the untagged ("Unassigned") bucket. */
  locationId: string | null;
  locationName: string | null;
  onHand: number;
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function money(value: number): string {
  return value.toFixed(4);
}

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

function named(value: string | null | undefined): boolean {
  return String(value ?? '').trim().length > 0;
}

const QTY_EPS = 0.00005;

/**
 * One live filter for Manufacturing validators, stock, the inventory bridge, and Story.
 * Pending / rejected approvals, cancelled payments, superseded originals, reversal rows,
 * and voided (activity CANCELLED) rows never count.
 */
export function isLiveManufacturingRow(row: {
  eventType: string;
  approvalStatus: string;
  paymentStatus: string;
  ledgerStatus?: string | null;
  activityStatus?: string | null;
}): boolean {
  if (row.approvalStatus === 'PENDING' || row.approvalStatus === 'REJECTED') return false;
  if (row.paymentStatus === 'CANCELLED') return false;
  const ledger = String(row.ledgerStatus ?? '').toUpperCase();
  if (ledger === 'SUPERSEDED' || ledger === 'REVERSED') return false;
  if (String(row.eventType ?? '').toUpperCase() === 'REVERSAL') return false;
  const activity = String(row.activityStatus ?? '').toUpperCase();
  if (activity === 'CANCELLED' || activity === 'VOIDED') return false;
  return true;
}

function live(row: ManufacturingEvent): boolean {
  return isLiveManufacturingRow(row);
}

/** Insert-time tiebreak (then id) only when both rows carry server `createdAt`; else keep input order. */
function insertOrder(a: ManufacturingEvent, b: ManufacturingEvent): number {
  if (!a.createdAt || !b.createdAt) return 0;
  return a.createdAt.localeCompare(b.createdAt) || a.operatingEventId.localeCompare(b.operatingEventId);
}

/** Hold / release order: server insert time, then id. Back-dated rows cannot reorder a hold. */
export function manufacturingHoldOrder(a: ManufacturingEvent, b: ManufacturingEvent): number {
  if (a.createdAt && b.createdAt) return insertOrder(a, b);
  return a.occurredAt.localeCompare(b.occurredAt);
}

/** Stock replay order: business date, then insert time, then id (stable for same-instant rows). */
export function manufacturingChronology(a: ManufacturingEvent, b: ManufacturingEvent): number {
  return a.occurredAt.localeCompare(b.occurredAt) || insertOrder(a, b);
}

export function isManufacturingSubtype(subtype: string | null | undefined): boolean {
  return (MANUFACTURING_SUBTYPES as readonly string[]).includes(String(subtype ?? '').toUpperCase());
}

/** HOLD → UPDATE{holdStatus}; TRANSFER → STOCK{stockAction:TRANSFER}. REPRINT is a read. */
export const MANUFACTURING_UTILITIES: Record<string, { eventType: string }> = {
  HOLD: { eventType: 'UPDATE' },
  TRANSFER: { eventType: 'STOCK' },
  ISSUE: { eventType: 'UPDATE' },
};

export const STANDARD_HOLD_BLOCK_MESSAGE =
  'Work order is on hold — no production or cost posting while held';
export const MTO_HOLD_BLOCK_MESSAGE = 'Job is on hold — no production or cost posting while held';

export type ManufacturingFieldKey =
  | 'holdStatus'
  | 'parentEventId'
  | 'quotationStatus'
  | 'transferFromName'
  | 'transferToName'
  | 'stockDisposition'
  | 'quantity'
  | 'title'
  | 'amount'
  | 'productionStatus';

const FIELD_FOR_MESSAGE: Array<[RegExp, ManufacturingFieldKey]> = [
  [/cannot move from|its status cannot change|cannot be put on hold/i, 'productionStatus'],
  [/quote has expired|quotation this order revises|already confirmed — revise|quotation was already revised|valid-until/i, 'quotationStatus'],
  [/work order is cancelled|order is cancelled — a job/i, 'parentEventId'],
  [/on hold — no production or cost posting while held/i, 'holdStatus'],
  [/already on hold/i, 'holdStatus'],
  [/is not on hold/i, 'holdStatus'],
  [/reason for the hold/i, 'holdStatus'],
  [/choose (a confirmed job|the work order or job)/i, 'parentEventId'],
  [/requires a confirmed customer order/i, 'parentEventId'],
  [/produce against a confirmed job/i, 'parentEventId'],
  [/standard production does not use a quotation/i, 'quotationStatus'],
  [/choose a from location/i, 'transferFromName'],
  [/choose a to location/i, 'transferToName'],
  [/from and to locations must be different/i, 'transferToName'],
  [/job is cancelled/i, 'parentEventId'],
  [/received quantity cannot exceed|already fully received|live purchase to receive/i, 'quantity'],
  [/returned quantity cannot exceed/i, 'quantity'],
  [/credit cannot exceed|applied amount cannot exceed|apply the original advance|allocation cannot exceed/i, 'amount'],
  [/disposition|rework|scrap|job work|reserve/i, 'stockDisposition'],
];

export function manufacturingFieldErrors(
  message: string | null | undefined
): Partial<Record<ManufacturingFieldKey, string>> | null {
  const text = String(message ?? '').trim();
  if (!text) return null;
  const hit = FIELD_FOR_MESSAGE.find(([pattern]) => pattern.test(text));
  return hit ? { [hit[1]]: text } : null;
}

export function isMadeToOrder(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === 'MADE_TO_ORDER';
}

export function holdBlockMessage(subtype: string | null | undefined): string {
  return isMadeToOrder(subtype) ? MTO_HOLD_BLOCK_MESSAGE : STANDARD_HOLD_BLOCK_MESSAGE;
}

function holdStatusOf(row: ManufacturingEvent): 'HELD' | 'RELEASED' | null {
  const status = row.contract?.holdStatus;
  return status === 'HELD' || status === 'RELEASED' ? status : null;
}

/** Latest HOLD/RELEASE for this work order or job wins. */
export function manufacturingHoldActive(
  events: ManufacturingEvent[],
  parentId: string | null | undefined
): boolean {
  if (!parentId) return false;
  const rows = events
    .filter((row) => live(row) && holdStatusOf(row) && (row.parentEventId === parentId || row.operatingEventId === parentId))
    .sort(manufacturingHoldOrder);
  const last = rows[rows.length - 1];
  return last ? holdStatusOf(last) === 'HELD' : false;
}

function ancestorIds(id: string | null | undefined, events: ManufacturingEvent[]): string[] {
  const out: string[] = [];
  let current = id ?? null;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    out.push(current);
    current = events.find((row) => row.operatingEventId === current)?.parentEventId ?? null;
  }
  return out;
}

export function manufacturingWriteLinkedToHold(
  parentEventId: string | null | undefined,
  events: ManufacturingEvent[]
): string | null {
  for (const id of ancestorIds(parentEventId, events)) {
    if (manufacturingHoldActive(events, id)) return id;
  }
  return null;
}

function isConfirmedCustomerOrder(row: ManufacturingEvent | null | undefined): boolean {
  if (!row || row.eventType !== 'CUSTOMER_ORDER' || !live(row)) return false;
  if (row.contract?.orderStatus === 'CANCELLED') return false;
  const quote = row.contract?.quotationStatus;
  if (quote && quote !== 'ACCEPTED') return false;
  return true;
}

export function isConfirmedMtoJob(
  parent: ManufacturingEvent | null | undefined,
  events: ManufacturingEvent[]
): boolean {
  if (!parent || !live(parent)) return false;
  if (isConfirmedCustomerOrder(parent)) return true;
  if (parent.eventType === 'UPDATE' || parent.eventType === 'PRODUCTION') {
    const ancestor = ancestorIds(parent.parentEventId, events)
      .map((id) => events.find((row) => row.operatingEventId === id) ?? null)
      .find((row) => isConfirmedCustomerOrder(row));
    if (ancestor) return true;
    // An open job UPDATE may itself be the job record hanging off a confirmed order.
    if (parent.eventType === 'UPDATE' && isConfirmedCustomerOrder(events.find((row) => row.operatingEventId === parent.parentEventId) ?? null)) {
      return true;
    }
  }
  return false;
}

const HOLDABLE_PARENTS = new Set(['CUSTOMER_ORDER', 'PRODUCTION', 'UPDATE']);
const HELD_BLOCKED_TYPES = new Set(['PRODUCTION', 'STOCK', 'SPEND', 'PURCHASE']);

function validateHold(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const wanted = contract.holdStatus === 'RELEASED' ? 'RELEASED' : 'HELD';
  contract.holdStatus = wanted;
  if (!named(input.parentEventId)) return fail('Choose the work order or job to hold.');
  const parent = existing.find((row) => row.operatingEventId === input.parentEventId) ?? null;
  if (!parent || !HOLDABLE_PARENTS.has(parent.eventType)) {
    return fail('Choose the work order or job to hold.');
  }
  const held = manufacturingHoldActive(existing, input.parentEventId);
  const entity = isMadeToOrder(input.subtype) ? 'Job' : 'Work order';
  if (wanted === 'HELD' && JOB_PARENT_TYPES.has(parent.eventType)) {
    const status = manufacturingJobStatus(parent.operatingEventId, existing);
    if (status === 'COMPLETED' || status === 'CANCELLED') {
      return fail(`${entity} is ${status === 'COMPLETED' ? 'completed' : 'cancelled'} — it cannot be put on hold.`);
    }
  }
  if (wanted === 'HELD' && held) return fail(`${entity} is already on hold.`);
  if (wanted === 'RELEASED' && !held) return fail(`${entity} is not on hold.`);
  const reason = String(contract.holdReason ?? input.title ?? '').trim();
  if (wanted === 'HELD' && !reason) return fail('Add a reason for the hold.');
  if (wanted === 'HELD' && !named(contract.holdReason)) contract.holdReason = reason;
  contract.productionStatus = wanted === 'HELD' ? 'ON_HOLD' : contract.productionStatus ?? 'IN_PROGRESS';
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: input.parentEventId ?? null,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function assertNotHeld(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[]
): { ok: false; message: string } | null {
  if (!HELD_BLOCKED_TYPES.has(input.eventType)) return null;
  if (input.eventType === 'STOCK' && (input.contract?.holdStatus === 'HELD' || input.contract?.holdStatus === 'RELEASED')) {
    return null;
  }
  const held = manufacturingWriteLinkedToHold(input.parentEventId, existing);
  if (!held) return null;
  return fail(holdBlockMessage(input.subtype));
}

function validateReturn(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (!parent || (parent.eventType !== 'SALE' && parent.eventType !== 'INVOICE') || !live(parent)) {
    return fail('Link the credit note to a posted invoice.');
  }
  const amount = num(input.amount);
  if (!(amount > 0)) return fail('Credit amount is required.');
  const priorCredits = existing.filter(
    (row) => row.eventType === 'RETURN' && live(row) && row.parentEventId === parent.operatingEventId
  );
  const creditable = num(parent.amount) - priorCredits.reduce((total, row) => total + num(row.amount), 0);
  if (amount - creditable > QTY_EPS) return fail('Credit cannot exceed the invoice value not yet credited.');
  const invoicedQty = num(parent.quantity);
  const returnedQty = num(input.quantity);
  if (invoicedQty > 0 && returnedQty > 0) {
    const priorQty = priorCredits.reduce((total, row) => total + num(row.quantity), 0);
    if (priorQty + returnedQty - invoicedQty > QTY_EPS) return fail('Returned quantity cannot exceed the invoiced quantity.');
  }
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: money(amount),
    parentEventId: parent.operatingEventId,
    quantity: input.quantity ?? null,
    contract,
    settleChild: null,
  };
}

function validateDisposition(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const disposition = contract.stockDisposition;
  if (!disposition) return fail('Choose a rework, scrap, job work, or reserve action.');
  if (!named(input.title)) return fail('Item is required.');
  const qty = num(input.quantity ?? contract.acceptedQuantity);
  if (!(qty > 0)) return fail('Quantity is required.');
  if (disposition === 'JOB_WORK' && input.amount && num(input.amount) > 0) {
    return fail('Job work is a custody move — it does not post revenue.');
  }
  if ((disposition === 'REWORK' || disposition === 'SCRAP') && input.parentEventId) {
    const parent = existing.find((row) => row.operatingEventId === input.parentEventId) ?? null;
    if (parent?.eventType === 'PRODUCTION') {
      const rejected = num(parent.rejectedQuantity);
      if (rejected > 0 && qty - rejected > 0.00005) {
        return fail('Rework or scrap cannot exceed the rejected quantity.');
      }
    }
  }
  // RESERVE / RELEASE: on-hand unchanged; JOB_WORK: not a sale. Persist only.
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: input.parentEventId ?? null,
    quantity: money(qty),
    contract,
    settleChild: null,
  };
}

export function recordedOutput(row: ManufacturingEvent): number {
  if (row.quantity != null && row.quantity !== '') return num(row.quantity);
  return num(row.amount);
}

/** Finished stock and the accepted-units target use only an explicit accepted quantity. */
export function explicitAccepted(row: ManufacturingEvent): number | null {
  const raw = row.contract?.acceptedQuantity;
  if (raw == null || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function share(row: ManufacturingEvent, parentId: string): number {
  const parts = row.contract?.allocations ?? [];
  if (parts.length > 0) {
    return parts.reduce((total, part) => (part.sourceId === parentId ? total + num(part.amount) : total), 0);
  }
  return row.parentEventId === parentId ? num(row.amount) : 0;
}

function remaining(row: ManufacturingEvent, events: ManufacturingEvent[], childType: 'COLLECTION' | 'PAYMENT'): number {
  if (!live(row) || ['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED'].includes(row.paymentStatus)) return 0;
  const used = events.reduce((total, child) => {
    if (child.eventType !== childType || !live(child)) return total;
    return total + share(child, row.operatingEventId);
  }, 0);
  const credited = events.reduce((total, child) => {
    if (child.eventType !== 'RETURN' || !live(child) || child.parentEventId !== row.operatingEventId) return total;
    return total + num(child.amount);
  }, 0);
  return Math.max(0, num(row.amount) - used - credited);
}

export function validateManufacturingWrite(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[]
): ManufacturingWriteResult | { ok: false; message: string } {
  const contract: OperatingContract = { ...(input.contract ?? {}) };
  const isHoldWrite =
    input.eventType === 'HOLD' ||
    ((input.eventType === 'UPDATE' || input.eventType === 'ISSUE') &&
      (contract.holdStatus === 'HELD' || contract.holdStatus === 'RELEASED'));
  if (isHoldWrite) return validateHold(input, existing, contract);
  const blocked = assertNotHeld(input, existing);
  if (blocked) return blocked;
  if (input.eventType === 'CUSTOMER_ORDER') return validateOrder(input, existing, contract);
  if (input.eventType === 'UPDATE' && contract.productionStatus) {
    const refused = validateJobStatusWrite(input, existing, contract);
    if (refused) return refused;
  }
  if (input.eventType === 'PURCHASE') return validatePurchase(input, existing, contract);
  if (input.eventType === 'PRODUCTION') return validateProduction(input, existing, contract);
  if (input.eventType === 'SALE') return validateSale(input, existing, contract);
  if (input.eventType === 'DELIVERY') return validateDelivery(input, existing, contract);
  if (input.eventType === 'COLLECTION') return validateCollection(input, existing, contract);
  if (input.eventType === 'RETURN') return validateReturn(input, existing, contract);
  if (input.eventType === 'STOCK' && contract.stockDisposition) {
    return validateDisposition(input, existing, contract);
  }
  if (input.eventType === 'PAYMENT') return validatePayment(input, existing, contract);
  if (input.eventType === 'SPEND') return validateSpend(input, contract);
  if (input.eventType === 'STOCK') return validateStock(input, contract);
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: input.amount ?? null,
    parentEventId: input.parentEventId ?? null,
    quantity: input.quantity ?? null,
    contract,
    settleChild: null,
  };
}

export function postedValue(row: ManufacturingEvent): number {
  const taxable = row.contract?.gst?.taxableAmount;
  if (taxable != null && taxable !== '') return num(taxable);
  return num(row.amount);
}

function withPostedGst(
  input: ManufacturingWrite,
  contract: OperatingContract,
  side: 'SALE' | 'PURCHASE',
  entered: number
): { ok: true; amount: number } | { ok: false; message: string } {
  return stampPostedGst({
    gst: input.gst,
    side,
    entered,
    title: input.title,
    lines: (input.lines ?? []).map((line) => ({ ...line, gstRate: contract.gstRate, taxMode: contract.taxMode === 'NOT_CONFIGURED' ? null : contract.taxMode })),
    partyState: contract.placeOfSupply,
    contract,
  });
}

export const QUOTE_EXPIRED_MESSAGE = 'This quote has expired — revise it before confirming.';
export const ORDER_CANCEL_BLOCK_MESSAGE = 'This order has a live invoice or delivery — void them before cancelling.';

/** Rows that carry a job / work-order lifecycle (`productionStatus`). */
const JOB_PARENT_TYPES = new Set(['UPDATE', 'CUSTOMER_ORDER']);

export type ManufacturingJobStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'BLOCKED' | 'CANCELLED';

/**
 * P1 job / work-order lifecycle. PLANNED → IN_PROGRESS → COMPLETED | ON_HOLD | BLOCKED | CANCELLED;
 * ON_HOLD / BLOCKED resume to IN_PROGRESS; COMPLETED and CANCELLED are terminal.
 */
export const MANUFACTURING_JOB_TRANSITIONS: Record<ManufacturingJobStatus, ManufacturingJobStatus[]> = {
  PLANNED: ['IN_PROGRESS', 'ON_HOLD', 'BLOCKED', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'ON_HOLD', 'BLOCKED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const JOB_STATUS_LABEL: Record<ManufacturingJobStatus, string> = {
  PLANNED: 'planned',
  IN_PROGRESS: 'in progress',
  COMPLETED: 'completed',
  ON_HOLD: 'on hold',
  BLOCKED: 'blocked',
  CANCELLED: 'cancelled',
};

/** Null when `from → to` is allowed (same status is an idempotent no-op); else the refusal message. */
export function manufacturingJobTransitionError(
  from: string | null | undefined,
  to: string | null | undefined,
  subtype?: string | null
): string | null {
  if (!to || !from || from === to) return null;
  const allowed = MANUFACTURING_JOB_TRANSITIONS[from as ManufacturingJobStatus];
  const target = to as ManufacturingJobStatus;
  if (!allowed || !(target in MANUFACTURING_JOB_TRANSITIONS)) return null;
  if (allowed.includes(target)) return null;
  const entity = isMadeToOrder(subtype) ? 'Job' : 'Work order';
  if (allowed.length === 0) return `${entity} is ${JOB_STATUS_LABEL[from as ManufacturingJobStatus]} — its status cannot change.`;
  return `${entity} cannot move from ${JOB_STATUS_LABEL[from as ManufacturingJobStatus]} to ${JOB_STATUS_LABEL[target]}.`;
}

function isStatusUpdateRow(row: ManufacturingEvent): boolean {
  if (row.eventType !== 'UPDATE' || !live(row)) return false;
  const contract = row.contract ?? {};
  if (contract.holdStatus === 'HELD' || contract.holdStatus === 'RELEASED') return true;
  if (!contract.productionStatus) return false;
  // A PLANNED child without updateType STATUS opens a (sub)job; it does not restate the parent's status.
  return contract.updateType === 'STATUS' || contract.productionStatus !== 'PLANNED';
}

/**
 * Effective lifecycle status of a job (CUSTOMER_ORDER / open-job UPDATE / Standard work order UPDATE):
 * its own `productionStatus`, then the latest live status UPDATE (incl. hold / release) under it.
 * A cancelled order is CANCELLED; recorded production promotes PLANNED to IN_PROGRESS.
 */
export function manufacturingJobStatus(jobId: string, events: ManufacturingEvent[]): ManufacturingJobStatus | null {
  const job = events.find((row) => row.operatingEventId === jobId) ?? null;
  if (!job || !JOB_PARENT_TYPES.has(job.eventType)) return null;
  if (job.eventType === 'CUSTOMER_ORDER') {
    const order = String(job.contract?.orderStatus ?? '').toUpperCase();
    if (order === 'CANCELLED' || order === 'CANCELED') return 'CANCELLED';
  }
  let status = (job.contract?.productionStatus ?? null) as ManufacturingJobStatus | null;
  const updates = events
    .filter((row) => row.parentEventId === jobId && row.operatingEventId !== jobId && isStatusUpdateRow(row))
    .sort(manufacturingHoldOrder);
  const last = updates[updates.length - 1];
  if (last?.contract?.productionStatus) status = last.contract.productionStatus as ManufacturingJobStatus;
  if (!status || status === 'PLANNED') {
    const produced = events.some((row) => row.eventType === 'PRODUCTION' && row.parentEventId === jobId && live(row));
    if (produced) return 'IN_PROGRESS';
  }
  return status ?? 'PLANNED';
}

/** UPDATE with a `productionStatus`: opening a job, or a status move on its parent job / work order. */
function validateJobStatusWrite(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): { ok: false; message: string } | null {
  if (!input.parentEventId) return null;
  const parent = existing.find((row) => row.operatingEventId === input.parentEventId) ?? null;
  if (!parent || !JOB_PARENT_TYPES.has(parent.eventType)) return null;
  const to = contract.productionStatus ?? null;
  const opening = to === 'PLANNED' && contract.updateType !== 'STATUS';
  const from = manufacturingJobStatus(parent.operatingEventId, existing);
  if (opening) {
    if (from === 'CANCELLED') return fail('This order is cancelled — a job cannot be opened against it.');
    return null;
  }
  const message = manufacturingJobTransitionError(from, to, input.subtype);
  return message ? fail(message) : null;
}

/** P1: live invoices or deliveries (incl. deliveries under its invoices) that block cancelling an order. */
export function manufacturingOrderCancelBlockers(orderId: string, events: ManufacturingEvent[]): ManufacturingEvent[] {
  const sales = events.filter(
    (row) => live(row) && (row.eventType === 'SALE' || row.eventType === 'INVOICE') && row.parentEventId === orderId
  );
  const saleIds = new Set(sales.map((row) => row.operatingEventId));
  const deliveries = events.filter(
    (row) =>
      live(row) &&
      row.eventType === 'DELIVERY' &&
      (row.parentEventId === orderId || (row.parentEventId != null && saleIds.has(row.parentEventId)))
  );
  return [...sales, ...deliveries];
}

/** `quoteValidity` setup text ("15", "15 days", "2 weeks", "1 month") → days; null when unset or unreadable. */
export function manufacturingQuoteValidityDays(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
  const text = String(raw ?? '').trim().toLowerCase();
  const match = /^(\d{1,4})\s*(d|day|days|w|wk|week|weeks|m|mo|month|months)?\b/.exec(text);
  if (!match) return null;
  const n = Number(match[1]);
  if (!(n > 0)) return null;
  const unit = match[2] ?? 'd';
  if (unit.startsWith('w')) return n * 7;
  if (unit.startsWith('m')) return n * 30;
  return n;
}

/** Last valid day (YYYY-MM-DD) of a quote: explicit `quoteValidUntil`, else quote date + validity days. */
export function manufacturingQuoteExpiry(
  row: Pick<ManufacturingEvent, 'occurredAt' | 'contract'>,
  validityDays: number | null | undefined
): string | null {
  const explicit = row.contract?.quoteValidUntil;
  if (explicit && /^\d{4}-\d{2}-\d{2}/.test(explicit)) return explicit.slice(0, 10);
  if (!validityDays || !(validityDays > 0) || !row.occurredAt) return null;
  const start = new Date(`${row.occurredAt.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return null;
  start.setUTCDate(start.getUTCDate() + validityDays);
  return start.toISOString().slice(0, 10);
}

/** Read-time quotation status: an open (DRAFT / SENT) quote past its expiry day reads EXPIRED. */
export function manufacturingEffectiveQuotationStatus(
  row: Pick<ManufacturingEvent, 'occurredAt' | 'contract'>,
  validityDays: number | null | undefined,
  asOf: string | Date
): OperatingContract['quotationStatus'] {
  const status = row.contract?.quotationStatus ?? null;
  if (status !== 'DRAFT' && status !== 'SENT') return status;
  const expiry = manufacturingQuoteExpiry(row, validityDays);
  const today = (typeof asOf === 'string' ? asOf : asOf.toISOString()).slice(0, 10);
  return expiry && today > expiry ? 'EXPIRED' : status;
}

/** An open quote counts toward open-quote tiles: live, DRAFT/SENT, not superseded, not expired. */
export function manufacturingIsOpenQuote(
  row: ManufacturingEvent,
  validityDays: number | null | undefined,
  asOf: string | Date
): boolean {
  if (row.eventType !== 'CUSTOMER_ORDER' || !live(row)) return false;
  if (row.contract?.supersededByEventId) return false;
  const status = manufacturingEffectiveQuotationStatus(row, validityDays, asOf);
  return status === 'DRAFT' || status === 'SENT';
}

/**
 * PATCH confirm of a quote (quotationStatus → ACCEPTED): refused when the stored quote reads EXPIRED,
 * unless the same PATCH explicitly revises it (a new `quoteValidUntil` on/after today, or a new value).
 */
export function manufacturingConfirmExpiredQuoteError(
  current: ManufacturingEvent,
  patch: { amount?: string | null; contract?: Partial<OperatingContract> | null },
  validityDays: number | null | undefined,
  asOf: string | Date
): string | null {
  if (current.eventType !== 'CUSTOMER_ORDER') return null;
  if (patch.contract?.quotationStatus !== 'ACCEPTED') return null;
  if (manufacturingEffectiveQuotationStatus(current, validityDays, asOf) !== 'EXPIRED') return null;
  const today = (typeof asOf === 'string' ? asOf : asOf.toISOString()).slice(0, 10);
  const newExpiry = patch.contract?.quoteValidUntil ? String(patch.contract.quoteValidUntil).slice(0, 10) : '';
  if (newExpiry && newExpiry >= today) return null;
  const before = current.amount ?? current.contract?.estimatedAmount ?? null;
  if (patch.amount != null && patch.amount !== '' && (before == null || Math.abs(num(patch.amount) - num(before)) > 0.005)) return null;
  return QUOTE_EXPIRED_MESSAGE;
}

function validateOrder(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  if (input.subtype === 'STANDARD_PRODUCTION' && contract.quotationStatus) {
    return fail('Standard production does not use a quotation.');
  }
  if (!named(input.counterpartyName)) return fail('Buyer is required.');
  if (contract.quoteValidUntil != null && contract.quoteValidUntil !== '') {
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(contract.quoteValidUntil))) return fail('Quote valid-until must be a date.');
    contract.quoteValidUntil = String(contract.quoteValidUntil).slice(0, 10);
  }
  // P1 quote revise / confirm-as-new-row: the prior quote is closed (superseded) by this order.
  const legacyParent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  const priorId =
    contract.supersedesQuotationId ??
    (legacyParent?.eventType === 'CUSTOMER_ORDER' && legacyParent.contract?.quotationStatus && legacyParent.contract.quotationStatus !== 'ACCEPTED'
      ? legacyParent.operatingEventId
      : null);
  const linkedToSelf =
    priorId != null &&
    input.selfId != null &&
    existing.find((row) => row.operatingEventId === priorId)?.contract?.supersededByEventId === input.selfId;
  if (priorId && !linkedToSelf) {
    contract.supersedesQuotationId = priorId;
    const prior = existing.find((row) => row.operatingEventId === priorId) ?? null;
    if (!prior || !live(prior) || prior.eventType !== 'CUSTOMER_ORDER' || !prior.contract?.quotationStatus) {
      return fail('Choose the quotation this order revises.');
    }
    if (prior.contract.quotationStatus === 'ACCEPTED') return fail('This quotation is already confirmed — revise the order instead.');
    if (prior.contract.supersededByEventId) return fail('This quotation was already revised.');
    const confirming = !contract.quotationStatus || contract.quotationStatus === 'ACCEPTED';
    const asOf = input.asOf ?? new Date().toISOString();
    const expired = manufacturingEffectiveQuotationStatus(prior, input.quoteValidityDays ?? null, asOf) === 'EXPIRED';
    if (confirming && expired) {
      const newExpiry = contract.quoteValidUntil ? String(contract.quoteValidUntil).slice(0, 10) : '';
      const extended = newExpiry !== '' && newExpiry >= asOf.slice(0, 10);
      const priorValue = prior.amount ?? prior.contract?.estimatedAmount ?? null;
      const repriced = input.amount != null && input.amount !== '' && (priorValue == null || Math.abs(num(input.amount) - num(priorValue)) > 0.005);
      if (!extended && !repriced) return fail(QUOTE_EXPIRED_MESSAGE);
    }
  }
  if (contract.quotationStatus && contract.quotationStatus !== 'ACCEPTED') {
    if (input.amount && !(num(input.amount) > 0)) return fail('Order value must be a positive amount.');
    if (input.amount) contract.estimatedAmount = money(num(input.amount));
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: input.amount ? money(num(input.amount)) : null,
      parentEventId: null,
      quantity: input.quantity ?? null,
      contract,
      settleChild: null,
    };
  }
  if (contract.quotationStatus === 'ACCEPTED') contract.orderStatus = contract.orderStatus ?? 'PLACED';
  if (!input.occurredAt) return fail('Order date is required.');
  if (input.amount && !(num(input.amount) > 0)) return fail('Order value must be a positive amount.');
  if (input.amount) contract.estimatedAmount = money(num(input.amount));
  contract.orderStatus = contract.orderStatus ?? 'PLACED';
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: input.amount ? money(num(input.amount)) : null,
    parentEventId: null,
    quantity: input.quantity ?? null,
    contract,
    settleChild: null,
  };
}

function validatePurchase(input: ManufacturingWrite, existing: ManufacturingEvent[], contract: OperatingContract): ManufacturingWriteResult | { ok: false; message: string } {
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (parent?.eventType === 'PURCHASE') {
    if (!live(parent)) return fail('Choose a live purchase to receive against.');
    const qty = num(contract.quantityReceived ?? input.quantity);
    if (!(qty > 0)) return fail('Quantity received is required.');
    if (parent.contract?.receiptState === 'RECEIVED') {
      return fail('These materials are already fully received.');
    }
    const ordered = purchaseOrderedQuantity(parent);
    let parentPatch: ManufacturingWriteResult['parentPatch'] = null;
    if (ordered != null) {
      const received = purchaseReceivedQuantity(parent, existing);
      if (ordered - received <= QTY_EPS) return fail('These materials are already fully received.');
      if (received + qty - ordered > QTY_EPS) return fail('Received quantity cannot exceed the ordered quantity.');
      if (Math.abs(received + qty - ordered) <= QTY_EPS) {
        parentPatch = { eventId: parent.operatingEventId, contract: { receiptComplete: true } };
      }
    }
    contract.receiptState = 'PART_RECEIVED';
    contract.quantityReceived = money(qty);
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: null,
      parentEventId: parent.operatingEventId,
      quantity: money(qty),
      contract,
      settleChild: null,
      parentPatch,
    };
  }
  if (!named(input.counterpartyName)) return fail('Supplier is required.');
  const lines = input.lines ?? [];
  let amount = lines.length > 0 && lineTotal(lines) > 0 ? lineTotal(lines) : num(input.amount);
  const stamped = withPostedGst(input, contract, 'PURCHASE', amount);
  if (!stamped.ok) return stamped;
  amount = stamped.amount;
  if (!(amount > 0)) return fail('Amount is required.');
  if (contract.receiptState !== 'RECEIVED' && contract.receiptState !== 'PART_RECEIVED' && contract.receiptState !== 'AWAITING') {
    return fail('Choose whether materials were received.');
  }
  if (contract.receiptState === 'PART_RECEIVED' && !(num(contract.quantityReceived) > 0)) return fail('Quantity received is required.');
  const state = contract.paymentState === 'RECEIVED' ? 'PAID' : contract.paymentState;
  if (state !== 'PAID' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose paid, part paid, or pay later.');
  const paid = state === 'PAID' ? amount : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (state === 'PART_PAID' && !(paid > 0 && paid < amount)) return fail('Part paid must be more than zero and less than the total.');
  contract.paymentState = state;
  contract.receivedAmount = money(paid);
  return {
    ok: true,
    paymentStatus: state === 'PAID' ? 'PAID' : 'PENDING',
    amount: money(amount),
    parentEventId: null,
    quantity: contract.receiptState === 'AWAITING' ? null : contract.quantityReceived ?? input.quantity ?? null,
    contract,
    settleChild: state === 'PART_PAID' ? { type: 'PAYMENT', amount: money(paid) } : null,
  };
}

/** Ordered quantity on a purchase: its line quantities. Null when the purchase has no lines (no cap). */
export function purchaseOrderedQuantity(parent: ManufacturingEvent): number | null {
  const lines = parent.lines ?? [];
  const total = lines.reduce((sum, line) => sum + num(line.quantity), 0);
  return total > 0 ? total : null;
}

/** Quantity already received on a purchase: its own receipt plus live receipt children. */
export function purchaseReceivedQuantity(parent: ManufacturingEvent, events: ManufacturingEvent[]): number {
  const state = parent.contract?.receiptState;
  const own = state === 'PART_RECEIVED' ? num(parent.contract?.quantityReceived) : 0;
  const children = events.reduce((total, row) => {
    if (row.eventType !== 'PURCHASE' || row.parentEventId !== parent.operatingEventId || !live(row)) return total;
    return total + num(row.contract?.quantityReceived ?? row.quantity);
  }, 0);
  return own + children;
}

function validateProduction(input: ManufacturingWrite, existing: ManufacturingEvent[], contract: OperatingContract): ManufacturingWriteResult | { ok: false; message: string } {
  const output = input.quantity != null && input.quantity !== '' ? num(input.quantity) : num(input.amount);
  if (!(output > 0)) return fail('Output quantity is required.');
  const jobParent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (jobParent && JOB_PARENT_TYPES.has(jobParent.eventType)) {
    // P1: a Standard work order (UPDATE) and an MTO job share one lifecycle; a cancelled one takes no output.
    const status = manufacturingJobStatus(jobParent.operatingEventId, existing);
    if (status === 'CANCELLED') {
      return fail(isMadeToOrder(input.subtype)
        ? 'This job is cancelled — production cannot be recorded against it.'
        : 'This work order is cancelled — production cannot be recorded against it.');
    }
  }
  if (isMadeToOrder(input.subtype)) {
    const parent = jobParent;
    const reworkOnRun = parent?.eventType === 'PRODUCTION';
    if (parent?.contract?.productionStatus === 'CANCELLED') {
      return fail('This job is cancelled — production cannot be recorded against it.');
    }
    if (!reworkOnRun && !isConfirmedMtoJob(parent, existing)) {
      return fail('Production against a job requires a confirmed customer order.');
    }
  }
  const detailed = contract.entryMode === 'ITEMIZED';
  if (!detailed) {
    contract.entryMode = 'QUICK';
    contract.acceptedQuantity = null;
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: null,
      parentEventId: input.parentEventId ?? null,
      quantity: money(output),
      contract,
      settleChild: null,
    };
  }
  if (!named(input.title)) return fail('Finished product is required for a detailed batch.');
  const accepted = contract.acceptedQuantity == null || contract.acceptedQuantity === '' ? null : num(contract.acceptedQuantity);
  const rejected = input.rejectedQuantity == null || input.rejectedQuantity === '' ? null : num(input.rejectedQuantity);
  if (accepted != null && rejected != null && accepted + rejected - output > 0.00005) {
    return fail('Accepted and rejected quantities cannot exceed completed output.');
  }
  if (accepted != null && (accepted < 0 || accepted > output)) return fail('Accepted quantity cannot exceed completed output.');
  const scrap = contract.scrapQuantity == null || contract.scrapQuantity === '' ? 0 : num(contract.scrapQuantity);
  if (scrap < 0) return fail('Scrap quantity cannot be negative.');
  const parentRun = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (parentRun?.eventType === 'PRODUCTION') {
    const rejected = num(parentRun.rejectedQuantity);
    const used = existing.reduce((total, row) => {
      if (row.eventType !== 'PRODUCTION' || row.parentEventId !== parentRun.operatingEventId || !live(row)) return total;
      return total + num(row.contract?.acceptedQuantity) + num(row.contract?.scrapQuantity);
    }, 0);
    if (rejected > 0 && (accepted ?? 0) + scrap + used - rejected > 0.00005) {
      return fail('Rework cannot exceed the rejected quantity.');
    }
  }
  if (accepted != null) contract.acceptedQuantity = money(accepted);
  if (scrap > 0) contract.scrapQuantity = money(scrap);
  contract.productionStatus = contract.productionStatus ?? 'COMPLETED';
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: input.parentEventId ?? null,
    quantity: money(output),
    contract,
    settleChild: null,
  };
}

function validateSale(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const lines = input.lines ?? [];
  const itemized = contract.entryMode === 'ITEMIZED';
  let amount = itemized && lineTotal(lines) > 0 ? lineTotal(lines) : num(input.amount);
  /** What the operator typed — the same basis as the order value (`estimatedAmount`). */
  const entered = amount;
  const stamped = withPostedGst(input, contract, 'SALE', amount);
  if (!stamped.ok) return stamped;
  amount = stamped.amount;
  if (!(amount > 0)) return fail('Sale amount is required.');
  const state = contract.paymentState;
  if (state !== 'RECEIVED' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose received, part paid, or pay later.');
  const received = state === 'RECEIVED' ? amount : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (state === 'PART_PAID' && !(received > 0 && received < amount)) return fail('Part paid must be more than zero and less than the total.');
  if (received < amount && !named(input.counterpartyName)) return fail('A named buyer is required when a balance remains.');
  if (input.parentEventId) {
    const parent = existing.find((row) => row.operatingEventId === input.parentEventId);
    if (!parent || parent.eventType !== 'CUSTOMER_ORDER') return fail('Link the sale to the customer order.');
    if (parent.contract?.quotationStatus && parent.contract.quotationStatus !== 'ACCEPTED') {
      return fail('Invoice a confirmed order.');
    }
    const cap = num(parent.contract?.estimatedAmount || parent.amount);
    if (cap > 0) {
      // Same tax basis on both sides: an exclusive-price order value is compared with taxable
      // values, an inclusive-price one with invoice totals — GST never blocks a full-order invoice.
      const used = existing.reduce((total, row) => {
        if (row.eventType !== 'SALE' || row.parentEventId !== parent.operatingEventId || !live(row)) return total;
        return total + enteredBasis(row);
      }, 0);
      if (used + entered - cap > QTY_EPS) return fail('Invoices cannot exceed the confirmed order.');
    }
  }
  contract.entryMode = itemized ? 'ITEMIZED' : 'QUICK';
  contract.receivedAmount = money(received);
  return {
    ok: true,
    paymentStatus: state === 'RECEIVED' ? 'COLLECTED' : 'PENDING',
    amount: money(amount),
    parentEventId: input.parentEventId ?? null,
    quantity: itemized
      ? money(lines.reduce((total, line) => total + num(line.quantity), 0))
      : input.quantity
        ? money(num(input.quantity))
        : null,
    contract,
    settleChild: state === 'PART_PAID' ? { type: 'COLLECTION', amount: money(received) } : null,
  };
}

/** A posted sale's value on the basis the operator entered it (inclusive or exclusive of GST). */
export function enteredBasis(row: ManufacturingEvent): number {
  const gst = row.contract?.gst;
  if (gst && gst.invoiceTotal != null && gst.invoiceTotal !== '') {
    const basis = gst.priceIncludesGst ? gst.invoiceTotal : gst.taxableAmount;
    if (basis != null && basis !== '') return num(basis);
  }
  return num(row.amount);
}

function validateDelivery(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (!parent || (parent.eventType !== 'CUSTOMER_ORDER' && parent.eventType !== 'SALE')) {
    return fail('Choose the customer order or sale being fulfilled.');
  }
  if (!contract.deliveryStatus) return fail('Choose a delivery status.');
  const itemized = contract.entryMode === 'ITEMIZED';
  if (!itemized) {
    contract.entryMode = 'QUICK';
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
  const qty = num(input.quantity);
  if (!(qty > 0)) return fail('Delivered quantity is required.');
  const already = existing.reduce((total, row) => {
    if (row.eventType !== 'DELIVERY' || row.parentEventId !== parent.operatingEventId || !live(row)) return total;
    if (row.contract?.entryMode !== 'ITEMIZED') return total;
    return total + num(row.quantity);
  }, 0);
  const ordered = num(parent.quantity);
  if (ordered > 0 && already + qty - ordered > 0.00005) return fail('Delivered quantity cannot exceed the open order.');
  contract.entryMode = 'ITEMIZED';
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: parent.operatingEventId,
    quantity: money(qty),
    contract,
    settleChild: null,
  };
}

function validateCollection(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const amount = num(input.amount);
  if (!(amount > 0)) return fail('Amount is required.');
  if (!named(input.counterpartyName)) return fail('Buyer is required.');
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (input.parentEventId && !parent) return fail('Choose a record on this moment.');
  if (parent?.eventType === 'COLLECTION') {
    if (!live(parent)) return fail('Choose a live advance to apply.');
    if (parent.contract?.advanceApplied === true) return fail('Apply the original advance, not an earlier application.');
    const applied = existing.reduce((total, row) => {
      if (row.eventType !== 'COLLECTION' || row.parentEventId !== parent.operatingEventId || !live(row)) return total;
      return row.contract?.advanceApplied === true ? total + num(row.amount) : total;
    }, 0);
    if (amount - (num(parent.amount) - applied) > QTY_EPS) return fail('Applied amount cannot exceed the unapplied advance.');
    for (const part of contract.allocations ?? []) {
      const target = existing.find((row) => row.operatingEventId === part.sourceId) ?? null;
      if (!target || (target.eventType !== 'SALE' && target.eventType !== 'INVOICE')) continue;
      if (num(part.amount) - remaining(target, existing, 'COLLECTION') > QTY_EPS) {
        return fail('Allocation cannot exceed the invoice open balance.');
      }
    }
    contract.advanceApplied = true;
    return {
      ok: true,
      paymentStatus: 'COLLECTED',
      amount: money(amount),
      parentEventId: parent.operatingEventId,
      quantity: null,
      contract,
      settleChild: null,
    };
  }
  if (parent && parent.eventType !== 'SALE' && parent.eventType !== 'INVOICE' && parent.eventType !== 'CUSTOMER_ORDER') {
    return fail('A collection applies to a sale or stays an identifiable advance.');
  }
  if (parent && (parent.eventType === 'SALE' || parent.eventType === 'INVOICE')) {
    const open = remaining(parent, existing, 'COLLECTION');
    if (amount - open > 0.00005) return fail('Collection cannot exceed the open balance.');
  }
  return {
    ok: true,
    paymentStatus: 'COLLECTED',
    amount: money(amount),
    parentEventId: parent?.operatingEventId ?? null,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validatePayment(
  input: ManufacturingWrite,
  existing: ManufacturingEvent[],
  contract: OperatingContract
): ManufacturingWriteResult | { ok: false; message: string } {
  const amount = num(input.amount);
  if (!(amount > 0)) return fail('Amount is required.');
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  if (!parent || (parent.eventType !== 'PURCHASE' && parent.eventType !== 'SPEND')) return fail('Choose the purchase or expense being paid.');
  const open = remaining(parent, existing, 'PAYMENT');
  if (amount - open > 0.00005) return fail('Payment cannot exceed the open balance.');
  return {
    ok: true,
    paymentStatus: 'PAID',
    amount: money(amount),
    parentEventId: parent.operatingEventId,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validateSpend(input: ManufacturingWrite, contract: OperatingContract): ManufacturingWriteResult | { ok: false; message: string } {
  const stamped = withPostedGst(input, contract, 'PURCHASE', num(input.amount));
  if (!stamped.ok) return stamped;
  const amount = stamped.amount;
  if (!(amount > 0)) return fail('Amount is required.');
  const state = contract.paymentState === 'RECEIVED' ? 'PAID' : contract.paymentState;
  if (state !== 'PAID' && state !== 'PART_PAID' && state !== 'PAY_LATER') return fail('Choose paid, part paid, or pay later.');
  if (state !== 'PAID' && !named(input.counterpartyName)) return fail('Payee is required when the expense is not fully paid.');
  contract.paymentState = state;
  return {
    ok: true,
    paymentStatus: state === 'PAID' ? 'PAID' : 'PENDING',
    amount: money(amount),
    parentEventId: input.parentEventId ?? null,
    quantity: null,
    contract,
    settleChild: null,
  };
}

function validateStock(input: ManufacturingWrite, contract: OperatingContract): ManufacturingWriteResult | { ok: false; message: string } {
  if (!named(input.title)) return fail('Item is required.');
  if (contract.stockAction === 'TRANSFER') {
    const qty = num(input.quantity);
    if (!(qty > 0)) return fail('Quantity is required.');
    const from = String(contract.transferFromName ?? contract.transferFromMasterId ?? '').trim();
    const to = String(contract.transferToName ?? contract.transferToMasterId ?? '').trim();
    if (!from) return fail('Choose a from location.');
    if (!to) return fail('Choose a to location.');
    if (from.toLowerCase() === to.toLowerCase()) return fail('From and to locations must be different.');
    return {
      ok: true,
      paymentStatus: 'NONE',
      amount: null,
      parentEventId: input.parentEventId ?? null,
      quantity: money(qty),
      contract,
      settleChild: null,
    };
  }
  if (contract.stockAction !== 'SET' && contract.stockAction !== 'ADD' && contract.stockAction !== 'REDUCE') {
    return fail('Choose set, add, or reduce.');
  }
  if (!contract.stockReason) return fail('A stock reason is required.');
  const qty = num(input.quantity);
  if (contract.stockAction !== 'SET' && !(qty > 0)) return fail('Quantity is required.');
  if (contract.stockAction === 'SET') contract.declaredQuantity = money(qty);
  return {
    ok: true,
    paymentStatus: 'NONE',
    amount: null,
    parentEventId: input.parentEventId ?? null,
    quantity: money(qty),
    contract,
    settleChild: null,
  };
}

function lineTotal(lines: ManufacturingLine[]): number {
  return lines.reduce((total, line) => total + num(line.quantity) * num(line.unitPrice), 0);
}

export type ManufacturingMovementKind = 'RECEIPT' | 'ISSUE' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'ADJUSTMENT' | 'RETURN';

/**
 * One stock movement derived from one live Manufacturing event. The inventory bridge posts
 * exactly these rows and `manufacturingStock()` replays exactly these rows, so the board and
 * `business_inventory_movement` agree by construction.
 */
export interface ManufacturingMovement {
  kind: ManufacturingMovementKind;
  /** Positive for every kind except ADJUSTMENT, which carries the signed delta. */
  quantity: number;
  item: string;
  unit: string | null;
  stockKind: 'MATERIAL' | 'FINISHED';
  masterId: string | null;
  locationId: string | null;
  note: string;
  /** P1: location display name (present only when the movement is location-tagged by name). */
  locationName?: string | null;
}

function stockKey(kind: ManufacturingStock['kind'], item: string, unit: string | null): string {
  return `${kind}:${item.trim().toLowerCase()}:${unit ?? ''}`;
}

/** Running Manufacturing stock state. Apply live events in `manufacturingChronology` order. */
type LedgerPosition = ManufacturingStock & {
  firstEventId: string;
  byLocation: Map<string, ManufacturingLocationBalance>;
  tagged: boolean;
  /** False while only transfers touched it — such a position is not reported (no fabricated zero). */
  posted: boolean;
};

function cleanId(value: string | null | undefined): string | null {
  const text = String(value ?? '').trim();
  return text ? text : null;
}

/** Location bucket key: master id first, then the lower-cased name; '' is the untagged bucket. */
function locationKey(locationId: string | null | undefined, locationName: string | null | undefined): string {
  const id = cleanId(locationId);
  if (id) return `#${id}`;
  const name = cleanId(locationName);
  return name ? `@${name.toLowerCase()}` : '';
}

class ManufacturingLedger {
  readonly positions = new Map<string, LedgerPosition>();
  /** name+unit key → master-keyed position key, so legacy name-only rows land on the master position. */
  private readonly alias = new Map<string, string>();
  private readonly byId = new Map<string, ManufacturingEvent>();
  private readonly fulfilment = new Map<string, { sold: Map<string, number>; delivered: Map<string, number>; names: Map<string, string> }>();
  private current = '';

  /** P1: keyed by `masterId` when present, else normalized name + unit (legacy rows fold into the master key). */
  position(item: string, unit: string | null, kind: ManufacturingStock['kind'], masterId: string | null = null): LedgerPosition {
    const nameKey = stockKey(kind, item, unit);
    const master = cleanId(masterId);
    if (master) {
      const masterKey = `${kind}:#${master}`;
      const found = this.positions.get(masterKey);
      if (found) return found;
      const legacy = this.positions.get(nameKey);
      if (legacy && !legacy.masterId) {
        this.positions.delete(nameKey);
        legacy.masterId = master;
        this.positions.set(masterKey, legacy);
        this.alias.set(nameKey, masterKey);
        return legacy;
      }
      const created = this.create(item, unit, kind, master);
      this.positions.set(masterKey, created);
      if (!this.alias.has(nameKey)) this.alias.set(nameKey, masterKey);
      return created;
    }
    const aliased = this.alias.get(nameKey);
    if (aliased) {
      const found = this.positions.get(aliased);
      if (found) return found;
    }
    const found = this.positions.get(nameKey);
    if (found) return found;
    const created = this.create(item, unit, kind, null);
    this.positions.set(nameKey, created);
    return created;
  }

  private create(item: string, unit: string | null, kind: ManufacturingStock['kind'], masterId: string | null): LedgerPosition {
    return {
      item: item.trim(),
      unit,
      kind,
      onHand: 0,
      ...(masterId ? { masterId } : {}),
      firstEventId: this.current,
      byLocation: new Map(),
      tagged: false,
      posted: false,
    };
  }

  /** True when a position already exists (by master or name) without creating one. */
  has(item: string, unit: string | null, kind: ManufacturingStock['kind'], masterId: string | null = null): boolean {
    const master = cleanId(masterId);
    if (master && this.positions.has(`${kind}:#${master}`)) return true;
    const nameKey = stockKey(kind, item, unit);
    return this.positions.has(nameKey) || this.alias.has(nameKey);
  }

  private bucket(position: LedgerPosition, locationId: string | null, locationName: string | null): ManufacturingLocationBalance {
    const key = locationKey(locationId, locationName);
    if (key) position.tagged = true;
    const found = position.byLocation.get(key);
    if (found) {
      if (!found.locationName && cleanId(locationName)) found.locationName = cleanId(locationName);
      return found;
    }
    const created: ManufacturingLocationBalance = {
      locationId: key.startsWith('#') ? cleanId(locationId) : null,
      locationName: cleanId(locationName),
      onHand: 0,
    };
    position.byLocation.set(key, created);
    return created;
  }

  apply(row: ManufacturingEvent): ManufacturingMovement[] {
    this.current = row.operatingEventId;
    const out = this.movements(row);
    for (const mv of out) {
      const position = this.position(mv.item, mv.unit, mv.stockKind, mv.masterId);
      const signed = mv.kind === 'ISSUE' || mv.kind === 'TRANSFER_OUT' ? -mv.quantity : mv.quantity;
      // Transfers net to zero on the position; they only move the per-location balance.
      if (mv.kind !== 'TRANSFER_IN' && mv.kind !== 'TRANSFER_OUT') {
        position.onHand += signed;
        position.posted = true;
      }
      this.bucket(position, mv.locationId, mv.locationName ?? null).onHand += signed;
    }
    this.byId.set(row.operatingEventId, row);
    return out;
  }

  /** Increment of finished goods to issue for one anchor (order or standalone sale): max(sold, delivered) grows once. */
  private fulfil(anchor: string, side: 'sold' | 'delivered', item: string, qty: number): number {
    const state = this.fulfilment.get(anchor) ?? { sold: new Map(), delivered: new Map(), names: new Map() };
    this.fulfilment.set(anchor, state);
    const key = item.trim().toLowerCase();
    state.names.set(key, item.trim());
    const before = Math.max(state.sold.get(key) ?? 0, state.delivered.get(key) ?? 0);
    state[side].set(key, (state[side].get(key) ?? 0) + qty);
    const after = Math.max(state.sold.get(key) ?? 0, state.delivered.get(key) ?? 0);
    return after - before;
  }

  private deliveryItem(row: ManufacturingEvent, anchor: string): string | null {
    const sold = this.fulfilment.get(anchor);
    if (sold && sold.names.size === 1) return [...sold.names.values()][0] ?? null;
    const order = this.byId.get(anchor);
    const orderItems = new Set((order?.lines ?? []).map((line) => line.itemName.trim()).filter(Boolean));
    if (orderItems.size === 1) return [...orderItems][0] ?? null;
    const title = String(row.title ?? '').trim();
    if (title && !/^delivery$/i.test(title)) return title;
    return null;
  }

  private movements(row: ManufacturingEvent): ManufacturingMovement[] {
    const contract = row.contract ?? {};
    // P1 warehouse tag: a non-transfer movement lands in the row's location (master id, else name).
    const rowLocationId = cleanId(contract.locationMasterId);
    const rowLocationName = cleanId(contract.locationName);
    const move = (
      kind: ManufacturingMovementKind,
      quantity: number,
      item: string,
      unit: string | null,
      stockKind: ManufacturingStock['kind'],
      note: string,
      masterId: string | null = null,
      locationId: string | null = rowLocationId,
      locationName: string | null = rowLocationName
    ): ManufacturingMovement => ({
      kind,
      quantity,
      item: item.trim(),
      unit,
      stockKind,
      masterId: cleanId(masterId),
      locationId: cleanId(locationId),
      note,
      ...(cleanId(locationName) ? { locationName: cleanId(locationName) } : {}),
    });
    const itemMasterId = cleanId(contract.productMasterId);

    if (row.eventType === 'STOCK' && contract.stockDisposition) {
      // REWORK / JOB_WORK / RESERVE / RELEASE are custody or reservation — on-hand unchanged.
      const qty = num(row.quantity);
      if (contract.stockDisposition === 'SCRAP' && named(row.title) && qty > 0) {
        return [move('ISSUE', qty, row.title, row.unit ?? null, 'FINISHED', 'Scrap', itemMasterId)];
      }
      return [];
    }
    if (row.eventType === 'STOCK' && contract.stockAction) {
      if (!named(row.title)) return [];
      const unit = row.unit ?? null;
      const qty = num(row.quantity);
      if (contract.stockAction === 'TRANSFER') {
        if (!(qty > 0)) return [];
        // Finished goods transfer between warehouses too: use the FINISHED position when only that one exists.
        const kind: ManufacturingStock['kind'] =
          !this.has(row.title, unit, 'MATERIAL', itemMasterId) && this.has(row.title, unit, 'FINISHED', itemMasterId) ? 'FINISHED' : 'MATERIAL';
        return [
          move('TRANSFER_OUT', qty, row.title, unit, kind, 'Stock transfer out', itemMasterId, contract.transferFromMasterId ?? null, contract.transferFromName ?? null),
          move('TRANSFER_IN', qty, row.title, unit, kind, 'Stock transfer in', itemMasterId, contract.transferToMasterId ?? null, contract.transferToName ?? null),
        ];
      }
      if (contract.stockAction === 'SET') {
        const target = num(contract.declaredQuantity ?? row.quantity);
        const delta = target - this.position(row.title, unit, 'MATERIAL', itemMasterId).onHand;
        return Math.abs(delta) > QTY_EPS ? [move('ADJUSTMENT', delta, row.title, unit, 'MATERIAL', `Stock set to ${money(target)}`, itemMasterId)] : [];
      }
      if (contract.stockAction === 'ADD' && qty > 0) return [move('RECEIPT', qty, row.title, unit, 'MATERIAL', 'Stock add', itemMasterId)];
      if (contract.stockAction === 'REDUCE' && qty > 0) return [move('ISSUE', qty, row.title, unit, 'MATERIAL', 'Stock reduce', itemMasterId)];
      return [];
    }
    if (row.eventType === 'PURCHASE') {
      if (row.parentEventId && contract.receiptState === 'PART_RECEIVED') {
        const source = this.byId.get(row.parentEventId);
        const line = source?.lines?.[0];
        const qty = num(contract.quantityReceived ?? row.quantity);
        const item = line?.itemName || row.title;
        if (!(qty > 0) || !named(item)) return [];
        return [move('RECEIPT', qty, item, line?.unit ?? row.unit ?? null, 'MATERIAL', 'Purchase receipt', line?.masterId ?? null)];
      }
      if (!contract.receiptState || contract.receiptState === 'AWAITING') return [];
      const lines = row.lines ?? [];
      if (lines.length === 0) return [];
      const partial = contract.receiptState === 'PART_RECEIVED';
      let left = partial ? num(contract.quantityReceived) : lines.reduce((total, line) => total + num(line.quantity), 0);
      const out: ManufacturingMovement[] = [];
      for (const line of lines) {
        const take = partial ? Math.min(num(line.quantity) || left, left) : num(line.quantity);
        if (!(take > 0)) continue;
        out.push(move('RECEIPT', take, line.itemName, line.unit ?? null, 'MATERIAL', 'Purchase receipt', line.masterId ?? null));
        left -= take;
      }
      return out;
    }
    if (row.eventType === 'PRODUCTION' && contract.entryMode === 'ITEMIZED') {
      const out: ManufacturingMovement[] = [];
      const accepted = explicitAccepted(row);
      if (accepted != null && accepted > 0 && named(row.title)) {
        out.push(move('RECEIPT', accepted, row.title, row.unit ?? null, 'FINISHED', 'Finished goods from production', itemMasterId));
      }
      // BOM preview (`bomLines`) never posts consumption. Only explicit consumptionLines move stock.
      for (const line of contract.consumptionLines ?? []) {
        const take = num(line.quantity);
        if (!named(line.itemName) || !(take > 0)) continue;
        out.push(move('ISSUE', take, line.itemName, line.unit ?? null, 'MATERIAL', 'Consumed in production', line.masterId ?? null));
      }
      return out;
    }
    if (row.eventType === 'SALE' && contract.entryMode === 'ITEMIZED') {
      // Finished goods leave once per order: a later delivery of the same units issues nothing more.
      const anchor = row.parentEventId ?? row.operatingEventId;
      const out: ManufacturingMovement[] = [];
      for (const line of row.lines ?? []) {
        const qty = num(line.quantity);
        if (!named(line.itemName) || !(qty > 0)) continue;
        const issue = this.fulfil(anchor, 'sold', line.itemName, qty);
        if (issue > QTY_EPS) out.push(move('ISSUE', issue, line.itemName, line.unit ?? row.unit ?? null, 'FINISHED', 'Sale issue', line.masterId ?? null));
      }
      return out;
    }
    if (row.eventType === 'DELIVERY' && contract.entryMode === 'ITEMIZED') {
      const parent = row.parentEventId ? this.byId.get(row.parentEventId) ?? null : null;
      const anchor =
        parent?.eventType === 'SALE'
          ? parent.parentEventId ?? parent.operatingEventId
          : row.parentEventId ?? row.operatingEventId;
      const lines = (row.lines ?? []).filter((line) => named(line.itemName) && num(line.quantity) > 0);
      const parts: Array<{ item: string; qty: number; unit: string | null; masterId: string | null }> = lines.length
        ? lines.map((line) => ({ item: line.itemName, qty: num(line.quantity), unit: line.unit ?? row.unit ?? null, masterId: line.masterId ?? null }))
        : (() => {
            const item = this.deliveryItem(row, anchor);
            const qty = num(row.quantity);
            return item && qty > 0 ? [{ item, qty, unit: row.unit ?? null, masterId: null }] : [];
          })();
      const out: ManufacturingMovement[] = [];
      for (const part of parts) {
        const issue = this.fulfil(anchor, 'delivered', part.item, part.qty);
        if (issue > QTY_EPS) out.push(move('ISSUE', issue, part.item, part.unit, 'FINISHED', 'Delivery issue', part.masterId));
      }
      return out;
    }
    if (row.eventType === 'RETURN' && contract.goodsOutcome === 'TO_STOCK') {
      return (row.lines ?? [])
        .filter((line) => named(line.itemName) && num(line.quantity) > 0)
        .map((line) => move('RETURN', num(line.quantity), line.itemName, line.unit ?? null, 'FINISHED', 'Return to stock', line.masterId ?? null));
    }
    return [];
  }
}

/** Movements one event posts, given the moment's full history. Non-live events post nothing. */
export function manufacturingMovementsFor(row: ManufacturingEvent, history: ManufacturingEvent[]): ManufacturingMovement[] {
  if (!live(row)) return [];
  const ledger = new ManufacturingLedger();
  // Same ordering manufacturingStock() replays, so bridge rows and the board agree by construction.
  const inHistory = history.some((other) => other.operatingEventId === row.operatingEventId);
  const ordered = [
    ...history.filter((other) => other.operatingEventId === row.operatingEventId || live(other)),
    ...(inHistory ? [] : [row]),
  ]
    .map((other) => (other.operatingEventId === row.operatingEventId ? row : other))
    .sort(manufacturingChronology);
  for (const other of ordered) {
    if (other.operatingEventId === row.operatingEventId) return ledger.apply(row);
    ledger.apply(other);
  }
  return ledger.apply(row);
}

export function manufacturingStock(events: ManufacturingEvent[]): ManufacturingStock[] {
  const ledger = new ManufacturingLedger();
  for (const row of events.filter(live).sort(manufacturingChronology)) ledger.apply(row);
  // Keep the caller's event order for display (first event that touched each position).
  const order = new Map(events.map((row, index) => [row.operatingEventId, index]));
  return [...ledger.positions.values()]
    .filter((position) => position.posted)
    .sort((a, b) => (order.get(a.firstEventId) ?? 0) - (order.get(b.firstEventId) ?? 0))
    .map(({ item, unit, kind, onHand, masterId, byLocation, tagged }) => ({
      item,
      unit,
      kind,
      onHand,
      ...(masterId ? { masterId } : {}),
      ...(tagged ? { locations: [...byLocation.values()].map((entry) => ({ ...entry })) } : {}),
    }));
}

export interface ManufacturingMeasure {
  progress: number;
  coverage: string | null;
}

/** One target basis. Unlike units stay unadded and are reported as not recorded. */
export function manufacturingMeasure(events: ManufacturingEvent[], metric: string): ManufacturingMeasure {
  const rows = events.filter(live);
  if (metric === 'REVENUE') {
    const sales = rows.filter((row) => row.eventType === 'SALE');
    const ids = new Set(sales.map((row) => row.operatingEventId));
    const gross = sales.reduce((total, row) => total + postedValue(row), 0);
    const credits = rows
      .filter((row) => row.eventType === 'RETURN' && row.parentEventId && ids.has(row.parentEventId))
      .reduce((total, row) => total + postedValue(row), 0);
    return { progress: Math.max(0, gross - credits), coverage: sales.length ? null : 'not recorded' };
  }
  if (metric === 'ORDERS') {
    const orders = rows.filter((row) => row.eventType === 'CUSTOMER_ORDER' && row.contract?.orderStatus !== 'CANCELLED');
    return { progress: orders.length, coverage: orders.length ? null : 'not recorded' };
  }
  if (metric === 'PRODUCTION_OUTPUT') {
    return quantityBasis(
      rows.filter((row) => row.eventType === 'PRODUCTION' && explicitAccepted(row) != null),
      (row) => explicitAccepted(row) ?? 0
    );
  }
  if (metric === 'DELIVERY_COUNT') {
    return quantityBasis(
      rows.filter((row) => row.eventType === 'DELIVERY' && row.contract?.entryMode === 'ITEMIZED'),
      (row) => num(row.quantity)
    );
  }
  return { progress: 0, coverage: 'not recorded' };
}

function quantityBasis(rows: ManufacturingEvent[], value: (row: ManufacturingEvent) => number): ManufacturingMeasure {
  if (rows.length === 0) return { progress: 0, coverage: 'not recorded' };
  const units = new Set(rows.map((row) => String(row.unit ?? '').trim().toLowerCase()));
  if (units.size > 1) return { progress: 0, coverage: 'N/A' };
  return { progress: rows.reduce((total, row) => total + value(row), 0), coverage: null };
}

/** Event types that never block a void: notes, issues, and hold / release toggles. */
function isPassiveChild(row: ManufacturingEvent): boolean {
  if (holdStatusOf(row)) return true;
  if (row.eventType === 'ISSUE' || row.eventType === 'APPROVAL') return true;
  if (row.eventType === 'UPDATE') {
    const status = row.contract?.holdStatus;
    if (status === 'HELD' || status === 'RELEASED') return true;
    return !row.contract?.productionStatus;
  }
  return false;
}

/**
 * Live records that still depend on `eventId` (an order's invoices / deliveries / production /
 * jobs / advances, an invoice's collections / deliveries / credit notes, a purchase's receipts /
 * payments, a run's rework or scrap). A void is refused while any remain.
 */
export function manufacturingVoidDependents(eventId: string, events: ManufacturingEvent[]): ManufacturingEvent[] {
  return events.filter(
    (row) => row.parentEventId === eventId && row.operatingEventId !== eventId && live(row) && !isPassiveChild(row)
  );
}

const DEPENDENT_LABEL: Record<string, string> = {
  SALE: 'invoice',
  INVOICE: 'invoice',
  DELIVERY: 'delivery',
  PRODUCTION: 'production run',
  UPDATE: 'job',
  COLLECTION: 'collection',
  PAYMENT: 'payment',
  PURCHASE: 'receipt',
  RETURN: 'credit note',
  STOCK: 'stock disposition',
  CUSTOMER_ORDER: 'order',
  SPEND: 'expense',
};

export function manufacturingVoidBlockMessage(dependents: ManufacturingEvent[]): string {
  const labels = [...new Set(dependents.map((row) => DEPENDENT_LABEL[row.eventType] ?? row.eventType.toLowerCase()))];
  const count = dependents.length;
  return `Void the linked ${labels.join(', ')} first — ${count} live record${count === 1 ? '' : 's'} depend${count === 1 ? 's' : ''} on this.`;
}

/** Contract of a voided row: no quantity on it can move stock again. */
export function clearManufacturingStockFields(contract: OperatingContract | null | undefined): OperatingContract {
  return {
    ...(contract ?? {}),
    acceptedQuantity: null,
    consumptionLines: null,
    quantityReceived: null,
    declaredQuantity: null,
    scrapQuantity: null,
  };
}

const STOCK_CONTRACT_KEYS = [
  'entryMode',
  'acceptedQuantity',
  'consumptionLines',
  'stockAction',
  'stockDisposition',
  'declaredQuantity',
  'quantityReceived',
  'receiptState',
  'goodsOutcome',
  'transferFromMasterId',
  'transferToMasterId',
] as const;

/** True when an edit changes what the event posts to stock (so it must reverse + repost). */
export function manufacturingStockFieldsChanged(
  current: { contract?: OperatingContract | null; lines?: ManufacturingLine[] | null; unit?: string | null },
  next: { contract?: OperatingContract | null; lines?: ManufacturingLine[] | null; unit?: string | null }
): boolean {
  const a = (current.contract ?? {}) as Record<string, unknown>;
  const b = (next.contract ?? {}) as Record<string, unknown>;
  for (const key of STOCK_CONTRACT_KEYS) {
    if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) return true;
  }
  const lineKey = (lines: ManufacturingLine[] | null | undefined) =>
    JSON.stringify((lines ?? []).map((line) => [line.itemName, num(line.quantity), line.unit ?? null]));
  if (lineKey(current.lines) !== lineKey(next.lines)) return true;
  return String(current.unit ?? '') !== String(next.unit ?? '');
}

/**
 * Derived "fully received" marker for the purchase a receipt belongs to. Returns the contract
 * patch only when the stored marker differs (so voiding a receipt re-opens the purchase).
 */
export function manufacturingReceiptCompletion(
  eventId: string,
  events: ManufacturingEvent[]
): { eventId: string; contract: { receiptComplete: true | null } } | null {
  const row = events.find((event) => event.operatingEventId === eventId);
  const parentId = row?.eventType === 'PURCHASE' ? row.parentEventId : null;
  const parent = parentId ? events.find((event) => event.operatingEventId === parentId) ?? null : null;
  if (!parent || parent.eventType !== 'PURCHASE') return null;
  const ordered = purchaseOrderedQuantity(parent);
  const complete = ordered != null && ordered - purchaseReceivedQuantity(parent, events) <= QTY_EPS ? true : null;
  const stored = parent.contract?.receiptComplete === true ? true : null;
  return complete === stored ? null : { eventId: parent.operatingEventId, contract: { receiptComplete: complete } };
}
