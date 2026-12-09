# P1.6 Approval Policy Engine

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Schema

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "ruleFields": [
    "action",
    "amountThreshold",
    "currency",
    "quantityThreshold",
    "roles",
    "momentTypes",
    "locations",
    "riskClass"
  ],
  "configurable": true,
  "hardcodedCurrencyForbidden": true,
  "productDecisionId": "D-12",
  "approvalNotPosting": true,
  "revalidateAtExecution": true
}

## Policies

| policyId | name | status |
|---|---|---|
| APPR-POL-DEFAULT | Company-configured thresholds | APPROVED_ACTIVE |

Configurable thresholds — **no hardcoded INR** (**D-12**). Approval ≠ posting.
