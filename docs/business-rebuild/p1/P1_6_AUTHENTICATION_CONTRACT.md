# P1.6 Authentication Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Firebase bearer authentication

| Requirement | Contract |
|---|---|
| Verifier | `verifyFirebaseToken` with **checkRevoked=true** |
| Identity | Server-derived `userId` from verified token — never client-supplied role claims |
| Optional routes | `optionalAuthMiddleware` for pre-auth discovery only |
| Admin separation | `X-Admin-Key` on `/admin/api/*` — distinct from company financial authority |
| Personal / Group | Unchanged — Business adds company scope after authentication |

## Session lifecycle

| Stage | Behavior |
|---|---|
| Expired / revoked token | 401 `UNAUTHORIZED` — no sensitive reads or writes |
| Disabled user | Fail closed on next verified request |
| Correlation | Propagate `correlationId` on all auth failures |

## Errors

| Code | Scenario | HTTP |
|---|---|---|
| UNAUTHORIZED | authentication_failure | 401 |
