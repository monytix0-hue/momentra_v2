# WP-P2.6-C Business Test Inventory Reconciliation

## Question
P2.5 reported **79 PASS**. Interim P2.6 report cited **78 PASS** (+10 master). What changed?

## Answer
**No mandatory tests were omitted, renamed away, or lost.** The 78 figure excluded `test-database-safety.test.ts` (11 tests) while including the first 10 master-data tests.

| Inventory | Files | Count |
|---|---|---|
| P2.5 checkpoint suite | isolation + foundation + company + authz + moment + **safety** | **79** |
| Interim P2.6 “78” | isolation + foundation + company + authz + moment + **master(10)** (no safety) | **78** |
| P2.6-C complete comparable | P2.5 suite + master (13 after C security additions) | **92** |

### Static `it(` counts (working tree)
| File | Count |
|---|---|
| biz-module-isolation.test.ts | 11 |
| biz-database-foundation.test.ts | 8 |
| biz-company-workspace.test.ts | 16 |
| biz-authorization.test.ts | 14 |
| biz-moment-lifecycle.test.ts | 19 |
| test-database-safety.test.ts | 11 |
| **P2.5 subtotal** | **79** |
| biz-master-data.test.ts | 13 |
| **Complete** | **92** |

### Master suite growth in C
Original implement-only master acceptance: 10.  
C added: gateway allowlist rejection, concurrent SKU race, revoked-membership search denial → **13**.

### Execution (this checkpoint)
```
npx tsx --test \
  tests/biz-module-isolation.test.ts \
  tests/biz-database-foundation.test.ts \
  tests/biz-company-workspace.test.ts \
  tests/biz-authorization.test.ts \
  tests/biz-moment-lifecycle.test.ts \
  tests/biz-master-data.test.ts \
  tests/test-database-safety.test.ts
→ 92 PASS / 0 FAIL (exit 0)
```

All previously mandatory P2.1–P2.5 cases remain present with equivalent coverage.
