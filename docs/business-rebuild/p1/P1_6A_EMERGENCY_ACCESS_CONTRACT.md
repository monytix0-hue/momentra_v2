# P1.6A Emergency Access Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Approved capability (SEC-P16-04)

Time-boxed, audited **EmergencyAccessGrant** — platform admin ≠ company financial authority.

| Safeguard | Contract |
|---|---|
| Read-only default when ACTIVE | True |
| Customer token issuance | Forbidden |
| Mandatory independent authorization | True |
| Server authoritative expiry | True |

## States

REQUESTED, AUTHORIZED, ACTIVE, DENIED, REVOKED, EXPIRED, CLOSED

## Fail-closed sub-policies (product decisions still open)

| ID | Topic | Status | Approval required |
|---|---|---|---|
| SEC-P16A-EG-CONSENT | Customer Owner/Admin consent for emergency ac | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-DURATION | Maximum approved emergency access duration | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-FINCLASS | Confidential financial field access under eme | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-WRITE | Write operations under emergency grant | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-EXPORT | Downloads and exports under emergency grant | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-NOTIFY | Customer notification on emergency access | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-REVIEW | Post-incident review requirements | NEW_DECISION_REQUIRED | yes |
| SEC-P16A-EG-RETENTION | Emergency audit retention period | NEW_DECISION_REQUIRED | yes |

## Proposed permissions (+3)

PERM-EMERGENCY-REQUEST, PERM-EMERGENCY-AUTHORIZE, PERM-EMERGENCY-OPERATE

Canonical: `registries/p16a/emergency-access-policy.json`, `emergency-access-state-machine.json`.
