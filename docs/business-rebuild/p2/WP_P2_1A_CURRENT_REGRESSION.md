# WP-P2.1A Current Implementation Regression

**Tree:** primary working tree with WP-P2.1 `modules/biz` + test-db safety  
**HEAD base:** `c85b4cda…` + uncommitted WP-P2.1 / WP-P2.1A changes  
**DB:** independently reset + remigrated disposable `momentra_wp_p21_test`

## Result

| Metric | Value |
|---|---|
| Tests | 50 |
| Pass | 47 |
| Fail | 3 |
| Skip | 0 |
| Exit | 1 |

## Comparison vs frozen baseline

| Category | Count |
|---|---|
| New failures | **0** |
| Unchanged baseline failures | **3** (same names + signatures) |
| Resolved baseline failures | **0** |
| Changed signatures | **0** |

## Failures (unchanged)

1. `full personal path: create moment → expense → activity → pulse` — 409 active Life Operations  
2. `GET /personal/life is live with REAL honest empties` — `null !== 0`  
3. `Life Ops: attention write → SQL → pulse/activity + attention GET` — `REAL_DATA` vs `EMPTY_SUPPORTED`  

No WP-P2.1-related Personal/Group corrections were required or applied.
