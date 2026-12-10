# WP-P2.8-C D-12 Approval Policy Conformance

## Frozen ruleFields (approval-rule-schema) vs table columns
| Dimension | Table column | Status |
|---|---|---|
| action | action_code | IMPLEMENT_NOW |
| amountThreshold | threshold_amount | IMPLEMENT_NOW |
| currency | currency_code | IMPLEMENT_NOW |
| momentTypes / Moment | moment_id | IMPLEMENT_NOW (nullable = company-wide) |
| quantityThreshold | — | **DEFERRED** (no frozen column) |
| roles | — | **DEFERRED** |
| locations | — | **DEFERRED** |
| riskClass | — | **DEFERRED** |

Evaluation: moment-scoped > company-wide; highest version; ambiguous equal-specificity → fail closed (`AMBIGUOUS_APPROVAL_POLICY`).  
No hardcoded thresholds. No FX conversion (currency exact match). Integrity controls not waived by policy.
