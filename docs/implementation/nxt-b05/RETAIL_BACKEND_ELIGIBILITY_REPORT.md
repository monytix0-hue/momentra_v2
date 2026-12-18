# RETAIL_BACKEND_ELIGIBILITY_REPORT

| Command / rule | Retail | Evidence |
|---|---|---|
| CreateCustomerOrder / CreateSupplierOrder | FORBIDDEN | `assertOrderEligibleMoment` → `RETAIL_ORDER_FORBIDDEN`; Journey A |
| RecordSale | Allowed | Journeys B/C |
| RecordPurchase / ReceiveGoods / AdjustStock / Transfer / DispatchGoods | Allowed (shared) | Eligibility catalog RETAIL_STORE |
| RecordExpense / CollectMoney / PaySomeone | Allowed | Journey F + B04.3 |
| ReturnGoods / CorrectOrReverse settlement | Allowed (B04.3) | Reuse; no auto-refund |
| Sale-linked SALE_ISSUE without order | **NOT AVAILABLE** | Fulfilment DispatchGoods requires `orderLineId` |
| RejectRetailOrderCreation | UI-only catalog entry | command-registry |
| Independent GST on collect/pay/expense/stock/return | Rejected | Shared rejectIndependentGstFields |

No unauthorized migrations applied.
