# Retail sale-linked SALE_ISSUE contract

## Decision
Existing schema supports sale-linked physical issue **without** customer orders.

## Contract
- Command: `RecordSale`
- Flags: `physicalHandover: true`, `locationId: <uuid>`, optional `unknownCostAcknowledged`
- Requires itemized `lines` (or productId+quantity+uomId)
- Movement: `SALE_ISSUE`
- Lineage: `source_document_type=SALE_INVOICE`, `source_document_id=saleDocumentId`
- Permissions: `PERM-COMM-SALE-WRITE` + `PERM-FIN-POST` + `PERM-INV-MOVE`
- Atomic with financial posting in the same DB transaction
- COGS: FIFO via existing `consumeFifoLayers` + `JT_COGS_FIFO` when fully costed

## Explicitly rejected
- Synthetic `CreateCustomerOrder` / order lines
- `DispatchGoods` / `CompleteHandover` order-line path for Retail counter
- Amount-only Quick Sale with `physicalHandover` (`HANDOVER_REQUIRES_ITEMIZATION`)
- Completing handover without stock effect when flag is true

## Migration
None. No unauthorized schema changes.
