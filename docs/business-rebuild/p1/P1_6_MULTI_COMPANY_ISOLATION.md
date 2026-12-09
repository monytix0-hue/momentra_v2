# P1.6 Multi-Company Isolation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Rules

| Rule | Enforcement |
|---|---|
| Active company context | Every `/v1/biz` request validates membership for `companyId` |
| Permission reuse | **Never** reuse a permission decision across companies |
| Cross-company references | Reject even when the same user belongs to both (**D-08** same-company only for Connected Moments) |
| Cache keys | Include `companyId` in server caches and media prefixes |
| Notifications / workers | Jobs carry `companyId`; workers reject scope mismatch |

## Product context

{
  "D-08": "Same-company only",
  "D-12": "Configurable; no hardcoded amounts",
  "D-17": "Eligibility rules plus partial conversion"
}
