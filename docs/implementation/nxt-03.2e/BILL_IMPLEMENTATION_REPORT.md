# BILL_IMPLEMENTATION_REPORT

**Package:** NXT-03.2E  
**HEAD:** `93ad8b0e`  
**Schema:** V130 `personal.bill`. No recurrence or reminder columns. No new migration.

## Mounted implementation inspected first

Existing routes:

- `GET/POST /v1/personal/bills`
- `GET/PATCH /v1/personal/bills/:billId`
- `POST /v1/personal/bills/:billId/mark-paid`

Create already allowed omitted `financialAccountId`. Mark-paid already required a selected or stored account and called `createPersonalLifeExpense` with origin `BILL_PAYMENT`. Already-PAID returned the existing row.

## What this package completed

`mapBill` now returns derived `overdue`, `upcoming` and `paymentHistory` from `due_at`, unpaid status, `payment_expense_id` and `last_paid_at`. No recurrence or reminder fields were invented.

## Isolated results

| Case | Result |
|---|---|
| Create upcoming bill due tomorrow | `upcoming: true`, `overdue: false` |
| Create overdue bill due yesterday | `overdue: true` |
| PATCH title | 200 |
| Mark-paid without account | 400 `Select a financial account before marking this bill paid.` |
| Mark-paid with selected account | 201, status PAID, one payment history row |
| Second mark-paid | Same `paymentExpenseId`; expense count 1 |
| Cancel unpaid overdue bill | status CANCELLED |
| Cross-user GET | 404 |

Dump payment:

```text
paymentExpenseId  5397285f-dd69-4de3-8c9b-d6bd1021923a
financialAccountId 5b4c5211-720f-4d03-b055-73961582b694
origin            BILL_PAYMENT
paymentCount      1
```

Activity wrote one `EXPENSE_RECORDED` for that payment. Pulse spend maps included the bill amount. Isolated tests did not send notifications.

Evidence: `evidence/api/live-planning-responses.json`.

## Unsupported / deferred

| Item | Classification |
|---|---|
| Bill recurrence | MISSING_SCHEMA |
| Reminder configuration | MISSING_SCHEMA |
| Coming Up as a bill list | DEFERRED_BY_APPROVED_CONTRACT |

## Native

Android Bills tile opens master4. Device capture `60_bills.png` showed `No upcoming bills`. Quick Add Pay bill sheet captured in `76_pay_bill.png` with account picker and `Save Pay bill`. Device Save was not posted. Production HTTPS returned planning 404 on Pulse load.
