# INV-G Exit Gate — SCOPED PASS (WP-P4.7 Transfers / Connected Moments)

**Tag:** `business-v1-p4-7-transfers-checkpoint`

## Delivered

- V127 `biz.stock_transfer` additive migration (PUBLIC revoked)
- `RequestStockTransfer` — same-company cross-Moment request; destination auth re-evaluated; same-endpoint blocked; `REL-STAT-01_OPEN` noted
- `ApproveStockRequest` — lifecycle approval only; **does not** authorize unrestricted mutation (`unrestrictedMutationAuthorized: false`); removed from deferred fail-closed set
- `DispatchTransfer` — `TRANSFER_OUT` + FIFO consume + `in_transit_qty`; **no revenue/COGS journal**
- `ReceiveTransfer` — per-layer `TRANSFER_IN` + destination cost layers with original unit cost / unknown status; in-transit cleared; **no artificial purchase/COGS**
- Executable commands: **58** (was 54)
- Extension events: **18** (was 14)
- Biz tables: **47** (was 46)
- Deferred approval engines remaining: **3**

## Deferred / blocked

- Jurisdiction/statutory transfer treatment (`REL-STAT-01` remains OPEN)
- `SetStockOwnershipTag` / custody ownership mutation
- Full partial-transfer concurrent race matrices → integrity gate
- Intercompany transfer (explicitly forbidden)

## Regression

Business suite: **218 PASS / 0 FAIL** (prior INV-F baseline 214 + 4 transfer cases).
Typecheck: `npx tsc --noEmit` PASS.
