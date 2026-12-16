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
  tradingDeliveryRemaining,
  tradingLineDeliveryRemaining,
  tradingLineSaleRemaining,
  tradingFieldErrors,
  tradingStockPositions,
  validateTradingWrite,
  type TradingEvent,
  type TradingWrite,
} from '../src/modules/business/operating-trading-contract';
import { OPERATING_FAMILIES } from '../src/modules/business/operating-catalog';
import {
  planInventoryMovements,
  saleIssuesInventoryOnPost,
} from '../src/modules/business/inventory-bridge';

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

describe('TRD-QA-05 expense payee', () => {
  it('paid expense does not require payee', () => {
    ok(
      validateTradingWrite(
        write({
          eventType: 'SPEND',
          title: 'Tea',
          amount: '300',
          counterpartyName: '  ',
          contract: { expenseCategory: 'Office', paymentState: 'PAID', paymentMethod: 'CASH' },
        }),
        [],
      ),
    );
  });

  it('pay later expense requires payee', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'SPEND',
          title: 'Freight',
          amount: '900',
          contract: { expenseCategory: 'Logistics', paymentState: 'PAY_LATER' },
        }),
        [],
      ),
    );
    assert.equal(message, 'Payee is required when the expense is not fully paid.');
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

  it('Stock SET allows zero; Add and Reduce reject zero', () => {
    ok(
      validateTradingWrite(
        write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '0', unit: 'bag', contract: { stockAction: 'SET', stockReason: 'stocktake' } }),
        [OPENING]
      )
    );
    assert.equal(
      failed(
        validateTradingWrite(
          write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '0', unit: 'bag', contract: { stockAction: 'ADD', stockReason: 'opening' } }),
          [OPENING]
        )
      ),
      'Quantity is required.'
    );
    assert.equal(
      failed(
        validateTradingWrite(
          write({ eventType: 'STOCK', title: 'Basmati 25kg', quantity: '0', unit: 'bag', contract: { stockAction: 'REDUCE', stockReason: 'damage' } }),
          [OPENING]
        )
      ),
      'Quantity is required.'
    );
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

describe('TRD-QA Return — direction-safe sources and return credit ceiling', () => {
  const PAID_SALE = row('inv-paid', 'SALE', {
    title: 'INV-PAID',
    amount: '50000.00',
    paymentStatus: 'PAID',
    counterpartyName: 'Sharma Retail',
    contract: { entryMode: 'QUICK', paymentState: 'RECEIVED', receivedAmount: '50000.00' },
  });
  const UNBILLED_ORDER = row('ord-9', 'ORDER', {
    title: 'ORD-9',
    amount: '12000.00',
    paymentStatus: 'NONE',
    counterpartyName: 'Sharma Retail',
    contract: { orderSide: 'SALES', entryMode: 'QUICK' },
  });

  it('customer return rejects purchase parent and unbilled order parent', () => {
    const againstPurchase = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '1000',
          parentEventId: 'pur-77',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Wrong item' },
        }),
        [MILL_PURCHASE]
      )
    );
    assert.equal(againstPurchase, 'Customer returns link to a sale.');
    const againstOrder = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '1000',
          parentEventId: 'ord-9',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Wrong item' },
        }),
        [UNBILLED_ORDER]
      )
    );
    assert.equal(againstOrder, 'Customer returns link to a sale.');
    assert.deepEqual(tradingFieldErrors(againstOrder), { source: againstOrder });
  });

  it('supplier return rejects sale parent', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Return',
          amount: '1000',
          parentEventId: 'inv-501',
          contract: { returnDirection: 'SUPPLIER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Wrong item' },
        }),
        [RETAILER_SALE]
      )
    );
    assert.equal(message, 'Supplier returns link to a purchase.');
  });

  it('fully paid sale remains returnable up to source amount', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Credit after full pay',
          amount: '5000',
          parentEventId: 'inv-paid',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Price adjustment' },
        }),
        [PAID_SALE]
      )
    );
    assert.equal(result.parentEventId, 'inv-paid');
    assert.equal(result.amount, '5000.0000');
  });

  it('prior returns reduce remaining return credit on the same parent', () => {
    const prior = row('ret-1', 'RETURN', {
      title: 'Prior credit',
      amount: '6000.00',
      parentEventId: 'inv-501',
      contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Damage' },
    });
    ok(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Second credit',
          amount: '74000',
          parentEventId: 'inv-501',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'More damage' },
        }),
        [RETAILER_SALE, prior]
      )
    );
    const over = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Too much',
          amount: '74001',
          parentEventId: 'inv-501',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Too much' },
        }),
        [RETAILER_SALE, prior]
      )
    );
    assert.equal(over, 'Return cannot exceed the remaining returnable amount.');
    assert.deepEqual(tradingFieldErrors(over), { amount: over });
    const exhausted = failed(
      validateTradingWrite(
        write({
          eventType: 'RETURN',
          title: 'Exhausted',
          amount: '1',
          parentEventId: 'inv-501',
          contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'Nope' },
        }),
        [
          RETAILER_SALE,
          row('ret-a', 'RETURN', {
            amount: '50000',
            parentEventId: 'inv-501',
            contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'A' },
          }),
          row('ret-b', 'RETURN', {
            amount: '30000',
            parentEventId: 'inv-501',
            contract: { returnDirection: 'CUSTOMER', goodsOutcome: 'NOT_RETURNED', returnReason: 'B' },
          }),
        ]
      )
    );
    assert.equal(exhausted, 'Nothing remains returnable on that source.');
    assert.deepEqual(tradingFieldErrors(exhausted), { source: exhausted });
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

describe('TRD-QA-02 Record Purchase', () => {
  const gstMaharashtra = {
    enabled: true,
    businessState: 'Maharashtra',
    businessStateCode: '27',
    saleIncludesGst: false,
    purchaseIncludesGst: false,
    registration: 'REGULAR',
  } as TradingWrite['gst'];

  it('part paid posts linked payment and leaves payable balance', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Mill invoice',
          amount: '1000',
          counterpartyName: 'Northstar Mills',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PART_PAID', receivedAmount: '300', receiptState: 'AWAITING' },
        }),
        []
      )
    );
    assert.equal(result.amount, '1000.0000');
    assert.equal(result.contract.paymentState, 'PART_PAID');
    assert.equal(result.contract.receivedAmount, '300.0000');
    assert.deepEqual(result.settleChild, { type: 'PAYMENT', amount: '300.0000' });
    assert.equal(result.paymentStatus, 'PENDING');
  });

  it('itemized partial receipt keeps 4 on hand from 10 ordered', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Rice',
          counterpartyName: 'Northstar Mills',
          dueAt: '2026-11-15',
          lines: [{ itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' }],
          contract: {
            entryMode: 'ITEMIZED',
            paymentState: 'PAY_LATER',
            receiptState: 'PART_RECEIVED',
            quantityReceived: '4',
            promisedAt: '2026-11-20',
          },
        }),
        []
      )
    );
    assert.equal(result.quantity, '4');
    assert.equal(result.contract.receiptState, 'PART_RECEIVED');
  });

  it('rejects partial quantity zero, equal to order, and above order', () => {
    const base = {
      eventType: 'PURCHASE' as const,
      title: 'Rice',
      counterpartyName: 'Mill',
      dueAt: '2026-11-15',
      lines: [{ itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' }],
      contract: {
        entryMode: 'ITEMIZED' as const,
        paymentState: 'PAY_LATER' as const,
        receiptState: 'PART_RECEIVED' as const,
        promisedAt: '2026-11-20',
      },
    };
    assert.equal(
      failed(validateTradingWrite(write({ ...base, contract: { ...base.contract, quantityReceived: '0' } }), [])),
      'Quantity received is required.'
    );
    assert.equal(
      failed(validateTradingWrite(write({ ...base, contract: { ...base.contract, quantityReceived: '10' } }), [])),
      'Quantity received must be less than the quantity ordered.'
    );
    assert.equal(
      failed(validateTradingWrite(write({ ...base, contract: { ...base.contract, quantityReceived: '11' } }), [])),
      'Quantity received must be less than the quantity ordered.'
    );
  });

  it('requires receipt due when itemized goods are pending', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Later goods',
          counterpartyName: 'Mill',
          dueAt: '2026-11-15',
          lines: [{ itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' }],
          contract: { entryMode: 'ITEMIZED', paymentState: 'PAY_LATER', receiptState: 'AWAITING' },
        }),
        []
      )
    );
    assert.equal(message, 'Receipt due date is required when goods are pending.');
    assert.deepEqual(tradingFieldErrors(message), { dueDate: message });
  });

  it('quick cost forces awaiting receipt and zero stock quantity', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Freight lump',
          amount: '5000',
          counterpartyName: 'Carrier',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PAY_LATER', receiptState: 'RECEIVED' },
        }),
        []
      )
    );
    assert.equal(result.contract.receiptState, 'AWAITING');
    assert.equal(result.quantity, '0.0000');
  });

  it('purchase GST exclusive 1000 @ 18% INTRA splits CGST and SGST', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'GST buy',
          amount: '1000',
          counterpartyName: 'Supplier MH',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PAID', receiptState: 'AWAITING', taxMode: 'EXCLUSIVE', gstRate: '18', taxJurisdiction: 'INTRA' },
          gst: gstMaharashtra,
          masterRefs: new Map([
            [
              's-1',
              {
                kind: 'SUPPLIER',
                name: 'Supplier MH',
                deliveryState: 'Maharashtra',
                billingState: 'Maharashtra',
              },
            ],
          ]),
          master: { masterId: 's-1' },
        } as TradingWrite),
        []
      )
    );
    assert.equal(result.contract.taxJurisdiction, 'INTRA');
    assert.equal(result.contract.gst?.cgstAmount, '90.0000');
    assert.equal(result.contract.gst?.sgstAmount, '90.0000');
    assert.equal(result.contract.gst?.igstAmount, '0.0000');
    assert.equal(result.amount, '1180.0000');
  });

  it('purchase GST exclusive 1000 @ 18% INTER charges IGST', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'IGST buy',
          amount: '1000',
          counterpartyName: 'Supplier KA',
          dueAt: '2026-11-15',
          contract: { entryMode: 'QUICK', paymentState: 'PAID', receiptState: 'AWAITING', taxMode: 'EXCLUSIVE', gstRate: '18', taxJurisdiction: 'INTER' },
          gst: gstMaharashtra,
          masterRefs: new Map([
            [
              's-2',
              {
                kind: 'SUPPLIER',
                name: 'Supplier KA',
                deliveryState: 'Karnataka',
                billingState: 'Karnataka',
              },
            ],
          ]),
          master: { masterId: 's-2' },
        } as TradingWrite),
        []
      )
    );
    assert.equal(result.contract.taxJurisdiction, 'INTER');
    assert.equal(result.contract.gst?.igstAmount, '180.0000');
    assert.equal(result.contract.gst?.cgstAmount, '0.0000');
  });

  it('rejects PART_RECEIVED when several product lines lack per-line received qty', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Mixed units',
          counterpartyName: 'Mill',
          dueAt: '2026-11-15',
          lines: [
            { itemName: 'Basmati', quantity: '6', unit: 'bag', unitPrice: '100' },
            { itemName: 'Oil', quantity: '4', unit: 'tin', unitPrice: '50' },
          ],
          contract: {
            entryMode: 'ITEMIZED',
            paymentState: 'PAY_LATER',
            receiptState: 'PART_RECEIVED',
            quantityReceived: '4',
            promisedAt: '2026-11-22',
          },
        }),
        []
      )
    );
    assert.match(message, /Partial receipt applies to one line at a time/);
    assert.deepEqual(tradingFieldErrors(message), { quantity: message });
  });

  it('single-line PART_RECEIVED still posts', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'PURCHASE',
          title: 'Basmati only',
          counterpartyName: 'Mill',
          dueAt: '2026-11-15',
          lines: [{ itemName: 'Basmati', quantity: '6', unit: 'bag', unitPrice: '100' }],
          contract: {
            entryMode: 'ITEMIZED',
            paymentState: 'PAY_LATER',
            receiptState: 'PART_RECEIVED',
            quantityReceived: '4',
            promisedAt: '2026-11-22',
          },
        }),
        []
      )
    );
    assert.equal(result.quantity, '4');
  });
});

describe('TRD-QA Order — commitment estimate', () => {
  it('rejects a sale line qty above remaining order line qty', () => {
    const order = row('ord-1', 'ORDER', {
      lines: [
        { itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' },
        { itemName: 'Oil', quantity: '5', unit: 'tin', unitPrice: '50' },
      ],
      contract: { orderStatus: 'PLACED', orderSide: 'SALES', estimatedAmount: '1250.0000' },
      quantity: '15',
    });
    const priorSale = row('sale-partial', 'SALE', {
      parentEventId: 'ord-1',
      lines: [{ itemName: 'Basmati', quantity: '4', unit: 'bag', unitPrice: '100' }],
      amount: '400',
      contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
    });
    assert.equal(tradingLineSaleRemaining(order, [order, priorSale], 'Basmati'), 6);
  });

  it('blocks billing more than the order line still open', () => {
    const order = row('ord-2', 'ORDER', {
      lines: [{ itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' }],
      contract: { orderStatus: 'PLACED', orderSide: 'SALES', estimatedAmount: '1000.0000' },
      quantity: '10',
    });
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'SALE',
          title: 'INV',
          channelName: 'Wholesale',
          channelTracking: true,
          parentEventId: 'ord-2',
          lines: [{ itemName: 'Basmati', quantity: '11', unit: 'bag', unitPrice: '50' }],
          contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
        }),
        [order]
      )
    );
    assert.match(message, /order still open for that item/i);
  });

  it('estimated amount prefers line totals over a typed header amount', () => {
    const result = ok(
      validateTradingWrite(
        write({
          eventType: 'ORDER',
          title: 'Buyer order',
          amount: '99999',
          counterpartyName: 'Buyer A',
          lines: [
            { itemName: 'Basmati', quantity: '2', unit: 'bag', unitPrice: '100' },
            { itemName: 'Oil', quantity: '1', unit: 'tin', unitPrice: '50' },
          ],
          contract: { orderStatus: 'PLACED', orderSide: 'SALES' },
        }),
        []
      )
    );
    assert.equal(result.contract.estimatedAmount, '250.0000');
  });
});

describe('TRD-QA Delivery — direction, remaining qty, stock double-count', () => {
  const ITEM_SALE = row('sale-40', 'SALE', {
    title: 'INV-40',
    quantity: '40.0000',
    unit: 'bag',
    lines: [{ itemName: 'Basmati', quantity: '40', unit: 'bag', unitPrice: '100' }],
    contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
  });
  const AWAITING_PURCHASE = row('pur-await', 'PURCHASE', {
    title: 'PO-await',
    quantity: '30.0000',
    unit: 'bag',
    lines: [{ itemName: 'Basmati', quantity: '30', unit: 'bag', unitPrice: '100' }],
    contract: { entryMode: 'ITEMIZED', receiptState: 'AWAITING', paymentState: 'PAY_LATER' },
    counterpartyName: 'Mill',
  });
  const PART_PURCHASE = row('pur-part', 'PURCHASE', {
    title: 'PO-part',
    quantity: '20.0000',
    unit: 'bag',
    lines: [{ itemName: 'Basmati', quantity: '20', unit: 'bag', unitPrice: '100' }],
    contract: { entryMode: 'ITEMIZED', receiptState: 'PART_RECEIVED', quantityReceived: '8', paymentState: 'PAY_LATER' },
    counterpartyName: 'Mill',
  });
  const DELIVERED_10 = row('del-10', 'DELIVERY', {
    title: 'Basmati',
    quantity: '10.0000',
    parentEventId: 'sale-40',
    contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
  });

  it('outgoing rejects purchase parent; incoming rejects sale parent', () => {
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Basmati',
            quantity: '5',
            parentEventId: 'pur-await',
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
          }),
          [AWAITING_PURCHASE]
        )
      ),
      'Outgoing delivery must link to a posted sale.'
    );
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Basmati',
            quantity: '5',
            parentEventId: 'sale-40',
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'PURCHASE' },
          }),
          [ITEM_SALE]
        )
      ),
      'Incoming delivery must link to a posted purchase.'
    );
  });

  it('enforces remaining undelivered on sale and unreceived on purchase', () => {
    assert.equal(tradingDeliveryRemaining(ITEM_SALE, [ITEM_SALE, DELIVERED_10]), 30);
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Basmati',
            quantity: '35',
            parentEventId: 'sale-40',
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
          }),
          [ITEM_SALE, DELIVERED_10]
        )
      ),
      'That delivery exceeds what is still undelivered.'
    );
    assert.equal(tradingDeliveryRemaining(AWAITING_PURCHASE, []), 30);
    ok(
      validateTradingWrite(
        write({
          eventType: 'DELIVERY',
          title: 'Basmati',
          quantity: '12',
          parentEventId: 'pur-await',
          contract: { shipmentStatus: 'DELIVERED', orderSide: 'PURCHASE' },
        }),
        [AWAITING_PURCHASE]
      )
    );
  });

  const MULTI_SALE = row('sale-multi', 'SALE', {
    title: 'INV-multi',
    quantity: '50.0000',
    unit: 'bag',
    lines: [
      { itemName: 'Basmati', quantity: '30', unit: 'bag', unitPrice: '100' },
      { itemName: 'Oil', quantity: '20', unit: 'tin', unitPrice: '50' },
    ],
    contract: { entryMode: 'ITEMIZED', paymentState: 'RECEIVED' },
  });
  const DELIVERED_BASMATI_10 = row('del-b', 'DELIVERY', {
    title: 'Basmati',
    quantity: '10.0000',
    parentEventId: 'sale-multi',
    lines: [{ itemName: 'Basmati', quantity: '10', unit: 'bag', unitPrice: '100' }],
    contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
  });

  it('per-line delivery remaining rejects excess on one SKU while another stays open', () => {
    assert.equal(tradingLineDeliveryRemaining(MULTI_SALE, [MULTI_SALE, DELIVERED_BASMATI_10], 'Basmati'), 20);
    assert.equal(tradingLineDeliveryRemaining(MULTI_SALE, [MULTI_SALE, DELIVERED_BASMATI_10], 'Oil'), 20);
    ok(
      validateTradingWrite(
        write({
          eventType: 'DELIVERY',
          title: 'Oil partial',
          quantity: '5',
          parentEventId: 'sale-multi',
          lines: [{ itemName: 'Oil', quantity: '5', unit: 'tin' }],
          contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
        }),
        [MULTI_SALE, DELIVERED_BASMATI_10]
      )
    );
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Basmati excess',
            quantity: '25',
            parentEventId: 'sale-multi',
            lines: [{ itemName: 'Basmati', quantity: '25', unit: 'bag' }],
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
          }),
          [MULTI_SALE, DELIVERED_BASMATI_10]
        )
      ),
      'That delivery exceeds what is still undelivered.'
    );
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Mismatch',
            quantity: '12',
            parentEventId: 'sale-multi',
            lines: [
              { itemName: 'Basmati', quantity: '5', unit: 'bag' },
              { itemName: 'Oil', quantity: '5', unit: 'tin' },
            ],
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' },
          }),
          [MULTI_SALE, DELIVERED_BASMATI_10]
        )
      ),
      'Delivery quantity must match the sum of line quantities.'
    );
  });

  it('incoming delivery on PART_RECEIVED purchase adds only the unreceived delta to stock', () => {
    const events = [
      PART_PURCHASE,
      row('del-in', 'DELIVERY', {
        title: 'Basmati',
        quantity: '5',
        parentEventId: 'pur-part',
        contract: { shipmentStatus: 'DELIVERED', orderSide: 'PURCHASE' },
      }),
    ];
    const onHand = tradingStockPositions(events).find((p) => p.item.toLowerCase().includes('basmati'))?.onHand ?? 0;
    assert.ok(onHand >= 12.9999 && onHand <= 13.0001, `expected ~13 on hand from 8 received + 5 delivery, got ${onHand}`);
    assert.equal(
      failed(
        validateTradingWrite(
          write({
            eventType: 'DELIVERY',
            title: 'Basmati',
            quantity: '15',
            parentEventId: 'pur-part',
            contract: { shipmentStatus: 'DELIVERED', orderSide: 'PURCHASE' },
          }),
          [PART_PURCHASE]
        )
      ),
      'That delivery exceeds what is still unreceived.'
    );
  });
});

describe('TRD-QA settlement — source-first collection / payment', () => {
  const PRIOR_COLLECT = row('col-20k', 'COLLECTION', {
    title: 'Partial collect',
    amount: '20000.00',
    parentEventId: 'inv-501',
    paymentStatus: 'COLLECTED',
  });
  const OPEN_EXPENSE = row('exp-fuel', 'SPEND', {
    title: 'Diesel',
    amount: '4200.00',
    paymentStatus: 'PENDING',
    counterpartyName: 'Highway Fuels',
    contract: { expenseCategory: 'Fuel', paymentState: 'PAY_LATER' },
  });
  const BARE_ORDER = row('ord-pur', 'ORDER', {
    title: 'PO-12',
    amount: '15000.00',
    paymentStatus: 'NONE',
    counterpartyName: 'Northstar Mills',
    contract: { orderSide: 'PURCHASE', entryMode: 'QUICK' },
  });

  it('collection settles SALE receivables only', () => {
    const againstPurchase = failed(
      validateTradingWrite(
        write({
          eventType: 'COLLECTION',
          title: 'Collect',
          amount: '1000',
          parentEventId: 'pur-77',
          contract: { paymentMethod: 'CASH' },
        }),
        [MILL_PURCHASE, RETAILER_SALE],
      ),
    );
    assert.equal(againstPurchase, 'That record cannot be settled here.');
    const okCollect = ok(
      validateTradingWrite(
        write({
          eventType: 'COLLECTION',
          title: 'Collect',
          amount: '60000',
          parentEventId: 'inv-501',
          contract: { paymentMethod: 'CASH' },
        }),
        [RETAILER_SALE],
      ),
    );
    assert.equal(okCollect.parentEventId, 'inv-501');
  });

  it('payment settles posted PURCHASE and SPEND payables', () => {
    ok(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Pay mill',
          amount: '60000',
          parentEventId: 'pur-77',
          contract: { paymentMethod: 'CASH' },
        }),
        [MILL_PURCHASE],
      ),
    );
    const payExpense = ok(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Pay fuel',
          amount: '4200',
          parentEventId: 'exp-fuel',
          contract: { paymentMethod: 'CASH' },
        }),
        [OPEN_EXPENSE],
      ),
    );
    assert.equal(payExpense.parentEventId, 'exp-fuel');
    const againstSale = failed(
      validateTradingWrite(
        write({
          eventType: 'PAYMENT',
          title: 'Pay',
          amount: '1000',
          parentEventId: 'inv-501',
          contract: { paymentMethod: 'CASH' },
        }),
        [RETAILER_SALE],
      ),
    );
    assert.equal(againstSale, 'That record cannot be settled here.');
  });

  it('rejects bare ORDER parents for settlement', () => {
    for (const eventType of ['COLLECTION', 'PAYMENT'] as const) {
      const message = failed(
        validateTradingWrite(
          write({
            eventType,
            title: eventType,
            amount: '1000',
            parentEventId: 'ord-pur',
            contract: { paymentMethod: 'CASH' },
          }),
          [BARE_ORDER],
        ),
      );
      assert.equal(message, 'That record cannot be settled here.');
    }
  });

  it('rejects over-allocation against latest remaining balance', () => {
    const message = failed(
      validateTradingWrite(
        write({
          eventType: 'COLLECTION',
          title: 'Too much',
          amount: '60001',
          parentEventId: 'inv-501',
          contract: { paymentMethod: 'CASH' },
        }),
        [RETAILER_SALE, PRIOR_COLLECT],
      ),
    );
    assert.equal(message, 'That is more than the amount still open.');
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

describe('inventory bridge — sale ≠ dispatch (trading)', () => {
  it('wholesale and distribution subtypes never issue stock on SALE', () => {
    assert.equal(saleIssuesInventoryOnPost('TRADING_WHOLESALE'), false);
    assert.equal(saleIssuesInventoryOnPost('DISTRIBUTION_DEALERSHIP'), false);
    const saleMoves = planInventoryMovements({
      eventId: 's1',
      eventType: 'SALE',
      quantity: '12',
      momentSubtype: 'TRADING_WHOLESALE',
      payload: { contract: { entryMode: 'ITEMIZED' } },
    });
    assert.equal(saleMoves.length, 0);
  });

  it('DELIVERED shipment against a sale plans ISSUE; in-transit does not', () => {
    const parent = { eventType: 'SALE', quantity: '12.0000' };
    const inTransit = planInventoryMovements({
      eventId: 'sh1',
      eventType: 'SHIPMENT',
      quantity: '12',
      momentSubtype: 'TRADING_WHOLESALE',
      payload: { contract: { shipmentStatus: 'IN_TRANSIT', orderSide: 'SALES' } },
      parent,
    });
    assert.equal(inTransit.length, 0);
    const delivered = planInventoryMovements({
      eventId: 'sh2',
      eventType: 'SHIPMENT',
      quantity: '12',
      momentSubtype: 'DISTRIBUTION_DEALERSHIP',
      payload: { contract: { shipmentStatus: 'DELIVERED', orderSide: 'SALES' } },
      parent,
    });
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0]?.kind, 'ISSUE');
  });

  it('retail store still issues on posted SALE when qty is present', () => {
    assert.equal(saleIssuesInventoryOnPost('RETAIL_STORE'), true);
    const moves = planInventoryMovements({
      eventId: 'rs',
      eventType: 'SALE',
      quantity: '3',
      momentSubtype: 'RETAIL_STORE',
      payload: { contract: { entryMode: 'ITEMIZED' } },
    });
    assert.deepEqual(moves.map((m) => m.kind), ['ISSUE']);
  });
});
