# P1.6 Effective Authorization Policy

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Policy AUTHZ-EVAL-01

{
  "policyId": "AUTHZ-EVAL-01",
  "name": "Deterministic effective authorization",
  "inputs": [
    "serverActor",
    "companyId",
    "membershipState",
    "roles",
    "grants",
    "resource",
    "momentId",
    "locationIds",
    "capability",
    "action",
    "resourceState",
    "financialSensitivity",
    "policyVersion"
  ],
  "outputs": [
    "decision",
    "fieldVisibility",
    "userSafeReason",
    "auditReason"
  ],
  "decisions": [
    "Allow",
    "Deny",
    "ApprovalRequired"
  ],
  "precedence": [
    "1 Deny if unauthenticated or token revoked/disabled",
    "2 Deny if no active company membership",
    "3 Deny cross-company scope mismatch",
    "4 Deny if capability unavailable for Moment",
    "5 Deny restricted Moment without PERM-MOMENT-RESTRICTED or eligible Owner/Admin audited bypass (SEC-P16-01)",
    "6 Deny location scope failures (source+destination for transfers)",
    "7 Deny explicit restrictions and resource state guards",
    "8 ApprovalRequired if company policy triggers (D-12) without bypassing integrity",
    "9 Allow only if all required permissionIds satisfied server-side"
  ],
  "noAiDecision": true,
  "clientClaimsUntrusted": true
}

## Precedence summary

- 1 Deny if unauthenticated or token revoked/disabled
- 2 Deny if no active company membership
- 3 Deny cross-company scope mismatch
- 4 Deny if capability unavailable for Moment
- 5 Deny restricted Moment without PERM-MOMENT-RESTRICTED or eligible Owner/Admin audited bypass (SEC-P16-01)
- 6 Deny location scope failures (source+destination for transfers)
- 7 Deny explicit restrictions and resource state guards
- 8 ApprovalRequired if company policy triggers (D-12) without bypassing integrity
- 9 Allow only if all required permissionIds satisfied server-side
