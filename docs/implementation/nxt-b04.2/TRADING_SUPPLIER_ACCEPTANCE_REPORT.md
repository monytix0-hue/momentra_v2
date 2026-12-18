# TRADING_SUPPLIER_ACCEPTANCE_REPORT

**Test:** `tests/biz-nxt-b04-2-supplier-lifecycle.test.ts`  
**Runtime:** disposable `55432` / Redis `56380`  
**Status:** **PASS**

## Journey

| Step | Command | Expected | Actual |
|---|---|---|---|
| Supplier order | CreateSupplierOrder 10 pcs | No AP, no inventory movement | PASS |
| Purchase | RecordPurchase PENDING_RECEIPT 1000 | AP −1000, IBR +1000, postsInventory false | PASS |
| Journal link | — | journal.source_document_id = obligation_id | PASS (fixed) |
| Partial receipt | ReceiveGoods 4 @ 400 + pendingRecognitionId | INV 400, IBR 600, AP unchanged | PASS |
| Over-receipt | ReceiveGoods 7 | 400 OVER_RECEIPT | PASS |
| Remaining receipt | ReceiveGoods 6 @ 600 | INV 1000, IBR 0 | PASS |
| Partial pay | PaySomeone 400 | AP −600, PARTIAL | PASS |
| GST on pay | gstRate | 400 INDEPENDENT_GST_NOT_ALLOWED | PASS |
| Final pay | PaySomeone 600 | AP 0, settled | PASS |

## Defect closed

RecordPurchase payable journals previously used recognition/match/movement ids as `source_document_id`, blocking PaySomeone (`SETTLEMENT_INVALID_JOURNAL_EVIDENCE`). Aligned with DEC-FIN-SETTLE-ELIG-01: journal → obligation_id; obligation.source_document_id retains commercial lineage.
