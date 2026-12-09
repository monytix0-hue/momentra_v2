# WP-P2.1 Runtime Infrastructure Reuse Map

| Capability | Verified path | Reuse decision |
|---|---|---|
| App bootstrap | `backend/typescript/src/app.ts` | Unchanged; `/api/v1` alias already mounts `v1Router` |
| Route registration | `backend/typescript/src/api/v1/router.ts` | Mount `bizRouter` at `/biz` after legacy quarantine |
| Auth middleware | `backend/typescript/src/api/middleware/auth.ts` | Reused (v1Router already behind `authMiddleware`) |
| Errors | `backend/typescript/src/platform/errors/errors.ts` | Reused `AppError` / `ErrorCode.GOVERNANCE_DENIED` |
| Correlation | `platform/observability/correlation.ts` | Reused in fail-closed JSON |
| Legacy quarantine | `platform/business-isolation/unavailable.ts` | Preserved; not replaced |
| Feature flags | env `FEATURE_FLAGS` (device bootstrap pattern) | New gate reads same env; no duplicate service |
| DB / transactions / commands | platform kit | Not extended in WP-P2.1 |
| Outbox / workers / Redis | workers + platform/queue | Not activated for biz |
| OpenAPI | openapi scripts | Not merged for biz routes in WP-P2.1 |
| Test harness | `tsx --test` | New `tests/biz-module-isolation.test.ts` |
