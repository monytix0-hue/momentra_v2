# WP-P2.7 Regression Comparison

## Business
| Inventory | Result |
|---|---|
| P2.1–P2.6 + safety + P2.7 | **118 PASS / 0 FAIL** |
| Breakdown | 92 (P2.6-C) + 26 (P2.7 incl. C checkpoint) = 118 |
| Prior implement-only baseline | 110 = 92 + 18 |

Typecheck: PASS · Build: PASS · Lint: N/A (no dedicated biz lint script beyond tsc)

## Personal/Group comparable 50
| Metric | Baseline | P2.7-C |
|---|---|---|
| PASS | 47 | 47 |
| FAIL | 3 historical | 3 historical |
| SKIP | 0 | 0 |
| New regressions | none | none |

Historical FAIL signatures preserved:
1. Life Ops uniqueness (`409 !== 201`)
2. `/personal/life` honest empties (`null !== 0`)
3. three-layer `REAL_DATA` vs `EMPTY_SUPPORTED`

## Separately classified (not in Business / PG-50 counts)
| Limitation | Classification |
|---|---|
| `birth_year` missing on disposable DB (`GET /v1/me` → 500) | disposable schema gap |
| missing-vitest (`personal-family-precision-contracts`) | environment |
