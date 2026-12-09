# P1.1A Registry Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`

## Before → after

| Registry | Path | Before | After | Change summary |
|---|---|---:|---:|---|
| moment-types | `registries/moment-types.json` | 5 | 5 | Annotated with approvedPolicies; still exactly five types |
| capabilities | `registries/capabilities.json` | 64 | 76 | +12 capabilities; updated CM/quotation/cost notes; extra enforcedRules |
| domain-entities | `registries/domain-entities.json` | 65 | 76 | +11 entities (tax states, ownership, reservation, FX, quotation lifecycle, etc.) |
| surface-registry | `registries/surface-registry.json` | 183 | 198 | +15 surfaces; updated Fast Sell, CM, quick sale, plan, quote |
| requirement-registry | `registries/requirement-registry.json` | 201 | 230 | +29 (14 policy seeds + new surfaces + links) |
| product-decisions | `registries/product-decisions.json` | — | 14 approved | **New** machine-readable approval registry |

## Consistency checks

- Five Moment types unchanged; Restaurant/Consumer still excluded.
- Retail order/PO FORBIDDEN surfaces retained (3 forbidden rows).
- Own Campaign client finance FORBIDDEN unchanged (D-20/D-21 still RESOLVED_BY_SPEC).
- Every `PRODUCT_OWNER_APPROVED` decision appears in `product-decisions.json` with original ID D-01…D-25 subset.
- New entities/capabilities/surfaces reference `approvedDecisionIds`.
- Downstream open questions listed separately — **not** marked approved.

## Widget / Quick Add after

| Metric | After |
|---|---:|
| Widget-like surfaces | 83 |
| Quick Add surfaces | 75 |
| Forbidden surfaces | 3 |
