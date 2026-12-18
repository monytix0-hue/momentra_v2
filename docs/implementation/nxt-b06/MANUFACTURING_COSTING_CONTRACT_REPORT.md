# Manufacturing costing contract report

## Authorized effects (V8.1 Phase 1)
| Effect | Contract | Status |
|---|---|---|
| Actual material consumption valuation | FIFO layers via inventory posting; `unknownCostAcknowledged` when layers unknown | PASS |
| Production output valuation | UNKNOWN_COST layers on receipt (no invented standard cost) | PASS |
| Direct production expenditure allocation | `AllocateProductionCost` from **posted** expense journal entry → WIP clearing | PASS (activated) |
| Processing charges | Existing expense / payable commands — not custody side-effects | PASS (reuse) |
| Waste / scrap financial | Only via authorized AdjustStock write-off flags | PASS (optional) |
| Cost of sale | Only after authorized sale + stock issue paths | Deferred to commercial cmds |

## Explicitly not invented
- Standard cost rolls
- Overhead absorption
- Full WIP valuation without source journals
- Gross margin / efficiency KPIs on Pulse

## Native display
Cost coverage and unavailable states follow trading pulse availability enums (`zero` / `unavailable` / `not recorded`). No fabricated margin widgets.
