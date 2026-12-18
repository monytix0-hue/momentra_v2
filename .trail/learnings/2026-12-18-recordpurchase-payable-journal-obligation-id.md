# RecordPurchase payable journals must use obligation_id for PaySomeone

## Decided
PENDING_RECEIPT, DIRECT_ACQUIRE, and MATCH_GRNI accrual journals set `source_document_id = obligation_id` (DEC-FIN-SETTLE-ELIG-01). Commercial lineage stays on `obligation.source_document_id` (recognition/match/movement).

## Tried and ruled out
Leaving journal source as recognitionId/matchLineId/movementId — PaySomeone failed with SETTLEMENT_INVALID_JOURNAL_EVIDENCE after B04.1 CollectMoney fix made the AR path correct but AP path still broken.

## Watch out
Supplier journey order is CreateSupplierOrder → RecordPurchase PENDING_RECEIPT → ReceiveGoods with pendingRecognitionId (proportional amount) → PaySomeone. Orders must not post AP or inventory alone.
