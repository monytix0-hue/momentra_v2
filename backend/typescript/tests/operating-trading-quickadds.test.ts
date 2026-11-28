/**
 * Trading · Northstar Quick Adds (TRD-QA, Figma `rknfN9EikSCdqmqXogR29o`, parent `5:12650`).
 *
 * `TRADING_WHOLESALE` runs the same trading contract as Distribution. These pin the rules the
 * Trading sheets depend on — UPI / cheque references, loss approval, Stock SET prior quantity,
 * detailed expense, supplier returns — and the structured `fieldErrors` the sheets paint red
 * (`33:16306`). They run without a database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STOCK_REASONS } from '../src/modules/business/operating-retail-contract';
import {
  isTradingSubtype,
  stockReasonNeedsApproval,
  tradingFieldErrors,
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

const RETAILER_SALE = row('inv-501', 'SALE', {
  title: 'INV-501',
  amount: '80000.00',
  paymentStatus: 'PENDING',
  counterpartyName: 'Sharma Retail',
  contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', receivedAmount: '0.00' },
});
const MILL_PURCHASE = row('pur-77', 'PURCHASE', {
  title: 'PUR-77',
  amount: '60000.00',
  paymentStatus: 'PENDING',
  counterpartyName: 'Northstar Mills',
  contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', receivedAmount: '0.00', receiptState: 'RECEIVED' },
});
const OPENING = row('stk-1', 'STOCK', {
  title: 'Basmati 25kg',
  quantity: '40',
  unit: 'bag',
  contract: { stockAction: 'SET', stockReason: 'opening', ownership: 'OWNED' },
});

describe('trading wholesale subtype wiring', () => {
  it('TRADING_WHOLESALE is governed by the trading contract', () => {
    assert.equal(isTradingSubtype('TRADING_WHOLESALE'), true);
    assert.equal(isTradingSubtype('trading_wholesale'), true);
  });

  it('offers every TRD-QA money / stock sheet code', () => {
    const family = OPERATING_FAMILIES.find((f) => f.familyCode === 'TRADING_DISTRIBUTION');
    const trading = family?.subtypes.find((s) => s.code === 'TRADING_WHOLESALE');
    for (const code of ['SALE', 'PURCHASE', 'COLLECTION', 'PAYMENT', 'SPEND', 'STOCK', 'RETURN', 'BUDGET', 'TARGET', 'SHIPMENT']) {
      assert.ok(trading?.quickAdds.includes(code), code);
    }
  });
});

describe('TRD-QA Collection / Payment / Expense — UPI and cheque references', () => {
  it('collection by UPI without a reference is blocked with a reference field error', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'COLLECTION', title: 'Collection', amount: '80000', parentEventId: 'inv-501', contract: { paymentMethod: 'UPI' } }),
        [RETAILER_SALE]
      )
    );
    assert.equal(message, 'UPI reference is required.');
    assert.deepEqual(tradingFieldErrors(message), { reference: 'UPI reference is required.' });
  });

  it('payment by cheque needs the cheque number; with it the payable settles', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'PAYMENT', title: 'Payment', amount: '60000', parentEventId: 'pur-77', contract: { paymentMethod: 'CHEQUE' } }),
        [MILL_PURCHASE]
      )
    );
    assert.equal(message, 'Cheque number is required.');
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Payment',
          amount: '60000',
          parentEventId: 'pur-77',
          contract: { paymentMethod: 'CHEQUE', paymentReference: ' 004512 ' },
        }),
        [MILL_PURCHASE]
      )
    );
    assert.equal(result.contract.paymentReference, '004512');
    assert.equal(result.paymentStatus, 'PAID');
  });

  it('expense paid by UPI needs a reference; cash does not', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'SPEND', title: 'Diesel', amount: '4200', contract: { expenseCategory: 'Fuel', paymentState: 'PAID', paymentMethod: 'UPI' } }),
        []
      )
    );
    assert.equal(message, 'UPI reference is required.');
    const cash = ok(
      validateTradingWrite(
        write({ eventType: 'SPEND', title: 'Diesel', amount: '4200', contract: { expenseCategory: 'Fuel', paymentState: 'PAID', paymentMethod: 'CASH' } }),
        []
      )
    );
    assert.equal(cash.contract.paymentReference, null);
  });
});

describe('TRD-QA-05 Detailed expense', () => {
  it('keeps subcategory and purpose (trimmed)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'SPEND',
          title: 'Freight',
          amount: '9000',
          contract: { expenseCategory: 'Logistics', expenseSubcategory: ' Outbound ', purpose: ' Route 4 dispatch ', paymentState: 'PAID' },
        }),
        []
      )
    );
    assert.equal(result.contract.expenseSubcategory, 'Outbound');
    assert.equal(result.contract.purpose, 'Route 4 dispatch');
  });

  it('blank subcategory / purpose collapse to null', () => {
    const result = ok(
      validateTradingWrite(
        write({ eventType: 'SPEND', title: 'Tea', amount: '300', contract: { expenseCategory: 'Office', expenseSubcategory: '  ', purpose: '', paymentState: 'PAID' } }),
        []
      )
    );
    assert.equal(result.contract.expenseSubcategory, null);
    assert.equal(result.contract.purpose, null);
  });
});

describe('TRD-QA Stock Update', () => {
  it('Stock SET reports the prior on-hand quantity', () => {
    const result = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '36', unit: 'bag', contract: { stockAction: 'SET', stockReason: 'stocktake' } }),
        [OPENING]
      )
    );
    assert.equal(result.contract.priorQuantity, '40.0000');
    assert.equal(result.contract.declaredQuantity, '36.0000');
  });

  it('Stock SET on a new item reports prior 0', () => {
    const result = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Sona Masoori 10kg', quantity: '12', unit: 'bag', contract: { stockAction: 'SET', stockReason: 'opening' } }),
        [OPENING]
      )
    );
    assert.equal(result.contract.priorQuantity, '0.0000');
  });

  it('loss is approval-gated; expiry posts directly', () => {
    assert.ok((STOCK_REASONS as readonly string[]).includes('loss'));
    assert.ok((STOCK_REASONS as readonly string[]).includes('expiry'));
    const loss = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '2', unit: 'bag', contract: { stockAction: 'REDUCE', stockReason: 'loss' } }),
        [OPENING]
      )
    );
    assert.equal(stockReasonNeedsApproval('STOCK', loss.contract), true);
    const expiry = ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '1', unit: 'bag', contract: { stockAction: 'REDUCE', stockReason: 'expiry' } }),
        [OPENING]
      )
    );
    assert.equal(stockReasonNeedsApproval('STOCK', expiry.contract), false);
  });
});

describe('TRD-QA Return — supplier direction', () => {
  it('supplier return links to a posted purchase (5:23311)', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return to mill',
          amount: '6000',
          parentEventId: 'pur-77',
          quantity: '4',
          contract: { returnDirection: 'SUPPLIER', goodsOutcome: 'TO_STOCK', returnReason: 'Damage / defect' },
        }),
        [MILL_PURCHASE]
      )
    );
    assert.equal(result.parentEventId, 'pur-77');
  });

  it('supplier return against a sale is rejected with a source field error', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '6000',
          parentEventId: 'inv-501',
          contract: { returnDirection: 'SUPPLIER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Wrong item' },
        }),
        [RETAILER_SALE]
      )
    );
    assert.equal(message, 'Supplier returns link to a purchase.');
    assert.deepEqual(tradingFieldErrors(message), { source: message });
  });
});

describe('structured fieldErrors (33:16306)', () => {
  it('pay-later sale without a customer maps to party', () => {
    const message = failed(
      validateTradingWrite(
        write({ eventType: 'SALE', title: 'Sale', amount: '5000', contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' } }),
        []
      )
    );
    assert.deepEqual(tradingFieldErrors(message), { party: message });
  });

  it('pay-later sale without a due date maps to dueDate', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'Sale',
          amount: '5000',
          counterpartyName: 'Sharma Retail',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER' },
        }),
        []
      )
    );
    assert.equal(message, 'Due date is required when a balance remains.');
    assert.deepEqual(tradingFieldErrors(message), { dueDate: message });
  });

  it('itemized sale without lines maps to lines', () => {
    const message = failed(
      validateTradingWrite(write({ eventType: 'SALE', title: 'Sale', amount: null, contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' } }), [])
    );
    assert.deepEqual(tradingFieldErrors(message), { lines: message });
  });

  it('maps the remaining common messages and leaves unknown ones unmapped', () => {
    assert.deepEqual(tradingFieldErrors('Part paid must be more than zero and less than the total.'), {
      received: 'Part paid must be more than zero and less than the total.',
    });
    assert.deepEqual(tradingFieldErrors('Amount is required.'), { amount: 'Amount is required.' });
    assert.deepEqual(tradingFieldErrors('Choose the open record this settles.'), { source: 'Choose the open record this settles.' });
    assert.deepEqual(tradingFieldErrors('Return reason is required.'), { reason: 'Return reason is required.' });
    assert.deepEqual(tradingFieldErrors('Expense category is required.'), { category: 'Expense category is required.' });
    assert.equal(tradingFieldErrors('Choose a GST rate before saving. A missing rate is not 0%.'), null);
    assert.equal(tradingFieldErrors(''), null);
  });
});
