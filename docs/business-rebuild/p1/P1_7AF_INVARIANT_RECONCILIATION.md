# P1.7A-F Invariant Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

Prior canonical invariants: **58**. Final: **64** (additions for bounded offline authz, notify atomicity, EG export dataset gate).

| ID | Domain | Title |
|---|---|---|
| INV-OFF-AUTHZ-001 | ops | Bounded offline authorization per class TTL; shortest class wins |
| INV-OFF-AUTHZ-002 | ops | Server expiresAt authoritative; no client clock extension |
| INV-OFF-AUTHZ-003 | txn | Reauthorization before commit when offline evidence stale |
| INV-EG-NOTIFY-001 | sec | Emergency activation atomic with durable owner notify obligation persist |
| INV-EG-NOTIFY-002 | sec | Emergency termination never delayed for notify delivery |
| INV-EG-EXPORT-001 | sec | No emergency export without explicit authorized dataset allowlist entry |
