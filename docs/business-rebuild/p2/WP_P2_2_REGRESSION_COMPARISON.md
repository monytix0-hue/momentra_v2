# WP-P2.2 Regression Comparison

## Static / isolation

| Suite | Result |
|---|---|
| Typecheck | PASS |
| Build (`tsc`) | PASS |
| Lint | NOT_APPLICABLE (no script) |
| biz-module-isolation | 11 PASS |
| test-database-safety | 11 PASS |
| biz-database-foundation | 8 PASS |

## Personal + Group (50 tests)

| | Baseline (c85b4cda / WP-P2.1A) | Current (WP-P2.2) |
|---|---|---|
| Pass | 47 | 47 |
| Fail | 3 | 3 |
| Skip | 0 | 0 |
| New regressions | — | **0** |

### Unchanged historical failures

1. `personal-s1-slice` — 409 active Life Operations  
2. `personal-s2-slice` — `null !== 0`  
3. `personal-three-layer-join` — `REAL_DATA` vs `EMPTY_SUPPORTED`
