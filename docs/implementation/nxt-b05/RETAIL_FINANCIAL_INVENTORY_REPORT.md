# RETAIL_FINANCIAL_INVENTORY_REPORT

## Foundation

Reuses B04.3 verified RecordSale / RecordPurchase / settlements / ReturnGoods / refund reverse / concurrency. No independent Retail ledger.

## Retail-specific findings

| Topic | Result |
|---|---|
| Quick Sale inventory | No `SALE_ISSUE`; on-hand unchanged (Journey C) |
| Fast Sell / itemized financial post | PASS; idempotent replay one document (Journey B) |
| Handover physical issue | **GATED** — DispatchGoods requires order lines; Retail forbids new orders |
| Expense selected account | `companyAccountId` honored (Journey F) |
| Obsolete orders | `RETAIL_ORDER_FORBIDDEN` (Journey A) |
| Cross-company | Rejected (Journey K) |

## Reconciliation

See `RETAIL_RECONCILIATION.csv` — fixture partial; full opening-stock→return chain not completed this package (blocker B05-H1 / B05-P1).
