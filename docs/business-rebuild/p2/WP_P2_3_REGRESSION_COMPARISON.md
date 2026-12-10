# WP-P2.3 Regression Comparison

## Typecheck / build

| Check | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| WP-P2.1 isolation tests | PASS |
| WP-P2.2 database foundation | PASS |
| WP-P2.1A/P2.2 DB safety | PASS (11) |
| WP-P2.3 company workspace | PASS (15) |

## Personal / Group

| Suite | Baseline | Current | Notes |
|---|---|---|---|
| Aggregate Personal+Group | 47 PASS / 3 historical FAIL | 47 PASS / 3 historical FAIL + 2 vitest MODULE_NOT_FOUND | No WP-P2.3-caused new domain regressions |

### Historical failures (unchanged signatures)

1. `personal-s1-slice`: `409 !== 201` — Life Ops uniqueness  
2. `personal-s2-slice`: `null !== 0`  
3. `personal-three-layer-join`: `REAL_DATA` vs `EMPTY_SUPPORTED`

### Pre-existing harness noise (not WP-P2.3)

- `personal-family-precision-contracts.test.ts` — missing `vitest` module  
- `personal-moment-family.test.ts` — missing `vitest` module  

## Safety

| Check | Result |
|---|---|
| V103 execution count | **0** |
| Remote DATABASE_URL used | No (`MOMENTRA_REQUIRE_TEST_DB=1`) |
| Legacy `/v1/business` quarantine | Preserved (501) |
| Architecture freeze files modified | No |
