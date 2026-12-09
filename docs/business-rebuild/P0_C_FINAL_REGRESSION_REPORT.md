# P0-C Final Regression Report

**Date:** 2026-12-09  
**Baseline HEAD:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`

## Commands

```bash
cd backend/typescript
npx tsc --noEmit
npm run build
npm run openapi:build && npm run openapi:bundle && npm run openapi:validate
npx tsx --test tests/openapi-contract.test.ts
npx tsx --test tests/personal-*.test.ts tests/group-*.test.ts  # scoped 12-file set below
npx tsx --test tests/business-local-removal.test.ts tests/business-removal-boundary.test.ts \
  tests/moment-create.test.ts tests/moment-story-access.test.ts tests/moment-story-profiles.test.ts
npm run migrate:check-order
```

## Results

| Check | Result |
|---|---|
| `tsc --noEmit` | **PASS** |
| `npm run build` | **PASS** |
| OpenAPI build/bundle/validate | **PASS** (89 paths) |
| OpenAPI contract tests | **10/10 PASS** |
| Personal+Group scoped (50) | **47 pass / 3 fail** |
| Moment + isolation guards | **PASS** (21 + boundary) |
| migrate:check-order | **PASS** |
| Health live | **200** |
| `/v1/business/moments` | **501** `BUSINESS_UNAVAILABLE` |
| `/v1/personal/life` | **200** |
| Baseline checksums | **8/8 ALL_MATCH** |

## Personal failure identity comparison (must match P0.1)

| Identity | Failure | Match baseline? |
|---|---|---|
| `personal-s1-slice.test.ts` — `full personal path: create moment → expense → activity → pulse` | 409 active Life Operations | **Yes** |
| `personal-s2-slice.test.ts` — `GET /personal/life is live with REAL honest empties` | `null !== 0` | **Yes** |
| `personal-three-layer-join.test.ts` — `Life Ops: attention write → SQL → pulse/activity + attention GET` | `REAL_DATA` vs `EMPTY_SUPPORTED` | **Yes** |

**No new Personal failures. Group remains green. No skipped/weakened assertions.**

## V103 / DB

- V103 not executed; gate intact; `ALLOW_DESTRUCTIVE_V103` unset
- Legacy Business tables preserved
