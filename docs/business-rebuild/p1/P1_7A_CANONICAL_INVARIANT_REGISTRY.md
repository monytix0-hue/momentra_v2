# P1.7A Canonical Invariant Registry

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

Expanded from six P1.7 families to **58** testable invariants.

| ID | Domain | Title |
|---|---|---|
| INV-FIN-001 | fin | Balanced journals per posting template |
| INV-FIN-002 | fin | Atomic financial posting |
| INV-FIN-003 | fin | Exact monetary allocation conservation |
| INV-FIN-004 | fin | Deterministic largest-remainder allocation |
| INV-FIN-005 | fin | Obligation allocation limits |
| INV-FIN-006 | fin | Immutable tax snapshots |
| INV-FIN-007 | fin | Immutable FX snapshots |
| INV-FIN-008 | fin | Unsupported FX settlement rejection |
| INV-FIN-009 | fin | No fabricated profit |
| INV-FIN-010 | fin | Unknown-cost acknowledgement binding |
| INV-FIN-011 | fin | Incomplete valuation handling |
| INV-FIN-012 | fin | No duplicate revenue posting |
| INV-FIN-013 | fin | No artificial transfer revenue |
| INV-INV-001 | inv | No negative available stock without correction path |
| INV-INV-002 | inv | Physical stock conservation |
| INV-INV-003 | inv | Owned stock conservation |
| INV-INV-004 | inv | Custody separation |
| INV-INV-005 | inv | Explicit ownership tags |
| INV-INV-006 | inv | FIFO lineage preservation |
| INV-INV-007 | inv | Reservation integrity |
| INV-INV-008 | inv | Transfer conservation |
| INV-INV-009 | inv | QC disposition restrictions |
| INV-INV-010 | inv | Multi-output cost allocation integrity |
| INV-INV-011 | inv | No quantity inference from amount-only lines |
| INV-SEC-001 | sec | Tenant isolation |
| INV-SEC-002 | sec | Same-company authorization |
| INV-SEC-003 | sec | Restricted-Moment access enforcement |
| INV-SEC-004 | sec | Owner/Admin bypass audit |
| INV-SEC-005 | sec | Finance field redaction |
| INV-SEC-006 | sec | Independent approval separation |
| INV-SEC-007 | sec | Emergency consent enforcement |
| INV-SEC-008 | sec | Independent platform authorization |
| INV-SEC-009 | sec | Emergency read-only enforcement |
| INV-SEC-010 | sec | Emergency grant expiry |
| INV-SEC-011 | sec | Emergency export allowlist enforcement |
| INV-SEC-012 | sec | Emergency financial redaction |
| INV-SEC-013 | sec | Emergency Owner notification |
| INV-SEC-014 | sec | Independent emergency review |
| INV-SEC-015 | sec | Emergency audit retention |
| INV-TXN-001 | txn | Idempotency keys honored |

*Showing 40 of 58 — see `registries/p17a-closure/`.*
