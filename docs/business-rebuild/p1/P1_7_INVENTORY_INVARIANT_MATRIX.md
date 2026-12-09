# P1.7 Inventory Invariant Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Locked invariants

| ID | Title | Commands (sample) | Acceptance |
|---|---|---|---|
| INV-INV-001 | No negative available quantity without explicit correction path | AdjustStock,DispatchGoods,FastSellCheckout,ReceiveGoods | SEC-P16A-ATC-057,AT-P12-06 |
| INV-INV-002 | Unknown-cost acknowledgement required before physical commit | ReleaseAcceptedOutput,ReceiveGoods,AdjustStock | ENG-P15-ATC-001,ENG-P15-ATC-002 |

## Preserved rules

Owned vs customer-owned vs supplier custody; physical/reserved/available/held/in-transit; FIFO + unknown-cost layers; negative-stock hard block; custody ≠ ownership; amount-only ≠ quantity; transfers ≠ revenue; reservations ≠ duplicate movement; cost layers retain source lineage.
