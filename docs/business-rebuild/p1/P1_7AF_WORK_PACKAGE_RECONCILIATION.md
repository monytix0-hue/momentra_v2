# P1.7A-F Work Package Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

Packages: 63 → **64** (adds `WP-OFF-STORAGE-SPIKE`). Edges: 93 → **95**. Cycles: **0**.

- `WP-OFF-STORAGE-SPIKE` depends on nothing heavy; `WP-OFF-02` / `WP-OFF-03` depend on spike.
- P2 foundation packages do **not** depend on library selection.
- `WP-EG-07` gated by notify decision; `activationEnabled=false`.

```mermaid
flowchart TD
  SPIKE[WP-OFF-STORAGE-SPIKE]
  OFF2[WP-OFF-02 Local storage]
  OFF3[WP-OFF-03 Queue persistence]
  SPIKE --> OFF2
  SPIKE --> OFF3
```
