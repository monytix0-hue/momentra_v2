# P1.6 Security Error Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Canonical security errors

| code | scenario | http |
|---|---|---|
| UNAUTHORIZED | authentication_failure | 401 |
| FORBIDDEN | action_forbidden | 403 |
| GOVERNANCE_DENIED | membership_or_scope | 403 |
| NOT_FOUND | prefer_when_existence_disclosure_risk | 404 |

Prefer `NOT_FOUND` when exposing existence of restricted resources would leak intelligence. User-safe messages vs internal audit reasons.
