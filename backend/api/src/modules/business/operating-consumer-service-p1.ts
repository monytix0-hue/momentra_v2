/**
 * Consumer Services (CONSUMER_SERVICE, BrightCare) Phase 2 / P1 — JSON-only, zero migrations.
 *
 * Everything lives in existing JSON: SERVICE / STAFF / CONSUMABLE master `payload`, the operating
 * event `contract`, and in-memory projections over the moment's full history.
 *
 * Accounting boundary (unchanged from P0): only a finalized SERVICE charge is revenue. A tip is
 * money the client paid but never GST taxable value; a bill discount lowers the taxable value.
 * Deposit dispositions and refunds never invent revenue.
 */
import {
  appliedAdvance,
  appointmentBusy,
  bookingDepositTotal,
  DEFAULT_APPOINTMENT_MS,
  isHeldAppointmentSlot,
  isLiveRetailRow,
  PAYMENT_METHODS,
  type OperatingContract,
  type PaymentMethod,
  type RetailEvent,
  type RetailLine,
} from './operating-retail-contract';

export const CONSUMER_SUBTYPE = 'CONSUMER_SERVICE';
export const IST_TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60 * 1000;
export const CONSUMER_DEFAULT_DURATION_MINUTES = 60;
export const CONSUMER_DEPOSIT_DISPOSITIONS = ['FORFEIT', 'REFUND', 'CREDIT'] as const;
export type ConsumerDepositDisposition = (typeof CONSUMER_DEPOSIT_DISPOSITIONS)[number];
export const CONSUMER_REFUND_DISPOSITIONS = ['CASH_REFUND', 'CUSTOMER_CREDIT'] as const;
export type ConsumerRefundDisposition = (typeof CONSUMER_REFUND_DISPOSITIONS)[number];
export const CONSUMER_REORDER_KINDS = ['CONSUMABLE', 'SKU', 'PRODUCT', 'ITEM', 'MATERIAL'] as const;
const EPS = 0.00005;

export interface ConsumerSplitPayment {
  method: PaymentMethod;
  amount: string;
}
export interface ConsumerPackageGrant {
  packageMasterId: string | null;
  totalSessions: number;
  validUntil: string | null;
}
export interface ConsumerPackageRedemption {
  grantEventId: string;
  sessionNumber: number | null;
  totalSessions?: number | null;
}
export interface ConsumerConsumableIssue {
  itemMasterId: string | null;
  itemName: string;
  quantity: string;
  unit: string | null;
  source: 'RECIPE' | 'RETAIL';
}
export interface ConsumerRecipeLine {
  itemMasterId: string;
  itemName: string | null;
  qtyPerService: string;
  unit: string | null;
}

/** P1 contract keys (present only when written, so other verticals stay byte-identical). */
export interface ConsumerP1ContractFields {
  serviceMasterId?: string | null;
  holdExpiresAt?: string | null;
  tipAmount?: string | null;
  billDiscountAmount?: string | null;
  splitPayments?: ConsumerSplitPayment[] | null;
  packageGrant?: ConsumerPackageGrant | null;
  packageRedemption?: ConsumerPackageRedemption | null;
  customerCreditApplied?: string | null;
  cancellationFee?: string | null;
  noShowFee?: string | null;
  depositDisposition?: ConsumerDepositDisposition | null;
  refundDisposition?: ConsumerRefundDisposition | null;
  sacCode?: string | null;
  /** Server-owned (never client input). */
  grossAmount?: string | null;
  depositHeld?: string | null;
  depositRetained?: string | null;
  depositRefunded?: string | null;
  depositCredited?: string | null;
  feeDue?: string | null;
  consumableIssues?: ConsumerConsumableIssue[] | null;
}

/** Master shape the P1 helpers read (an `OperatingMasterRecord` fits). */
export interface ConsumerMasterLike {
  id: string;
  kind: string;
  name: string;
  unit?: string | null;
  status?: string | null;
  payload?: Record<string, unknown> | null;
}

function num(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}
function money(value: number): string {
  return value.toFixed(4);
}
function text(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}
function key(value: unknown): string {
  return String(value ?? '').trim().toLowerCase();
}
function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}
function clock(asOf: Date | string | number | null | undefined): number {
  if (asOf instanceof Date) return asOf.getTime();
  if (typeof asOf === 'number') return asOf;
  const t = asOf ? Date.parse(asOf) : NaN;
  return Number.isFinite(t) ? t : Date.now();
}
const AMOUNT_RE = /^\d+(\.\d{1,4})?$/;

export function isConsumerSubtype(subtype: string | null | undefined): boolean {
  return String(subtype ?? '').toUpperCase() === CONSUMER_SUBTYPE;
}

/* ---------------------------------- IST clock ---------------------------------- */

/** Calendar day (YYYY-MM-DD) of an instant in India Standard Time. */
export function istDay(value: string | Date | number | null | undefined): string {
  const t = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(String(value ?? ''));
  if (!Number.isFinite(t)) return '';
  return new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** `HH:MM` wall-clock time of an instant in IST. */
export function istClock(value: string | number): string {
  const t = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(t)) return '';
  return new Date(t + IST_OFFSET_MS).toISOString().slice(11, 16);
}

/** UTC instant of the IST midnight that opens `day`. */
export function istDayStart(day: string): number {
  return Date.parse(`${day}T00:00:00.000+05:30`);
}

function addDaysIst(day: string, days: number): string {
  return istDay(istDayStart(day) + days * 86_400_000);
}

function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((istDayStart(toDay) - istDayStart(fromDay)) / 86_400_000);
}

/* ------------------------- Contract parsing + master payload ------------------------- */

function parseSplitPayments(raw: unknown): ConsumerSplitPayment[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const rec = row as Record<string, unknown>;
    const method = String(rec.method ?? '').trim().toUpperCase();
    const amount = text(rec.amount);
    if (!method || amount == null) return [];
    return [{ method: method as PaymentMethod, amount }];
  });
}

function parseIssues(raw: unknown): ConsumerConsumableIssue[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const rec = row as Record<string, unknown>;
    const itemName = text(rec.itemName);
    const quantity = text(rec.quantity);
    if (!itemName || !quantity) return [];
    const source: 'RECIPE' | 'RETAIL' = rec.source === 'RETAIL' ? 'RETAIL' : 'RECIPE';
    return [{ itemMasterId: text(rec.itemMasterId), itemName, quantity, unit: text(rec.unit), source }];
  });
}

const P1_TEXT_KEYS = [
  'serviceMasterId',
  'holdExpiresAt',
  'tipAmount',
  'billDiscountAmount',
  'customerCreditApplied',
  'cancellationFee',
  'noShowFee',
  'sacCode',
  'grossAmount',
  'depositHeld',
  'depositRetained',
  'depositRefunded',
  'depositCredited',
  'feeDue',
] as const;

/** Copies P1 keys from a raw contract onto a parsed one, only when present. */
export function parseConsumerP1Contract(rec: Record<string, unknown>, contract: OperatingContract): OperatingContract {
  for (const k of P1_TEXT_KEYS) {
    const value = text(rec[k]);
    if (value != null) (contract as Record<string, unknown>)[k] = value;
  }
  const disposition = String(rec.depositDisposition ?? '').toUpperCase();
  if ((CONSUMER_DEPOSIT_DISPOSITIONS as readonly string[]).includes(disposition)) {
    contract.depositDisposition = disposition as ConsumerDepositDisposition;
  }
  const refund = String(rec.refundDisposition ?? '').toUpperCase();
  if ((CONSUMER_REFUND_DISPOSITIONS as readonly string[]).includes(refund)) {
    contract.refundDisposition = refund as ConsumerRefundDisposition;
  }
  const split = parseSplitPayments(rec.splitPayments);
  if (split && split.length) contract.splitPayments = split;
  if (rec.packageGrant && typeof rec.packageGrant === 'object') {
    const g = rec.packageGrant as Record<string, unknown>;
    contract.packageGrant = {
      packageMasterId: text(g.packageMasterId),
      totalSessions: Math.trunc(num(g.totalSessions)),
      validUntil: text(g.validUntil),
    };
  }
  if (rec.packageRedemption && typeof rec.packageRedemption === 'object') {
    const r = rec.packageRedemption as Record<string, unknown>;
    const grantEventId = text(r.grantEventId);
    if (grantEventId) {
      contract.packageRedemption = {
        grantEventId,
        sessionNumber: r.sessionNumber == null || r.sessionNumber === '' ? null : Math.trunc(num(r.sessionNumber)),
        ...(r.totalSessions == null ? {} : { totalSessions: Math.trunc(num(r.totalSessions)) }),
      };
    }
  }
  const issues = parseIssues(rec.consumableIssues);
  if (issues && issues.length) contract.consumableIssues = issues;
  return contract;
}

type MasterCheck = { ok: true; payload: Record<string, unknown> | undefined } | { ok: false; field: string; message: string };

/** Validates + normalizes Consumer P1 master payload keys (SERVICE / STAFF / CONSUMABLE). */
export function consumerMasterPayloadCheck(
  kind: string | null | undefined,
  payload: Record<string, unknown> | null | undefined
): MasterCheck {
  if (!payload) return { ok: true, payload: payload ?? undefined };
  const out: Record<string, unknown> = { ...payload };
  const k = kind ? String(kind).toUpperCase() : null;
  const bad = (field: string, message: string): MasterCheck => ({ ok: false, field, message });
  const serviceOnly = (field: string) => (k && k !== 'SERVICE' ? bad(field, 'This setting belongs on a service master.') : null);
  const intField = (field: string, min: number, max: number, message: string): MasterCheck | null => {
    const raw = payload[field];
    if (raw === undefined) return null;
    if (raw === null || raw === '') {
      out[field] = null;
      return null;
    }
    const wrong = serviceOnly(field);
    if (wrong) return wrong;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) return bad(field, message);
    out[field] = n;
    return null;
  };
  for (const c of [
    intField('durationMinutes', 5, 720, 'Duration must be 5 to 720 minutes.'),
    intField('packageSessions', 1, 500, 'Package sessions must be 1 to 500.'),
    intField('packageValidityDays', 1, 3650, 'Package validity must be 1 to 3650 days.'),
  ]) {
    if (c) return c;
  }
  if (payload.sacCode !== undefined && payload.sacCode !== null && payload.sacCode !== '') {
    const sac = String(payload.sacCode).trim();
    if (!/^\d{4,8}$/.test(sac)) return bad('sacCode', 'SAC code must be 4 to 8 digits.');
    out.sacCode = sac;
  }
  if (payload.consumablesRecipe !== undefined && payload.consumablesRecipe !== null) {
    const wrong = serviceOnly('consumablesRecipe');
    if (wrong) return wrong;
    if (!Array.isArray(payload.consumablesRecipe)) return bad('consumablesRecipe', 'Consumables recipe must be a list.');
    if (payload.consumablesRecipe.length > 30) return bad('consumablesRecipe', 'A recipe can have up to 30 items.');
    const seen = new Set<string>();
    const lines: ConsumerRecipeLine[] = [];
    for (const raw of payload.consumablesRecipe) {
      const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
      const itemMasterId = text(rec?.itemMasterId);
      if (!rec || !itemMasterId) return bad('consumablesRecipe', 'Each recipe item needs a consumable.');
      const per = String(rec.qtyPerService ?? '').trim();
      if (!AMOUNT_RE.test(per) || !(Number(per) > 0)) {
        return bad('consumablesRecipe', 'Each recipe item needs a positive quantity per service.');
      }
      if (seen.has(itemMasterId)) return bad('consumablesRecipe', 'A consumable appears twice in the recipe.');
      seen.add(itemMasterId);
      const unit = text(rec.unit);
      if (unit && unit.length > 24) return bad('consumablesRecipe', 'Recipe unit is too long.');
      lines.push({ itemMasterId, itemName: text(rec.itemName)?.slice(0, 160) ?? null, qtyPerService: per, unit });
    }
    out.consumablesRecipe = lines;
  }
  if (payload.commissionRatePct !== undefined) {
    const raw = payload.commissionRatePct;
    if (raw === null || raw === '') out.commissionRatePct = null;
    else {
      if (k && k !== 'STAFF') return bad('commissionRatePct', 'Commission belongs on a staff master.');
      const s = String(raw).trim();
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(s) || Number(s) > 100) return bad('commissionRatePct', 'Commission must be 0 to 100%.');
      out.commissionRatePct = s;
    }
  }
  if (payload.commissionOnTips !== undefined && payload.commissionOnTips !== null && typeof payload.commissionOnTips !== 'boolean') {
    return bad('commissionOnTips', 'Commission on tips must be yes or no.');
  }
  if (payload.reorderLevel !== undefined) {
    const raw = payload.reorderLevel;
    if (raw === null || raw === '') out.reorderLevel = null;
    else {
      if (k && !(CONSUMER_REORDER_KINDS as readonly string[]).includes(k)) {
        return bad('reorderLevel', 'Reorder levels belong on a consumable or retail item master.');
      }
      const s = String(raw).trim();
      if (!AMOUNT_RE.test(s)) return bad('reorderLevel', 'Reorder level must be zero or more.');
      out.reorderLevel = s;
    }
  }
  return { ok: true, payload: out };
}

/* ------------------------------------- Masters ------------------------------------- */

function liveMasters(masters: ConsumerMasterLike[] | null | undefined): ConsumerMasterLike[] {
  return (masters ?? []).filter((m) => String(m.status ?? 'ACTIVE').toUpperCase() !== 'ARCHIVED');
}

export function consumerServiceMaster(
  masters: ConsumerMasterLike[] | null | undefined,
  ref: { masterId?: string | null; name?: string | null }
): ConsumerMasterLike | null {
  const pool = liveMasters(masters).filter((m) => String(m.kind).toUpperCase() === 'SERVICE');
  const id = text(ref.masterId);
  if (id) {
    const byId = pool.find((m) => m.id === id);
    if (byId) return byId;
  }
  const name = key(ref.name);
  return name ? pool.find((m) => key(m.name) === name) ?? null : null;
}

export function serviceDurationMinutes(master: ConsumerMasterLike | null | undefined): number {
  const n = Number(master?.payload?.durationMinutes);
  return Number.isInteger(n) && n > 0 ? n : CONSUMER_DEFAULT_DURATION_MINUTES;
}

function recipeOf(master: ConsumerMasterLike | null | undefined): ConsumerRecipeLine[] {
  const raw = master?.payload?.consumablesRecipe;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const rec = row as Record<string, unknown>;
    const itemMasterId = text(rec.itemMasterId);
    const per = text(rec.qtyPerService);
    if (!itemMasterId || !per || !(Number(per) > 0)) return [];
    return [{ itemMasterId, itemName: text(rec.itemName), qtyPerService: per, unit: text(rec.unit) }];
  });
}

/**
 * Booking / hold defaults: links the SERVICE master and derives `endsAt` from its duration when
 * the caller sent none (fallback 60 min). Mutates and returns `contract`.
 */
export function applyConsumerBookingDefaults(args: {
  occurredAt: string | null | undefined;
  title: string | null | undefined;
  masterId?: string | null;
  contract: OperatingContract;
  masters: ConsumerMasterLike[] | null | undefined;
}): OperatingContract {
  const { contract } = args;
  const master = consumerServiceMaster(args.masters, { masterId: contract.serviceMasterId ?? args.masterId ?? null, name: args.title });
  if (master) contract.serviceMasterId = master.id;
  const start = Date.parse(String(args.occurredAt ?? ''));
  if (!text(contract.endsAt) && Number.isFinite(start)) {
    contract.endsAt = new Date(start + serviceDurationMinutes(master) * 60_000).toISOString();
  }
  return contract;
}

/* ------------------------------ Holds, schedule, slot grid ------------------------------ */

function appointmentEndMs(row: { occurredAt: string; contract?: OperatingContract | null }): number {
  const start = Date.parse(row.occurredAt);
  const end = Date.parse(row.contract?.endsAt || '');
  if (Number.isFinite(end) && end > start) return end;
  return start + DEFAULT_APPOINTMENT_MS;
}

function voidedOrSuperseded(row: RetailEvent): boolean {
  const ledger = String(row.ledgerStatus ?? '').toUpperCase();
  return (
    ledger === 'SUPERSEDED' ||
    ledger === 'REVERSED' ||
    String(row.eventType ?? '').toUpperCase() === 'REVERSAL' ||
    String(row.activityStatus ?? '').toUpperCase() === 'CANCELLED'
  );
}

/** A held slot is expired once `holdExpiresAt` or its slot end has passed — it frees the slot. */
export function consumerHoldExpired(
  row: { eventType?: string | null; occurredAt: string; contract?: OperatingContract | null },
  asOf: number
): boolean {
  if (!isHeldAppointmentSlot(row)) return false;
  const expires = Date.parse(String(row.contract?.holdExpiresAt ?? ''));
  if (Number.isFinite(expires) && expires <= asOf) return true;
  return appointmentEndMs(row) <= asOf;
}

export interface ConsumerScheduleEntry {
  eventId: string;
  title: string;
  clientName: string | null;
  staffName: string | null;
  roomName: string | null;
  status: string;
  startsAt: string;
  endsAt: string;
  startLabel: string;
  endLabel: string;
  durationMinutes: number;
}

function scheduleEntry(row: RetailEvent): ConsumerScheduleEntry {
  const start = Date.parse(row.occurredAt);
  const end = appointmentEndMs(row);
  return {
    eventId: row.operatingEventId,
    title: row.title,
    clientName: row.counterpartyName ?? null,
    staffName: row.contract?.staffName ?? null,
    roomName: row.contract?.roomName ?? null,
    status: isHeldAppointmentSlot(row) ? 'HELD' : String(row.contract?.appointmentStatus ?? 'BOOKED'),
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(end).toISOString(),
    startLabel: istClock(start),
    endLabel: istClock(end),
    durationMinutes: Math.round((end - start) / 60_000),
  };
}

/**
 * Today's Schedule on the IST calendar day of `asOf`. Never CANCELLED, NO_SHOW, rejected,
 * voided, superseded, or a held slot (held / expired holds are not bookings). Sorted by start.
 */
export function consumerTodaySchedule<T extends RetailEvent>(events: T[], asOf: Date | string | number = Date.now()): T[] {
  const today = istDay(clock(asOf));
  return events
    .filter((row) => {
      if (row.eventType !== 'APPOINTMENT') return false;
      if (istDay(row.occurredAt) !== today) return false;
      if (row.approvalStatus === 'REJECTED' || voidedOrSuperseded(row)) return false;
      if (isHeldAppointmentSlot(row)) return false;
      const status = row.contract?.appointmentStatus;
      return status !== 'CANCELLED' && status !== 'NO_SHOW';
    })
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
}

export interface ConsumerSlot {
  startsAt: string;
  endsAt: string;
  label: string;
  free: boolean;
  eventId: string | null;
}
export interface ConsumerResourceSchedule {
  name: string;
  masterId: string | null;
  bookedMinutes: number;
  freeSlots: number;
  slots: ConsumerSlot[];
}
export interface ConsumerSlotGrid {
  day: string;
  timeZone: typeof IST_TIME_ZONE;
  slotMinutes: number;
  opensAt: string;
  closesAt: string;
  staff: ConsumerResourceSchedule[];
  rooms: ConsumerResourceSchedule[];
}

/**
 * Staff / room free-busy slot grid for one IST day. A slot is busy when a live BOOKED /
 * IN_PROGRESS booking or an active (unexpired) hold overlaps it for that staff member or room.
 */
export function consumerSlotGrid(args: {
  events: RetailEvent[];
  masters?: ConsumerMasterLike[] | null;
  day?: string | null;
  asOf?: Date | string | number;
  slotMinutes?: number;
  openMinute?: number;
  closeMinute?: number;
}): ConsumerSlotGrid {
  const now = clock(args.asOf);
  const day = args.day || istDay(now);
  const slotMinutes = args.slotMinutes && args.slotMinutes >= 5 ? args.slotMinutes : 30;
  const open = args.openMinute ?? 9 * 60;
  const close = args.closeMinute ?? 21 * 60;
  const dayStart = istDayStart(day);
  const busy = args.events.filter((row) => row.eventType === 'APPOINTMENT' && appointmentBusy(row, now) && !consumerHoldExpired(row, now));
  const resources = (kind: 'staff' | 'room') => {
    const out = new Map<string, { name: string; masterId: string | null }>();
    for (const m of liveMasters(args.masters)) {
      const k = String(m.kind).toUpperCase();
      const match = kind === 'staff' ? k === 'STAFF' : k === 'ROOM' || k === 'LOCATION';
      if (match) out.set(key(m.name), { name: m.name, masterId: m.id });
    }
    for (const row of busy) {
      const name = kind === 'staff' ? row.contract?.staffName : row.contract?.roomName;
      const id = kind === 'staff' ? row.contract?.staffMasterId : row.contract?.roomMasterId;
      if (text(name) && !out.has(key(name))) out.set(key(name), { name: String(name).trim(), masterId: text(id) });
    }
    return [...out.values()];
  };
  const build = (kind: 'staff' | 'room'): ConsumerResourceSchedule[] =>
    resources(kind).map((res) => {
      const mine = busy.filter((row) => {
        const id = kind === 'staff' ? row.contract?.staffMasterId : row.contract?.roomMasterId;
        const name = kind === 'staff' ? row.contract?.staffName : row.contract?.roomName;
        if (res.masterId && text(id)) return text(id) === res.masterId;
        return key(name) === key(res.name);
      });
      let bookedMinutes = 0;
      for (const row of mine) {
        const s = Math.max(Date.parse(row.occurredAt), dayStart);
        const e = Math.min(appointmentEndMs(row), dayStart + 86_400_000);
        if (e > s) bookedMinutes += Math.round((e - s) / 60_000);
      }
      const slots: ConsumerSlot[] = [];
      for (let m = open; m + slotMinutes <= close; m += slotMinutes) {
        const s = dayStart + m * 60_000;
        const e = s + slotMinutes * 60_000;
        const hit = mine.find((row) => Date.parse(row.occurredAt) < e && appointmentEndMs(row) > s);
        slots.push({ startsAt: new Date(s).toISOString(), endsAt: new Date(e).toISOString(), label: istClock(s), free: !hit, eventId: hit?.operatingEventId ?? null });
      }
      return { name: res.name, masterId: res.masterId, bookedMinutes, freeSlots: slots.filter((s) => s.free).length, slots };
    });
  return {
    day,
    timeZone: IST_TIME_ZONE,
    slotMinutes,
    opensAt: istClock(dayStart + open * 60_000),
    closesAt: istClock(dayStart + close * 60_000),
    staff: build('staff'),
    rooms: build('room'),
  };
}

/* --------------------------- Deposits: cancel / no-show disposition --------------------------- */

/**
 * Cancel / no-show with a fee and deposit disposition. With a live deposit and an explicit
 * disposition the booking closes cleanly and the split is stamped on the contract:
 * - FORFEIT: the whole deposit is retained (fee recorded, defaulting to the deposit).
 * - REFUND / CREDIT: the fee (≤ deposit) is retained; the rest is refunded or credited to the client.
 * A fee above the deposit is recorded as `feeDue` (informational; never revenue or AR).
 */
export function applyConsumerDepositDisposition(args: {
  bookingId: string;
  action: 'CANCEL' | 'NO_SHOW';
  contract: OperatingContract;
  existing: RetailEvent[];
}): { ok: true } | { ok: false; message: string } {
  const { contract } = args;
  const feeKey = args.action === 'CANCEL' ? 'cancellationFee' : 'noShowFee';
  const otherKey = args.action === 'CANCEL' ? 'noShowFee' : 'cancellationFee';
  const rawFee = contract[feeKey];
  if (contract[otherKey] != null) contract[otherKey] = null;
  if (rawFee != null && rawFee !== '' && !AMOUNT_RE.test(String(rawFee))) return fail('Fee must be zero or more.');
  const fee = num(rawFee);
  const deposit = bookingDepositTotal(args.bookingId, args.existing);
  const disposition = contract.depositDisposition ?? null;
  if (disposition && !(CONSUMER_DEPOSIT_DISPOSITIONS as readonly string[]).includes(disposition)) {
    return fail('Choose refund, credit, or forfeit for the deposit.');
  }
  contract.depositHeld = null;
  contract.depositRetained = null;
  contract.depositRefunded = null;
  contract.depositCredited = null;
  contract.feeDue = null;
  if (fee > 0) contract[feeKey] = money(fee);
  if (!(deposit > EPS)) {
    contract.depositDisposition = null;
    if (fee > 0) contract.feeDue = money(fee);
    return { ok: true };
  }
  if (!disposition) return { ok: true };
  const retained = disposition === 'FORFEIT' ? deposit : Math.min(fee, deposit);
  const rest = Math.max(0, deposit - retained);
  contract.depositHeld = money(deposit);
  contract.depositRetained = money(retained);
  contract.depositRefunded = money(disposition === 'REFUND' ? rest : 0);
  contract.depositCredited = money(disposition === 'CREDIT' ? rest : 0);
  if (disposition === 'FORFEIT' && !(fee > 0)) contract[feeKey] = money(deposit);
  contract.feeDue = fee > retained + EPS ? money(fee - retained) : null;
  return { ok: true };
}

/** Rows a cancel / no-show would orphan, ignoring deposits an explicit disposition settles. */
export function consumerCancelDependents(contract: OperatingContract | null | undefined, dependents: RetailEvent[]): RetailEvent[] {
  if (!contract?.depositDisposition) return dependents;
  return dependents.filter((row) => row.eventType !== 'COLLECTION');
}

/* ------------------------------ Customer credit, packages ------------------------------ */

function namedKey(value: string | null | undefined): string {
  const name = key(value);
  return name && !['walk-in', 'anonymous', 'guest', 'walk in'].includes(name) ? name : '';
}

/** A charge that counts against package / credit balances: live or still pending, never voided. */
function countingCharge(row: RetailEvent, excludeId?: string | null): boolean {
  if (row.eventType !== 'SERVICE') return false;
  if (excludeId && row.operatingEventId === excludeId) return false;
  if (row.approvalStatus === 'REJECTED' || row.paymentStatus === 'CANCELLED' || voidedOrSuperseded(row)) return false;
  return row.contract?.parkedBillStatus !== 'PARKED' && row.contract?.parkedBillStatus !== 'VOIDED' && row.contract?.holdStatus !== 'HELD';
}

/** Consumer refunds (RETURN with a refund disposition) against one parent. */
function refundsAgainst(parentId: string, events: RetailEvent[], excludeId?: string | null): RetailEvent[] {
  return events.filter(
    (row) =>
      row.eventType === 'RETURN' &&
      row.parentEventId === parentId &&
      row.operatingEventId !== excludeId &&
      row.approvalStatus !== 'REJECTED' &&
      !voidedOrSuperseded(row) &&
      Boolean(row.contract?.refundDisposition)
  );
}

function sumAmounts(rows: RetailEvent[]): number {
  return rows.reduce((t, row) => t + num(row.amount), 0);
}

function bookingIsCharged(booking: RetailEvent, events: RetailEvent[]): boolean {
  return events.some((row) => row.parentEventId === booking.operatingEventId && countingCharge(row) && isLiveRetailRow(row));
}

/** Deposit left on a booking after charges applied it, any disposition, and prior refunds. */
function bookingExcessDeposit(booking: RetailEvent, events: RetailEvent[], excludeReturnId?: string | null): number {
  const deposit = bookingDepositTotal(booking.operatingEventId, events);
  if (!(deposit > EPS)) return 0;
  const applied = events
    .filter((row) => row.parentEventId === booking.operatingEventId && countingCharge(row) && isLiveRetailRow(row))
    .reduce((total, row) => total + appliedAdvance(row, events), 0);
  const settled = num(booking.contract?.depositRetained) + num(booking.contract?.depositRefunded) + num(booking.contract?.depositCredited);
  const refunded = sumAmounts(refundsAgainst(booking.operatingEventId, events, excludeReturnId));
  return Math.max(0, deposit - applied - settled - refunded);
}

export interface ConsumerCreditBreakdown {
  customer: string;
  excessDeposits: number;
  dispositionCredits: number;
  creditNotes: number;
  applied: number;
  balance: number;
}

/**
 * Per-customer credit balance: deposit left over on charged bookings + deposits credited on
 * cancel / no-show + CUSTOMER_CREDIT refunds − credit applied on charges (pending ones too).
 */
export function consumerCustomerCredit(
  customer: string | null | undefined,
  events: RetailEvent[],
  excludeId?: string | null
): ConsumerCreditBreakdown {
  const who = namedKey(customer);
  let excessDeposits = 0;
  let dispositionCredits = 0;
  let creditNotes = 0;
  let applied = 0;
  for (const row of events) {
    if (!who || namedKey(row.counterpartyName) !== who) continue;
    if (row.eventType === 'APPOINTMENT' && !voidedOrSuperseded(row) && row.approvalStatus !== 'REJECTED') {
      dispositionCredits += num(row.contract?.depositCredited);
      if (bookingIsCharged(row, events)) excessDeposits += bookingExcessDeposit(row, events);
    } else if (
      row.eventType === 'RETURN' &&
      row.contract?.refundDisposition === 'CUSTOMER_CREDIT' &&
      row.operatingEventId !== excludeId &&
      row.approvalStatus !== 'REJECTED' &&
      !voidedOrSuperseded(row)
    ) {
      // A credit note against a booking only converts its excess deposit (already counted above).
      const parent = events.find((p) => p.operatingEventId === row.parentEventId);
      if (parent?.eventType === 'APPOINTMENT') dispositionCredits += num(row.amount);
      else creditNotes += num(row.amount);
    } else if (countingCharge(row, excludeId)) {
      applied += num(row.contract?.customerCreditApplied);
    }
  }
  const balance = Math.max(0, Number((excessDeposits + dispositionCredits + creditNotes - applied).toFixed(4)));
  return { customer: String(customer ?? '').trim(), excessDeposits, dispositionCredits, creditNotes, applied, balance };
}

export interface ConsumerPackageBalance {
  grantEventId: string;
  customer: string | null;
  title: string;
  packageMasterId: string | null;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  validUntil: string | null;
  expired: boolean;
  label: string;
}

function packageGrantRow(row: RetailEvent): boolean {
  return row.eventType === 'SERVICE' && Boolean(row.contract?.packageGrant) && isLiveRetailRow(row);
}

export function consumerPackageBalance(grant: RetailEvent, events: RetailEvent[], asOf: number, excludeId?: string | null): ConsumerPackageBalance {
  const total = Math.max(0, Math.trunc(num(grant.contract?.packageGrant?.totalSessions)));
  const used = events.filter(
    (row) => countingCharge(row, excludeId) && row.contract?.packageRedemption?.grantEventId === grant.operatingEventId
  ).length;
  const validUntil = grant.contract?.packageGrant?.validUntil ?? null;
  const expired = Boolean(validUntil) && istDay(asOf) > String(validUntil).slice(0, 10);
  return {
    grantEventId: grant.operatingEventId,
    customer: grant.counterpartyName ?? null,
    title: grant.title,
    packageMasterId: grant.contract?.packageGrant?.packageMasterId ?? null,
    totalSessions: total,
    usedSessions: used,
    remainingSessions: Math.max(0, total - used),
    validUntil,
    expired,
    label: `${used} of ${total} used`,
  };
}

export function consumerPackageBalances(events: RetailEvent[], asOf: number, customer?: string | null): ConsumerPackageBalance[] {
  const who = customer ? namedKey(customer) : null;
  return events
    .filter((row) => packageGrantRow(row) && (who == null || namedKey(row.counterpartyName) === who))
    .map((grant) => consumerPackageBalance(grant, events, asOf));
}

/* ------------- SERVICE charge: tips, discount, split tender, package, credit, stock ------------- */

export function isRetailAddOnLine(line: RetailLine): boolean {
  return String(line.lineKind ?? '').toUpperCase() === 'RETAIL';
}

/** Up-front shape checks before amounts are computed. */
export function consumerChargePrecheck(args: {
  contract: OperatingContract;
  lines: RetailLine[];
  mode: string | null | undefined;
}): { ok: true } | { ok: false; message: string } {
  const { contract, lines } = args;
  const messages = {
    tipAmount: 'Tip cannot be negative.',
    billDiscountAmount: 'Bill discount cannot be negative.',
    customerCreditApplied: 'Customer credit cannot be negative.',
  } as const;
  for (const k of ['tipAmount', 'billDiscountAmount', 'customerCreditApplied'] as const) {
    const v = contract[k];
    if (v != null && v !== '' && !AMOUNT_RE.test(String(v))) return fail(messages[k]);
  }
  const retail = lines.filter(isRetailAddOnLine);
  if (retail.length && args.mode !== 'ITEMIZED') return fail('Retail add-ons need an itemized charge.');
  for (const line of retail) {
    if (!text(line.itemMasterId ?? line.masterId)) return fail('Each retail add-on needs an item from your masters.');
    if (!(num(line.quantity) > 0)) return fail('Each retail add-on needs a quantity.');
  }
  for (const part of contract.splitPayments ?? []) {
    if (!(PAYMENT_METHODS as readonly string[]).includes(String(part.method))) return fail('Choose a payment method for each split.');
    if (!AMOUNT_RE.test(String(part.amount)) || !(num(part.amount) > 0)) return fail('Each split payment needs an amount.');
  }
  if (contract.packageGrant && contract.packageRedemption) return fail('Sell a package or redeem a session — not both on one charge.');
  return { ok: true };
}

/** Bill discount spread across priced lines so GST is computed on the discounted value. */
export function linesWithBillDiscount(lines: RetailLine[], discount: number): RetailLine[] {
  if (!(discount > 0) || lines.length === 0) return lines;
  const values = lines.map((line) => Math.max(0, num(line.quantity ?? 1) * num(line.unitPrice) - num(line.discount)));
  const total = values.reduce((t, v) => t + v, 0);
  if (!(total > 0)) return lines;
  let left = discount;
  return lines.map((line, index) => {
    const share = index === lines.length - 1 ? left : Number(((discount * values[index]!) / total).toFixed(4));
    left -= share;
    return { ...line, discount: money(num(line.discount) + share) };
  });
}

/** Stock a finalized charge issues: RETAIL add-on lines + each service line's consumables recipe. */
export function consumerChargeStockIssues(args: {
  title: string;
  mode: string | null | undefined;
  lines: RetailLine[];
  contract: OperatingContract;
  masters: ConsumerMasterLike[] | null | undefined;
}): ConsumerConsumableIssue[] {
  const issues: ConsumerConsumableIssue[] = [];
  const add = (issue: ConsumerConsumableIssue) => {
    const id = issue.itemMasterId ?? key(issue.itemName);
    const found = issues.find((i) => i.source === issue.source && (i.itemMasterId ?? key(i.itemName)) === id);
    if (found) found.quantity = money(num(found.quantity) + num(issue.quantity));
    else issues.push(issue);
  };
  for (const line of args.lines.filter(isRetailAddOnLine)) {
    add({ itemMasterId: text(line.itemMasterId ?? line.masterId), itemName: line.itemName, quantity: money(num(line.quantity)), unit: text(line.unit), source: 'RETAIL' });
  }
  // Selling a package is not a session delivered — no recipe consumption on the grant alone.
  if (args.contract.packageGrant) return issues;
  const services =
    args.mode === 'ITEMIZED'
      ? args.lines
          .filter((line) => !isRetailAddOnLine(line))
          .map((line) => ({ master: consumerServiceMaster(args.masters, { masterId: line.masterId, name: line.itemName }), times: num(line.quantity ?? 1) || 1 }))
      : [{ master: consumerServiceMaster(args.masters, { masterId: args.contract.serviceMasterId, name: args.title }), times: 1 }];
  const pool = liveMasters(args.masters);
  for (const { master, times } of services) {
    for (const item of recipeOf(master)) {
      const m = pool.find((row) => row.id === item.itemMasterId);
      add({
        itemMasterId: item.itemMasterId,
        itemName: item.itemName ?? m?.name ?? 'Consumable',
        quantity: money(num(item.qtyPerService) * times),
        unit: item.unit ?? m?.unit ?? null,
        source: 'RECIPE',
      });
    }
  }
  return issues;
}

export interface ConsumerChargeResult {
  ok: true;
  paymentStatus: string;
  amount: string;
  parentEventId: string | null;
  contract: OperatingContract;
  settleChild: { type: 'COLLECTION'; amount: string } | null;
}

/**
 * Consumer P1 tender + package + credit + stock stamping for a SERVICE charge. The retail
 * validator calls it after the amount (gross − bill discount → GST → + service charge + tip) and
 * the parent booking are checked. Tender = deposit (advance) + customer credit + cash now.
 */
export function finalizeConsumerCharge(args: {
  title: string;
  counterpartyName: string | null | undefined;
  occurredAt: string | null | undefined;
  revisingId?: string | null;
  asOf?: string | null;
  amount: number;
  mode: string | null | undefined;
  lines: RetailLine[];
  contract: OperatingContract;
  parent: RetailEvent | null;
  existing: RetailEvent[];
  masters: ConsumerMasterLike[] | null | undefined;
  named: boolean;
}): ConsumerChargeResult | { ok: false; message: string } {
  const { contract, amount, existing } = args;
  const state = contract.paymentState;
  const now = clock(args.asOf);
  const parsedAt = Date.parse(String(args.occurredAt ?? ''));
  const at = Number.isFinite(parsedAt) ? parsedAt : now;
  const service = consumerServiceMaster(args.masters, { masterId: contract.serviceMasterId, name: args.title });
  if (service) {
    contract.serviceMasterId = service.id;
    if (!text(contract.sacCode) && text(service.payload?.sacCode)) contract.sacCode = text(service.payload?.sacCode);
  }
  if (contract.packageGrant) {
    if (!args.named) return fail('A named client is required to sell a package.');
    const pkg = consumerServiceMaster(args.masters, { masterId: contract.packageGrant.packageMasterId ?? contract.serviceMasterId, name: args.title });
    const total = Math.trunc(num(contract.packageGrant.totalSessions)) || Math.trunc(num(pkg?.payload?.packageSessions));
    if (!(total >= 1 && total <= 500)) return fail('A package needs 1 to 500 sessions.');
    let validUntil = text(contract.packageGrant.validUntil)?.slice(0, 10) ?? null;
    if (validUntil && !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return fail('Package validity must be a date.');
    if (!validUntil && num(pkg?.payload?.packageValidityDays) > 0) {
      validUntil = addDaysIst(istDay(at), Math.trunc(num(pkg?.payload?.packageValidityDays)));
    }
    if (validUntil && validUntil < istDay(at)) return fail('Package validity cannot end before the sale.');
    contract.packageGrant = { packageMasterId: pkg?.id ?? text(contract.packageGrant.packageMasterId), totalSessions: total, validUntil };
  }
  if (contract.packageRedemption) {
    const grant = existing.find((row) => row.operatingEventId === contract.packageRedemption!.grantEventId) ?? null;
    if (!grant || !packageGrantRow(grant)) return fail('Choose an active package to redeem.');
    if (!namedKey(args.counterpartyName) || namedKey(grant.counterpartyName) !== namedKey(args.counterpartyName)) {
      return fail('This package belongs to another client.');
    }
    const balance = consumerPackageBalance(grant, existing, at, args.revisingId ?? null);
    if (balance.validUntil && istDay(at) > balance.validUntil.slice(0, 10)) return fail('This package has expired.');
    if (balance.remainingSessions <= 0) return fail('All sessions in this package are used.');
    const next = balance.usedSessions + 1;
    const sent = contract.packageRedemption.sessionNumber;
    if (sent != null && sent !== next) return fail(`Next session on this package is ${next} of ${balance.totalSessions}.`);
    contract.packageRedemption = { grantEventId: grant.operatingEventId, sessionNumber: next, totalSessions: balance.totalSessions };
  }
  const deposits = args.parent?.eventType === 'APPOINTMENT' ? bookingDepositTotal(args.parent.operatingEventId, existing) : 0;
  contract.advanceApplied = deposits > EPS ? true : null;
  const advance = Math.min(amount, deposits);
  const credit = num(contract.customerCreditApplied);
  if (credit > 0) {
    if (!args.named) return fail('A named client is required to apply customer credit.');
    const available = consumerCustomerCredit(args.counterpartyName, existing, args.revisingId ?? null).balance;
    if (credit - available > EPS) return fail('Customer credit is more than the client balance.');
    if (advance + credit - amount > EPS) return fail('Customer credit is more than the balance due.');
    contract.customerCreditApplied = money(credit);
  } else if (contract.customerCreditApplied != null) {
    contract.customerCreditApplied = null;
  }
  const due = Math.max(0, amount - advance - credit);
  let cash = state === 'RECEIVED' ? due : state === 'PAY_LATER' ? 0 : num(contract.receivedAmount);
  if (state === 'PART_PAID' && !(cash > 0 && cash < amount)) return fail('Part paid must be more than zero and less than the total.');
  cash = Math.min(cash, due);
  const covered = Math.min(amount, advance + credit + cash);
  if (covered < amount - EPS && !args.named) return fail('A named customer is required when a balance remains.');
  const split = contract.splitPayments ?? [];
  if (split.length) {
    const sum = split.reduce((t, part) => t + num(part.amount), 0);
    if (Math.abs(sum - cash) > 0.005) return fail('Split payments must add up to the amount received.');
    contract.splitPayments = split.map((part) => ({ method: part.method, amount: money(num(part.amount)) }));
    if (split.length === 1) contract.paymentMethod = split[0]!.method;
  }
  contract.receivedAmount = money(covered);
  const issues = consumerChargeStockIssues({ title: args.title, mode: args.mode, lines: args.lines, contract, masters: args.masters });
  contract.consumableIssues = issues.length ? issues : null;
  const separateCash = cash > EPS && (advance > EPS || credit > EPS || state === 'PART_PAID');
  return {
    ok: true,
    paymentStatus: covered >= amount - EPS ? 'COLLECTED' : 'PENDING',
    amount: money(amount),
    parentEventId: args.parent?.operatingEventId ?? null,
    contract,
    settleChild: separateCash ? { type: 'COLLECTION', amount: money(cash) } : null,
  };
}

/* ------------------------------ RETURN refunds / credit notes ------------------------------ */

/** Money a posted charge actually took (collections + deposit + credit, or its recorded receipt). */
function chargeCovered(charge: RetailEvent, events: RetailEvent[]): number {
  const collected = bookingDepositTotal(charge.operatingEventId, events);
  const covered = Math.max(collected + appliedAdvance(charge, events) + num(charge.contract?.customerCreditApplied), num(charge.contract?.receivedAmount));
  return Math.min(num(charge.amount), covered);
}

/** Refundable amount left on a posted SERVICE charge, or on a booking's unapplied deposit. */
export function consumerRefundable(parent: RetailEvent, events: RetailEvent[], excludeId?: string | null): number {
  if (parent.eventType === 'SERVICE') {
    return Math.max(0, chargeCovered(parent, events) - sumAmounts(refundsAgainst(parent.operatingEventId, events, excludeId)));
  }
  if (parent.eventType === 'APPOINTMENT') return bookingExcessDeposit(parent, events, excludeId);
  return 0;
}

export function validateConsumerReturn(args: {
  amount: string | null;
  counterpartyName: string | null | undefined;
  parentEventId: string | null | undefined;
  revisingId?: string | null;
  contract: OperatingContract;
  existing: RetailEvent[];
}):
  | { ok: true; paymentStatus: string; amount: string; parentEventId: string; counterpartyName: string | null; contract: OperatingContract }
  | { ok: false; message: string } {
  const amount = num(args.amount);
  if (!(amount > 0)) return fail('Refund amount is required.');
  const disposition = args.contract.refundDisposition;
  if (disposition !== 'CASH_REFUND' && disposition !== 'CUSTOMER_CREDIT') return fail('Choose cash refund or customer credit.');
  const parent = args.parentEventId ? args.existing.find((row) => row.operatingEventId === args.parentEventId) ?? null : null;
  if (!parent || (parent.eventType !== 'SERVICE' && parent.eventType !== 'APPOINTMENT')) {
    return fail('Choose the posted charge or booking deposit to refund.');
  }
  if (parent.eventType === 'SERVICE' && !isLiveRetailRow(parent)) return fail('Only a posted charge can be refunded.');
  if (parent.eventType === 'APPOINTMENT' && (voidedOrSuperseded(parent) || parent.approvalStatus === 'REJECTED')) {
    return fail('Choose a live booking deposit.');
  }
  const refundable = consumerRefundable(parent, args.existing, args.revisingId ?? null);
  if (!(refundable > EPS)) return fail('Nothing left to refund on this record.');
  if (amount - refundable > EPS) return fail('Refund is more than the refundable amount.');
  const customer = text(args.counterpartyName) ?? parent.counterpartyName ?? null;
  if (disposition === 'CUSTOMER_CREDIT' && !namedKey(customer)) return fail('A named client is required for customer credit.');
  return {
    ok: true,
    paymentStatus: disposition === 'CASH_REFUND' ? 'PAID' : 'NONE',
    amount: money(amount),
    parentEventId: parent.operatingEventId,
    counterpartyName: customer,
    contract: {
      ...args.contract,
      refundDisposition: disposition,
      returnDirection: 'CUSTOMER',
      goodsOutcome: args.contract.goodsOutcome ?? 'NOT_RETURNED',
      paymentMethod: disposition === 'CASH_REFUND' ? args.contract.paymentMethod ?? 'CASH' : null,
    },
  };
}

/* ------------------------------------------ Invoices ------------------------------------------ */

function postedCharge(row: RetailEvent): boolean {
  return row.eventType === 'SERVICE' && isLiveRetailRow(row);
}

/**
 * Sequential per-moment invoice number `SVC-YYYY-0001` over posted, non-void SERVICE charges in
 * the same IST calendar year (ordered by time, then id). Null for a row that is not posted.
 */
export function consumerInvoiceNumber(eventId: string, events: RetailEvent[]): string | null {
  const target = events.find((row) => row.operatingEventId === eventId);
  if (!target || !postedCharge(target)) return null;
  const year = istDay(target.occurredAt).slice(0, 4);
  const sameYear = events
    .filter((row) => postedCharge(row) && istDay(row.occurredAt).slice(0, 4) === year)
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.operatingEventId.localeCompare(b.operatingEventId));
  const index = sameYear.findIndex((row) => row.operatingEventId === eventId);
  return index < 0 ? null : `SVC-${year}-${String(index + 1).padStart(4, '0')}`;
}

export interface ConsumerInvoiceExtras {
  invoiceNumber: string | null;
  sacCode: string | null;
  lineSacCodes: Array<{ itemName: string; sacCode: string | null; lineKind: string | null }>;
  grossAmount: string | null;
  billDiscountAmount: string | null;
  tipAmount: string | null;
  depositApplied: string | null;
  customerCreditApplied: string | null;
  splitPayments: ConsumerSplitPayment[];
  packageGrant: ConsumerPackageGrant | null;
  packageRedemption: ConsumerPackageRedemption | null;
  refunded: string | null;
}

export function consumerInvoiceExtras(event: RetailEvent, events: RetailEvent[], masters?: ConsumerMasterLike[] | null): ConsumerInvoiceExtras {
  const c = event.contract ?? {};
  const deposit = appliedAdvance(event, events);
  const refunded = sumAmounts(refundsAgainst(event.operatingEventId, events));
  const serviceSac = text(c.sacCode) ?? text(consumerServiceMaster(masters, { masterId: c.serviceMasterId, name: event.title })?.payload?.sacCode);
  return {
    invoiceNumber: consumerInvoiceNumber(event.operatingEventId, events),
    sacCode: serviceSac,
    lineSacCodes: (event.lines ?? []).map((line) => ({
      itemName: line.itemName,
      lineKind: text(line.lineKind),
      sacCode: isRetailAddOnLine(line)
        ? null
        : text(consumerServiceMaster(masters, { masterId: line.masterId, name: line.itemName })?.payload?.sacCode) ?? serviceSac,
    })),
    grossAmount: text(c.grossAmount),
    billDiscountAmount: text(c.billDiscountAmount),
    tipAmount: text(c.tipAmount),
    depositApplied: deposit > 0 ? money(deposit) : null,
    customerCreditApplied: text(c.customerCreditApplied),
    splitPayments: c.splitPayments ?? [],
    packageGrant: c.packageGrant ?? null,
    packageRedemption: c.packageRedemption ?? null,
    refunded: refunded > 0 ? money(refunded) : null,
  };
}

/* ---------------- Staff utilization + commission, client history + win-back, low stock ---------------- */

export interface ConsumerStaffPerformance {
  staffName: string;
  staffMasterId: string | null;
  bookedMinutes: number;
  completedMinutes: number;
  completionPct: number | null;
  charges: number;
  commissionBase: string | null;
  commissionRatePct: string | null;
  commissionEarned: string | null;
  tips: string | null;
}

function chargeStaff(charge: RetailEvent, events: RetailEvent[]): { name: string | null; id: string | null } {
  const parent = charge.parentEventId ? events.find((row) => row.operatingEventId === charge.parentEventId) : null;
  return {
    name: text(charge.contract?.staffName) ?? text(parent?.contract?.staffName),
    id: text(charge.contract?.staffMasterId) ?? text(parent?.contract?.staffMasterId),
  };
}

/** Commission basis of one charge: ex-GST value, minus the tip (unless configured), minus refunds. */
export function consumerCommissionBase(charge: RetailEvent, events: RetailEvent[], includeTips = false): number {
  const gst = charge.contract?.gst;
  const tip = num(charge.contract?.tipAmount);
  const taxable = gst?.taxableAmount;
  let base = taxable != null && String(taxable) !== '' ? num(taxable) : num(charge.amount) - num(gst?.gstTotal ?? charge.contract?.taxAmount) - tip;
  if (includeTips) base += tip;
  return Math.max(0, base - sumAmounts(refundsAgainst(charge.operatingEventId, events)));
}

export function consumerStaffPerformance(args: {
  events: RetailEvent[];
  masters?: ConsumerMasterLike[] | null;
  asOf?: Date | string | number;
  month?: string | null;
  financeVisible?: boolean;
}): ConsumerStaffPerformance[] {
  const month = args.month || istDay(clock(args.asOf)).slice(0, 7);
  const inMonth = (row: RetailEvent) => istDay(row.occurredAt).slice(0, 7) === month;
  const staffMasters = liveMasters(args.masters).filter((m) => String(m.kind).toUpperCase() === 'STAFF');
  type Acc = ConsumerStaffPerformance & { base: number; earned: number; tipTotal: number; master: ConsumerMasterLike | null };
  const rows = new Map<string, Acc>();
  const touch = (name: string | null, id: string | null): Acc | null => {
    const master = (id ? staffMasters.find((m) => m.id === id) : undefined) ?? staffMasters.find((m) => key(m.name) === key(name)) ?? null;
    const display = master?.name ?? name;
    if (!display) return null;
    const k = master?.id ?? `name:${key(display)}`;
    let row = rows.get(k);
    if (!row) {
      row = {
        staffName: display,
        staffMasterId: master?.id ?? id,
        bookedMinutes: 0,
        completedMinutes: 0,
        completionPct: null,
        charges: 0,
        commissionBase: null,
        commissionRatePct: text(master?.payload?.commissionRatePct),
        commissionEarned: null,
        tips: null,
        base: 0,
        earned: 0,
        tipTotal: 0,
        master,
      };
      rows.set(k, row);
    }
    return row;
  };
  for (const m of staffMasters) touch(m.name, m.id);
  for (const row of args.events) {
    if (row.eventType !== 'APPOINTMENT' || !inMonth(row) || !isLiveRetailRow(row)) continue;
    const status = row.contract?.appointmentStatus;
    if (status !== 'BOOKED' && status !== 'IN_PROGRESS' && status !== 'COMPLETED') continue;
    const acc = touch(text(row.contract?.staffName), text(row.contract?.staffMasterId));
    if (!acc) continue;
    const minutes = Math.round((appointmentEndMs(row) - Date.parse(row.occurredAt)) / 60_000);
    acc.bookedMinutes += minutes;
    if (status === 'COMPLETED') acc.completedMinutes += minutes;
  }
  for (const charge of args.events) {
    if (!postedCharge(charge) || !inMonth(charge)) continue;
    const who = chargeStaff(charge, args.events);
    const acc = touch(who.name, who.id);
    if (!acc) continue;
    const base = consumerCommissionBase(charge, args.events, acc.master?.payload?.commissionOnTips === true);
    acc.charges += 1;
    acc.base += base;
    acc.tipTotal += num(charge.contract?.tipAmount);
    acc.earned += (base * num(acc.commissionRatePct)) / 100;
  }
  const visible = args.financeVisible !== false;
  return [...rows.values()]
    .map(({ base, earned, tipTotal, master: _master, ...row }) => ({
      ...row,
      completionPct: row.bookedMinutes > 0 ? Math.round((row.completedMinutes / row.bookedMinutes) * 100) : null,
      commissionBase: visible ? money(base) : null,
      commissionEarned: visible ? money(earned) : null,
      tips: visible ? money(tipTotal) : null,
    }))
    .sort((a, b) => b.bookedMinutes - a.bookedMinutes || a.staffName.localeCompare(b.staffName));
}

export interface ConsumerClientHistory {
  clientName: string;
  visits: number;
  totalSpend: string | null;
  lastVisit: string | null;
  daysSinceLastVisit: number | null;
  activePackages: ConsumerPackageBalance[];
  creditBalance: string | null;
}

/** Visit history per named client: posted charges, spend net of refunds, last visit (IST day). */
export function consumerClientHistory(args: { events: RetailEvent[]; asOf?: Date | string | number; financeVisible?: boolean }): ConsumerClientHistory[] {
  const now = clock(args.asOf);
  const today = istDay(now);
  const visible = args.financeVisible !== false;
  const clients = new Map<string, { name: string; visits: number; spend: number; last: string | null }>();
  for (const row of args.events) {
    if (!postedCharge(row)) continue;
    const k = namedKey(row.counterpartyName);
    if (!k) continue;
    const c = clients.get(k) ?? { name: String(row.counterpartyName).trim(), visits: 0, spend: 0, last: null };
    c.visits += 1;
    c.spend += num(row.amount) - sumAmounts(refundsAgainst(row.operatingEventId, args.events));
    const d = istDay(row.occurredAt);
    if (!c.last || d > c.last) c.last = d;
    clients.set(k, c);
  }
  return [...clients.values()]
    .map((c) => ({
      clientName: c.name,
      visits: c.visits,
      totalSpend: visible ? money(Math.max(0, c.spend)) : null,
      lastVisit: c.last,
      daysSinceLastVisit: c.last ? daysBetween(c.last, today) : null,
      activePackages: consumerPackageBalances(args.events, now, c.name).filter((p) => !p.expired && p.remainingSessions > 0),
      creditBalance: visible ? money(consumerCustomerCredit(c.name, args.events).balance) : null,
    }))
    .sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '') || a.clientName.localeCompare(b.clientName));
}

export interface ConsumerWinBack {
  over30: ConsumerClientHistory[];
  over60: ConsumerClientHistory[];
}

/** Clients whose last visit is 31–60 IST days ago, and more than 60 days ago. */
export function consumerWinBack(history: ConsumerClientHistory[]): ConsumerWinBack {
  const days = (c: ConsumerClientHistory) => c.daysSinceLastVisit ?? -1;
  return {
    over30: history.filter((c) => days(c) > 30 && days(c) <= 60),
    over60: history.filter((c) => days(c) > 60),
  };
}

export interface ConsumerLowStockAlert {
  masterId: string;
  itemName: string;
  unit: string | null;
  onHand: number;
  reorderLevel: number;
  shortBy: number;
}

/**
 * Low-stock alerts on CONSUMABLE / retail masters with a `reorderLevel`: event-derived on-hand
 * (`stockPositions`) minus the recipe consumables + retail add-ons that posted charges issued.
 */
export function consumerLowStock(args: {
  masters?: ConsumerMasterLike[] | null;
  positions: Array<{ item: string; onHand: number }>;
  events: RetailEvent[];
}): ConsumerLowStockAlert[] {
  const issued = new Map<string, number>();
  for (const row of args.events) {
    if (!postedCharge(row)) continue;
    for (const issue of row.contract?.consumableIssues ?? []) {
      const k = issue.itemMasterId ?? `name:${key(issue.itemName)}`;
      issued.set(k, (issued.get(k) ?? 0) + num(issue.quantity));
    }
  }
  const alerts: ConsumerLowStockAlert[] = [];
  for (const m of liveMasters(args.masters)) {
    if (!(CONSUMER_REORDER_KINDS as readonly string[]).includes(String(m.kind).toUpperCase())) continue;
    const level = m.payload?.reorderLevel;
    if (level == null || level === '') continue;
    const reorderLevel = num(level);
    const base = args.positions.filter((p) => key(p.item) === key(m.name)).reduce((t, p) => t + p.onHand, 0);
    const onHand = Number((base - (issued.get(m.id) ?? 0) - (issued.get(`name:${key(m.name)}`) ?? 0)).toFixed(4));
    if (onHand <= reorderLevel) {
      alerts.push({ masterId: m.id, itemName: m.name, unit: m.unit ?? null, onHand, reorderLevel, shortBy: Number((reorderLevel - onHand).toFixed(4)) });
    }
  }
  return alerts.sort((a, b) => b.shortBy - a.shortBy || a.itemName.localeCompare(b.itemName));
}

/* ------------------------------ Projection + widget drill-downs ------------------------------ */

export interface ConsumerDepositSummary {
  retained: string | null;
  refunded: string | null;
  credited: string | null;
  feesDue: string | null;
}

export interface ConsumerP1Projection {
  timeZone: typeof IST_TIME_ZONE;
  today: string;
  schedule: ConsumerScheduleEntry[];
  slotGrid: ConsumerSlotGrid;
  staff: ConsumerStaffPerformance[];
  lowStock: ConsumerLowStockAlert[];
  packages: ConsumerPackageBalance[];
  clients: ConsumerClientHistory[];
  winBack: ConsumerWinBack;
  credits: Array<{ clientName: string; balance: string }>;
  deposits: ConsumerDepositSummary;
}

export function consumerP1Projection(args: {
  events: RetailEvent[];
  masters?: ConsumerMasterLike[] | null;
  positions?: Array<{ item: string; onHand: number }>;
  asOf?: Date | string | number;
  financeVisible: boolean;
}): ConsumerP1Projection {
  const now = clock(args.asOf);
  const visible = args.financeVisible;
  const clients = consumerClientHistory({ events: args.events, asOf: now, financeVisible: visible });
  const total = (field: 'depositRetained' | 'depositRefunded' | 'depositCredited' | 'feeDue') =>
    args.events
      .filter((row) => row.eventType === 'APPOINTMENT' && !voidedOrSuperseded(row) && row.approvalStatus !== 'REJECTED')
      .reduce((t, row) => t + num(row.contract?.[field]), 0);
  return {
    timeZone: IST_TIME_ZONE,
    today: istDay(now),
    schedule: consumerTodaySchedule(args.events, now).map(scheduleEntry),
    slotGrid: consumerSlotGrid({ events: args.events, masters: args.masters, asOf: now }),
    staff: consumerStaffPerformance({ events: args.events, masters: args.masters, asOf: now, financeVisible: visible }),
    lowStock: consumerLowStock({ masters: args.masters, positions: args.positions ?? [], events: args.events }),
    packages: consumerPackageBalances(args.events, now),
    clients,
    winBack: consumerWinBack(clients),
    credits: visible ? clients.filter((c) => num(c.creditBalance) > 0).map((c) => ({ clientName: c.clientName, balance: String(c.creditBalance) })) : [],
    deposits: {
      retained: visible ? money(total('depositRetained')) : null,
      refunded: visible ? money(total('depositRefunded')) : null,
      credited: visible ? money(total('depositCredited')) : null,
      feesDue: visible ? money(total('feeDue')) : null,
    },
  };
}

export interface ConsumerWidgetDetail {
  schedule?: ConsumerScheduleEntry[];
  slotGrid?: ConsumerSlotGrid;
  staff?: ConsumerStaffPerformance[];
  lowStock?: ConsumerLowStockAlert[];
  packages?: ConsumerPackageBalance[];
  clients?: ConsumerClientHistory[];
  winBack?: ConsumerWinBack;
  credits?: ConsumerP1Projection['credits'];
  deposits?: ConsumerDepositSummary;
}

/** View-all extras per Consumer widget (null when the widget has none). */
export function consumerWidgetDetail(widgetId: string, block: ConsumerP1Projection | null | undefined): ConsumerWidgetDetail | null {
  if (!block) return null;
  switch (widgetId) {
    case 'L01':
      return { schedule: block.schedule, slotGrid: block.slotGrid };
    case 'L04':
      return { lowStock: block.lowStock, staff: block.staff };
    case 'M02':
      return { staff: block.staff };
    case 'M03':
      return { clients: block.clients, winBack: block.winBack };
    case 'M04':
      return { packages: block.packages, credits: block.credits, deposits: block.deposits };
    case 'P02':
      return { deposits: block.deposits, credits: block.credits };
    case 'ME03':
      return { clients: block.clients, winBack: block.winBack, staff: block.staff };
    default:
      return null;
  }
}
