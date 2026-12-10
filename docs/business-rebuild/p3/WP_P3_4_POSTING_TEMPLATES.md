# WP-P3.4 Posting Templates

## JT_COLLECTION (CollectMoney)

| Side | Account | Notes |
|---|---|---|
| Debit | Company CASH or BANK | From `paymentAccountCode` (default CASH) |
| Credit | Company AR | Party preserved on line |

- Amount = exact authorized settlement amount
- No SALES / EQUITY / SUSPENSE / EXPENSE
- No new GST
- No inventory movement

## JT_PAYMENT (PaySomeone)

| Side | Account | Notes |
|---|---|---|
| Debit | Company AP | Party preserved on line |
| Credit | Company CASH or BANK | From `paymentAccountCode` |

Same integrity exclusions as collection.

## Blocked templates (this package)

| Template | Status |
|---|---|
| JT_ADVANCE_IN | BLOCKED — AllocateAdvance not activated |
| JT_FX_DIFFERENCE_BLOCKED | PRESERVED — cross-currency settlement rejected |

## Illustrative reconciliation (test fixtures)

Opening AR 100,000 → Collect 30,000 → AR outstanding 70,000; BANK +30,000; new sales revenue 0; opening EQUITY unchanged.

Opening AP 60,000 → Pay 20,000 → AP outstanding 40,000; CASH −20,000; new expense 0; opening EQUITY unchanged.
