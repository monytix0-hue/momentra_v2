# P1.7A-F Acceptance Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

| Metric | Count |
| --- | --- |
| Historical source (p17) | 652 |
| Historical canonical | 648 |
| True duplicate aliases | 4 |
| P1.7A offline (separate) | 40 |
| P1.7A-F authz/notify (new) | 20 |
| Title collisions deduped | 0 |
| Expanded canonical unique | 708 |
| Mandatory P1.6A | 64 |
| P1.6 contracts preserved | 78 |

All acceptance contracts remain **NOT_EXECUTED** at design closure.

## New authz/notify scenarios

| ID | Title |
|---|---|
| AN-ATC-001 | Per-class operational cache offline authorization expires at 24 hours |
| AN-ATC-002 | Product and stock cache offline authorization expires at 24 hours |
| AN-ATC-003 | Transaction queuing offline authorization capped at twelve hours |
| AN-ATC-004 | Sensitive balance projections expire at four hours offline |
| AN-ATC-005 | Profit and margin surfaces require online authorization only |
| AN-ATC-006 | Shortest authorization class wins for multi-class operations |
| AN-ATC-007 | Server-issued offline authorization evidence required before commit |
| AN-ATC-008 | Client clock skew cannot extend offline authorization TTL |
| AN-ATC-009 | Reauthorization required before sync when evidence expired |
| AN-ATC-010 | ONLINE_REQUIRED command eligibility never widened by TTL policy |
| AN-ATC-011 | Emergency activation blocked when owner notify obligation persist fails |
| AN-ATC-012 | Emergency activation allowed when notify obligation atomically persisted with grant |
| AN-ATC-013 | External owner notification delivery not required before ACTIVE grant |
| AN-ATC-014 | Notification delivery retry dedupe without delaying termination |
| AN-ATC-015 | Termination creates durable notify obligation independent of delivery |
| AN-ATC-016 | Emergency access fail-closed when notification obligation state corrupt |
| AN-ATC-017 | Queue tamper detection invalidates offline authorization evidence |
| AN-ATC-018 | Revoked membership invalidates cache before per-class TTL elapses |
| AN-ATC-019 | Finance balance read class constrains preview tighter than queue class where both apply |
| AN-ATC-020 | Local storage engineering spike does not block architecture freeze |
