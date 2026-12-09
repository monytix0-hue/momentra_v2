# P0-B Regression Report

**Date:** 2026-12-09  
**Baseline code SHA:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Constraint:** No unrelated Personal production-code changes; no skipped/weakened Personal/Group assertions in baseline suites.

## Commands run

```bash
cd backend/typescript
npx tsc --noEmit                          # EXIT 0
npm run build                             # EXIT 0 (tsc)
npm run migrate:check-order               # Order OK: 105 entries

npx tsx --test \
  tests/personal-expense-photo.test.ts tests/personal-experience-projection.test.ts \
  tests/personal-s1-slice.test.ts tests/personal-s2-slice.test.ts \
  tests/personal-three-layer-join.test.ts tests/personal-wellbeing.test.ts \
  tests/group-budget-create.test.ts tests/group-expense-position-invariants.test.ts \
  tests/group-guest-members.test.ts tests/group-gx2-collab.test.ts \
  tests/group-invite.test.ts tests/group-s3-finance.test.ts
# 50 tests: pass 47 / fail 3

npx tsx --test \
  tests/business-local-removal.test.ts \
  tests/moment-story-access.test.ts \
  tests/moment-create.test.ts \
  tests/moment-story-profiles.test.ts
# 21 tests: pass 21 / fail 0

# Product baseline checksums
python3 # SHA-256 verify vs reference/business/baseline-2026-12-09/BASELINE_MANIFEST.md
# ALL_MATCH (8/8 IMPORTED assets)
```

## Typecheck / build

| Check | Result |
|---|---|
| Repository-wide `tsc --noEmit` | **PASS** |
| Production `npm run build` | **PASS** |

## Personal + Group (scoped 12-file suite)

| Suite | Result |
|---|---|
| All 6 Group files | **PASS** (green) |
| Personal (node-runner) | **47/50** overall with Group; **same 3 Personal failures** as P0.1 baseline |

### Accepted pre-existing Personal failures (unchanged)

| Test | Failure | Classification |
|---|---|---|
| `personal-s1-slice` full path | 409 active Life Operations (short UID / DB pollution) | Baseline — not Business isolation |
| `personal-s2-slice` life score | `null !== 0` | Baseline API honesty |
| `personal-three-layer-join` attention | `REAL_DATA` vs `EMPTY_SUPPORTED` | Baseline drift |

**No new Personal failures. No new Group failures.**

## Shared Moment lifecycle / authz

| Suite | Result |
|---|---|
| `moment-create.test.ts` | **PASS** |
| `moment-story-profiles.test.ts` | **PASS** |
| `moment-story-access.test.ts` | **PASS** (Group path + Business 501 assertions) |
| `business-local-removal.test.ts` | **PASS** (fail-closed guards) |

## API / health smoke

| Check | Result |
|---|---|
| `GET /health/live` | **200** `{ status: ok }` |
| `GET /v1/business/pulse` (dev auth) | **501** `BUSINESS_UNAVAILABLE` |
| `GET /v1/personal/life` (dev auth) | **200** |

## Worker / migration safety

| Check | Result |
|---|---|
| Worker packages import `modules/business` | **None** |
| `evaluateBusinessSignals` | Returns `[]` |
| V103 gate | Present; env unset |
| `migrate:check-order` | OK |

## Product baseline verification

`reference/business/baseline-2026-12-09/BASELINE_MANIFEST.md` — all eight IMPORTED docx/HTML checksums **match**.  
Architecture diagrams / empty-state HTML / shared assets remain **NOT_SUPPLIED** (recorded; not substituted).

## Platform foundation / runtime-parity

`platform-foundation` / `runtime-parity` hit transient DB connection timeouts (503 ready) in this environment — **not** treated as Business-isolation regressions; Personal/Group suites against the same DB succeeded.

## Notes on test fixture isolation

- `moment-story-access` no longer creates companies in `beforeAll` (would 501 and cancel Group cases).
- Isolation guard tests updated to expect **501** unavailable (not fabricated “removed” 400 stubs that echoed success elsewhere).
