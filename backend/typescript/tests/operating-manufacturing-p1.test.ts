/**
 * Manufacturing Phase 2 — Batch 1 (Backend P1). Zero migrations: every new field lives in the
 * existing contract / master `payload` JSON. Covers 2.1–2.7.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  manufacturingConfirmExpiredQuoteError,
  manufacturingEffectiveQuotationStatus,
  manufacturingFieldErrors,
  manufacturingIsOpenQuote,
  manufacturingJobStatus,
  manufacturingJobTransitionError,
  manufacturingMovementsFor,
  manufacturingOrderCancelBlockers,
  manufacturingQuoteExpiry,
  manufacturingQuoteValidityDays,
  manufacturingStock,
  validateManufacturingWrite,
  MANUFACTURING_JOB_TRANSITIONS,
  ORDER_CANCEL_BLOCK_MESSAGE,
  QUOTE_EXPIRED_MESSAGE,
  type ManufacturingEvent,
  type ManufacturingWrite,
} from '../src/modules/business/operating-manufacturing';
import {
  manufacturingBomOf,
  manufacturingChallan,
  manufacturingCosting,
  manufacturingInvoiceOpenBalance,
  manufacturingJobShortages,
  manufacturingLowStock,
  manufacturingMasterPayloadCheck,
  manufacturingP1Projection,
  manufacturingShortage,
  manufacturingWarehouses,
  manufacturingWidgetDetail,
  type ManufacturingMasterLike,
} from '../src/modules/business/operating-manufacturing-p1';
import { manufacturingMovementRows } from '../src/modules/business/inventory-bridge';
import { parseOperatingContract, type OperatingContract } from '../src/modules/business/operating-retail-contract';
import {
  manufacturingDocumentKindCheck,
  mergeOperatingContract,
  recordOperatingEventSchema,
} from '../src/modules/business/operating-service';
import {
  normalizeOperatingPreferences,
  projectOperatingMoment,
  type OperatingEventRow,
} from '../src/modules/business/operating-catalog';
import type { OperatingMasterRecord } from '../src/modules/business/operating-masters';
import { manufacturingStoryFacts } from '../src/modules/story/manufacturing-story-v3';

const D = (day: number, h = 0) => `2026-10-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00.000Z`;

function ev(id: string, eventType: string, fields: Partial<ManufacturingEvent> = {}): ManufacturingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: D(1),
    ...fields,
  };
}

function row(id: string, eventType: string, fields: Partial<OperatingEventRow> = {}): OperatingEventRow {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    note: null,
    amount: null,
    currencyCode: 'INR',
    counterpartyName: null,
    channelName: null,
    paymentRelevance: 'NONE',
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: D(1),
    ...fields,
  };
}

function check(input: Partial<ManufacturingWrite> & { eventType: string }, existing: ManufacturingEvent[] = []) {
  return validateManufacturingWrite({ title: input.eventType, amount: null, subtype: 'MADE_TO_ORDER', ...input } as ManufacturingWrite, existing);
}

function mtoPrefs(extra: Record<string, unknown> = {}) {
  return normalizeOperatingPreferences(
    'MANUFACTURING_PRODUCTION',
    {
      subtype: 'MADE_TO_ORDER',
      identityName: 'Workshop',
      partyName: 'Workshop',
      monthlyBudget: '100000',
      monthlyTarget: '100000',
      targetMetric: 'REVENUE',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      ...extra,
    },
    { userId: 'u', displayName: 'Asha' }
  );
}

const STEEL = '11111111-1111-4111-8111-111111111111';
const BOLT = '22222222-2222-4222-8222-222222222222';
const CHAIR = '33333333-3333-4333-8333-333333333333';
const WH_A = '44444444-4444-4444-8444-444444444444';
const WH_B = '55555555-5555-4555-8555-555555555555';

const masters: ManufacturingMasterLike[] = [
  { id: STEEL, kind: 'MATERIAL', name: 'Steel', unit: 'kg', status: 'ACTIVE', payload: { reorderPoint: '50', minStock: '10' } },
  { id: BOLT, kind: 'CONSUMABLE', name: 'Bolt', unit: 'pcs', status: 'ACTIVE', payload: { reorderPoint: '5' } },
  {
    id: CHAIR,
    kind: 'SKU',
    name: 'Chair',
    unit: 'pcs',
    status: 'ACTIVE',
    payload: { bom: [{ materialMasterId: STEEL, qtyPerUnit: '2.5', unit: 'kg' }, { materialMasterId: BOLT, materialName: 'Bolt', qtyPerUnit: '4', unit: 'pcs' }] },
  },
];

// ---------------------------------------------------------------------------------------------
describe('2.1 quote lifecycle (MTO)', () => {
  const quote = ev('q1', 'CUSTOMER_ORDER', {
    amount: '10000',
    counterpartyName: 'Acme',
    occurredAt: D(1),
    contract: { quotationStatus: 'SENT', estimatedAmount: '10000.0000' },
  });

  it('parses quoteValidity text into days and computes expiry', () => {
    assert.equal(manufacturingQuoteValidityDays('15 days'), 15);
    assert.equal(manufacturingQuoteValidityDays('2 weeks'), 14);
    assert.equal(manufacturingQuoteValidityDays('1 month'), 30);
    assert.equal(manufacturingQuoteValidityDays('30'), 30);
    assert.equal(manufacturingQuoteValidityDays(''), null);
    assert.equal(manufacturingQuoteValidityDays('until confirmed'), null);
    assert.equal(manufacturingQuoteExpiry(quote, 15), '2026-10-16');
    assert.equal(manufacturingQuoteExpiry({ ...quote, contract: { ...quote.contract, quoteValidUntil: '2026-10-05' } }, 15), '2026-10-05');
    assert.equal(manufacturingQuoteExpiry(quote, null), null);
  });

  it('reads EXPIRED past expiry (SENT / DRAFT only) and drops expired / superseded quotes from open counts', () => {
    assert.equal(manufacturingEffectiveQuotationStatus(quote, 15, D(16)), 'SENT');
    assert.equal(manufacturingEffectiveQuotationStatus(quote, 15, D(17)), 'EXPIRED');
    assert.equal(manufacturingEffectiveQuotationStatus({ ...quote, contract: { quotationStatus: 'ACCEPTED' } }, 15, D(30)), 'ACCEPTED');
    assert.equal(manufacturingIsOpenQuote(quote, 15, D(10)), true);
    assert.equal(manufacturingIsOpenQuote(quote, 15, D(20)), false);
    assert.equal(manufacturingIsOpenQuote({ ...quote, contract: { ...quote.contract, supersededByEventId: 'q2' } }, 15, D(10)), false);
  });

  it('a revised quote / confirmation links (supersedes) the prior quote, incl. legacy parent links', () => {
    const revised = check(
      { eventType: 'CUSTOMER_ORDER', amount: '12000', counterpartyName: 'Acme', occurredAt: D(3), contract: { quotationStatus: 'SENT', supersedesQuotationId: 'q1' }, asOf: D(3) },
      [quote]
    );
    assert.equal(revised.ok, true);
    if (revised.ok) assert.equal(revised.contract.supersedesQuotationId, 'q1');
    const legacy = check(
      { eventType: 'CUSTOMER_ORDER', amount: '10000', counterpartyName: 'Acme', occurredAt: D(3), parentEventId: 'q1', contract: { quotationStatus: 'ACCEPTED' }, asOf: D(3) },
      [quote]
    );
    assert.equal(legacy.ok, true);
    if (legacy.ok) {
      assert.equal(legacy.contract.supersedesQuotationId, 'q1');
      assert.equal(legacy.parentEventId, null);
    }
    const closed = { ...quote, contract: { ...quote.contract, supersededByEventId: 'q2' } };
    const again = check({ eventType: 'CUSTOMER_ORDER', amount: '1', counterpartyName: 'Acme', occurredAt: D(3), contract: { supersedesQuotationId: 'q1' } }, [closed]);
    assert.equal(again.ok, false);
    // The superseding row re-validates on its own PATCH.
    const self = check(
      { eventType: 'CUSTOMER_ORDER', amount: '1', counterpartyName: 'Acme', occurredAt: D(3), contract: { supersedesQuotationId: 'q1' }, selfId: 'q2' },
      [closed]
    );
    assert.equal(self.ok, true);
    const missing = check({ eventType: 'CUSTOMER_ORDER', amount: '1', counterpartyName: 'Acme', occurredAt: D(3), contract: { supersedesQuotationId: 'nope' } }, [quote]);
    assert.equal(missing.ok, false);
  });

  it('blocks confirming an expired quote unless it is explicitly revised (new validity or value)', () => {
    const base = { eventType: 'CUSTOMER_ORDER', counterpartyName: 'Acme', occurredAt: D(20), quoteValidityDays: 15, asOf: D(20) };
    const blocked = check({ ...base, amount: '10000', contract: { quotationStatus: 'ACCEPTED', supersedesQuotationId: 'q1' } }, [quote]);
    assert.deepEqual(blocked, { ok: false, message: QUOTE_EXPIRED_MESSAGE });
    assert.deepEqual(manufacturingFieldErrors(QUOTE_EXPIRED_MESSAGE), { quotationStatus: QUOTE_EXPIRED_MESSAGE });
    const repriced = check({ ...base, amount: '11000', contract: { quotationStatus: 'ACCEPTED', supersedesQuotationId: 'q1' } }, [quote]);
    assert.equal(repriced.ok, true);
    const extended = check({ ...base, amount: '10000', contract: { quotationStatus: 'ACCEPTED', supersedesQuotationId: 'q1', quoteValidUntil: '2026-10-31' } }, [quote]);
    assert.equal(extended.ok, true);
    // PATCH confirm of the same row.
    assert.equal(manufacturingConfirmExpiredQuoteError(quote, { contract: { quotationStatus: 'ACCEPTED' } }, 15, D(20)), QUOTE_EXPIRED_MESSAGE);
    assert.equal(manufacturingConfirmExpiredQuoteError(quote, { contract: { quotationStatus: 'ACCEPTED' } }, 15, D(10)), null);
    assert.equal(manufacturingConfirmExpiredQuoteError(quote, { contract: { quotationStatus: 'ACCEPTED', quoteValidUntil: '2026-10-25' } }, 15, D(20)), null);
    assert.equal(manufacturingConfirmExpiredQuoteError(quote, { amount: '9000', contract: { quotationStatus: 'ACCEPTED' } }, 15, D(20)), null);
    assert.equal(manufacturingConfirmExpiredQuoteError(quote, { contract: { quotationStatus: 'SENT' } }, 15, D(20)), null);
  });

  it('rejects a malformed quoteValidUntil and normalizes a timestamp to its day', () => {
    const bad = check({ eventType: 'CUSTOMER_ORDER', counterpartyName: 'Acme', occurredAt: D(1), contract: { quotationStatus: 'SENT', quoteValidUntil: 'soon' } });
    assert.equal(bad.ok, false);
    const good = check({ eventType: 'CUSTOMER_ORDER', counterpartyName: 'Acme', occurredAt: D(1), contract: { quotationStatus: 'SENT', quoteValidUntil: '2026-10-20T10:00:00Z' } });
    assert.equal(good.ok && good.contract.quoteValidUntil, '2026-10-20');
  });

  it('projection: open-quote counts exclude superseded + expired; activity reads EXPIRED / supersededBy', () => {
    const events = [
      row('q1', 'CUSTOMER_ORDER', { amount: '10000', counterpartyName: 'Acme', occurredAt: D(1), contract: { quotationStatus: 'SENT', supersededByEventId: 'q2' } }),
      row('q2', 'CUSTOMER_ORDER', { amount: '12000', counterpartyName: 'Acme', occurredAt: D(2), contract: { quotationStatus: 'SENT', supersedesQuotationId: 'q1' } }),
      row('q3', 'CUSTOMER_ORDER', { amount: '5000', counterpartyName: 'Beta', occurredAt: '2026-09-01T00:00:00.000Z', contract: { quotationStatus: 'SENT' } }),
    ];
    const view = projectOperatingMoment({
      familyCode: 'MANUFACTURING_PRODUCTION',
      prefs: mtoPrefs({ quoteValidity: '15 days' }),
      role: 'OWNER_ADMIN',
      events,
      asOf: new Date(D(5)),
    });
    assert.ok(view.manufacturing);
    assert.deepEqual(view.manufacturing!.quotes, { open: 1, openValue: '12000.0000', expired: 1, superseded: 1, validityDays: 15 });
    const q3 = view.activity.find((a) => a.id === 'q3');
    const q1 = view.activity.find((a) => a.id === 'q1');
    if (q3) assert.equal(q3.quotationStatus, 'EXPIRED');
    assert.equal(q1?.supersededByEventId, 'q2');
    assert.equal(q1?.quoteValidUntil, '2026-10-16');
    // Story: superseded quote no longer inflates quote count / value.
    const facts = manufacturingStoryFacts({ events, businessName: 'W', periodLabel: 'Oct', start: '2026-10-01', end: '2026-10-31', currency: 'INR', includeGst: false });
    assert.equal(facts.quoteCount, 1);
    assert.equal(facts.quoted, 12000);
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.2 BOM on SKU / PRODUCT masters + shortage', () => {
  it('validates master payload bom / reorderPoint / minStock and keeps unknown keys', () => {
    const okBom = manufacturingMasterPayloadCheck('SKU', { bom: [{ materialMasterId: STEEL, qtyPerUnit: '2.5', unit: 'kg', materialName: ' Steel ' }], color: 'red' });
    assert.equal(okBom.ok, true);
    if (okBom.ok) assert.deepEqual(okBom.payload, { bom: [{ materialMasterId: STEEL, materialName: 'Steel', qtyPerUnit: '2.5', unit: 'kg' }], color: 'red' });
    assert.equal(manufacturingMasterPayloadCheck('MATERIAL', { bom: [] }).ok, false);
    assert.equal(manufacturingMasterPayloadCheck('SKU', { bom: [{ materialMasterId: STEEL, qtyPerUnit: '0' }] }).ok, false);
    assert.equal(manufacturingMasterPayloadCheck('SKU', { bom: [{ qtyPerUnit: '1' }] }).ok, false);
    assert.equal(
      manufacturingMasterPayloadCheck('SKU', { bom: [{ materialMasterId: STEEL, qtyPerUnit: '1' }, { materialMasterId: STEEL, qtyPerUnit: '2' }] }).ok,
      false
    );
    assert.equal(manufacturingMasterPayloadCheck('SKU', { bom: 'x' }).ok, false);
    const reorder = manufacturingMasterPayloadCheck('MATERIAL', { reorderPoint: '50', minStock: '10' });
    assert.equal(reorder.ok, true);
    assert.equal(manufacturingMasterPayloadCheck('MATERIAL', { reorderPoint: 'lots' }).ok, false);
    assert.equal(manufacturingMasterPayloadCheck('MATERIAL', { reorderPoint: '5', minStock: '10' }).ok, false);
    assert.equal(manufacturingMasterPayloadCheck('CUSTOMER', { reorderPoint: '5' }).ok, false);
    // PATCH without kind: shape only.
    assert.equal(manufacturingMasterPayloadCheck(null, { bom: [{ materialMasterId: STEEL, qtyPerUnit: '1' }] }).ok, true);
    // Other verticals' payloads pass through untouched.
    const other = manufacturingMasterPayloadCheck('CUSTOMER', { partyType: 'CLIENT', gstRegistration: 'REGULAR' });
    assert.deepEqual(other, { ok: true, payload: { partyType: 'CLIENT', gstRegistration: 'REGULAR' } });
  });

  it('computes required vs on-hand per material and never fabricates on-hand', () => {
    const stock = manufacturingStock([
      ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '20', unit: 'kg', unitPrice: '100', masterId: STEEL }] }),
    ]);
    const lines = manufacturingShortage(manufacturingBomOf(masters[2]), 10, stock, masters);
    assert.deepEqual(lines, [
      { materialMasterId: STEEL, materialName: 'Steel', unit: 'kg', required: 25, onHand: 20, shortage: 5 },
      { materialMasterId: BOLT, materialName: 'Bolt', unit: 'pcs', required: 40, onHand: null, shortage: 40 },
    ]);
  });

  it('open jobs with a SKU master + planned quantity expose BOM shortages', () => {
    const events = [
      ev('o1', 'CUSTOMER_ORDER', { counterpartyName: 'Acme', contract: { orderStatus: 'PLACED', productMasterId: CHAIR }, quantity: '4' }),
      ev('j1', 'UPDATE', { parentEventId: 'o1', contract: { productionStatus: 'PLANNED' }, occurredAt: D(2) }),
      ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '5', unit: 'kg', unitPrice: '100', masterId: STEEL }] }),
    ];
    const shortages = manufacturingJobShortages(events, masters, manufacturingStock(events));
    assert.equal(shortages.length, 1);
    assert.equal(shortages[0]!.jobId, 'j1');
    assert.equal(shortages[0]!.orderId, 'o1');
    assert.equal(shortages[0]!.plannedQuantity, 4);
    assert.deepEqual(shortages[0]!.lines.map((l) => [l.materialName, l.required, l.onHand, l.shortage]), [
      ['Steel', 10, 5, 5],
      ['Bolt', 16, null, 16],
    ]);
    const done = [...events, ev('s1', 'UPDATE', { parentEventId: 'j1', contract: { productionStatus: 'CANCELLED' }, occurredAt: D(3) })];
    assert.equal(manufacturingJobShortages(done, masters, manufacturingStock(done)).length, 0);
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.3 master-id stock keys + reorder alerts', () => {
  it('keys positions by masterId and folds legacy name-only rows into the master position', () => {
    const events = [
      ev('legacy', 'STOCK', { title: 'Steel', unit: 'kg', quantity: '3', contract: { stockAction: 'ADD', stockReason: 'opening' }, occurredAt: D(1) }),
      ev('p1', 'PURCHASE', { occurredAt: D(2), contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '10', unit: 'kg', masterId: STEEL }] }),
      ev('later', 'STOCK', { title: 'steel', unit: 'kg', quantity: '1', contract: { stockAction: 'REDUCE', stockReason: 'damage' }, occurredAt: D(3) }),
      // A different master that shares a display name stays separate.
      ev('p2', 'PURCHASE', { occurredAt: D(4), contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '7', unit: 'kg', masterId: BOLT }] }),
    ];
    const stock = manufacturingStock(events);
    const steel = stock.filter((p) => p.item.toLowerCase() === 'steel');
    assert.equal(steel.length, 2);
    assert.deepEqual(steel.find((p) => p.masterId === STEEL), { item: 'Steel', unit: 'kg', kind: 'MATERIAL', onHand: 12, masterId: STEEL });
    assert.equal(steel.find((p) => p.masterId === BOLT)?.onHand, 7);
  });

  it('consumption lines and production output carry master ids to the inventory bridge', () => {
    const run = ev('run', 'PRODUCTION', {
      title: 'Chair',
      quantity: '2',
      unit: 'pcs',
      contract: {
        entryMode: 'ITEMIZED',
        acceptedQuantity: '2',
        productMasterId: CHAIR,
        consumptionLines: [{ itemName: 'Steel', quantity: '5', unit: 'kg', masterId: STEEL }],
      },
    });
    const moves = manufacturingMovementsFor(run, [run]);
    assert.deepEqual(moves.map((m) => [m.kind, m.item, m.masterId]), [
      ['RECEIPT', 'Chair', CHAIR],
      ['ISSUE', 'Steel', STEEL],
    ]);
    const rows = manufacturingMovementRows(moves);
    assert.deepEqual(rows.map((r) => r.productId), [CHAIR, STEEL]);
  });

  it('low-stock alerts come only from masters with a level and a recorded position (no fabricated zeros)', () => {
    const events = [
      ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '8', unit: 'kg', masterId: STEEL }] }),
    ];
    const alerts = manufacturingLowStock(masters, manufacturingStock(events));
    assert.deepEqual(alerts, [
      { masterId: STEEL, name: 'Steel', kind: 'MATERIAL', unit: 'kg', onHand: 8, reorderPoint: 50, minStock: 10, severity: 'CRITICAL' },
    ]);
    // Bolt has a reorder point but no recorded stock → no alert.
    assert.equal(alerts.some((a) => a.masterId === BOLT), false);
    const healthy = manufacturingLowStock(masters, manufacturingStock([
      ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '80', unit: 'kg', masterId: STEEL }] }),
    ]));
    assert.equal(healthy.length, 0);
    const low = manufacturingLowStock(masters, manufacturingStock([
      ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '30', unit: 'kg', masterId: STEEL }] }),
    ]));
    assert.equal(low[0]?.severity, 'LOW');
  });

  it('P04 / L04 widget detail carries low stock + shortages', () => {
    const block = manufacturingP1Projection({
      events: [ev('p1', 'PURCHASE', { contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '8', unit: 'kg', masterId: STEEL }] })],
      masters,
      financeVisible: true,
    });
    assert.equal(manufacturingWidgetDetail('P04', block)?.lowStock?.length, 1);
    assert.ok(manufacturingWidgetDetail('L04', block)?.lowStock);
    assert.equal(manufacturingWidgetDetail('P01', block), null);
    assert.equal(manufacturingWidgetDetail('P04', null), null);
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.4 job lifecycle + order cancellation', () => {
  it('transition map: forward, resume, terminal', () => {
    assert.deepEqual(MANUFACTURING_JOB_TRANSITIONS.COMPLETED, []);
    assert.equal(manufacturingJobTransitionError('PLANNED', 'IN_PROGRESS'), null);
    assert.equal(manufacturingJobTransitionError('IN_PROGRESS', 'COMPLETED'), null);
    assert.equal(manufacturingJobTransitionError('ON_HOLD', 'IN_PROGRESS'), null);
    assert.equal(manufacturingJobTransitionError('BLOCKED', 'IN_PROGRESS'), null);
    assert.equal(manufacturingJobTransitionError('IN_PROGRESS', 'IN_PROGRESS'), null);
    assert.match(manufacturingJobTransitionError('PLANNED', 'COMPLETED', 'MADE_TO_ORDER') ?? '', /Job cannot move from planned to completed/);
    assert.match(manufacturingJobTransitionError('COMPLETED', 'IN_PROGRESS', 'STANDARD_PRODUCTION') ?? '', /Work order is completed/);
    assert.match(manufacturingJobTransitionError('CANCELLED', 'PLANNED') ?? '', /cancelled/);
  });

  const order = ev('o1', 'CUSTOMER_ORDER', { counterpartyName: 'Acme', contract: { orderStatus: 'PLACED' } });
  const job = ev('j1', 'UPDATE', { parentEventId: 'o1', occurredAt: D(2), createdAt: D(2), contract: { productionStatus: 'PLANNED' } });

  it('effective job status follows the latest status UPDATE; production promotes PLANNED', () => {
    assert.equal(manufacturingJobStatus('j1', [order, job]), 'PLANNED');
    const run = ev('r1', 'PRODUCTION', { parentEventId: 'j1', quantity: '1', occurredAt: D(3) });
    assert.equal(manufacturingJobStatus('j1', [order, job, run]), 'IN_PROGRESS');
    const hold = ev('h1', 'UPDATE', { parentEventId: 'j1', createdAt: D(4), occurredAt: D(4), contract: { holdStatus: 'HELD', productionStatus: 'ON_HOLD' } });
    assert.equal(manufacturingJobStatus('j1', [order, job, hold]), 'ON_HOLD');
    assert.equal(manufacturingJobStatus('o1', [{ ...order, contract: { orderStatus: 'CANCELLED' } }]), 'CANCELLED');
  });

  it('UPDATE status writes are enforced against the parent job; opening a job is not a transition', () => {
    const start = check({ eventType: 'UPDATE', parentEventId: 'j1', occurredAt: D(3), contract: { productionStatus: 'IN_PROGRESS', updateType: 'STATUS' } }, [order, job]);
    assert.equal(start.ok, true);
    const skip = check({ eventType: 'UPDATE', parentEventId: 'j1', occurredAt: D(3), contract: { productionStatus: 'COMPLETED' } }, [order, job]);
    assert.equal(skip.ok, false);
    if (!skip.ok) assert.deepEqual(manufacturingFieldErrors(skip.message), { productionStatus: skip.message });
    const done = ev('d1', 'UPDATE', { parentEventId: 'j1', createdAt: D(5), occurredAt: D(5), contract: { productionStatus: 'COMPLETED', updateType: 'STATUS' } });
    const started = ev('s1', 'UPDATE', { parentEventId: 'j1', createdAt: D(4), occurredAt: D(4), contract: { productionStatus: 'IN_PROGRESS', updateType: 'STATUS' } });
    const reopen = check({ eventType: 'UPDATE', parentEventId: 'j1', occurredAt: D(6), contract: { productionStatus: 'IN_PROGRESS', updateType: 'STATUS' } }, [order, job, started, done]);
    assert.equal(reopen.ok, false);
    const holdDone = check({ eventType: 'UPDATE', title: 'Hold', parentEventId: 'j1', occurredAt: D(6), contract: { holdStatus: 'HELD', holdReason: 'x' } }, [order, job, started, done]);
    assert.equal(holdDone.ok, false);
    const reopenOrder = check({ eventType: 'UPDATE', parentEventId: 'o1', occurredAt: D(3), contract: { productionStatus: 'PLANNED' } }, [order, job]);
    assert.equal(reopenOrder.ok, true);
    const cancelledOrder = { ...order, contract: { orderStatus: 'CANCELLED' as const } };
    const openOnCancelled = check({ eventType: 'UPDATE', parentEventId: 'o1', occurredAt: D(3), contract: { productionStatus: 'PLANNED' } }, [cancelledOrder]);
    assert.equal(openOnCancelled.ok, false);
  });

  it('Standard: an UPDATE work order is a valid production parent; a cancelled one refuses output', () => {
    const wo = ev('wo', 'UPDATE', { title: 'WO-1', contract: { productionStatus: 'PLANNED' } });
    const run = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Chair', amount: null, quantity: '5', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { entryMode: 'QUICK' } },
      [wo]
    );
    assert.equal(run.ok, true);
    const cancel = ev('c', 'UPDATE', { parentEventId: 'wo', createdAt: D(2), occurredAt: D(2), contract: { productionStatus: 'CANCELLED', updateType: 'STATUS' } });
    const refused = validateManufacturingWrite(
      { eventType: 'PRODUCTION', title: 'Chair', amount: null, quantity: '5', parentEventId: 'wo', subtype: 'STANDARD_PRODUCTION', contract: { entryMode: 'QUICK' } },
      [wo, cancel]
    );
    assert.deepEqual(refused, { ok: false, message: 'This work order is cancelled — production cannot be recorded against it.' });
  });

  it('order cancellation is blocked by live invoices / deliveries (incl. deliveries under an invoice)', () => {
    const sale = ev('s1', 'SALE', { parentEventId: 'o1', amount: '100' });
    const delivery = ev('d1', 'DELIVERY', { parentEventId: 's1' });
    assert.deepEqual(manufacturingOrderCancelBlockers('o1', [order, sale, delivery]).map((r) => r.operatingEventId), ['s1', 'd1']);
    assert.deepEqual(manufacturingOrderCancelBlockers('o1', [order, { ...sale, activityStatus: 'CANCELLED' }]), []);
    assert.equal(ORDER_CANCEL_BLOCK_MESSAGE, 'This order has a live invoice or delivery — void them before cancelling.');
    // CANCELLED is a valid contract orderStatus and round-trips through the parser + PATCH merge.
    const merged = mergeOperatingContract(parseOperatingContract({ orderStatus: 'PLACED' }), { orderStatus: 'CANCELLED' });
    assert.equal(merged?.orderStatus, 'CANCELLED');
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.5 costing', () => {
  const events: ManufacturingEvent[] = [
    ev('p1', 'PURCHASE', { occurredAt: D(1), amount: '1000', contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '10', unit: 'kg', unitPrice: '100', masterId: STEEL }] }),
    ev('p2', 'PURCHASE', { occurredAt: D(2), amount: '1200', contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED' }, lines: [{ itemName: 'Steel', quantity: '10', unit: 'kg', unitPrice: '120', masterId: STEEL }] }),
    ev('o1', 'CUSTOMER_ORDER', { occurredAt: D(2), counterpartyName: 'Acme', amount: '5000', contract: { orderStatus: 'PLACED', estimatedAmount: '5000.0000' } }),
    ev('run', 'PRODUCTION', {
      occurredAt: D(3),
      title: 'Chair',
      quantity: '10',
      unit: 'pcs',
      parentEventId: 'o1',
      rejectedQuantity: '1',
      contract: { entryMode: 'ITEMIZED', acceptedQuantity: '8', scrapQuantity: '1', productMasterId: CHAIR, batchNumber: 'B-7', consumptionLines: [{ itemName: 'Steel', quantity: '10', unit: 'kg', masterId: STEEL }] },
    }),
    ev('labour', 'SPEND', { occurredAt: D(3), amount: '300', parentEventId: 'run' }),
    ev('sale', 'SALE', { occurredAt: D(4), amount: '4000', parentEventId: 'o1', counterpartyName: 'Acme', contract: { entryMode: 'ITEMIZED' }, lines: [{ itemName: 'Chair', quantity: '8', unit: 'pcs', unitPrice: '500', masterId: CHAIR }] }),
  ];

  it('moving-average material cost, batch cost, yield, scrap, COGS, margin, job P&L', () => {
    const c = manufacturingCosting(events);
    assert.deepEqual(c.materials, [{ masterId: STEEL, item: 'Steel', unit: 'kg', averageUnitCost: '110.0000', purchasedQuantity: 20 }]);
    assert.deepEqual(c.batches, [
      {
        eventId: 'run',
        occurredAt: D(3),
        productName: 'Chair',
        productMasterId: CHAIR,
        batchNumber: 'B-7',
        parentEventId: 'o1',
        output: 10,
        accepted: 8,
        materialCost: '1100.0000',
        linkedExpenseCost: '300.0000',
        batchTotalCost: '1400.0000',
        unitCost: '175.0000',
        yieldPercent: 80,
        scrapRatePercent: 20,
      },
    ]);
    assert.deepEqual(c.sales, [{ eventId: 'sale', occurredAt: D(4), revenue: '4000.0000', cogs: '1400.0000', grossMargin: '2600.0000', grossMarginPercent: 65 }]);
    assert.deepEqual(c.jobs, [
      { orderId: 'o1', title: 'CUSTOMER_ORDER', counterpartyName: 'Acme', status: 'IN_PROGRESS', quoted: '5000.0000', invoiced: '4000.0000', materialCost: '1100.0000', expenseCost: '300.0000', grossMargin: '2600.0000' },
    ]);
    assert.deepEqual(c.totals, { materialCost: '1100.0000', expenseCost: '300.0000', revenue: '4000.0000', cogs: '1400.0000', grossMargin: '2600.0000', grossMarginPercent: 65 });
  });

  it('missing inputs stay null (Not recorded), never zero', () => {
    const c = manufacturingCosting([
      ev('run', 'PRODUCTION', { title: 'Chair', quantity: '5', contract: { entryMode: 'ITEMIZED', consumptionLines: [{ itemName: 'Mystery', quantity: '2' }] } }),
      ev('sale', 'SALE', { amount: '100', contract: { entryMode: 'ITEMIZED' }, lines: [{ itemName: 'Table', quantity: '1' }] }),
    ]);
    assert.equal(c.batches[0]!.materialCost, null);
    assert.equal(c.batches[0]!.batchTotalCost, null);
    assert.equal(c.batches[0]!.unitCost, null);
    assert.equal(c.batches[0]!.yieldPercent, null);
    assert.equal(c.batches[0]!.scrapRatePercent, null);
    assert.equal(c.sales[0]!.cogs, null);
    assert.equal(c.sales[0]!.grossMargin, null);
    assert.deepEqual(c.totals, { materialCost: null, expenseCost: null, revenue: null, cogs: null, grossMargin: null, grossMarginPercent: null });
    // Explicit consumption unitCost overrides the (missing) average.
    const explicit = manufacturingCosting([
      ev('run', 'PRODUCTION', { title: 'Chair', quantity: '5', contract: { entryMode: 'ITEMIZED', consumptionLines: [{ itemName: 'Mystery', quantity: '2', unitCost: '50' }] } }),
    ]);
    assert.equal(explicit.batches[0]!.materialCost, '100.0000');
  });

  it('story facts + widget detail expose costing; finance-hidden roles get no costing', () => {
    const rows = events.map((e) => row(e.operatingEventId, e.eventType, { ...(e as unknown as Partial<OperatingEventRow>) }));
    const facts = manufacturingStoryFacts({ events: rows, businessName: 'W', periodLabel: 'Oct', start: '2026-10-01', end: '2026-10-31', currency: 'INR', includeGst: false });
    assert.equal(facts.materialCost, 1100);
    assert.equal(facts.linkedExpenseCost, 300);
    assert.equal(facts.batchCost, 1400);
    assert.equal(facts.yieldPercent, 80);
    assert.equal(facts.scrapRatePercent, 20);
    assert.equal(facts.cogs, 1400);
    assert.equal(facts.grossMargin, 2600);
    assert.equal(facts.grossMarginPercent, 65);
    assert.equal(facts.jobs.length, 1);
    const empty = manufacturingStoryFacts({ events: [], businessName: 'W', periodLabel: 'Oct', start: '2026-10-01', end: '2026-10-31', currency: 'INR', includeGst: false });
    assert.equal(empty.batchCost, null);
    assert.equal(empty.grossMargin, null);
    const visible = manufacturingP1Projection({ events, masters, financeVisible: true });
    assert.equal(manufacturingWidgetDetail('P02', visible)?.costing?.grossMargin, '2600.0000');
    assert.equal(manufacturingWidgetDetail('M04', visible)?.jobs?.length, 1);
    assert.equal(manufacturingWidgetDetail('L04', visible)?.batches?.length, 1);
    assert.equal(manufacturingWidgetDetail('L01', visible)?.costing?.materialCost, '1100.0000');
    const hidden = manufacturingP1Projection({ events, masters, financeVisible: false });
    assert.equal(hidden.costing, null);
    assert.equal(hidden.quotes.openValue, null);
    assert.equal(manufacturingWidgetDetail('P02', hidden)?.costing, null);
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.6 challan + advance settlement', () => {
  const order = ev('o1', 'CUSTOMER_ORDER', { counterpartyName: 'Acme', lines: [{ itemName: 'Chair', quantity: '10', unit: 'pcs', masterId: CHAIR }], contract: { orderStatus: 'PLACED' } });

  it('CHALLAN is accepted only on an itemized DELIVERY', () => {
    assert.deepEqual(manufacturingDocumentKindCheck('DELIVERY', 'CHALLAN', { entryMode: 'ITEMIZED' }), { ok: true });
    assert.equal(manufacturingDocumentKindCheck('DELIVERY', 'CHALLAN', { entryMode: 'QUICK' }).ok, false);
    assert.equal(manufacturingDocumentKindCheck('DELIVERY', 'CHALLAN').ok, false);
    assert.equal(manufacturingDocumentKindCheck('SALE', 'CHALLAN', { entryMode: 'ITEMIZED' }).ok, false);
    assert.deepEqual(manufacturingDocumentKindCheck('SALE', 'INVOICE'), { ok: true });
    assert.deepEqual(manufacturingDocumentKindCheck('PRODUCTION', 'JOB_CARD'), { ok: true });
  });

  it('challan lines fall back to the order item; batch numbers flow from lines / contract', () => {
    const quick = ev('d1', 'DELIVERY', { parentEventId: 'o1', quantity: '4', title: 'Delivery', contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DISPATCHED', batchNumber: 'B-7' } });
    const doc = manufacturingChallan(quick, [order, quick]);
    assert.deepEqual(doc, {
      deliveryStatus: 'DISPATCHED',
      orderId: 'o1',
      saleId: null,
      customerName: 'Acme',
      batchNumbers: ['B-7'],
      lines: [{ itemName: 'Chair', quantity: '4', unit: 'pcs', masterId: CHAIR, batchNumber: 'B-7' }],
    });
    const sale = ev('s1', 'SALE', { parentEventId: 'o1', counterpartyName: 'Acme Ltd' });
    const lined = ev('d2', 'DELIVERY', {
      parentEventId: 's1',
      contract: { entryMode: 'ITEMIZED', deliveryStatus: 'DELIVERED' },
      lines: [
        { itemName: 'Chair', quantity: '2', unit: 'pcs', batchNumber: 'B-1' },
        { itemName: 'Chair', quantity: '1', unit: 'pcs', batchNumber: 'B-2' },
      ],
    });
    const two = manufacturingChallan(lined, [order, sale, lined]);
    assert.equal(two.saleId, 's1');
    assert.equal(two.orderId, 'o1');
    assert.equal(two.customerName, 'Acme Ltd');
    assert.deepEqual(two.batchNumbers, ['B-1', 'B-2']);
  });

  it('an applied advance reduces the invoice open balance once and is not new cash in Story', () => {
    const sale = ev('inv', 'SALE', { amount: '1000', paymentStatus: 'PENDING', occurredAt: D(3) });
    const advance = ev('adv', 'COLLECTION', { amount: '600', paymentStatus: 'COLLECTED', parentEventId: 'o1', occurredAt: D(1) });
    const applied = ev('app', 'COLLECTION', {
      amount: '600',
      paymentStatus: 'COLLECTED',
      parentEventId: 'adv',
      occurredAt: D(4),
      contract: { advanceApplied: true, allocations: [{ sourceId: 'inv', amount: '600' }] },
    });
    assert.equal(manufacturingInvoiceOpenBalance(sale, [order, sale, advance, applied]), 400);
    const rows = [order, sale, advance, applied].map((e) => row(e.operatingEventId, e.eventType, { ...(e as unknown as Partial<OperatingEventRow>) }));
    const facts = manufacturingStoryFacts({ events: rows, businessName: 'W', periodLabel: 'Oct', start: '2026-10-01', end: '2026-10-31', currency: 'INR', includeGst: false });
    assert.equal(facts.collections, 600);
    assert.equal(facts.openAr, 400);
  });
});

// ---------------------------------------------------------------------------------------------
describe('2.7 warehouses + batch numbers', () => {
  it('TRANSFER moves per-location balances without changing on-hand; tagged receipts land in their location', () => {
    const events = [
      ev('p1', 'PURCHASE', { occurredAt: D(1), contract: { entryMode: 'ITEMIZED', receiptState: 'RECEIVED', locationMasterId: WH_A, locationName: 'Main' }, lines: [{ itemName: 'Steel', quantity: '10', unit: 'kg', masterId: STEEL }] }),
      ev('t1', 'STOCK', { occurredAt: D(2), title: 'Steel', unit: 'kg', quantity: '4', contract: { stockAction: 'TRANSFER', transferFromMasterId: WH_A, transferFromName: 'Main', transferToMasterId: WH_B, transferToName: 'Annex', productMasterId: STEEL } }),
      ev('u1', 'STOCK', { occurredAt: D(3), title: 'Steel', unit: 'kg', quantity: '1', contract: { stockAction: 'ADD', stockReason: 'correction', productMasterId: STEEL } }),
    ];
    const stock = manufacturingStock(events);
    assert.equal(stock.length, 1);
    assert.equal(stock[0]!.onHand, 11);
    assert.deepEqual(stock[0]!.locations, [
      { locationId: WH_A, locationName: 'Main', onHand: 6 },
      { locationId: WH_B, locationName: 'Annex', onHand: 4 },
      { locationId: null, locationName: null, onHand: 1 },
    ]);
    const houses = manufacturingWarehouses(stock);
    assert.deepEqual(houses.map((h) => [h.locationName, h.positions[0]?.onHand]), [['Main', 6], ['Annex', 4], [null, 1]]);
    // Untagged moments keep the legacy shape (no `locations` key).
    const plain = manufacturingStock([ev('s', 'STOCK', { title: 'Wood', quantity: '2', contract: { stockAction: 'ADD', stockReason: 'opening' } })]);
    assert.deepEqual(plain, [{ item: 'Wood', unit: null, kind: 'MATERIAL', onHand: 2 }]);
  });

  it('a finished-goods transfer moves the FINISHED position', () => {
    const made = ev('m', 'PRODUCTION', { title: 'Chair', quantity: '5', occurredAt: D(1), contract: { entryMode: 'ITEMIZED', acceptedQuantity: '5' } });
    const move = ev('t', 'STOCK', { title: 'Chair', quantity: '2', occurredAt: D(2), contract: { stockAction: 'TRANSFER', transferFromName: 'Plant', transferToName: 'Shop' } });
    const stock = manufacturingStock([made, move]);
    assert.equal(stock.length, 1);
    assert.equal(stock[0]!.kind, 'FINISHED');
    assert.deepEqual(stock[0]!.locations?.map((l) => [l.locationName, l.onHand]), [[null, 5], ['Plant', -2], ['Shop', 2]]);
    assert.equal(manufacturingWidgetDetail('M03', manufacturingP1Projection({ events: [made, move], financeVisible: true }))?.warehouses?.length, 3);
  });

  it('batch fields are accepted by the strict schema, parsed, and surfaced on activity rows', () => {
    const parsed = recordOperatingEventSchema.safeParse({
      eventType: 'DELIVERY',
      title: 'Delivery',
      lines: [{ itemName: 'Chair', quantity: '2', batchNumber: 'B-7', batchMasterId: 'lot-7' }],
      contract: {
        entryMode: 'ITEMIZED',
        batchNumber: 'B-7',
        batchMasterId: 'lot-7',
        locationMasterId: WH_A,
        productMasterId: CHAIR,
        quoteValidUntil: '2026-10-31',
        supersedesQuotationId: '66666666-6666-4666-8666-666666666666',
        consumptionLines: [{ itemName: 'Steel', quantity: '1', masterId: STEEL, unitCost: '110' }],
      },
    });
    assert.equal(parsed.success, true);
    if (parsed.success) assert.equal(parsed.data.lines?.[0]?.batchNumber, 'B-7');
    // Server-owned stamps are not client input.
    assert.equal(recordOperatingEventSchema.safeParse({ eventType: 'CUSTOMER_ORDER', title: 'x', contract: { supersededByEventId: 'q' } }).success, false);
    const contract = parseOperatingContract({ batchNumber: ' B-7 ', productMasterId: CHAIR, consumptionLines: [{ itemName: 'Steel', quantity: '1', masterId: STEEL, unitCost: '110' }] })!;
    assert.equal(contract.batchNumber, 'B-7');
    assert.deepEqual(contract.consumptionLines, [{ itemName: 'Steel', quantity: '1', unit: null, masterId: STEEL, unitCost: '110' }]);
    // Contracts without P1 keys keep their exact legacy shape.
    const legacy = parseOperatingContract({ productionStatus: 'PLANNED' }) as OperatingContract & Record<string, unknown>;
    for (const key of ['batchNumber', 'productMasterId', 'quoteValidUntil', 'supersededByEventId', 'locationMasterId', 'autoOpened']) {
      assert.equal(key in legacy, false, key);
    }
    const view = projectOperatingMoment({
      familyCode: 'MANUFACTURING_PRODUCTION',
      prefs: mtoPrefs(),
      role: 'OWNER_ADMIN',
      events: [
        row('run', 'PRODUCTION', { title: 'Chair', quantity: '2', occurredAt: D(2), contract: { entryMode: 'ITEMIZED', acceptedQuantity: '2', batchNumber: 'B-7' } }),
        row('j1', 'UPDATE', { title: 'Job', occurredAt: D(2), contract: { productionStatus: 'PLANNED', autoOpened: true } }),
      ],
      asOf: new Date(D(5)),
    });
    assert.equal(view.activity.find((a) => a.id === 'run')?.batchNumber, 'B-7');
    const j1 = view.activity.find((a) => a.id === 'j1');
    assert.equal(j1?.autoOpened, true);
    assert.equal(j1?.jobStatus, 'PLANNED');
  });
});
