# WP-P2.4 Regression Comparison

## Typecheck / build / lint

| Check | Result |
|---|---|
| `npx tsc --noEmit` | PASS (0) |
| `npm run build` | PASS (0) |
| `npm run lint --if-present` | PASS (no lint script / exit 0) |

## Business suites (serial, `--test-force-exit --test-concurrency=1`)

Disposable DB: `127.0.0.1:55432` / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`.

```bash
export MOMENTRA_REQUIRE_TEST_DB=1 \
  MOMENTRA_TEST_DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test' \
  MOMENTRA_TEST_DB_INSTANCE_ID='momentra-local-disposable-wp-p21' \
  BIZ_V1_RUNTIME_ENABLED=1 ALLOW_DEV_AUTH=1 \
  DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test'
node --import tsx --test --test-force-exit --test-concurrency=1 \
  tests/biz-module-isolation.test.ts \
  tests/biz-database-foundation.test.ts \
  tests/biz-company-workspace.test.ts \
  tests/biz-authorization.test.ts \
  tests/test-database-safety.test.ts
```

| Suite | Result |
|---|---|
| Combined WP-P2.1–P2.4 + DB safety | **60 PASS / 0 FAIL / 0 SKIP** (EXIT 0) |
| WP-P2.4 `biz-authorization.test.ts` alone | **14 PASS / 0 FAIL** |
| WP-P2.3 workspace alone | **16 PASS / 0 FAIL** |
| DB safety | **11 PASS / 0 FAIL** |

Prior abbreviated WP-P2.4 report cited **58 PASS**; current combined count is **60** after additional authz security/concurrency cases (multi-instance freshness, registry exact-match, concurrent Owner demotion) and no omitted mandatory cases.

## Personal / Group — full previously verified 50-test suite

### Why the prior WP-P2.4 report showed 16 executed tests

The implement-only report ran a **narrow Personal/Group slice** (subset of files / early abort inventory), not the full comparable baseline. That reduced executed tests from **50 → 16**. Unexecuted tests were **not** classified as passing.

### Exact comparable command (12 node:test files; excludes vitest pair)

```bash
export MOMENTRA_REQUIRE_TEST_DB=1 \
  MOMENTRA_TEST_DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test' \
  MOMENTRA_TEST_DB_INSTANCE_ID='momentra-local-disposable-wp-p21' \
  ALLOW_DEV_AUTH=1 \
  DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test'
npx tsx --test \
  tests/personal-expense-photo.test.ts \
  tests/personal-experience-projection.test.ts \
  tests/personal-s1-slice.test.ts \
  tests/personal-s2-slice.test.ts \
  tests/personal-three-layer-join.test.ts \
  tests/personal-wellbeing.test.ts \
  tests/group-budget-create.test.ts \
  tests/group-expense-position-invariants.test.ts \
  tests/group-guest-members.test.ts \
  tests/group-gx2-collab.test.ts \
  tests/group-invite.test.ts \
  tests/group-s3-finance.test.ts
```

### File inventory and test counts

| File | `it`/`test` count |
|---|---|
| personal-expense-photo.test.ts | 2 |
| personal-experience-projection.test.ts | 5 |
| personal-s1-slice.test.ts | 5 |
| personal-s2-slice.test.ts | 5 |
| personal-three-layer-join.test.ts | 6 |
| personal-wellbeing.test.ts | 4 |
| group-budget-create.test.ts | 2 |
| group-expense-position-invariants.test.ts | 4 |
| group-guest-members.test.ts | 1 |
| group-gx2-collab.test.ts | 7 |
| group-invite.test.ts | 1 |
| group-s3-finance.test.ts | 8 |
| **Total** | **50** |

### Results (WP-P2.4-C re-execution)

| Metric | Value |
|---|---|
| Tests | 50 |
| Pass | **47** |
| Fail | **3** (historical only) |
| Skipped | **0** |
| New regressions | **none** |

### Historical failures (unchanged signatures)

1. `personal-s1-slice` — `409 !== 201` (Life Ops uniqueness: "You already have an active Life Operations moment.")
2. `personal-s2-slice` — `null !== 0` (GET `/personal/life` honest empties)
3. `personal-three-layer-join` — `REAL_DATA` vs `EMPTY_SUPPORTED`

### Reconciliation of the 34 omitted tests

All 34 tests absent from the abbreviated 16-test report were re-executed as part of the 50-suite above. Outcome: they are included in the **47 PASS** (or are one of the **3 historical FAIL**). None were marked PASS without execution.

### Environment limitations (separate classification; not in the 50)

| File | Classification | Signature |
|---|---|---|
| `personal-family-precision-contracts.test.ts` | Environment / missing `vitest` | `MODULE_NOT_FOUND` |
| `personal-moment-family.test.ts` | Environment / missing `vitest` | `MODULE_NOT_FOUND` |

Not repaired; not counted in the 50-suite.

## Shared infrastructure (applicable)

`platform-foundation` / `runtime-parity`: 22 PASS / 3 FAIL. Failures are disposable-DB schema gap `column "birth_year" does not exist` on `GET /v1/me` — **environment limitation**, not introduced by WP-P2.4 authz. Not treated as Personal/Group domain regressions.

## Safety

| Check | Result |
|---|---|
| V103 execution count | **0** (no new migrations; V103 not applied) |
| Remote database connections | **0** (`MOMENTRA_REQUIRE_TEST_DB=1` + disposable marker `momentra-local-disposable-wp-p21`) |
| Legacy `/v1/business` quarantine | Preserved (501) |
| Personal / Group schemas | Unchanged by WP-P2.4 |
| Architecture freeze files | Unchanged |
