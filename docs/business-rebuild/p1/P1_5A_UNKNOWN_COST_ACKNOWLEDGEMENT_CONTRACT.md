# P1.5A Unknown Cost Acknowledgement Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

## Eligible command families

| Command |
|---|
| ReleaseAcceptedOutput |
| AdjustStock |
| DispatchGoods |
| InitiateTransfer |
| DispatchTransfer |
| ReceiveTransfer |
| ApproveOrReleaseProductionPlan |

Not every inventory command — e.g. ReceiveGoods, ReserveStock, RecordOpeningStock remain governed by ENG-P13-01 without mandatory UNKNOWN_COST ack unless policy extended.

## Acknowledgement shape

Required object **`unknownCostAck`** with fields: `ackId`, `warningCode` (= `UNKNOWN_COST_ACK_REQUIRED`), `commandId`, `acknowledgedAt`, `actorId`, optional `reason`.

## Posting integrity

| Rule | Enforcement |
|---|---|
| COGS / profit | Suppressed when `UNKNOWN_COST` |
| Zero fabrication | Forbidden |
| Completeness | `INCOMPLETE` not numeric zero |

## Forbidden bypasses

- ignoreWarnings=true
- silent_warning_only_without_ack
- stock_ownership_FIFO_tax_FX_approval_bypass
- unbalanced_journal_posting

Warnings: `UNKNOWN_COST_ACK_REQUIRED, COST_INCOMPLETE` · Error: `ACKNOWLEDGEMENT_REQUIRED` → maps to `VALIDATION_FAILED` + `reasonCode`.
