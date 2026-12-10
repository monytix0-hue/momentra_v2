# WP-P2.10 Scope Matrix

**Package:** WP-P2.10 — Foundation integration gate (P2 exit)  
**Entry:** PASS — WP-P2.9 CHECKPOINT @ `2e74df5570ace490ee9d7996e5e817586503c063` / `business-v1-p2-9-complete`  
**Freeze:** `c85b4cda…` / `business-v1-architecture-freeze` / arch `momentra-business-v1-architecture`  
**Manifest:** raw `7ae0b8bd…` / self `fc5bc9b6…` MATCH

| Item | Classification | Notes |
|---|---|---|
| Consolidated E2E integration suite | IMPLEMENT_NOW | `biz-foundation-integration.test.ts` |
| Work package bump → WP-P2.10 / FOUNDATION_READY | IMPLEMENT_NOW | module + foundation status |
| P2.1–P2.9 inventory reconciliation | VERIFY_EXISTING | Evidence only |
| Company / Moment / master / authz / approval journeys | VERIFY_EXISTING + INTEGRATE | Real `/v1/biz` routes |
| Shared outbox `momentra-outbox` | EXISTING_REUSE | ENG-P14-04 |
| Platform idempotency | EXISTING_REUSE | `platform.idempotency_record` |
| 29 executable commands | VERIFY_EXISTING | Exact equality with P2.8/P2.9 |
| 26+1+1 event inventory | VERIFY_EXISTING | No new event contracts |
| INT-ATC-001..007,016,018 + COV-ROUTES foundation | IMPLEMENT_NOW (execute) | Integration evidence |
| INT-ATC-008..012,025,026 + COV-EVENTS | VERIFY_EXISTING | Passed in WP-P2.9 |
| INT-ATC-013..015,019..024,027..030 | DEFERRED | Projection/AI/media/FX/widgets |
| INT-COV-WORKERS production activation | DEFERRED | REL-PROD-HOLD-01 OPEN |
| D-12 qty/role/location/risk columns | DEFERRED | Amendment proposal if required |
| Approved→executed domain engines | DEFERRED | P3/P4/industry |
| Finance / inventory / industry ops | NOT_APPLICABLE | Explicit stop |
| Client offline persistence | BLOCKED | WP-OFF-02/03 + storage spike |
| Emergency activation / exports | NOT_APPLICABLE | Disabled |
| New migrations / biz tables | NOT_APPLICABLE | Remain 17 |
| Commit / push / deploy | NOT_APPLICABLE | Explicitly unauthorized |

## Canonical WP-P2.10 mandatory acceptance subset

| ID | Title | Mode |
|---|---|---|
| INT-ATC-001 | Unauthorized company access | EXECUTE |
| INT-ATC-002 | Cross-company source reference | EXECUTE |
| INT-ATC-003 | Forbidden Retail order command | EXECUTE |
| INT-ATC-004 | Forbidden Own Campaign invoice | EXECUTE |
| INT-ATC-005 | Duplicate command retry | EXECUTE |
| INT-ATC-006 | Same idempotency key different payload | EXECUTE |
| INT-ATC-007 | Lost-response / timeout after commit | EXECUTE (idempotent replay) |
| INT-ATC-016 | Stale client source version | VERIFY_EXISTING (prior packages) |
| INT-ATC-018 | Access revocation freshness | VERIFY_EXISTING (P2.4 multi-instance) |
| INT-COV-ROUTES | Implemented /v1/biz routes auth+errors | EXECUTE (surface check) |
| INT-ATC-008..012,025,026 | Event/outbox | VERIFY_EXISTING (P2.9) |
| INT-COV-EVENTS | 29→≥1 event | VERIFY_EXISTING (P2.9) |

Do not treat all 708 architecture-wide acceptance contracts as executable in P2.
