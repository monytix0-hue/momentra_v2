# P1.6A Security Acceptance Updates

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Mandatory SEC-P16A acceptance

| Metric | Value |
|---|---|
| Contracts | 64 |
| Executed | 0 (design-only) |
| Status | PROPOSED / NOT_EXECUTED |

### Sample mapping

| ID | Title | Status |
|---|---|---|
| SEC-P16A-ATC-001 | Eligible Owner accesses same-company restricted Moment | PROPOSED |
| SEC-P16A-ATC-002 | Eligible Admin accesses same-company restricted Moment | PROPOSED |
| SEC-P16A-ATC-003 | Bypass generates required audit evidence | PROPOSED |
| SEC-P16A-ATC-004 | Explicit ordinary grant remains usable | PROPOSED |
| SEC-P16A-ATC-005 | Non-privileged user without grant is denied | PROPOSED |
| SEC-P16A-ATC-006 | Custom role named Admin does not gain bypass | PROPOSED |
| SEC-P16A-ATC-007 | Suspended Owner is denied | PROPOSED |
| SEC-P16A-ATC-008 | Revoked Admin is denied | PROPOSED |
| SEC-P16A-ATC-009 | Cross-company access is denied | PROPOSED |
| SEC-P16A-ATC-010 | Bypass does not override location restrictions | PROPOSED |
| SEC-P16A-ATC-011 | Bypass does not override forbidden industry actions | PROPOSED |
| SEC-P16A-ATC-012 | Bypass does not override mandatory approval | PROPOSED |
| SEC-P16A-ATC-013 | Authorized Owner aggregate includes eligible restricted | PROPOSED |
| SEC-P16A-ATC-014 | Non-privileged aggregate excludes unauthorized restrict | PROPOSED |
| SEC-P16A-ATC-015 | Role removal invalidates privileged access | PROPOSED |
| SEC-P16A-ATC-016 | Finance can access authorized receivables | PROPOSED |
| SEC-P16A-ATC-017 | Finance can access authorized payables | PROPOSED |
| SEC-P16A-ATC-018 | Finance can perform authorized posting | PROPOSED |
| SEC-P16A-ATC-019 | Finance lacks default profit permission | PROPOSED |
| SEC-P16A-ATC-020 | Finance cannot retrieve unauthorized profit drilldowns | PROPOSED |

… plus 44 additional rows in `registries/p16a/security-acceptance-map.json`.
