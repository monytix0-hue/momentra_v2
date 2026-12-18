# TRADING_REMAINING_DEFECTS

**Package:** NXT-B04.1 — stop before NXT-B05 Retail  
**Overall Trading:** **PARTIAL**

## Critical financial (closed this package)

| ID | Defect | Status |
|---|---|---|
| B04.1-FIN-01 | RecordSale journal `source_document_id` ≠ obligation_id blocked CollectMoney | **FIXED** |

## Open / blocking Retail exit

| ID | Severity | Defect | Disposition |
|---|---|---|---|
| B04.1-LIVE-C | High | Supplier order → purchase → receipt → payment E2E not executed | NOT_EXECUTED |
| B04.1-LIVE-E | High | Inventory receive/transfer/adjust/dispatch reconciliation not executed | NOT_EXECUTED |
| B04.1-LIVE-F | High | Source-linked returns not live-verified | NOT_EXECUTED |
| B04.1-LIVE-G | High | Concurrent settlement/receipt/dispatch/return race suite incomplete | PARTIAL (idempotent sale only) |
| B04.1-DEV-A059 | Medium | Android device A059 journeys / screenshots | NOT_EXECUTED |
| B04.1-DEV-IOS | Medium | iOS simulator/device acceptance | NOT_EXECUTED (no macOS) |
| B04.1-VIS | Medium | Per-screen HTML visual parity screenshots | NOT_EXECUTED |
| B04.1-PROJ-ORD | Medium | Order commitment / remaining fulfilment projections sparse | PARTIAL |
| B04.1-PROJ-TGT | Medium | Targets/budgets write + read unavailable by design until approved commands | DEFERRED / unavailable |
| B04.1-QA-PLAN | Low | Change a plan / Share update gated chrome only | DEFERRED (no invented commands) |
| B04.1-SCH | Low | Normalized sale/purchase line tables | Approval package required |
| B04.1-STORY | Low | Story export rendering | DEFERRED_B09 |

## Schema approval package (do not migrate without approval)

1. `sale_document_line` / `purchase_document_line` (lines today in event payload only)  
2. List projections for open orders / movements / GRNI  
3. Write commands for budgets/targets and team updates  
4. REL-STAT-01 purchase tax path  

## Explicit non-goals this stop

- No NXT-B05 Retail  
- No production Business enablement  
- No protected backlog drain  
- No push  
