# P0-B Shared Dependency Resolution

**Date:** 2026-12-09  
**Baseline SHA:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Branch:** `business-v4-clean` (isolation working tree; not committed)

## Identified inbound dependencies (from P0.1)

| Dependency | HEAD callers | Resolution |
|---|---|---|
| `modules/business/access-policy.ts` | `governance/resolver.ts`, `projection/service.ts` | **Removed.** Callers no longer import it. Governance returns `{ allowed: false }` for `domainCode === 'BUSINESS'`. Projection returns `{ actions: [] }` for Business scope. |
| `modules/business/operating-service.ts` | `moment/service.ts` (dynamic) | **Removed.** Moment Business create/activate/link/duplicate/setup-update fail closed via `throwBusinessUnavailable()` (`platform/business-isolation/unavailable.ts`). |

## Minimum shared contracts retained

| Contract | Location | Behavior |
|---|---|---|
| Fail-closed unavailable helper | `backend/typescript/src/platform/business-isolation/unavailable.ts` | `AppError` `GOVERNANCE_DENIED` HTTP **501**; Express `businessRetiredHttp` JSON `{ code: 'BUSINESS_UNAVAILABLE' }` |
| Domain enum surface | `createMomentSchema` still lists `BUSINESS` then **rejects** it in `superRefine` | Validation fails closed before persistence |
| Personal/Group lifecycle | `modules/moment/service.ts`, collaboration, personal | Unchanged create/activate/complete/delete paths |
| Shared authz | `modules/governance/resolver.ts` | Personal/Group resolution unchanged; Business denied |
| Story profiles | `modules/story/profiles.ts` | Ignores `businessFamily`; Personal/Group mapping only |
| Lean analytics name | `emitLeanBusinessEvent` | Shared telemetry helper (misnomer); still used by Group/Personal — **RETAIN** |
| Notification thread domain type | `ThreadDomain` includes `'BUSINESS'` | Type retained; evaluators return no Business signals |

## Obsolete Business-only implementations removed

- Entire `backend/typescript/src/modules/business/` (41 files at HEAD)
- `modules/finance/business-finance.ts`
- Business story composers (`*-story*.ts` verticals including remaining `marketing-story.ts`, `trading-story.ts`, `distribution-story.ts`)

## Forbidden patterns avoided

- No permissive authorization stubs (Business → `allowed: false` / 501)
- No fabricated financial story snapshots (Business story path throws)
- No fabricated preference merge (throws instead of echoing input)
- Temporary adapters fail closed and are listed in `P0_B_REMAINING_COMPATIBILITY_ADAPTERS.md`

## Typecheck gate

```bash
cd backend/typescript && npx tsc --noEmit
# EXIT 0 (2026-12-09)
```
