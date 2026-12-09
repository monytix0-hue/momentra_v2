# P0-B Executed Removal Manifest

**Date:** 2026-12-09  
**Reference:** `P0_1_FINAL_REMOVAL_MANIFEST.md`  
**Baseline:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Status:** Executed in working tree; **not committed**

## HOLD → resolved

| HOLD item | Evidence / decision |
|---|---|
| Typecheck isolation tree | `npx tsc --noEmit` EXIT 0 |
| `access-policy` callers | No remaining imports; governance/projection stubs verified |
| `operating-service` callers | No remaining imports; moment writes fail closed |
| `company-invite-service` | Deleted; `/v1/company/invites` + `/v1/companies` return 501; Group `/j/` untouched |
| Invite/SKU tests | Business tests deleted with module; Group invite tests still green |
| OpenAPI / admin | Documented as remaining adapters (not expanded cleanup) |

## REMOVED — Business module (APPROVE)

All under `backend/typescript/src/modules/business/` (41 files), including:

`access-policy.ts`, `operating-service.ts`, `company-invite-service.ts`, `membership.ts`, `service.ts`, `setup-service.ts`, all `operating-*.ts`, ledger/projection/catalog/khata/bridges, closure readers/writers, marketing-taxonomy, trading-facts, etc.

Also:

- `backend/typescript/src/modules/finance/business-finance.ts`

## REMOVED — story composers (APPROVE)

| Path | Notes |
|---|---|
| `story/consumer-story-v3.ts` | Staged deleted |
| `story/manufacturing-story.ts`, `manufacturing-story-v3.ts` | Staged deleted |
| `story/marketing-story-v3.ts`, `marketing-story.ts` | Deleted (incl. previously leftover) |
| `story/restaurant-story-v3.ts` | Staged deleted |
| `story/retail-story.ts`, `retail-story-v3.ts` | Staged deleted |
| `story/service-story.ts` | Staged deleted |
| `story/trading-story-v3.ts`, `trading-story.ts` | Deleted |
| `story/distribution-story.ts` | Deleted |

**RETAIN (shared):** `story/service.ts`, `story/snapshot.ts`, `story/profiles.ts`, `story/pdf.ts`, `story/render.ts`

## REMOVED — Business/operating tests (APPROVE)

All staged-deleted `tests/business-*`, `tests/operating-*`, `tests/trading-facts-*` (~39 files).

## RETAINED / EXTRACTED

| Path | Class |
|---|---|
| `platform/business-isolation/unavailable.ts` | **EXTRACTED** fail-closed contract (new) |
| `platform/**`, `workers/**`, `scripts/migrate.ts` | **RETAIN** |
| `modules/personal/**`, `modules/collaboration/**` | **RETAIN** |
| `frds/migrations/**` including V103 file on disk | **RETAIN** (never execute V103) |
| `tests/personal-*.test.ts`, `tests/group-*.test.ts` | **RETAIN** |
| `tests/business-local-removal.test.ts` | **RETAIN** isolation guard (updated) |
| `tests/business-removal-boundary.test.ts` | **HOLD/RETAIN** untracked guard if present |

## MODIFIED (isolation wiring)

| Path | Change |
|---|---|
| `api/v1/router.ts` | Mount `/business`, `/companies`, `/company/invites` → 501 |
| `modules/moment/service.ts` | Schema reject BUSINESS; create/activate/link/duplicate/setup fail closed |
| `modules/moment/setup-persistence.ts` | Setup insert/update fail closed |
| `modules/moment/setup-preferences.ts` | Preference merge fail closed |
| `modules/story/snapshot.ts` | BUSINESS domain → throw before business SQL |
| `modules/story/profiles.ts` | Ignore businessFamily |
| `modules/governance/resolver.ts` | BUSINESS → denied (pre-existing WT stub verified) |
| `modules/projection/service.ts` | BUSINESS scope → empty actions |
| `modules/device/bootstrap.ts` | `business: []`, `companies: []` |
| `platform/notifications/signals/evaluate-business.ts` | Returns `[]` |
| `scripts/business-v104-backfill.ts` | Fail-closed CLI (no ledger-backfill import) |
| `tests/moment-story-access.test.ts` | Group fixtures isolated; Business asserts 501 |
| `tests/business-local-removal.test.ts` | Expect 501 `GOVERNANCE_DENIED` |

## NOT removed (out of scope / REJECT)

Platform kit, workers runtimes, Personal/Group modules, migrations, shared finance core, Firebase auth, media, invitations Group path.
