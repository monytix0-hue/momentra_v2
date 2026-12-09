# P1.6A Restricted Moment Privileged Access

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Policy

| Field | Value |
|---|---|
| Decision | SEC-P16-01 |
| Bypass supported | True |
| Eligible roles | ROLE-TPL-OWNER, ROLE-TPL-ADMIN |
| Same company only | True |
| Audit reason | `RESTRICTED_MOMENT_OWNER_ADMIN_BYPASS` |

## Does not bypass

- cross_company_isolation
- suspended_or_revoked_membership
- capability_restrictions
- forbidden_industry_operations
- mandatory_action_permissions
- mandatory_independent_approval
- location_restrictions
- stock_availability
- ownership_restrictions
- tax_restrictions
- fx_restrictions
- accounting_integrity

## Audit evidence fields

| Field |
|---|
| actorUserId |
| companyId |
| momentId |
| effectiveRoleId |
| requestedAction |
| bypassReasonCode |
| authorizationPolicyVersion |
| correlationId |
| timestamp |
| outcome |

Canonical: `registries/p16a/privileged-moment-access-policy.json`.
