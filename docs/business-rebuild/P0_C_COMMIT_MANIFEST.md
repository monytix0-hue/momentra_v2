# P0-C Commit Manifest

**Suggested message:** `refactor(business): isolate legacy domain for unified rebuild`  
**Resulting commit SHA:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Local tag:** `business-rebuild-p0-complete`  
**Files in commit:** 152 (8502 insertions, 64144 deletions)  
**Excluded:** all `apk/**`, `momentra/**` iOS, unrelated `.trail` noise, secrets, `.env`

## Include (explicit paths)

### Docs
- `docs/business-rebuild/**` (P0, P0.1, P0-B, P0-C deliverables + historical/)

### Trail learnings (isolation)
- `.trail/learnings/2026-12-09-p0-b-business-isolation-fails-closed-resolvingpoint.md`
- `.trail/learnings/2026-12-09-p0-business-rebuild-audits-head-not-resolvingpoint.md`

### Admin
- `admin-dashboard/src/main.ts`

### Backend TypeScript — deletions
- Entire `backend/typescript/src/modules/business/**` (41 files)
- `backend/typescript/src/modules/finance/business-finance.ts`
- Business story composers under `backend/typescript/src/modules/story/*story*`
- Business/operating/trading-facts tests under `backend/typescript/tests/`

### Backend TypeScript — additions
- `backend/typescript/src/platform/business-isolation/unavailable.ts`
- `backend/typescript/tests/business-local-removal.test.ts`
- `backend/typescript/tests/business-removal-boundary.test.ts`

### Backend TypeScript — modifications
- `src/api/v1/router.ts`
- `src/api/admin/telemetry-router.ts`
- `src/modules/device/bootstrap.ts`
- `src/modules/governance/resolver.ts`
- `src/modules/moment/{service,setup-persistence,setup-preferences,projection-routing}.ts`
- `src/modules/projection/service.ts`
- `src/modules/story/{snapshot,profiles}.ts`
- `src/platform/notifications/signals/evaluate-business.ts`
- `src/platform/projections/hints.ts`
- `scripts/{build-openapi.ts,business-v104-backfill.ts}`
- `openapi/{momentra-v1.yaml,momentra-v1.bundled.yaml,endpoint-inventory.json,schemas/common.yaml,schemas/responses.yaml}`
- `tests/{moment-story-access,openapi-contract,zod-message}.test.ts`

## Exclude explicitly
- `apk/**`
- `momentra/**` (iOS)
- `backend/typescript/graft/**` if present
- Unrelated `.trail/learnings/*` not listed above
- `.env`, credentials, keystores
