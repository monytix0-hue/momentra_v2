# P1.6 Event and Worker Security

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Events (121)

Workers consume `biz.v1.*` only; legacy Business namespace remains quarantined.

| Worker | Company scope | Notes |
|---|---|---|
| projection-worker | required | Idempotent consumers |
| analytics-worker | required | No cross-company aggregation |
| notification-worker | required | Mask financial content |
| memory-worker | required | Story/memory isolation |

See `event-security-registry.json` and `job-security-registry.json`.
