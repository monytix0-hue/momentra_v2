# WP-P2.4 Changed File Inventory

## New

- `backend/typescript/src/modules/biz/authz/` — permissions, role-templates, role-permissions, financial-visibility, authorize, cache (DB freshness), emergency, approval-independence, offline-windows, moment-access, index
- `backend/typescript/tests/biz-authorization.test.ts`
- `docs/business-rebuild/p2/WP_P2_4_*.md`

## Modified

- `backend/typescript/src/modules/biz/company-commands.ts` — AssignRole; invite delegation; last-Owner via locked counts; cache invalidate; redeem role normalize + invalidate
- `backend/typescript/src/modules/biz/router.ts` — AssignRole route
- `backend/typescript/src/modules/biz/schemas.ts`, `roles.ts`, `module.ts`, `index.ts`
- `backend/typescript/tests/biz-module-isolation.test.ts`
- `backend/typescript/tests/biz-company-workspace.test.ts` — rollback orphan assertion scoped (parallel-safe)

## Explicitly excluded from commit

- `apk/`, `momentra/` (iOS), `web/`, `.trail/`, `admin-dashboard/` noise
- `backend/typescript/graft/`
- secrets, `.env`, DB dumps, build artifacts
- No `git add .` / `git add -A`
