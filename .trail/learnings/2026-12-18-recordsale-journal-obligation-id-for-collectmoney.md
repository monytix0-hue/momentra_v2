# RecordSale journal must use obligation_id for CollectMoney eligibility

## Decided
RecordSale accrual journals set `source_document_id = obligation_id` (DEC-FIN-SETTLE-ELIG-01). Sale document remains on `obligation.source_document_id` and the SaleRecorded aggregate. Independent GST fields on RecordExpense/CollectMoney/PaySomeone/ReceiveGoods/DispatchGoods/ReturnGoods/AdjustStock are rejected at the gateway before `pick()` so `.strict()` cannot silently drop them.

## Tried and ruled out
Relying on Zod `.strict()` alone after `pick()` — unknown keys like `gstRate` were stripped and the expense posted as 200.

## Watch out
NOT_RECORDED sales post to SUSPENSE; trading-pulse sales availability becomes `insufficient_data` until TAX_INCLUDED/TAX_EXTRA with taxAmount. Do not process protected outbox `498|0|40489f…` on native-rebuild-nr01r.
