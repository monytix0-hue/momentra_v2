# P1.6A Security Decision Registry

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Evidence:** Product owner explicitly approved P1.6A authorization (2026-12-09)

## Locked SEC dispositions (5)

| ID | Disposition | Status |
|---|---|---|
| SEC-P16-01 | B Owner/Admin restricted-Moment bypass + audit | APPROVED_ACTIVE |
| SEC-P16-02 | A Finance OPERATIONAL; no default profit | APPROVED_ACTIVE |
| SEC-P16-03 | App-layer + DB tenant integrity; RLS deferred | APPROVED_IMPLEMENTATION_PENDING |
| SEC-P16-04 | B Time-boxed audited break-glass | APPROVED_IMPLEMENTATION_PENDING |
| SEC-P16-05 | Mandatory independent approval | APPROVED_ACTIVE |

## P1.5A engineering (reconciled, not reopened)

ENG-P14-01/02/03/04, ENG-P15-01/02/03, REL-STAT-01 — see `registries/p15a/` and `consolidated-decision-status.json`.

## Fail-closed emergency sub-decisions (8)

| ID | Topic | Status |
|---|---|---|
| SEC-P16A-EG-CONSENT | Customer Owner/Admin consent for emergency access | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-DURATION | Maximum approved emergency access duration | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-FINCLASS | Confidential financial field access under emergency grant | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-WRITE | Write operations under emergency grant | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-EXPORT | Downloads and exports under emergency grant | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-NOTIFY | Customer notification on emergency access | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-REVIEW | Post-incident review requirements | NEW_DECISION_REQUIRED |
| SEC-P16A-EG-RETENTION | Emergency audit retention period | NEW_DECISION_REQUIRED |

Registries: `registries/p16a/approved-security-decisions.json`, `consolidated-decision-status.json`.
