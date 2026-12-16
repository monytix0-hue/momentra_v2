/**
 * Manufacturing Phase 2 (P1) read-side helpers — pure, no I/O, zero migrations.
 *
 * - BOM shortage for a SKU/PRODUCT master × planned quantity (master `payload.bom`).
 * - Low-stock alerts from master `payload.reorderPoint` / `payload.minStock` (never a fabricated zero).
 * - Per-warehouse balances (from `manufacturingStock().locations`).
 * - Costing: moving-average purchase cost, batch cost / yield / scrap, sale COGS + margin, MTO job P&L.
 * - Challan (delivery note) lines for an itemized DELIVERY.
 *
 * Money values are 2-dp strings; a value whose inputs were never recorded is `null` ("Not recorded").
 */

import {
  isLiveManufacturingRow,
  manufacturingChronology,
  manufacturingEffectiveQuotationStatus,
  manufacturingIsOpenQuote,
  manufacturingJobStatus,
  manufacturingQuoteValidityDays,
  manufacturingStock,
  postedValue,
  type ManufacturingEvent,
  type ManufacturingStock,
} from './operating-manufacturing';

function num(value: string | number | null | undefined): number {
  const v = Number(value ?? 0);
  return Number.isFinite(v) ? v : 0;
}

function maybeNum(value: unknown): number | null {
  if (value == null || value === '') return null;
  const v = Number(value);
  return Number.isFinite(v) ? v : null;
}

function amt(value: number | null): string | null {
  return value == null ? null : value.toFixed(4);
}

function pct(value: number | null): number | null {
  return value == null || !Number.isFinite(value) ? null : Math.round(value * 100) / 100;
}

function qty4(value: number): number {
  return Number(value.toFixed(4));
}

function live(row: ManufacturingEvent): boolean {
  return isLiveManufacturingRow(row);
}

function nameKey(item: string, unit: string | null | undefined): string {
  return `${item.trim().toLowerCase()}|${String(unit ?? '').trim().toLowerCase()}`;
}

function text(value: unknown): string | null {
  const t = String(value ?? '').trim();
  return t ? t : null;
}

// ---------------------------------------------------------------------------------------------
// Master payload (bom / reorderPoint / minStock)
// ---------------------------------------------------------------------------------------------

export const MANUFACTURING_BOM_KINDS = ['SKU', 'PRODUCT'] as const;
export const MANUFACTURING_REORDER_KINDS = ['MATERIAL', 'CONSUMABLE', 'SKU', 'PRODUCT'] as const;

export interface ManufacturingBomLine {
  materialMasterId: string;
  materialName?: string | null;
  qtyPerUnit: string;
  unit: string | null;
}

/** Minimal master shape the P1 helpers read (OperatingMasterRecord satisfies it). */
export interface ManufacturingMasterLike {
  id: string;
  kind: string;
  name: string;
  unit?: string | null;
  status?: string | null;
  payload?: Record<string, unknown> | null;
}

const QTY_RE = /^\d+(\.\d{1,4})?$/;

/**
 * Validates and normalizes the Manufacturing keys of a master `payload` (other keys pass through).
 * `bom` is allowed only on SKU / PRODUCT; `reorderPoint` / `minStock` on MATERIAL / CONSUMABLE / SKU / PRODUCT.
 * `kind` may be unknown on a PATCH that does not change it — then only the shape is checked.
 */
export function manufacturingMasterPayloadCheck(
  kind: string | null | undefined,
  payload: Record<string, unknown> | null | undefined
): { ok: true; payload: Record<string, unknown> | undefined } | { ok: false; field: string; message: string } {
  if (!payload) return { ok: true, payload: payload ?? undefined };
  const out: Record<string, unknown> = { ...payload };
  const k = kind ? String(kind).toUpperCase() : null;
  if (payload.bom !== undefined && payload.bom !== null) {
    if (k && !(MANUFACTURING_BOM_KINDS as readonly string[]).includes(k)) {
      return { ok: false, field: 'bom', message: 'A bill of materials belongs on a SKU or product master.' };
    }
    if (!Array.isArray(payload.bom)) return { ok: false, field: 'bom', message: 'Bill of materials must be a list.' };
    if (payload.bom.length > 50) return { ok: false, field: 'bom', message: 'A bill of materials can have up to 50 lines.' };
    const seen = new Set<string>();
    const lines: ManufacturingBomLine[] = [];
    for (const raw of payload.bom) {
      const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
      const materialMasterId = text(rec?.materialMasterId);
      if (!rec || !materialMasterId) return { ok: false, field: 'bom', message: 'Each BOM line needs a material.' };
      const per = String(rec.qtyPerUnit ?? '').trim();
      if (!QTY_RE.test(per) || !(Number(per) > 0)) {
        return { ok: false, field: 'bom', message: 'Each BOM line needs a positive quantity per unit.' };
      }
      if (seen.has(materialMasterId)) return { ok: false, field: 'bom', message: 'A material appears twice in the bill of materials.' };
      seen.add(materialMasterId);
      const unit = text(rec.unit);
      if (unit && unit.length > 24) return { ok: false, field: 'bom', message: 'BOM unit is too long.' };
      const materialName = text(rec.materialName);
      lines.push({ materialMasterId, ...(materialName ? { materialName: materialName.slice(0, 160) } : {}), qtyPerUnit: per, unit });
    }
    out.bom = lines;
  }
  for (const key of ['reorderPoint', 'minStock'] as const) {
    const value = payload[key];
    if (value === undefined || value === null || value === '') {
      if (value === '') out[key] = null;
      continue;
    }
    if (k && !(MANUFACTURING_REORDER_KINDS as readonly string[]).includes(k)) {
      return { ok: false, field: key, message: 'Reorder levels belong on a material, consumable, or SKU master.' };
    }
    const t = String(value).trim();
    if (!QTY_RE.test(t)) {
      return { ok: false, field: key, message: key === 'minStock' ? 'Minimum stock must be a number.' : 'Reorder point must be a number.' };
    }
    out[key] = t;
  }
  const reorder = maybeNum(out.reorderPoint);
  const min = maybeNum(out.minStock);
  if (reorder != null && min != null && min > reorder) {
    return { ok: false, field: 'minStock', message: 'Minimum stock cannot exceed the reorder point.' };
  }
  return { ok: true, payload: out };
}

/** Normalized BOM lines on a master payload (invalid lines are skipped on read). */
export function manufacturingBomOf(master: ManufacturingMasterLike | null | undefined): ManufacturingBomLine[] {
  const raw = master?.payload?.bom;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((line) => {
    const rec = line && typeof line === 'object' ? (line as Record<string, unknown>) : null;
    const id = text(rec?.materialMasterId);
    const per = maybeNum(rec?.qtyPerUnit);
    if (!rec || !id || per == null || !(per > 0)) return [];
    const materialName = text(rec.materialName);
    return [{ materialMasterId: id, ...(materialName ? { materialName } : {}), qtyPerUnit: String(rec.qtyPerUnit), unit: text(rec.unit) }];
  });
}

// ---------------------------------------------------------------------------------------------
// Stock lookups, shortage, low stock, warehouses
// ---------------------------------------------------------------------------------------------

function findPosition(
  stock: ManufacturingStock[],
  masterId: string | null,
  name: string | null,
  unit: string | null,
  kinds: Array<ManufacturingStock['kind']>
): ManufacturingStock | null {
  if (masterId) {
    const byId = stock.find((p) => p.masterId === masterId && kinds.includes(p.kind));
    if (byId) return byId;
  }
  if (!name) return null;
  const n = name.trim().toLowerCase();
  const sameName = stock.filter((p) => kinds.includes(p.kind) && p.item.trim().toLowerCase() === n && (!masterId || !p.masterId));
  if (unit) {
    const exact = sameName.find((p) => String(p.unit ?? '').toLowerCase() === unit.toLowerCase());
    if (exact) return exact;
  }
  return sameName.length === 1 ? sameName[0]! : null;
}

export interface ManufacturingShortageLine {
  materialMasterId: string;
  materialName: string;
  unit: string | null;
  required: number;
  /** Null when this material has no recorded stock movement (never a fabricated zero). */
  onHand: number | null;
  shortage: number;
}

/** BOM × planned quantity vs recorded on-hand. `shortage = max(0, required − onHand)`; unrecorded on-hand ⇒ full requirement. */
export function manufacturingShortage(
  bom: ManufacturingBomLine[],
  plannedQuantity: number,
  stock: ManufacturingStock[],
  masters: ManufacturingMasterLike[] = []
): ManufacturingShortageLine[] {
  const planned = num(plannedQuantity);
  return bom.map((line) => {
    const master = masters.find((m) => m.id === line.materialMasterId) ?? null;
    const name = line.materialName ?? master?.name ?? line.materialMasterId;
    const unit = line.unit ?? master?.unit ?? null;
    const required = qty4(num(line.qtyPerUnit) * planned);
    const position = findPosition(stock, line.materialMasterId, master?.name ?? line.materialName ?? null, unit, ['MATERIAL']);
    const onHand = position ? qty4(position.onHand) : null;
    return {
      materialMasterId: line.materialMasterId,
      materialName: name,
      unit,
      required,
      onHand,
      shortage: qty4(Math.max(0, required - (onHand ?? 0))),
    };
  });
}

export interface ManufacturingLowStockAlert {
  masterId: string;
  name: string;
  kind: string;
  unit: string | null;
  onHand: number;
  reorderPoint: number | null;
  minStock: number | null;
  /** CRITICAL at/below minStock; LOW at/below reorderPoint. */
  severity: 'CRITICAL' | 'LOW';
}

/**
 * Masters with a reorder level whose recorded on-hand is at/below it. A master with no recorded
 * stock movement is skipped — the board never invents a zero.
 */
export function manufacturingLowStock(masters: ManufacturingMasterLike[], stock: ManufacturingStock[]): ManufacturingLowStockAlert[] {
  const out: ManufacturingLowStockAlert[] = [];
  for (const master of masters) {
    if (master.status === 'ARCHIVED') continue;
    const kind = String(master.kind ?? '').toUpperCase();
    if (!(MANUFACTURING_REORDER_KINDS as readonly string[]).includes(kind)) continue;
    const reorderPoint = maybeNum(master.payload?.reorderPoint);
    const minStock = maybeNum(master.payload?.minStock);
    if (reorderPoint == null && minStock == null) continue;
    const kinds: Array<ManufacturingStock['kind']> = kind === 'SKU' || kind === 'PRODUCT' ? ['FINISHED', 'MATERIAL'] : ['MATERIAL'];
    const position = findPosition(stock, master.id, master.name, master.unit ?? null, kinds);
    if (!position) continue;
    const onHand = qty4(position.onHand);
    const critical = minStock != null && onHand <= minStock;
    const low = critical || (reorderPoint != null && onHand <= reorderPoint);
    if (!low) continue;
    out.push({ masterId: master.id, name: master.name, kind, unit: master.unit ?? position.unit, onHand, reorderPoint, minStock, severity: critical ? 'CRITICAL' : 'LOW' });
  }
  return out.sort((a, b) => (a.severity === b.severity ? a.name.localeCompare(b.name) : a.severity === 'CRITICAL' ? -1 : 1));
}

export interface ManufacturingWarehouse {
  locationId: string | null;
  locationName: string | null;
  positions: Array<{ item: string; unit: string | null; kind: ManufacturingStock['kind']; masterId?: string; onHand: number }>;
}

/** Per-location balances. Untagged stock sits in the `locationId: null, locationName: null` bucket. */
export function manufacturingWarehouses(stock: ManufacturingStock[]): ManufacturingWarehouse[] {
  const byKey = new Map<string, ManufacturingWarehouse>();
  for (const position of stock) {
    if (!position.locations) continue;
    for (const loc of position.locations) {
      const key = loc.locationId ? `#${loc.locationId}` : loc.locationName ? `@${loc.locationName.toLowerCase()}` : '';
      const house = byKey.get(key) ?? { locationId: loc.locationId, locationName: loc.locationName, positions: [] };
      byKey.set(key, house);
      if (Math.abs(loc.onHand) < 0.00005) continue;
      house.positions.push({
        item: position.item,
        unit: position.unit,
        kind: position.kind,
        ...(position.masterId ? { masterId: position.masterId } : {}),
        onHand: qty4(loc.onHand),
      });
    }
  }
  return [...byKey.values()].filter((house) => house.positions.length > 0);
}

// ---------------------------------------------------------------------------------------------
// Costing
// ---------------------------------------------------------------------------------------------

export interface ManufacturingMaterialCost {
  masterId: string | null;
  item: string;
  unit: string | null;
  /** Moving-average purchase unit cost (2 dp), from itemized purchase lines in date order. */
  averageUnitCost: string | null;
  purchasedQuantity: number;
}

export interface ManufacturingBatchCost {
  eventId: string;
  occurredAt: string;
  productName: string;
  productMasterId: string | null;
  batchNumber: string | null;
  parentEventId: string | null;
  output: number;
  accepted: number | null;
  materialCost: string | null;
  linkedExpenseCost: string | null;
  batchTotalCost: string | null;
  unitCost: string | null;
  yieldPercent: number | null;
  scrapRatePercent: number | null;
}

export interface ManufacturingSaleCost {
  eventId: string;
  occurredAt: string;
  revenue: string;
  cogs: string | null;
  grossMargin: string | null;
  grossMarginPercent: number | null;
}

export interface ManufacturingJobPnl {
  orderId: string;
  title: string;
  counterpartyName: string | null;
  status: string | null;
  quoted: string | null;
  invoiced: string | null;
  materialCost: string | null;
  expenseCost: string | null;
  grossMargin: string | null;
}

export interface ManufacturingCosting {
  materials: ManufacturingMaterialCost[];
  batches: ManufacturingBatchCost[];
  sales: ManufacturingSaleCost[];
  jobs: ManufacturingJobPnl[];
  totals: {
    materialCost: string | null;
    expenseCost: string | null;
    revenue: string | null;
    cogs: string | null;
    grossMargin: string | null;
    grossMarginPercent: number | null;
  };
}

class AverageBook {
  private readonly entries = new Map<string, { masterId: string | null; item: string; unit: string | null; qty: number; avg: number | null; bought: number }>();
  private readonly alias = new Map<string, string>();

  private key(item: string, unit: string | null, masterId: string | null): string {
    const nk = nameKey(item, unit);
    if (masterId) {
      const mk = `#${masterId}`;
      if (!this.entries.has(mk)) {
        const legacy = this.entries.get(nk);
        if (legacy && !legacy.masterId) {
          this.entries.delete(nk);
          legacy.masterId = masterId;
          this.entries.set(mk, legacy);
        }
        if (!this.alias.has(nk)) this.alias.set(nk, mk);
      }
      return mk;
    }
    return this.alias.get(nk) ?? nk;
  }

  entry(item: string, unit: string | null, masterId: string | null) {
    const k = this.key(item, unit, masterId);
    const found = this.entries.get(k);
    if (found) return found;
    const created = { masterId, item: item.trim(), unit, qty: 0, avg: null as number | null, bought: 0 };
    this.entries.set(k, created);
    return created;
  }

  receive(item: string, unit: string | null, masterId: string | null, quantity: number, unitCost: number): void {
    if (!(quantity > 0) || !(unitCost >= 0)) return;
    const e = this.entry(item, unit, masterId);
    const base = Math.max(0, e.qty);
    e.avg = e.avg == null || base <= 0 ? unitCost : (base * e.avg + quantity * unitCost) / (base + quantity);
    e.qty = base + quantity;
    e.bought += quantity;
  }

  issue(item: string, unit: string | null, masterId: string | null, quantity: number): number | null {
    const e = this.entry(item, unit, masterId);
    e.qty -= quantity;
    return e.avg;
  }

  peek(item: string, unit: string | null, masterId: string | null): number | null {
    return this.entry(item, unit, masterId).avg;
  }

  list() {
    return [...this.entries.values()];
  }
}

function descendants(rootId: string, events: ManufacturingEvent[]): Set<string> {
  const out = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const row of events) {
      if (row.parentEventId && out.has(row.parentEventId) && !out.has(row.operatingEventId)) {
        out.add(row.operatingEventId);
        grew = true;
      }
    }
  }
  return out;
}

function sumOrNull(values: Array<number | null>): number | null {
  const known = values.filter((v): v is number => v != null);
  return known.length === 0 ? null : known.reduce((t, v) => t + v, 0);
}

/**
 * Replays live events in `manufacturingChronology` order:
 * - Itemized PURCHASE lines feed a moving-average unit cost per material (master id, else name + unit).
 * - Each itemized PRODUCTION batch costs its explicit `consumptionLines` (line `unitCost` overrides the
 *   average); expenses are live SPEND rows whose `parentEventId` is the batch. Accepted output feeds a
 *   finished-goods moving average used for sale COGS.
 * - A batch with no consumption, or a consumed material with no known cost, has `materialCost: null`.
 */
export function manufacturingCosting(events: ManufacturingEvent[]): ManufacturingCosting {
  const rows = events.filter(live).sort(manufacturingChronology);
  const materials = new AverageBook();
  const finished = new AverageBook();
  const spendByParent = new Map<string, number>();
  for (const row of rows) {
    if (row.eventType === 'SPEND' && row.parentEventId) {
      spendByParent.set(row.parentEventId, (spendByParent.get(row.parentEventId) ?? 0) + num(row.amount));
    }
  }
  const batches: ManufacturingBatchCost[] = [];
  const sales: ManufacturingSaleCost[] = [];
  const batchMaterial = new Map<string, number | null>();
  for (const row of rows) {
    const contract = row.contract ?? {};
    if (row.eventType === 'PURCHASE' && !row.parentEventId) {
      const lines = (row.lines ?? []).filter((line) => text(line.itemName) && num(line.quantity) > 0);
      const lineTotal = lines.reduce((t, line) => t + num(line.quantity) * num(line.unitPrice), 0);
      for (const line of lines) {
        const q = num(line.quantity);
        let cost = maybeNum(line.unitPrice);
        if ((cost == null || !(cost > 0)) && lines.length === 1 && lineTotal === 0 && num(row.amount) > 0) {
          const taxable = maybeNum(contract.gst?.taxableAmount);
          cost = (taxable ?? num(row.amount)) / q;
        }
        if (cost == null || !(cost > 0)) continue;
        materials.receive(line.itemName, line.unit ?? null, text(line.masterId), q, cost);
      }
      continue;
    }
    if (row.eventType === 'PRODUCTION' && contract.entryMode === 'ITEMIZED') {
      const output = row.quantity != null && row.quantity !== '' ? num(row.quantity) : num(row.amount);
      const accepted = maybeNum(contract.acceptedQuantity);
      const rejected = maybeNum(row.rejectedQuantity);
      const scrap = maybeNum(contract.scrapQuantity);
      const consumed = (contract.consumptionLines ?? []).filter((line) => text(line.itemName) && num(line.quantity) > 0);
      let material: number | null = consumed.length ? 0 : null;
      for (const line of consumed) {
        const q = num(line.quantity);
        const avg = materials.issue(line.itemName, line.unit ?? null, text(line.masterId), q);
        const explicit = maybeNum(line.unitCost);
        const unitCost = explicit != null ? explicit : avg;
        if (unitCost == null) material = null;
        else if (material != null) material += q * unitCost;
      }
      const expense = spendByParent.has(row.operatingEventId) ? spendByParent.get(row.operatingEventId)! : null;
      const total = material == null ? null : material + (expense ?? 0);
      const good = accepted ?? output;
      const unitCost = total != null && good > 0 ? total / good : null;
      if (unitCost != null && good > 0) finished.receive(row.title, row.unit ?? null, text(contract.productMasterId), good, unitCost);
      const lost = rejected != null || scrap != null ? (rejected ?? 0) + (scrap ?? 0) : null;
      batchMaterial.set(row.operatingEventId, material);
      batches.push({
        eventId: row.operatingEventId,
        occurredAt: row.occurredAt,
        productName: row.title,
        productMasterId: text(contract.productMasterId),
        batchNumber: text(contract.batchNumber),
        parentEventId: row.parentEventId ?? null,
        output: qty4(output),
        accepted: accepted == null ? null : qty4(accepted),
        materialCost: amt(material),
        linkedExpenseCost: amt(expense),
        batchTotalCost: amt(total),
        unitCost: amt(unitCost),
        yieldPercent: accepted != null && output > 0 ? pct((accepted / output) * 100) : null,
        scrapRatePercent: lost != null && output > 0 ? pct((lost / output) * 100) : null,
      });
      continue;
    }
    if ((row.eventType === 'SALE' || row.eventType === 'INVOICE') && contract.entryMode === 'ITEMIZED') {
      const lines = (row.lines ?? []).filter((line) => text(line.itemName) && num(line.quantity) > 0);
      let cogs: number | null = lines.length ? 0 : null;
      for (const line of lines) {
        const avg = finished.peek(line.itemName, line.unit ?? row.unit ?? null, text(line.masterId));
        if (avg == null) cogs = null;
        else if (cogs != null) cogs += num(line.quantity) * avg;
      }
      const revenue = postedValue(row);
      const margin = cogs == null ? null : revenue - cogs;
      sales.push({
        eventId: row.operatingEventId,
        occurredAt: row.occurredAt,
        revenue: revenue.toFixed(4),
        cogs: amt(cogs),
        grossMargin: amt(margin),
        grossMarginPercent: margin != null && revenue > 0 ? pct((margin / revenue) * 100) : null,
      });
    }
  }

  const jobs: ManufacturingJobPnl[] = [];
  for (const order of rows) {
    if (order.eventType !== 'CUSTOMER_ORDER') continue;
    const quote = order.contract?.quotationStatus;
    if (quote && quote !== 'ACCEPTED') continue;
    const tree = descendants(order.operatingEventId, rows);
    const invoiceRows = rows.filter((row) => (row.eventType === 'SALE' || row.eventType === 'INVOICE') && row.parentEventId === order.operatingEventId);
    const invoiced = invoiceRows.length ? invoiceRows.reduce((t, row) => t + postedValue(row), 0) : null;
    const material = sumOrNull(
      rows.filter((row) => row.eventType === 'PRODUCTION' && tree.has(row.operatingEventId)).map((row) => batchMaterial.get(row.operatingEventId) ?? null)
    );
    const expenseRows = rows.filter((row) => row.eventType === 'SPEND' && row.parentEventId != null && tree.has(row.parentEventId));
    const expense = expenseRows.length ? expenseRows.reduce((t, row) => t + num(row.amount), 0) : null;
    const quoted = maybeNum(order.contract?.estimatedAmount) ?? maybeNum(order.amount);
    const margin = invoiced != null && (material != null || expense != null) ? invoiced - (material ?? 0) - (expense ?? 0) : null;
    jobs.push({
      orderId: order.operatingEventId,
      title: order.title,
      counterpartyName: order.counterpartyName ?? null,
      status: manufacturingJobStatus(order.operatingEventId, rows),
      quoted: amt(quoted),
      invoiced: amt(invoiced),
      materialCost: amt(material),
      expenseCost: amt(expense),
      grossMargin: amt(margin),
    });
  }

  const materialTotal = sumOrNull(batches.map((b) => maybeNum(b.materialCost)));
  const expenseTotal = sumOrNull(batches.map((b) => maybeNum(b.linkedExpenseCost)));
  const costed = sales.filter((s) => s.cogs != null);
  const revenue = costed.length ? costed.reduce((t, s) => t + num(s.revenue), 0) : null;
  const cogs = costed.length ? costed.reduce((t, s) => t + num(s.cogs), 0) : null;
  const margin = revenue != null && cogs != null ? revenue - cogs : null;
  return {
    materials: materials.list().map((e) => ({
      masterId: e.masterId,
      item: e.item,
      unit: e.unit,
      averageUnitCost: amt(e.avg),
      purchasedQuantity: qty4(e.bought),
    })),
    batches,
    sales,
    jobs,
    totals: {
      materialCost: amt(materialTotal),
      expenseCost: amt(expenseTotal),
      revenue: amt(revenue),
      cogs: amt(cogs),
      grossMargin: amt(margin),
      grossMarginPercent: margin != null && revenue != null && revenue > 0 ? pct((margin / revenue) * 100) : null,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Open-job BOM shortages
// ---------------------------------------------------------------------------------------------

export interface ManufacturingJobShortage {
  jobId: string;
  orderId: string | null;
  productName: string;
  productMasterId: string;
  plannedQuantity: number;
  lines: ManufacturingShortageLine[];
}

/**
 * For each open job / work order (PLANNED, IN_PROGRESS, ON_HOLD, BLOCKED) with a resolvable product master
 * that has a BOM: required vs on-hand. Product master = job `productMasterId`, else the order's, else the
 * order's first line `masterId`. Planned quantity = job quantity, else order quantity / first line quantity.
 */
export function manufacturingJobShortages(
  events: ManufacturingEvent[],
  masters: ManufacturingMasterLike[],
  stock: ManufacturingStock[]
): ManufacturingJobShortage[] {
  const rows = events.filter(live);
  const out: ManufacturingJobShortage[] = [];
  const seen = new Set<string>();
  for (const job of rows) {
    const isJobRow =
      (job.eventType === 'UPDATE' && job.contract?.productionStatus && !job.contract?.holdStatus && (job.contract.productionStatus === 'PLANNED' && job.contract.updateType !== 'STATUS')) ||
      (job.eventType === 'CUSTOMER_ORDER' && (!job.contract?.quotationStatus || job.contract.quotationStatus === 'ACCEPTED'));
    if (!isJobRow) continue;
    const status = manufacturingJobStatus(job.operatingEventId, rows);
    if (status === 'COMPLETED' || status === 'CANCELLED') continue;
    const order = job.eventType === 'CUSTOMER_ORDER' ? job : rows.find((row) => row.operatingEventId === job.parentEventId && row.eventType === 'CUSTOMER_ORDER') ?? null;
    // An order whose job row exists is reported once, under the job.
    if (job.eventType === 'CUSTOMER_ORDER' && rows.some((row) => row.eventType === 'UPDATE' && row.parentEventId === job.operatingEventId && row.contract?.productionStatus === 'PLANNED' && row.contract?.updateType !== 'STATUS')) continue;
    const productMasterId =
      text(job.contract?.productMasterId) ?? text(order?.contract?.productMasterId) ?? text(order?.lines?.[0]?.masterId) ?? null;
    if (!productMasterId || seen.has(job.operatingEventId)) continue;
    const master = masters.find((m) => m.id === productMasterId) ?? null;
    const bom = manufacturingBomOf(master);
    if (bom.length === 0) continue;
    const planned = maybeNum(job.quantity) ?? maybeNum(order?.quantity) ?? maybeNum(order?.lines?.[0]?.quantity);
    if (planned == null || !(planned > 0)) continue;
    seen.add(job.operatingEventId);
    out.push({
      jobId: job.operatingEventId,
      orderId: order?.operatingEventId ?? null,
      productName: master?.name ?? job.title,
      productMasterId,
      plannedQuantity: qty4(planned),
      lines: manufacturingShortage(bom, planned, stock, masters),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Challan
// ---------------------------------------------------------------------------------------------

export interface ManufacturingChallan {
  deliveryStatus: string | null;
  orderId: string | null;
  saleId: string | null;
  customerName: string | null;
  batchNumbers: string[];
  lines: Array<{ itemName: string; quantity: string | null; unit: string | null; masterId: string | null; batchNumber: string | null }>;
}

/** Delivery-note data for an itemized DELIVERY: its lines, else the single delivered item of its order / sale. */
export function manufacturingChallan(delivery: ManufacturingEvent, events: ManufacturingEvent[]): ManufacturingChallan {
  const parent = delivery.parentEventId ? events.find((row) => row.operatingEventId === delivery.parentEventId) ?? null : null;
  const sale = parent?.eventType === 'SALE' || parent?.eventType === 'INVOICE' ? parent : null;
  const order =
    parent?.eventType === 'CUSTOMER_ORDER'
      ? parent
      : sale?.parentEventId
        ? events.find((row) => row.operatingEventId === sale.parentEventId && row.eventType === 'CUSTOMER_ORDER') ?? null
        : null;
  const contractBatch = text(delivery.contract?.batchNumber);
  let lines = (delivery.lines ?? [])
    .filter((line) => text(line.itemName))
    .map((line) => ({
      itemName: line.itemName.trim(),
      quantity: line.quantity ?? null,
      unit: line.unit ?? delivery.unit ?? null,
      masterId: text(line.masterId),
      batchNumber: text(line.batchNumber) ?? contractBatch,
    }));
  if (lines.length === 0) {
    const source = (sale?.lines?.length ? sale.lines : order?.lines) ?? [];
    const names = [...new Set(source.map((line) => line.itemName.trim()).filter(Boolean))];
    const title = text(delivery.title);
    const item = names.length === 1 ? names[0]! : title && !/^delivery$/i.test(title) ? title : null;
    if (item) {
      const from = source.find((line) => line.itemName.trim() === item);
      lines = [{
        itemName: item,
        quantity: delivery.quantity ?? null,
        unit: delivery.unit ?? from?.unit ?? null,
        masterId: text(from?.masterId),
        batchNumber: contractBatch,
      }];
    }
  }
  const batchNumbers = [...new Set(lines.map((line) => line.batchNumber).filter((b): b is string => Boolean(b)))];
  return {
    deliveryStatus: delivery.contract?.deliveryStatus ?? null,
    orderId: order?.operatingEventId ?? null,
    saleId: sale?.operatingEventId ?? null,
    customerName: text(delivery.counterpartyName) ?? text(sale?.counterpartyName) ?? text(order?.counterpartyName),
    batchNumbers,
    lines,
  };
}

/**
 * Open receivable on one invoice after collections and applied advances (allocations honored),
 * so an advance applied to an invoice reduces its balance exactly once.
 */
export function manufacturingInvoiceOpenBalance(sale: ManufacturingEvent, events: ManufacturingEvent[]): number {
  if (['COLLECTED', 'PAID', 'SETTLED', 'CANCELLED'].includes(sale.paymentStatus)) return 0;
  let settled = 0;
  for (const row of events) {
    if (!live(row) || row.eventType !== 'COLLECTION') continue;
    const parts = row.contract?.allocations ?? [];
    if (parts.length > 0) {
      settled += parts.reduce((t, part) => (part.sourceId === sale.operatingEventId ? t + num(part.amount) : t), 0);
    } else if (row.parentEventId === sale.operatingEventId) {
      settled += num(row.amount);
    }
  }
  const returned = events
    .filter((row) => live(row) && row.eventType === 'RETURN' && row.parentEventId === sale.operatingEventId)
    .reduce((t, row) => t + num(row.amount), 0);
  return Math.max(0, num(sale.amount) - settled - returned);
}

// ---------------------------------------------------------------------------------------------
// Projection block (`projection.manufacturing`)
// ---------------------------------------------------------------------------------------------

export interface ManufacturingP1Projection {
  quotes: {
    /** Live DRAFT / SENT quotes not superseded and not past expiry. */
    open: number;
    /** Sum of open quote values (finance-hidden roles: null). */
    openValue: string | null;
    expired: number;
    superseded: number;
    validityDays: number | null;
  };
  /** Master-keyed stock positions (with per-location balances when tagged). */
  stock: ManufacturingStock[];
  lowStock: ManufacturingLowStockAlert[];
  warehouses: ManufacturingWarehouse[];
  shortages: ManufacturingJobShortage[];
  /** Null for roles that cannot see finance. */
  costing: ManufacturingCosting | null;
}

export function manufacturingP1Projection(args: {
  events: ManufacturingEvent[];
  masters?: ManufacturingMasterLike[] | null;
  quoteValidity?: string | number | null;
  asOf?: Date | string;
  financeVisible: boolean;
}): ManufacturingP1Projection {
  const asOf = args.asOf ?? new Date();
  const validityDays = manufacturingQuoteValidityDays(args.quoteValidity ?? null);
  const masters = args.masters ?? [];
  const liveRows = args.events.filter(live);
  const quoteRows = liveRows.filter((row) => row.eventType === 'CUSTOMER_ORDER' && row.contract?.quotationStatus && row.contract.quotationStatus !== 'ACCEPTED');
  const open = quoteRows.filter((row) => manufacturingIsOpenQuote(row, validityDays, asOf));
  const superseded = quoteRows.filter((row) => Boolean(row.contract?.supersededByEventId));
  const expired = quoteRows.filter(
    (row) => !row.contract?.supersededByEventId && manufacturingEffectiveQuotationStatus(row, validityDays, asOf) === 'EXPIRED'
  );
  const openValue = open.length
    ? open.reduce((t, row) => t + num(row.amount ?? row.contract?.estimatedAmount ?? null), 0)
    : null;
  const stock = manufacturingStock(args.events);
  return {
    quotes: {
      open: open.length,
      openValue: args.financeVisible ? amt(openValue) : null,
      expired: expired.length,
      superseded: superseded.length,
      validityDays,
    },
    stock,
    lowStock: manufacturingLowStock(masters, stock),
    warehouses: manufacturingWarehouses(stock),
    shortages: manufacturingJobShortages(args.events, masters, stock),
    costing: args.financeVisible ? manufacturingCosting(args.events) : null,
  };
}

/** Widget-source drill-down extras for a Manufacturing widget (null when the widget has none). */
export interface ManufacturingWidgetDetail {
  lowStock?: ManufacturingLowStockAlert[];
  shortages?: ManufacturingJobShortage[];
  warehouses?: ManufacturingWarehouse[];
  costing?: ManufacturingCosting['totals'] | null;
  batches?: ManufacturingBatchCost[];
  jobs?: ManufacturingJobPnl[];
  quotes?: ManufacturingP1Projection['quotes'];
}

/**
 * Which P1 facts each widget's drill-down carries:
 * L01 Current Business — warehouses + costing totals; L04 Operations — low stock, shortages, batch costs;
 * P02 Finance — costing totals + job P&L; P04 Attention — low stock + shortages;
 * M03 Network — warehouses; M04 Open Commitments — open quotes + job P&L.
 */
export function manufacturingWidgetDetail(widgetId: string, block: ManufacturingP1Projection | null | undefined): ManufacturingWidgetDetail | null {
  if (!block) return null;
  const costing = block.costing;
  switch (widgetId) {
    case 'L01':
      return { warehouses: block.warehouses, costing: costing?.totals ?? null };
    case 'L04':
      return { lowStock: block.lowStock, shortages: block.shortages, ...(costing ? { batches: costing.batches } : {}) };
    case 'P02':
      return { costing: costing?.totals ?? null, ...(costing ? { jobs: costing.jobs } : {}) };
    case 'P04':
      return { lowStock: block.lowStock, shortages: block.shortages };
    case 'M03':
      return { warehouses: block.warehouses };
    case 'M04':
      return { quotes: block.quotes, ...(costing ? { jobs: costing.jobs } : {}) };
    default:
      return null;
  }
}
