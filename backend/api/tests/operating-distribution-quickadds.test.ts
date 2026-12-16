/**
 * Distribution · Metro Distribution Quick Adds (DST-QA-01…08, Figma `rknfN9EikSCdqmqXogR29o`).
 *
 * `DISTRIBUTION_DEALERSHIP` shares the trading contract on `business.operating_event`; these
 * pin the save rules each Figma sheet state depends on. They run without a database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { recordOperatingEventSchema } from '../src/modules/business/operating-service';
import { PAYMENT_METHODS, STOCK_REASONS } from '../src/modules/business/operating-retail-contract';
import {
  TRADING_SUBTYPES,
  isTradingSubtype,
  paymentReferenceRequired,
  stockReasonNeedsApproval,
  validateTradingWrite,
  type TradingEvent,
  type TradingWrite,
} from '../src/modules/business/operating-trading-contract';
import { OPERATING_FAMILIES } from '../src/modules/business/operating-catalog';

type Ok = Extract<ReturnType<typeof validateTradingWrite>, { ok: true }>;

function write(partial: Partial<TradingWrite> & Pick<TradingWrite, 'eventType' | 'title'>): TradingWrite {
  return { amount: null, ...partial };
}

function row(id: string, eventType: string, fields: Partial<TradingEvent> = {}): TradingEvent {
  return {
    operatingEventId: id,
    eventType,
    title: fields.title ?? eventType,
    amount: null,
    paymentStatus: 'NONE',
    approvalStatus: 'NONE',
    occurredAt: '2026-10-20T10:00:00.000Z',
    ...fields,
  };
}

function ok(result: ReturnType<typeof validateTradingWrite>): Ok {
  assert.equal(result.ok, true, result.ok ? '' : (result as { message: string }).message);
  return result as Ok;
}

function failed(result: ReturnType<typeof validateTradingWrite>): string {
  assert.equal(result.ok, false);
  return (result as { message: string }).message;
}

const DEALER_B_SALE = row('inv-1091', 'SALE', {
  title: 'INV-1091',
  amount: '120000.0000',
  paymentStatus: 'PENDING',
  counterpartyName: 'Dealer B',
  contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '30000.0000' },
});
/** The linked partial receipt posted with INV-1091 (₹30,000 received → ₹90,000 stays in AR). */
const INV_1091_RECEIPT = row('rcpt-1091', 'COLLECTION', {
  title: 'Receipt',
  amount: '30000.0000',
  parentEventId: 'inv-1091',
  paymentStatus: 'COLLECTED',
});
const PRINCIPAL_A_PURCHASE = row('pur-2204', 'PURCHASE', {
  title: 'PUR-2204',
  amount: '100000.0000',
  paymentStatus: 'PENDING',
  counterpartyName: 'Principal A',
  contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', receivedAmount: '0.0000', receiptState: 'AWAITING' },
});
const SO_88 = row('so-88', 'ORDER', {
  title: 'SO-88',
  counterpartyName: 'Dealer B',
  contract: { orderSide: 'SALES', estimatedAmount: '120000.0000' },
});

describe('distribution subtype wiring', () => {
  it('is governed by the trading contract', () => {
    assert.ok((TRADING_SUBTYPES as readonly string[]).includes('DISTRIBUTION_DEALERSHIP'));
    assert.equal(isTradingSubtype('distribution_dealership'), true);
  });

  it('offers every DST-QA sheet code (Delivery included)', () => {
    const family = OPERATING_FAMILIES.find((f) => f.familyCode === 'TRADING_DISTRIBUTION');
    const dist = family?.subtypes.find((s) => s.code === 'DISTRIBUTION_DEALERSHIP');
    for (const code of ['SALE', 'PURCHASE', 'COLLECTION', 'PAYMENT', 'SPEND', 'STOCK', 'RETURN', 'BUDGET', 'TARGET', 'DELIVERY']) {
      assert.ok(dist?.quickAdds.includes(code), code);
    }
  });
});

describe('DST-QA-01 Record Sale', () => {
  it('part paid posts one sale + linked partial receipt (5:7126)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'Sale',
          amount: '120000',
          counterpartyName: 'Dealer B',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '30000' },
        }),
        []
      )
    );
    assert.equal(result.amount, '120000.0000');
    assert.deepEqual(result.settleChild, { type: 'COLLECTION', amount: '30000.0000' });
    assert.equal(result.paymentStatus, 'PENDING');
  });

  it('received settles fully with no AR (44:17332)', () => {
    const result = ok(
      validateTradingWrite(
        write({ eventType: 'SALE', title: 'Sale', amount: '120000', contract: { entryMode: 'QUICK', paymentState: 'RECEIVED' } }),
        []
      )
    );
    assert.equal(result.paymentStatus, 'COLLECTED');
    assert.equal(result.contract.receivedAmount, '120000.0000');
  });

  it('pay later without a customer returns the Figma inline message (34:16767)', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'SALE', title: 'Sale', amount: '120000', contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' } }),
        []
      )
    );
    assert.equal(message, 'Customer is required for Pay later — anonymous only for fully received sales.');
  });

  it('pay later with a customer but no due date is blocked (34:16767)', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'Sale',
          amount: '120000',
          counterpartyName: 'Dealer B',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
        []
      )
    );
    assert.match(message, /Due date/);
  });

  it('itemized total is the read-only sum of lines (5:11955)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'Sale',
          amount: '1',
          counterpartyName: 'Dealer B',
          dueAt: '2026-11-15',
          lines: [
            { itemName: 'Basmati Rice 25kg', quantity: '12', unit: 'bags', unitPrice: '2400' },
            { itemName: 'Sunflower Oil 15L', quantity: '8', unit: 'tins', unitPrice: '1850' },
          ],
          contract: { entryMode: 'ITEMIZED', paymentState: 'PART_PAID', receivedAmount: '30000' },
        }),
        []
      )
    );
    assert.equal(result.amount, '43600.0000');
  });

  it('prefilled from SO-88 links the order (44:17493)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'Sale',
          amount: '120000',
          parentEventId: 'so-88',
          counterpartyName: 'Dealer B',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '30000' },
        }),
        [SO_88]
      )
    );
    assert.equal(result.parentEventId, 'so-88');
  });
});

describe('DST-QA-02 Record Purchase', () => {
  it('quick cost records payable only — no goods state, no stock (5:7204)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Purchase',
          amount: '160000',
          counterpartyName: 'Principal A',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '60000', receiptState: 'RECEIVED' },
        }),
        []
      )
    );
    assert.equal(result.contract.receiptState, 'AWAITING');
    assert.equal(result.quantity, '0.0000');
  });

  it('itemized part received keeps pending qty for Delivery → Incoming (5:12093)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Purchase',
          counterpartyName: 'Principal A',
          dueAt: '2026-11-15',
          lines: [{ itemName: 'Basmati Rice 25kg', quantity: '24', unit: 'bags', unitPrice: '2050' }],
          contract: {
            entryMode: 'ITEMIZED',
            paymentState: 'PAY_LATER',
            receiptState: 'PART_RECEIVED',
            quantityReceived: '16',
            promisedAt: '2026-11-20',
          },
        }),
        []
      )
    );
    assert.equal(result.contract.receiptState, 'PART_RECEIVED');
    assert.equal(result.quantity, '16');
  });
});

describe('DST-QA-03 / 04 Collection and Payment', () => {
  it('collection allocates to open AR (5:7277)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'COLLECTION',
          title: 'Collection',
          amount: '90000',
          parentEventId: 'inv-1091',
          contract: { paymentMethod: 'CASH' },
        }),
        [DEALER_B_SALE]
      )
    );
    assert.deepEqual(result.contract.allocations, [{ sourceId: 'inv-1091', amount: '90000.0000' }]);
    assert.equal(result.contract.paymentMethod, 'CASH');
  });

  it('nothing open → collection never creates a sale (39:15815)', () => {
    failed(validateTradingWrite(write({ eventType: 'COLLECTION', title: 'Collection', amount: '90000' }), []));
  });

  it('over-allocation is rejected', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'COLLECTION', title: 'Collection', amount: '95000', parentEventId: 'inv-1091' }),
        [DEALER_B_SALE, INV_1091_RECEIPT]
      )
    );
    assert.match(message, /more than the amount still open/);
  });

  it('UPI and cheque require a reference (43:16820)', () => {
    assert.equal(paymentReferenceRequired('UPI'), true);
    assert.equal(paymentReferenceRequired('CHEQUE'), true);
    assert.equal(paymentReferenceRequired('CASH'), false);
    const upi = failed(
      validateTradingWrite(
        write({
          eventType: 'COLLECTION',
          title: 'Collection',
          amount: '90000',
          parentEventId: 'inv-1091',
          contract: { paymentMethod: 'UPI' },
        }),
        [DEALER_B_SALE]
      )
    );
    assert.equal(upi, 'UPI reference is required.');
    const cheque = failed(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Payment',
          amount: '100000',
          parentEventId: 'pur-2204',
          contract: { paymentMethod: 'CHEQUE', paymentReference: '  ' },
        }),
        [PRINCIPAL_A_PURCHASE]
      )
    );
    assert.equal(cheque, 'Cheque number is required.');
  });

  it('payment with a UPI reference allocates to the open payable (5:7331)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Payment',
          amount: '100000',
          parentEventId: 'pur-2204',
          contract: { paymentMethod: 'UPI', paymentReference: ' UTR 4471 ' },
        }),
        [PRINCIPAL_A_PURCHASE]
      )
    );
    assert.equal(result.contract.paymentReference, 'UTR 4471');
    assert.equal(result.paymentStatus, 'PAID');
  });
});

describe('DST-QA-05 Record Expense', () => {
  it('detailed keeps subcategory and purpose (5:12276)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'SPEND',
          title: 'Freight',
          amount: '12500',
          contract: {
            expenseCategory: 'Logistics · Freight',
            expenseSubcategory: ' Inbound ',
            purpose: 'Inbound freight · PO-441',
            paymentState: 'PAID',
          },
        }),
        []
      )
    );
    assert.equal(result.contract.expenseSubcategory, 'Inbound');
    assert.equal(result.contract.purpose, 'Inbound freight · PO-441');
    assert.equal(result.paymentStatus, 'PAID');
  });

  it('pay later needs a payee (5:7384)', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'SPEND', title: 'Rent', amount: '12500', dueAt: '2026-11-10', contract: { expenseCategory: 'Rent', paymentState: 'PAY_LATER' } }),
        []
      )
    );
    assert.match(message, /Payee/);
  });
});

describe('DST-QA-06 Stock Update', () => {
  const opening = row('stk-1', 'STOCK', {
    title: 'Mixer MX-200',
    quantity: '184',
    unit: 'pc',
    contract: { stockAction: 'SET', stockReason: 'opening', ownership: 'OWNED' },
  });

  it('set current reports prior → delta → result (5:7447)', () => {
    const result = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Mixer MX-200', quantity: '200', unit: 'pc', contract: { stockAction: 'SET', stockReason: 'stocktake' } }),
        [opening]
      )
    );
    assert.equal(result.contract.priorQuantity, '184.0000');
    assert.equal(result.contract.declaredQuantity, '200.0000');
  });

  it('accepts loss and expiry reasons; loss is approval-gated', () => {
    assert.ok((STOCK_REASONS as readonly string[]).includes('loss'));
    assert.ok((STOCK_REASONS as readonly string[]).includes('expiry'));
    const loss = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Mixer MX-200', quantity: '2', unit: 'pc', contract: { stockAction: 'REDUCE', stockReason: 'loss' } }),
        [opening]
      )
    );
    assert.equal(stockReasonNeedsApproval('STOCK', loss.contract), true);
    assert.equal(stockReasonNeedsApproval('STOCK', { stockReason: 'expiry' }), false);
    assert.equal(stockReasonNeedsApproval('SALE', { stockReason: 'loss' }), false);
  });
});

describe('DST-QA-07 Return / Credit Note', () => {
  it('customer credit cannot exceed the eligible source (5:6770)', () => {
    failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '500000',
          parentEventId: 'inv-1091',
          quantity: '10',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'TO_STOCK', returnReason: 'Damage / defect' },
        }),
        [DEALER_B_SALE]
      )
    );
  });

  it('supplier return links to a purchase (5:12352)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '12000',
          parentEventId: 'pur-2204',
          quantity: '10',
          contract: { returnDirection: 'SUPPLIER', goodsOutcome: 'TO_STOCK', returnReason: 'Damage / defect' },
        }),
        [PRINCIPAL_A_PURCHASE]
      )
    );
    assert.equal(result.parentEventId, 'pur-2204');
  });

  it('no free-standing credit note (44:17159)', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '12000',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Wrong item' },
        }),
        []
      )
    );
    assert.match(message, /source/);
  });
});

describe('request schema (Distribution additions)', () => {
  const base = { eventType: 'COLLECTION', title: 'Collection', amount: '90000' };

  it('accepts payment method + reference, expense detail and budget period kind', () => {
    const parsed = recordOperatingEventSchema.parse({
      ...base,
      contract: {
        paymentMethod: 'UPI',
        paymentReference: 'UTR 1',
        expenseSubcategory: 'Inbound',
        purpose: 'PO-441',
        budgetPeriodKind: 'QUARTER',
        stockReason: 'expiry',
      },
    });
    assert.equal(parsed.contract?.paymentMethod, 'UPI');
    assert.equal(parsed.contract?.budgetPeriodKind, 'QUARTER');
  });

  it('rejects an unknown payment method', () => {
    assert.equal(recordOperatingEventSchema.safeParse({ ...base, contract: { paymentMethod: 'BARTER' } }).success, false);
    assert.deepEqual([...PAYMENT_METHODS], ['CASH', 'UPI', 'BANK', 'CHEQUE', 'CARD', 'OTHER']);
  });

  it('budget revision keeps the versioned fields (5:6839)', () => {
    const parsed = recordOperatingEventSchema.parse({
      eventType: 'BUDGET',
      title: 'Budget revision',
      amount: '1200000',
      revisionKind: 'BUDGET',
      effectiveAt: '2026-10-01',
      periodStart: '2026-10-01',
      periodEnd: '2026-10-31',
      supersedesEventId: 'budget-v2',
      contract: { budgetPeriodKind: 'MONTH' },
    });
    assert.equal(parsed.supersedesEventId, 'budget-v2');
  });
});
