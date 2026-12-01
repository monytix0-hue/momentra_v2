/**
 * Marketing · Client campaign Quick Adds (Marketing v5.1 QA-01…QA-10, Figma `rknfN9EikSCdqmqXogR29o`).
 *
 * `CLIENT_CAMPAIGN` writes land on `business.operating_event.payload` (approved: no migration).
 * These pin the save rules + structured `fieldErrors` each sheet state depends on, the client-only
 * Hold / Transfer / Reprint utilities, the server-owned INV-xxxx sequence, QA-08 decisions and
 * the view-all Period / Status filters. They run without a database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decideOperatingEventSchema,
  marketingContractPayload,
  marketingDecisionCheck,
  marketingReprintCheck,
  parseOperatingProjectionQuery,
  pickMarketingContract,
  recordOperatingEventSchema,
} from '../src/modules/business/operating-service';
import {
  MARKETING_CLIENT_UTILITIES,
  MARKETING_REVISION_KINDS,
  lockedMetricUnit,
  marketingFieldErrors,
  marketingHoldActive,
  marketingInvoiceNumberTaken,
  nextMarketingInvoiceNumber,
  normalizeMarketingPaymentState,
  parseMarketingFacts,
  rollMarketingLedger,
  priceMarketingClientInvoice,
  prepareMarketingSpend,
  validateMarketingWrite,
  type MarketingClientContract,
  type MarketingEvent,
  type MarketingWrite,
} from '../src/modules/business/operating-marketing';
import type { GstPostingContext } from '../src/modules/business/operating-gst';
import { validateOperatingAllocation, type OperatingEventRow } from '../src/modules/business/operating-catalog';
import { widgetSourceInScope } from '../src/modules/business/operating-widget-service';
import { storySalesLabel } from '../src/modules/story/profiles';
import { composeTradingStoryPages } from '../src/modules/story/trading-story-v3';
import { computeTradingFacts } from '../src/modules/business/trading-facts';

const CLIENT = 'CLIENT_CAMPAIGN';
const OWN = 'OWN_BUSINESS_CAMPAIGN';

function write(partial: Partial<MarketingWrite> & Pick<MarketingWrite, 'eventType'>): MarketingWrite {
  return {
    subtype: CLIENT,
    amount: null,
    quantity: null,
    unit: null,
    parentEventId: null,
    metricCode: null,
    reportingMode: null,
    revisionKind: null,
    activityStatus: null,
    attributedSales: null,
    campaignClient: 'Northstar',
    ...partial,
  };
}

/** A posted row whose payload facts come through the same persist → parse path as production. */
function row(
  id: string,
  eventType: string,
  fields: Partial<MarketingEvent> = {},
  contract: MarketingClientContract = {},
  extra: Record<string, unknown> = {}
): MarketingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: '2026-11-10T10:00:00.000Z',
    marketing: parseMarketingFacts({ ...extra, ...marketingContractPayload(contract) }, null),
    ...fields,
  };
}

function ok(result: ReturnType<typeof validateMarketingWrite>): void {
  assert.equal(result.ok, true, result.ok ? '' : (result as { message: string }).message);
}

function failed(result: ReturnType<typeof validateMarketingWrite>): string {
  assert.equal(result.ok, false, 'expected the write to be rejected');
  return (result as { message: string }).message;
}

function field(message: string): string | undefined {
  return Object.keys(marketingFieldErrors(message) ?? {})[0];
}

function asOperatingRow(row: MarketingEvent): OperatingEventRow {
  return {
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    note: null,
    amount: row.amount,
    currencyCode: null,
    counterpartyName: row.counterpartyName ?? null,
    channelName: row.channelName ?? null,
    paymentRelevance: 'NONE',
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    submittedByUserId: 'u',
    decidedByUserId: null,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId ?? null,
    quantity: row.quantity ?? null,
    marketing: row.marketing ?? null,
    activityStatus: row.activityStatus ?? row.marketing?.activityStatus ?? null,
  };
}

function validateMarketingOperatingWrite(
  input: MarketingWrite,
  existing: MarketingEvent[],
  opts?: { operatingEventId?: string | null }
): { ok: true } | { ok: false; message: string } {
  const parent = input.parentEventId ? existing.find((row) => row.operatingEventId === input.parentEventId) ?? null : null;
  const events = existing.map(asOperatingRow);
  const allocation = validateOperatingAllocation({
    eventType: input.eventType,
    parent: parent ? asOperatingRow(parent) : null,
    siblings: parent ? events.filter((item) => item.parentEventId === parent.operatingEventId) : [],
    amount: input.amount,
    quantity: input.quantity,
    operatingEventId: opts?.operatingEventId ?? null,
    events,
  });
  if (!allocation.ok) return allocation;
  return validateMarketingWrite(input, existing);
}

const BASE = { eventType: 'SPEND', title: 'x' };

const INVOICE = row('inv-1', 'INVOICE', {
  amount: '100000',
  paymentStatus: 'PENDING',
  counterpartyName: 'Northstar',
}, { invoiceNumber: 'INV-0007', invoiceDate: '2026-11-05' });

describe('schema: QA-01…QA-10 contract fields parse', () => {
  it('accepts every approved contract field and the widened enums', () => {
    const parsed = recordOperatingEventSchema.parse({
      ...BASE,
      eventType: 'RESULT',
      revisionKind: 'CHANNEL_ALLOCATION',
      paymentState: 'UNPAID',
      contract: {
        updateType: 'RISK',
        severity: 'HIGH',
        assigneeName: 'Asha',
        activityType: 'CREATIVE',
        milestone: 'Launch',
        ownerName: 'Ravi',
        percentComplete: 60,
        proofRequired: true,
        asOf: '2026-11-20',
        attributionWindow: '7D_CLICK',
        attributionModel: 'LAST_CLICK',
        metricRows: [
          { metricCode: 'LEADS', value: '120', unit: 'count' },
          { metricCode: 'CPL', value: '850', unit: 'INR' },
        ],
        invoiceNumber: 'INV-0042',
        invoiceDate: '2026-11-20',
        tdsAmount: '2000',
        decisionAction: 'DELEGATE',
        delegateTo: 'Meera',
        decideBy: '2026-11-25',
        holdStatus: 'HELD',
        holdReason: 'Client paused',
        transferFromName: 'Meta',
        transferToName: 'Search Ads',
        channelMoves: [
          { channelName: 'Meta', amount: '-5000' },
          { channelName: 'Search Ads', amount: '5000' },
        ],
      },
    });
    assert.equal(parsed.contract?.metricRows?.length, 2);
    assert.equal(parsed.contract?.channelMoves?.[0]?.amount, '-5000');
    for (const kind of ['MONTHLY_PLAN', 'CHANNEL_ALLOCATION']) {
      assert.ok((MARKETING_REVISION_KINDS as readonly string[]).includes(kind));
      assert.equal(recordOperatingEventSchema.parse({ ...BASE, revisionKind: kind }).revisionKind, kind);
    }
  });

  it('rejects unknown contract keys, bad enums and out-of-range percent', () => {
    assert.equal(recordOperatingEventSchema.safeParse({ ...BASE, contract: { bogus: 1 } }).success, false);
    assert.equal(recordOperatingEventSchema.safeParse({ ...BASE, contract: { severity: 'URGENT' } }).success, false);
    assert.equal(recordOperatingEventSchema.safeParse({ ...BASE, contract: { percentComplete: 140 } }).success, false);
    assert.equal(recordOperatingEventSchema.safeParse({ ...BASE, revisionKind: 'WEEKLY' }).success, false);
  });

  it('UNPAID normalizes to PAY_LATER', () => {
    assert.equal(normalizeMarketingPaymentState('UNPAID'), 'PAY_LATER');
    assert.equal(normalizeMarketingPaymentState('part_paid'), 'PART_PAID');
    assert.equal(normalizeMarketingPaymentState('nope'), null);
  });

  it('contract persists to payload and reads back as facts', () => {
    const contract = pickMarketingContract(
      recordOperatingEventSchema.parse({
        ...BASE,
        contract: { invoiceNumber: 'INV-0003', invoiceDate: '2026-11-04T09:00:00.000Z', tdsAmount: '100', delegateTo: 'Meera', decisionAction: 'DELEGATE' },
      }).contract
    );
    const facts = parseMarketingFacts(marketingContractPayload(contract), null)!;
    assert.equal(facts.invoiceNumber, 'INV-0003');
    assert.equal(facts.invoiceDate, '2026-11-04');
    assert.equal(facts.tdsAmount, '100');
    assert.equal(facts.delegateTo, 'Meera');
    assert.equal(facts.decisionAction, 'DELEGATE');
  });
});

describe('MKT-01…03A allocation + marketing parent links', () => {
  const CREATIVE = row('act-creative', 'ACTIVITY', {}, { activityType: 'CREATIVE', ownerName: 'Asha' });
  const PUBLISH = row('act-publish', 'ACTIVITY', {}, { activityType: 'PUBLISH' });

  it('allows ACTIVITY depend-on, PROGRESS, and SPEND against an open ACTIVITY parent', () => {
    const existing = [CREATIVE];
    const parent = asOperatingRow(CREATIVE);
    assert.equal(
      validateOperatingAllocation({
        eventType: 'ACTIVITY',
        parent,
        siblings: [],
        amount: null,
        quantity: null,
        events: existing.map(asOperatingRow),
      }).ok,
      true
    );
    assert.equal(
      validateMarketingOperatingWrite(
        write({ eventType: 'PROGRESS', parentEventId: 'act-creative', quantity: '40', unit: '%', activityStatus: 'IN_PROGRESS' }),
        existing
      ).ok,
      true
    );
    assert.equal(
      validateMarketingOperatingWrite(
        write({ eventType: 'SPEND', parentEventId: 'act-creative', amount: '12000' }),
        existing
      ).ok,
      true
    );
    assert.equal(
      validateOperatingAllocation({
        eventType: 'SPEND',
        parent,
        siblings: [],
        amount: '12000',
        quantity: null,
        events: existing.map(asOperatingRow),
      }).ok,
      true
    );
    assert.equal(
      validateMarketingOperatingWrite(
        write({
          eventType: 'ACTIVITY',
          parentEventId: 'act-creative',
          contract: { activityType: 'CREATIVE' },
        }),
        existing
      ).ok,
      true
    );
  });

  it('rejects self-link, ORDER parent, and closed parent activity', () => {
    assert.equal(
      validateOperatingAllocation({
        eventType: 'ACTIVITY',
        parent: asOperatingRow(PUBLISH),
        siblings: [],
        amount: null,
        quantity: null,
        operatingEventId: 'act-publish',
        events: [PUBLISH].map(asOperatingRow),
      }).ok,
      false
    );
    const orderParent: OperatingEventRow = {
      ...asOperatingRow(CREATIVE),
      operatingEventId: 'ord-1',
      eventType: 'ORDER',
      amount: '5000',
    };
    assert.equal(
      validateOperatingAllocation({
        eventType: 'PROGRESS',
        parent: orderParent,
        siblings: [],
        amount: null,
        quantity: '10',
        events: [orderParent],
      }).ok,
      false
    );
    const done = row('act-done', 'ACTIVITY', { marketing: parseMarketingFacts({ activityStatus: 'DONE' }, null) });
    assert.equal(
      validateOperatingAllocation({
        eventType: 'PROGRESS',
        parent: asOperatingRow(done),
        siblings: [],
        amount: null,
        quantity: '5',
        events: [done].map(asOperatingRow),
      }).ok,
      false
    );
  });

  it('maps link rejection to parentEventId fieldErrors (MKT-02/03A)', () => {
    const msg = 'That record cannot be linked here.';
    assert.deepEqual(marketingFieldErrors(msg), { parentEventId: msg });
  });

  it('allows UPDATE Hold linked to an ACTIVITY (optional parent)', () => {
    assert.equal(
      validateOperatingAllocation({
        eventType: 'UPDATE',
        parent: asOperatingRow(CREATIVE),
        siblings: [],
        amount: null,
        quantity: null,
        events: [CREATIVE].map(asOperatingRow),
      }).ok,
      true
    );
  });
});

describe('MKT-06 invoice remaining after collection', () => {
  it('collection against invoice leaves outstanding balance for next settle', () => {
    const invoice = row(
      'inv-bal',
      'INVOICE',
      { amount: '600000', paymentStatus: 'PENDING', counterpartyName: 'Northstar' },
      { invoiceNumber: 'INV-0100', invoiceDate: '2026-11-01' }
    );
    const collected = row(
      'col-1',
      'COLLECTION',
      { amount: '500000', paymentStatus: 'NONE', parentEventId: 'inv-bal', counterpartyName: 'Northstar' },
      { tdsAmount: '' }
    );
    const open = validateMarketingWrite(
      write({
        eventType: 'COLLECTION',
        parentEventId: 'inv-bal',
        amount: '100000',
        counterpartyName: 'Northstar',
      }),
      [invoice, collected]
    );
    assert.equal(open.ok, true, open.ok ? '' : (open as { message: string }).message);
    const over = failed(
      validateMarketingWrite(
        write({
          eventType: 'COLLECTION',
          parentEventId: 'inv-bal',
          amount: '100001',
          counterpartyName: 'Northstar',
        }),
        [invoice, collected]
      )
    );
    assert.match(over, /more than the amount still open/i);
  });
});

describe('QA-01 Activity / QA-02 Progress', () => {
  const ACTIVITY = row('act-1', 'ACTIVITY', {}, { proofRequired: true, ownerName: 'Asha', activityType: 'CREATIVE' });
  it('Done needs proof when the activity requires it', () => {
    const msg = failed(
      validateMarketingWrite(write({ eventType: 'PROGRESS', parentEventId: 'act-1', activityStatus: 'DONE' }), [ACTIVITY])
    );
    assert.equal(msg, 'Add proof before marking this done.');
    assert.deepEqual(marketingFieldErrors(msg), { evidenceUrl: msg });
    ok(
      validateMarketingWrite(
        write({ eventType: 'PROGRESS', parentEventId: 'act-1', activityStatus: 'DONE', evidenceUrl: 'https://drive/x.png' }),
        [ACTIVITY]
      )
    );
  });
  it('Done without a proof requirement saves; percent complete is bounded', () => {
    const plain = row('act-2', 'ACTIVITY');
    ok(validateMarketingWrite(write({ eventType: 'PROGRESS', parentEventId: 'act-2', activityStatus: 'DONE' }), [plain]));
    const msg = failed(
      validateMarketingWrite(
        write({ eventType: 'PROGRESS', parentEventId: 'act-2', activityStatus: 'IN_PROGRESS', contract: { percentComplete: 120 } }),
        [plain]
      )
    );
    assert.equal(field(msg), 'percentComplete');
  });
  it('wrong-moment parent is rejected with parentEventId', () => {
    const msg = failed(validateMarketingWrite(write({ eventType: 'PROGRESS', parentEventId: 'other-moment', activityStatus: 'DONE' }), [ACTIVITY]));
    assert.equal(field(msg), 'parentEventId');
  });
});

describe('QA-03 Spend / QA-04 Payment', () => {
  const SPEND = row('sp-1', 'SPEND', { amount: '40000', paymentStatus: 'PENDING', counterpartyName: 'Meta' });
  it('payment over open AP and against a wrong-moment spend fail with fields', () => {
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'PAYMENT', parentEventId: 'sp-1', amount: '50000' }), [SPEND]))), 'amount');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'PAYMENT', parentEventId: 'sp-x', amount: '50' }), [SPEND]))), 'parentEventId');
    ok(validateMarketingWrite(write({ eventType: 'PAYMENT', parentEventId: 'sp-1', amount: '40000' }), [SPEND]));
  });
});

describe('MKT-03D/E part-paid spend settlement', () => {
  it('03D part paid 100k / 40k posts one linked payment and leaves AP open', () => {
    const result = prepareMarketingSpend({
      eventType: 'SPEND',
      amount: '100000',
      paymentState: 'PART_PAID',
      receivedAmount: '40000',
      dueAt: '2026-12-01',
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.amount, '100000.0000');
    assert.equal(result.value.paymentStatus, 'PENDING');
    assert.equal(result.value.paymentState, 'PART_PAID');
    assert.equal(result.value.receivedAmount, '40000.0000');
    assert.deepEqual(result.value.settleChild, { type: 'PAYMENT', amount: '40000.0000' });
  });
  it('03E rejects invalid part paid bounds', () => {
    for (const received of ['0', '100000', '150000']) {
      const bad = prepareMarketingSpend({
        eventType: 'SPEND',
        amount: '100000',
        paymentState: 'PART_PAID',
        receivedAmount: received,
        dueAt: '2026-12-01',
      });
      assert.equal(bad.ok, false, `expected reject for received ${received}`);
      if (!bad.ok) assert.equal(field(bad.message), 'receivedAmount');
    }
    const unpaid = prepareMarketingSpend({
      eventType: 'SPEND',
      amount: '50000',
      paymentState: 'PAY_LATER',
      receivedAmount: '0',
      dueAt: '2026-12-01',
    });
    assert.equal(unpaid.ok, true);
    if (unpaid.ok) assert.equal(unpaid.value.settleChild, null);
    const paid = prepareMarketingSpend({
      eventType: 'SPEND',
      amount: '50000',
      paymentState: 'PAID',
      receivedAmount: '50000',
    });
    assert.equal(paid.ok, true);
    if (paid.ok) {
      assert.equal(paid.value.paymentStatus, 'PAID');
      assert.equal(paid.value.settleChild, null);
    }
  });
});

describe('MKT-05A client invoice GST', () => {
  const gst: GstPostingContext = {
    enabled: true,
    businessState: 'Maharashtra',
    businessStateCode: '27',
    saleIncludesGst: false,
    purchaseIncludesGst: false,
    registration: 'REGULAR',
  };

  it('05A exclusive 100k @18% → AR 118k with frozen tax snapshot', () => {
    const contract = { taxMode: 'EXCLUSIVE' as const, gstRate: '18', taxJurisdiction: 'INTRA' as const, placeOfSupply: 'Maharashtra' };
    const priced = priceMarketingClientInvoice({
      subtype: CLIENT,
      gst,
      title: 'Agency fees',
      amount: '100000',
      lines: null,
      contract,
      partyState: 'Maharashtra',
    });
    assert.equal(priced.ok, true);
    if (!priced.ok) return;
    assert.equal(priced.amount, '118000.0000');
    assert.equal(priced.contract.taxStatus, 'CALCULATED');
    assert.equal(priced.contract.gstRate, '18');
    assert.equal(priced.contract.gst?.invoiceTotal, '118000.0000');
    assert.equal(priced.contract.gst?.taxableAmount, '100000.0000');
  });
});

describe('MKT-06 collection remaining / over-allocation', () => {
  const INVOICE_AR = row('inv-ar', 'INVOICE', {
    amount: '118000',
    paymentStatus: 'PENDING',
    counterpartyName: 'Northstar',
  });
  it('collection within remaining succeeds; over-allocation fails', () => {
    ok(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-ar', amount: '60000' }), [INVOICE_AR]));
    const partial = row('col-p', 'COLLECTION', { amount: '50000', parentEventId: 'inv-ar' });
    ok(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-ar', amount: '68000' }), [INVOICE_AR, partial]));
    const msg = failed(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-ar', amount: '69000' }), [INVOICE_AR, partial]));
    assert.equal(field(msg), 'amount');
  });
});

describe('QA-05 Invoice: server INV-xxxx, uniqueness, dates', () => {
  it('auto-assigns the next INV-xxxx and spots a duplicate manual number', () => {
    assert.equal(nextMarketingInvoiceNumber([]), 'INV-0001');
    assert.equal(nextMarketingInvoiceNumber([INVOICE, row('inv-2', 'INVOICE', {}, { invoiceNumber: 'INV-1118' })]), 'INV-1119');
    assert.equal(marketingInvoiceNumberTaken([INVOICE], 'inv-0007'), true);
    const rejected = row('inv-r', 'INVOICE', { approvalStatus: 'REJECTED' }, { invoiceNumber: 'INV-0099' });
    assert.equal(marketingInvoiceNumberTaken([rejected], 'INV-0099'), false);
  });
  it('duplicate manual invoice number is rejected per moment', () => {
    const msg = failed(
      validateMarketingWrite(write({ eventType: 'INVOICE', amount: '5000', counterpartyName: 'Northstar', contract: { invoiceNumber: 'INV-0007' } }), [INVOICE])
    );
    assert.equal(msg, 'That invoice number is already used on this campaign.');
    assert.deepEqual(marketingFieldErrors(msg), { invoiceNumber: msg });
    ok(validateMarketingWrite(write({ eventType: 'INVOICE', amount: '5000', counterpartyName: 'Northstar', contract: { invoiceNumber: 'INV-0008' } }), [INVOICE]));
  });
  it('invoice date must be on or before the due date; amount and client required', () => {
    const late = failed(
      validateMarketingWrite(
        write({ eventType: 'INVOICE', amount: '5000', dueAt: '2026-11-10', contract: { invoiceDate: '2026-11-15' } }),
        []
      )
    );
    assert.equal(field(late), 'invoiceDate');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'INVOICE', amount: '0' }), []))), 'amount');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'INVOICE', amount: '10', counterpartyName: 'Other' }), []))), 'counterparty');
  });
});

describe('QA-06 Collection with TDS', () => {
  it('collection + TDS may settle the open invoice, not exceed it', () => {
    ok(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-1', amount: '90000', contract: { tdsAmount: '10000' } }), [INVOICE]));
    const msg = failed(
      validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-1', amount: '95000', contract: { tdsAmount: '10000' } }), [INVOICE])
    );
    assert.equal(msg, 'That is more than the amount still open.');
    assert.equal(field(msg), 'amount');
  });
  it('a posted collection with TDS reduces what stays open', () => {
    const paid = row('col-1', 'COLLECTION', { amount: '45000', parentEventId: 'inv-1' }, { tdsAmount: '5000' });
    const msg = failed(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-1', amount: '50001' }), [INVOICE, paid]));
    assert.equal(field(msg), 'amount');
    ok(validateMarketingWrite(write({ eventType: 'COLLECTION', parentEventId: 'inv-1', amount: '50000' }), [INVOICE, paid]));
  });
  it('TDS only applies to a collection', () => {
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'SPEND', amount: '10', contract: { tdsAmount: '1' } }), []))), 'tdsAmount');
  });
});

describe('QA-07 Revision: monthly plan + channel allocation (Transfer)', () => {
  it('TRANSFER maps to REVISION/CHANNEL_ALLOCATION; HOLD maps to UPDATE', () => {
    assert.deepEqual(MARKETING_CLIENT_UTILITIES.TRANSFER, { eventType: 'REVISION', revisionKind: 'CHANNEL_ALLOCATION' });
    assert.deepEqual(MARKETING_CLIENT_UTILITIES.HOLD, { eventType: 'UPDATE' });
    assert.equal(MARKETING_CLIENT_UTILITIES.REPRINT, undefined);
  });
  it('channel allocation needs channels and must net to zero', () => {
    const base = { eventType: 'REVISION', revisionKind: 'CHANNEL_ALLOCATION' as const, amount: '5000' };
    assert.equal(field(failed(validateMarketingWrite(write(base), []))), 'channel');
    assert.equal(
      field(failed(validateMarketingWrite(write({ ...base, contract: { transferFromName: 'Meta', transferToName: 'meta' } }), []))),
      'channelMoves'
    );
    assert.equal(
      field(
        failed(
          validateMarketingWrite(
            write({ ...base, contract: { channelMoves: [{ channelName: 'Meta', amount: '-5000' }, { channelName: 'Search', amount: '4000' }] } }),
            []
          )
        )
      ),
      'channelMoves'
    );
    ok(validateMarketingWrite(write({ ...base, contract: { transferFromName: 'Meta', transferToName: 'Search Ads' } }), []));
    ok(
      validateMarketingWrite(
        write({ ...base, contract: { channelMoves: [{ channelName: 'Meta', amount: '-5000' }, { channelName: 'Search', amount: '5000' }] } }),
        []
      )
    );
  });
  it('transfer has zero budget and spend impact; monthly plan does not reset the budget', () => {
    const budget = row('b1', 'BUDGET', { amount: '500000', occurredAt: '2026-11-01T00:00:00.000Z' });
    const spend = row('s1', 'SPEND', { amount: '40000' });
    const before = rollMarketingLedger([budget, spend], { budget: 0, target: 0 });
    const transfer = row('t1', 'REVISION', { amount: '5000' }, { transferFromName: 'Meta', transferToName: 'Search Ads' }, { revisionKind: 'CHANNEL_ALLOCATION' });
    const plan = row('m1', 'REVISION', { amount: '120000' }, {}, { revisionKind: 'MONTHLY_PLAN' });
    const after = rollMarketingLedger([budget, spend, transfer, plan], { budget: 0, target: 0 });
    assert.equal(after.budget, before.budget);
    assert.equal(after.spent, before.spent);
    assert.equal(after.revisions.length, before.revisions.length + 2);
  });
  it('revision needs a kind and an amount', () => {
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'REVISION' }), []))), 'revisionKind');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'REVISION', revisionKind: 'MONTHLY_PLAN' }), []))), 'amount');
  });
});

describe('QA-08 Approval: Approve / Reject / Changes / Request / Delegate', () => {
  it('decision enum widens to CHANGES_REQUESTED', () => {
    assert.equal(decideOperatingEventSchema.parse({ decision: 'CHANGES_REQUESTED', reason: 'Fix CTA' }).decision, 'CHANGES_REQUESTED');
    assert.equal(decideOperatingEventSchema.safeParse({ decision: 'MAYBE' }).success, false);
  });
  it('Reject / Changes need a reason; CHANGES_REQUESTED stores as REJECTED', () => {
    const noReason = marketingDecisionCheck(true, { decision: 'CHANGES_REQUESTED' });
    assert.equal(noReason.ok, false);
    assert.equal(field((noReason as { message: string }).message), 'reason');
    assert.equal(marketingDecisionCheck(true, { decision: 'REJECTED' }).ok, false);
    assert.deepEqual(marketingDecisionCheck(true, { decision: 'CHANGES_REQUESTED', reason: 'New CTA' }), { ok: true, stored: 'REJECTED' });
    assert.deepEqual(marketingDecisionCheck(true, { decision: 'APPROVED' }), { ok: true, stored: 'APPROVED' });
    // Other families keep shipped behaviour (REJECTED without reason) and never get CHANGES_REQUESTED.
    assert.deepEqual(marketingDecisionCheck(false, { decision: 'REJECTED' }), { ok: true, stored: 'REJECTED' });
    assert.equal(marketingDecisionCheck(false, { decision: 'CHANGES_REQUESTED', reason: 'x' }).ok, false);
  });
  it('approval-sheet actions: reject/changes need a note, delegate needs a person, request saves', () => {
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'APPROVAL', contract: { decisionAction: 'CHANGES' } }), []))), 'reason');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'APPROVAL', contract: { decisionAction: 'REJECT' } }), []))), 'reason');
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'APPROVAL', contract: { decisionAction: 'DELEGATE' } }), []))), 'delegateTo');
    ok(validateMarketingWrite(write({ eventType: 'APPROVAL', contract: { decisionAction: 'DELEGATE', delegateTo: 'Meera', decideBy: '2026-11-28' } }), []));
    ok(validateMarketingWrite(write({ eventType: 'APPROVAL', contract: { decisionAction: 'REQUEST', ownerName: 'Ravi' } }), []));
    ok(validateMarketingWrite(write({ eventType: 'APPROVAL', note: 'Swap hero', contract: { decisionAction: 'CHANGES' } }), []));
  });
});

describe('QA-09 Update / Issue / Risk + Hold', () => {
  it('Issue and Risk need a severity', () => {
    for (const updateType of ['ISSUE', 'RISK']) {
      const msg = failed(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { updateType } }), []));
      assert.deepEqual(marketingFieldErrors(msg), { severity: msg });
      ok(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { updateType, severity: 'HIGH', assigneeName: 'Asha' } }), []));
    }
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'ISSUE' }), []))), 'severity');
    ok(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { updateType: 'NOTE' } }), []));
  });
  it('Hold needs a reason, blocks Spend & Invoice while held, and releases', () => {
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { holdStatus: 'HELD' } }), []))), 'reason');
    ok(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { holdStatus: 'HELD', holdReason: 'Client paused' } }), []));
    const held = row('h1', 'UPDATE', { occurredAt: '2026-11-11T00:00:00.000Z' }, { holdStatus: 'HELD', holdReason: 'Client paused' });
    assert.equal(marketingHoldActive([held]), true);
    for (const eventType of ['SPEND', 'VENDOR_COST', 'INVOICE']) {
      const msg = failed(validateMarketingWrite(write({ eventType, amount: '100', counterpartyName: 'Northstar' }), [held]));
      assert.equal(msg, 'This campaign is on hold. Resume it before recording spend or invoices.');
      assert.equal(field(msg), 'holdStatus');
    }
    ok(validateMarketingWrite(write({ eventType: 'RESULT', quantity: '5', metricCode: 'LEADS' }), [held]));
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { holdStatus: 'HELD', holdReason: 'again' } }), [held]))), 'holdStatus');
    const released = row('h2', 'UPDATE', { occurredAt: '2026-11-12T00:00:00.000Z' }, { holdStatus: 'RELEASED' });
    assert.equal(marketingHoldActive([held, released]), false);
    ok(validateMarketingWrite(write({ eventType: 'SPEND', amount: '100' }), [held, released]));
    assert.equal(field(failed(validateMarketingWrite(write({ eventType: 'UPDATE', contract: { holdStatus: 'RELEASED' } }), [held, released]))), 'holdStatus');
    // A pending (unapproved) hold does not block.
    const pending = row('h3', 'UPDATE', { approvalStatus: 'PENDING' }, { holdStatus: 'HELD' });
    assert.equal(marketingHoldActive([pending]), false);
  });
});

describe('QA-10 Result: multi-metric rows with locked units', () => {
  it('locks known metric units and accepts custom metrics', () => {
    assert.equal(lockedMetricUnit('leads'), 'count');
    assert.equal(lockedMetricUnit('CPL'), 'INR');
    assert.equal(lockedMetricUnit('BRAND_LIFT'), null);
    ok(
      validateMarketingWrite(
        write({
          eventType: 'RESULT',
          contract: {
            asOf: '2026-11-20',
            attributionWindow: '7D_CLICK',
            attributionModel: 'LAST_CLICK',
            metricRows: [
              { metricCode: 'LEADS', value: '120', unit: 'count' },
              { metricCode: 'CTR', value: '2.4', unit: '%' },
              { metricCode: 'BRAND_LIFT', value: '3', unit: 'pts' },
            ],
          },
        }),
        []
      )
    );
  });
  it('rejects a wrong unit, duplicate metric and an empty value', () => {
    const wrong = failed(
      validateMarketingWrite(write({ eventType: 'RESULT', contract: { metricRows: [{ metricCode: 'LEADS', value: '1', unit: 'INR' }] } }), [])
    );
    assert.equal(wrong, 'Metric unit must be count for LEADS.');
    assert.deepEqual(marketingFieldErrors(wrong), { metricRows: wrong });
    const dup = failed(
      validateMarketingWrite(
        write({
          eventType: 'RESULT',
          contract: { metricRows: [{ metricCode: 'LEADS', value: '1', unit: 'count' }, { metricCode: 'leads', value: '2', unit: 'count' }] },
        }),
        []
      )
    );
    assert.equal(field(dup), 'metricRows');
    const blankOnly = failed(
      validateMarketingWrite(write({ eventType: 'RESULT', contract: { metricRows: [{ metricCode: 'LEADS', value: '', unit: 'count' }] } }), [])
    );
    assert.equal(field(blankOnly), 'metricRows');
    assert.match(blankOnly, /Blank = not measured/);
  });
});

describe('MKT-07 Result optional ACTIVITY parent (Client)', () => {
  const ACT = row('act-open', 'ACTIVITY');
  const DONE = row('act-done', 'ACTIVITY', { marketing: parseMarketingFacts({ activityStatus: 'DONE' }, null) });

  it('allows RESULT with no parent and explicit zero metric', () => {
    ok(validateMarketingWrite(write({ eventType: 'RESULT', quantity: '5', metricCode: 'LEADS' }), []));
    ok(
      validateMarketingWrite(
        write({
          eventType: 'RESULT',
          contract: {
            metricRows: [
              { metricCode: 'LEADS', value: '', unit: 'count' },
              { metricCode: 'CTR', value: '0', unit: '%' },
            ],
          },
        }),
        []
      )
    );
  });

  it('accepts optional open ACTIVITY parent via allocation + marketing', () => {
    ok(
      validateMarketingOperatingWrite(
        write({ eventType: 'RESULT', parentEventId: 'act-open', quantity: '10', metricCode: 'LEADS' }),
        [ACT]
      )
    );
    const closed = failed(
      validateMarketingOperatingWrite(
        write({ eventType: 'RESULT', parentEventId: 'act-done', quantity: '10', metricCode: 'LEADS' }),
        [DONE]
      )
    );
    assert.equal(field(closed), 'parentEventId');
  });
});

describe('Own business campaign: no client money utilities (Hold / Transfer are real — see own suite)', () => {
  it('Own rejects INVOICE / COLLECTION and REPRINT (403 CLIENT_ONLY); HOLD now saves', () => {
    for (const eventType of ['INVOICE', 'COLLECTION']) {
      assert.equal(
        failed(validateMarketingWrite(write({ eventType, subtype: OWN, amount: '100' }), [])),
        'Own-business campaigns do not book invoices or collections.'
      );
    }
    ok(validateMarketingWrite(write({ eventType: 'UPDATE', subtype: OWN, campaignClient: null, contract: { holdStatus: 'HELD', holdReason: 'x' } }), []));
    assert.deepEqual(marketingReprintCheck(OWN, 'INVOICE', 'INVOICE'), {
      ok: false,
      message: 'Own-business campaigns do not print invoices.',
      status: 403,
      reason: 'CLIENT_ONLY',
    });
  });
  it('Client reprints only an invoice; other families are untouched', () => {
    assert.deepEqual(marketingReprintCheck(CLIENT, 'INVOICE', 'INVOICE'), { ok: true });
    assert.equal(marketingReprintCheck(CLIENT, 'SPEND', 'INVOICE').ok, false);
    assert.equal(marketingReprintCheck(CLIENT, 'INVOICE', 'CHALLAN').ok, false);
    assert.deepEqual(marketingReprintCheck('DISTRIBUTION_DEALERSHIP', 'SALE', 'CHALLAN'), { ok: true });
  });
});

describe('idempotent retry', () => {
  it('a retried key short-circuits as ok even when the replay would now fail', () => {
    const first = row('inv-9', 'INVOICE', { amount: '10' }, { invoiceNumber: 'INV-0009' }, { idempotencyKey: 'k-1' });
    ok(
      validateMarketingWrite(
        write({ eventType: 'INVOICE', amount: '10', idempotencyKey: 'k-1', contract: { invoiceNumber: 'INV-0009' } }),
        [first]
      )
    );
    failed(validateMarketingWrite(write({ eventType: 'INVOICE', amount: '10', idempotencyKey: 'k-2', contract: { invoiceNumber: 'INV-0009' } }), [first]));
  });
});

describe('view-all Period / Status filters on widget sources', () => {
  const now = new Date('2026-11-26T12:00:00.000Z');
  const src = (iso: string, payment = 'PENDING', approval = 'NONE', dueAt: string | null = null) => ({
    occurred_at: new Date(iso),
    payment_status: payment,
    approval_status: approval,
    due_at: dueAt,
  });
  it('parses chip spellings', () => {
    assert.deepEqual(parseOperatingProjectionQuery({ period: 'THIS_MONTH', status: 'OPEN' }), {
      period: 'this_month',
      status: 'open',
      from: undefined,
      to: undefined,
    });
    assert.equal(parseOperatingProjectionQuery({ period: 'LAST_MONTH' }).period, 'last_month');
    assert.equal(parseOperatingProjectionQuery({ period: 'CUSTOM', from: '2026-10-01', to: '2026-10-15' }).to, '2026-10-15');
    assert.deepEqual(parseOperatingProjectionQuery({ period: 'YEAR', status: 'x' }).period, undefined);
  });
  it('period narrows by occurredAt', () => {
    const thisMonth = parseOperatingProjectionQuery({ period: 'THIS_MONTH' });
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z'), thisMonth, now), true);
    assert.equal(widgetSourceInScope(src('2026-10-28T00:00:00Z'), thisMonth, now), false);
    const lastMonth = parseOperatingProjectionQuery({ period: 'LAST_MONTH' });
    assert.equal(widgetSourceInScope(src('2026-10-28T00:00:00Z'), lastMonth, now), true);
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z'), lastMonth, now), false);
    const custom = parseOperatingProjectionQuery({ period: 'CUSTOM', from: '2026-10-01T00:00:00Z', to: '2026-10-15T23:59:59Z' });
    assert.equal(widgetSourceInScope(src('2026-10-10T00:00:00Z'), custom, now), true);
    assert.equal(widgetSourceInScope(src('2026-10-20T00:00:00Z'), custom, now), false);
    assert.equal(widgetSourceInScope(src('2020-01-01T00:00:00Z'), undefined, now), true);
  });
  it('status narrows open / settled / overdue', () => {
    const open = parseOperatingProjectionQuery({ status: 'OPEN' });
    const settled = parseOperatingProjectionQuery({ status: 'SETTLED' });
    const overdue = parseOperatingProjectionQuery({ status: 'OVERDUE' });
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z'), open, now), true);
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z', 'COLLECTED'), open, now), false);
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z', 'COLLECTED'), settled, now), true);
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z', 'PENDING', 'NONE', '2026-11-20'), overdue, now), true);
    assert.equal(widgetSourceInScope(src('2026-11-03T00:00:00Z', 'PENDING', 'NONE', '2026-12-20'), overdue, now), false);
  });
});

describe('Client Story P1/P3 says invoiced fees', () => {
  it('label switches only for CLIENT_CAMPAIGN', () => {
    assert.equal(storySalesLabel(CLIENT), 'Invoiced fees');
    assert.equal(storySalesLabel(OWN), 'Net sales');
    assert.equal(storySalesLabel('TRADING_WHOLESALE'), 'Net sales');
    const pages = composeTradingStoryPages({
      bundle: computeTradingFacts({ events: [], currency: 'INR', asOf: new Date('2026-11-30T23:59:59Z'), mode: 'trading', financeVisible: true }),
      businessName: 'Northstar',
      periodLabel: 'Nov',
      mode: 'trading',
      includeGst: false,
      events: [],
      salesLabel: storySalesLabel(CLIENT),
    });
    const p1 = pages.find((p) => p.pageId === 'P1') as unknown as { hero: { label: string } };
    const p3 = pages.find((p) => p.pageId === 'P3') as unknown as { hero: { label: string } };
    assert.equal(p1.hero.label, 'Invoiced fees');
    assert.equal(p3.hero.label, 'Invoiced fees');
  });
});
