# P1.6 Cache and Revocation Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Invalidation rules

| trigger | invalidate |
|---|---|
| access_revoked | membership_cache,permission_cache,moment_grant_cache,signed_media_urls |
| role_changed | permission_cache,widget_cache |
| firebase_token_revoked | session_context |

Revocation must not rely solely on client refresh — stale auth must not allow sensitive writes.
