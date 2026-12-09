# P0.1 Regression Verification

**Date:** 2026-12-09  
**Code baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a` (detached worktree `/tmp/momentra-p01-head`, removed after runs)  
**Constraint honored:** No Personal production logic changes; no skipped/weakened assertions.

---

## 1. Inventory (unchanged from P0)

| Suite | Files |
|---|---|
| Personal | 8 (`personal-*.test.ts`) |
| Group | 6 (`group-*.test.ts`) |
| Expected node-runner cases (excl. vitest files) | 50 in scoped 12-file run |
| Vitest-authored files under `tsx --test` | 2 (`personal-moment-family`, `personal-family-precision-contracts`) |

---

## 2. Reproduction commands

```bash
git worktree add --detach /tmp/momentra-p01-head 250f8d072d362b1d11cb3b1c419bd42db47d067a
# link node_modules + .env
cd /tmp/momentra-p01-head/backend/typescript
npx tsx --test tests/personal-moment-family.test.ts tests/personal-family-precision-contracts.test.ts
npx tsx --test \
  tests/personal-expense-photo.test.ts tests/personal-experience-projection.test.ts \
  tests/personal-s1-slice.test.ts tests/personal-s2-slice.test.ts \
  tests/personal-three-layer-join.test.ts tests/personal-wellbeing.test.ts \
  tests/group-budget-create.test.ts tests/group-expense-position-invariants.test.ts \
  tests/group-guest-members.test.ts tests/group-gx2-collab.test.ts \
  tests/group-invite.test.ts tests/group-s3-finance.test.ts
```

---

## 3. Results on HEAD (Business module **present**)

### 3.1 Vitest files under `tsx --test` — fail 2/2

| File | Cause | Business-related? |
|---|---|---|
| `personal-moment-family.test.ts` | Imports `vitest`; `MODULE_NOT_FOUND` under `tsx --test`. `vitest` not installed in package. | **No** — pre-existing runner mismatch |
| `personal-family-precision-contracts.test.ts` | Same | **No** |

**Classification:** Pre-existing tooling defect. Independently reproduced. Not caused by Business isolation.

### 3.2 Scoped Personal+Group node tests — 47 pass / 3 fail (50 tests)

| Suite | Result |
|---|---|
| All 6 Group files | **PASS** |
| `personal-expense-photo`, `personal-experience-projection`, `personal-wellbeing` | **PASS** |
| `personal-s1-slice` — `full personal path…` | **FAIL** |
| `personal-s2-slice` — `GET /personal/life…` | **FAIL** |
| `personal-three-layer-join` — `Life Ops: attention write…` | **FAIL** |

---

## 4. Failure analysis (independent)

### F1 — S1 `409 You already have an active Life Operations moment`

| Item | Evidence |
|---|---|
| Mechanism | `assertNoActivePersonalSystem` in `modules/moment/service.ts` — one ACTIVE/DRAFT Personal moment per category |
| Test UID | `s1-${randomUUID().slice(0, 8)}` — short suffix |
| DB pollution | Query found **439** ACTIVE/DRAFT `LIFE_OPERATIONS` rows for `@s1.local` / `@pj.local` emails |
| Probe | Fresh full-UUID user: create LO → **201**; second LO → **409** (uniqueness works). Empty-user life path OK |
| Type | **Fixture collision / polluted shared DB** + short UID reuse — **not** a new Business-isolation regression |
| Production change | Forbidden in P0.1 |

### F2 — S2 `score` null !== 0

| Item | Evidence |
|---|---|
| Probe (fresh user) | `GET /v1/personal/life` → `score: null`, `sectionQuality.score: "EMPTY_SUPPORTED"`, `dataQuality: "REAL"` |
| Test expects | `score === 0` |
| Type | **Pre-existing API/test contract mismatch** (honest empty uses null + EMPTY_SUPPORTED) |
| Business-related? | **No** |

### F3 — Three-layer `sectionQuality.drift` REAL_DATA !== EMPTY_SUPPORTED

| Item | Evidence |
|---|---|
| After attention capture write | Life projection reports `drift: "REAL_DATA"` |
| Test expects | `EMPTY_SUPPORTED` for drift (and leverage) after attention proof |
| Type | **Pre-existing assertion vs product behavior** (attention populates life sections) |
| Business-related? | **No** |

---

## 5. Comparison to proposed Business isolation WT

| Check | Result |
|---|---|
| Failures reproducible on HEAD with Business module present | **Yes** |
| Failures caused by staged Business deletion | **No evidence** |
| Group path | Green on HEAD |
| WT Personal/Group re-run | Not required for causation; WT may not typecheck — HOLD cleanup until compile gate |

---

## 6. 52/52 target

| Outcome | Status |
|---|---|
| 52/52 PASS | **Not achieved** on shared polluted DB + current runners |
| Documented pre-existing failures | **Yes** (5 file-level / case failures as above: 2 vitest + 3 integration) |
| New regressions from Business isolation | **None identified** |

### Path to 52/52 (out of P0.1 execution; no production weakening)

1. Dedicated throwaway DB or purge of `@s1.local` / `@pj.local` / `@s2.local` fixtures **outside** production policy (ops-owned).  
2. Install/run `vitest` for the two unit files **or** migrate them to `node:test` in a separate approved chore (test-only change).  
3. Align S2/three-layer assertions with honest-empty + attention behavior in a separate test-fix PR — **not** by changing Personal production logic in P0.1.

---

## 7. Gate input

Regression verification **complete**. Personal failures are **pre-existing on HEAD**. Cleanup readiness remains gated on compile/HOLD items, not on inventing a green 52/52 on this polluted DB without allowed test/DB hygiene work.
