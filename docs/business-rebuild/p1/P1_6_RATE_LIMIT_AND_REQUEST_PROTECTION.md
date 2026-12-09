# P1.6 Rate Limit and Request Protection

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Request protection (carried from P1.4)

| Class | Applies to |
|---|---|
| standard | `/v1/biz` reads and commands |
| admin | `/admin/api/biz/*` |

Payload size limits and idempotency keys on mutating commands. Generic `POST /v1/biz/commands` still requires typed command authorization.
