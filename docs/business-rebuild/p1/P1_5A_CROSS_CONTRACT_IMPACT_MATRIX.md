# P1.5A Cross-Contract Impact Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

## Per decision

| Decision | Status | # impact refs |
|---|---|---|
| ENG-P14-01 | APPROVED_ACTIVE | 7 |
| ENG-P14-02 | APPROVED_ACTIVE | 9 |
| REL-STAT-01 | POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN | 4 |
| ENG-P14-03 | APPROVED — IMPLEMENTATION PENDING | 3 |
| ENG-P14-04 | APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED | 4 |
| ENG-P15-01 | CONSOLIDATED_ALIAS — LOCKED | 1 |
| ENG-P15-02 | CONSOLIDATED_ALIAS — LOCKED | 1 |
| ENG-P15-03 | EXISTING_INVARIANT_REAFFIRMED — LOCKED | 9 |

## Aggregate blast radius

| Layer | Artifacts |
|---|---|
| Commands | AdjustStock, AllocateProductionCost, ApproveOrReleaseProductionPlan, DispatchGoods, DispatchTransfer, InitiateTransfer… |
| Journal | ENG-P13-02 allocation templates, JT_COGS_FIFO |
| API / events | biz.v1.* domain events, OpenAPI /v1/biz (pending merge) |
| Metrics | FIN-COGS, FIN-GROSS-PROFIT, FIN-GROSS-MARGIN, FIN-OVERHEAD-ALLOC, MFG-BATCH-COST… |
| Projections | business.finance, biz.inventory_availability, business.pulse |

Full map: `registries/p15a/decision-contract-impact-map.json`.
