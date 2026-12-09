# P1.6A Cross-Contract Impact Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Impact summary

| Decision | Status | Contract refs |
|---|---|---|
| SEC-P16-01 | APPROVED_ACTIVE | 4 |
| SEC-P16-02 | APPROVED_ACTIVE | 4 |
| SEC-P16-03 | APPROVED_IMPLEMENTATION_PEND | 3 |
| SEC-P16-04 | APPROVED_IMPLEMENTATION_PEND | 3 |
| SEC-P16-05 | APPROVED_ACTIVE | 3 |
| SEC-P16A-EG-CONSENT | NEW_DECISION_REQUIRED | 1 |
| SEC-P16A-EG-DURATION | NEW_DECISION_REQUIRED | 1 |
| SEC-P16A-EG-FINCLASS | NEW_DECISION_REQUIRED | 2 |
| SEC-P16A-EG-WRITE | NEW_DECISION_REQUIRED | 3 |
| SEC-P16A-EG-EXPORT | NEW_DECISION_REQUIRED | 3 |
| SEC-P16A-EG-NOTIFY | NEW_DECISION_REQUIRED | 0 |
| SEC-P16A-EG-REVIEW | NEW_DECISION_REQUIRED | 0 |
| SEC-P16A-EG-RETENTION | NEW_DECISION_REQUIRED | 0 |

Full map: `registries/p16a/security-decision-impact-map.json`.

## Regenerator safety

`generate_p16.py` defaults encode approved SEC dispositions so regeneration cannot restore deny-only Owner/Admin moment policy, Finance profit default, or configurable self-approval.
