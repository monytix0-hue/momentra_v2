# P1.6 Security Acceptance Contracts

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Mandatory scenarios (58)

| id | title | status |
|---|---|---|
| SEC-P16-ATC-001 | Unauthenticated Business request | PROPOSED |
| SEC-P16-ATC-002 | Expired Firebase token | PROPOSED |
| SEC-P16-ATC-003 | Disabled user | PROPOSED |
| SEC-P16-ATC-004 | Company membership missing | PROPOSED |
| SEC-P16-ATC-005 | Suspended membership | PROPOSED |
| SEC-P16-ATC-006 | Cross-company source reference | PROPOSED |
| SEC-P16-ATC-007 | Two-company user record isolation | PROPOSED |
| SEC-P16-ATC-008 | Company switching clears unauthorized context | PROPOSED |
| SEC-P16-ATC-009 | Restricted Moment without grant | PROPOSED |
| SEC-P16-ATC-010 | Restricted Moment grant revoked | PROPOSED |
| SEC-P16-ATC-011 | Unauthorized location stock access | PROPOSED |
| SEC-P16-ATC-012 | Transfer without destination authority | PROPOSED |
| SEC-P16-ATC-013 | Unauthorized role assignment | PROPOSED |
| SEC-P16-ATC-014 | Privilege escalation through custom role | PROPOSED |
| SEC-P16-ATC-015 | Removal of last eligible owner | PROPOSED |
| SEC-P16-ATC-016 | Expired invitation | PROPOSED |
| SEC-P16-ATC-017 | Duplicate invitation acceptance | PROPOSED |
| SEC-P16-ATC-018 | Unauthorized command via generic endpoint only | PROPOSED |
| SEC-P16-ATC-019 | Retail forbidden order command | PROPOSED |
| SEC-P16-ATC-020 | Own Campaign forbidden invoice command | PROPOSED |
| SEC-P16-ATC-021 | Cashier company-wide profit access | PROPOSED |
| SEC-P16-ATC-022 | Unauthorized financial drilldown | PROPOSED |
| SEC-P16-ATC-023 | Restricted aggregate leakage | PROPOSED |
| SEC-P16-ATC-024 | Restricted comparison leakage | PROPOSED |
| SEC-P16-ATC-025 | Restricted source pagination leakage | PROPOSED |
| SEC-P16-ATC-026 | Approval threshold match | PROPOSED |
| SEC-P16-ATC-027 | Approval rule conflict | PROPOSED |
| SEC-P16-ATC-028 | Unauthorized approver | PROPOSED |
| SEC-P16-ATC-029 | Self-approval policy | PROPOSED |
| SEC-P16-ATC-030 | Approval payload modification | PROPOSED |
| SEC-P16-ATC-031 | Source changes after approval | PROPOSED |
| SEC-P16-ATC-032 | Stock unavailable after approval | PROPOSED |
| SEC-P16-ATC-033 | Duplicate approval execution | PROPOSED |
| SEC-P16-ATC-034 | Membership revoked before execution | PROPOSED |
| SEC-P16-ATC-035 | Unauthorized financial correction | PROPOSED |
| SEC-P16-ATC-036 | Unauthorized stock adjustment | PROPOSED |
| SEC-P16-ATC-037 | Unauthorized cost allocation override | PROPOSED |
| SEC-P16-ATC-038 | Notification to unauthorized recipient | PROPOSED |
| SEC-P16-ATC-039 | Restricted financial notification content | PROPOSED |
| SEC-P16-ATC-040 | Story access after membership revocation | PROPOSED |
| SEC-P16-ATC-041 | Unauthorized Story regeneration | PROPOSED |
| SEC-P16-ATC-042 | Unauthorized export | PROPOSED |
| SEC-P16-ATC-043 | Cross-company media attachment | PROPOSED |
| SEC-P16-ATC-044 | Expired signed URL | PROPOSED |
| SEC-P16-ATC-045 | Unauthorized AI insight request | PROPOSED |
| SEC-P16-ATC-046 | Prompt injection through uploaded content | PROPOSED |
| SEC-P16-ATC-047 | AI narrative leakage | PROPOSED |
| SEC-P16-ATC-048 | Worker incorrect company scope | PROPOSED |
| SEC-P16-ATC-049 | Unsupported event namespace | PROPOSED |
| SEC-P16-ATC-050 | Legacy Business event quarantine | PROPOSED |
| SEC-P16-ATC-051 | Authorization cache invalidation | PROPOSED |
| SEC-P16-ATC-052 | Stale permission on sensitive write | PROPOSED |
| SEC-P16-ATC-053 | Audit record completeness | PROPOSED |
| SEC-P16-ATC-054 | Sensitive data excluded from logs | PROPOSED |
| SEC-P16-ATC-055 | Platform admin without company financial authority | PROPOSED |
| SEC-P16-ATC-056 | Personal authorization compatibility | PROPOSED |
| SEC-P16-ATC-057 | Group authorization compatibility | PROPOSED |
| SEC-P16-ATC-058 | No legacy schema mutation | PROPOSED |

Extended module-family contracts: 20 additional rows in `security-acceptance-registry.json`.

All contracts **PROPOSED** until executed in implementation QA.
