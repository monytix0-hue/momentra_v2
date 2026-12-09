# WP-P2.1A Frozen Baseline Regression

**Baseline commit:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` (`business-v1-architecture-freeze`)  
**Method:** detached git worktree + local disposable Postgres 16.16  
**Init:** migrate `--install-only` (102 ledger rows; V103=0; V030 skipped)

## Suite

Same 12-file Personal+Group set as P0_B_REGRESSION_REPORT.md.

## Result

| Metric | Value |
|---|---|
| Tests | 50 |
| Pass | 47 |
| Fail | 3 |
| Skip | 0 |
| Exit | 1 |

## Failures (reproduced)

| Test | Signature | Classification |
|---|---|---|
| `personal-s1-slice` / full personal path | `409 !== 201` — active Life Operations | **Reproduced** |
| `personal-s2-slice` / GET /personal/life | `null !== 0` life score | **Reproduced** |
| `personal-three-layer-join` / Life Ops attention | `REAL_DATA` vs `EMPTY_SUPPORTED` | **Reproduced** |

Group suites: green within the 47 passes (no Group failure lines).
