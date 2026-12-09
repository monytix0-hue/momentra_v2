# P0 Personal / Group Regression Baseline

**Recorded:** 2026-12-09T05:51:41Z  
**Inventory baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Method:** Detached git worktree at HEAD (`/tmp/momentra-p0-head-baseline`, since removed). Primary working tree **not** stashed, restored, or committed.  
**Env:** Linked existing local `backend/.env` + `backend/typescript/.env` into worktree for `DATABASE_URL` (secrets not copied into this doc).

---

## 1. Test inventory (HEAD)

### Personal (RETAIN) — 8 files

| Path |
|---|
| `backend/typescript/tests/personal-expense-photo.test.ts` |
| `backend/typescript/tests/personal-experience-projection.test.ts` |
| `backend/typescript/tests/personal-family-precision-contracts.test.ts` |
| `backend/typescript/tests/personal-moment-family.test.ts` |
| `backend/typescript/tests/personal-s1-slice.test.ts` |
| `backend/typescript/tests/personal-s2-slice.test.ts` |
| `backend/typescript/tests/personal-three-layer-join.test.ts` |
| `backend/typescript/tests/personal-wellbeing.test.ts` |

### Group (RETAIN) — 6 files

| Path |
|---|
| `backend/typescript/tests/group-budget-create.test.ts` |
| `backend/typescript/tests/group-expense-position-invariants.test.ts` |
| `backend/typescript/tests/group-guest-members.test.ts` |
| `backend/typescript/tests/group-gx2-collab.test.ts` |
| `backend/typescript/tests/group-invite.test.ts` |
| `backend/typescript/tests/group-s3-finance.test.ts` |

### Adjacent invite / company (REVIEW — not deleted at HEAD)

| Path | Note |
|---|---|
| `backend/typescript/tests/company-invite.test.ts` | Company `/c/` invites |
| `backend/typescript/tests/company-member-role.test.ts` | Membership roles |
| `backend/typescript/tests/moment-delete-archive-skus.test.ts` | Business SKU archive on delete |

### Business / operating at HEAD — 42 files

Listed in `P0_FILE_REMOVAL_MANIFEST.md` section E. Not part of Personal/Group baseline; many are `staged_deleted` in the proposed isolation WT.

---

## 2. Command executed

```bash
git worktree add --detach /tmp/momentra-p0-head-baseline 250f8d072d362b1d11cb3b1c419bd42db47d067a
# symlink node_modules + .env from main checkout
cd /tmp/momentra-p0-head-baseline/backend/typescript
npx tsx --test \
  tests/personal-wellbeing.test.ts \
  tests/personal-expense-photo.test.ts \
  tests/personal-experience-projection.test.ts \
  tests/personal-family-precision-contracts.test.ts \
  tests/personal-moment-family.test.ts \
  tests/personal-s1-slice.test.ts \
  tests/personal-s2-slice.test.ts \
  tests/personal-three-layer-join.test.ts \
  tests/group-budget-create.test.ts \
  tests/group-expense-position-invariants.test.ts \
  tests/group-guest-members.test.ts \
  tests/group-gx2-collab.test.ts \
  tests/group-invite.test.ts \
  tests/group-s3-finance.test.ts
```

Log: `/tmp/momentra-p0-pg-baseline2.log` (host ephemeral).

---

## 3. Results summary

| Metric | Value |
|---|---|
| Tests (node runner) | 52 |
| Suites | 12 |
| Pass | 47 |
| Fail | 5 |
| Duration | ~32.9 s |

### Passing suites (representative)

- Group budget create / expense invariants / guest members / GX2 collab / invites / S3 finance — **pass**
- `personal-expense-photo`, `personal-experience-projection`, `computeOverallWellbeing` — **pass**

### Failures (environment / fixture pollution — not attributed to Business module deletion)

| Failure | Observation |
|---|---|
| `personal-family-precision-contracts.test.ts` | File-level fail (shared DB state) |
| `personal-moment-family.test.ts` | File-level fail |
| `personal-s1-slice` create Life Ops | `409` — "You already have an active Life Operations moment" |
| `personal-s2-slice` GET `/personal/life` | Expected empty `0`, got `null` / existing data |
| `personal-three-layer-join` attention | Expected `EMPTY_SUPPORTED`, got `REAL_DATA` |

**Interpretation:** Group path baseline is green against this DB. Personal slice failures match **pre-existing fixture collision** on a non-clean database, not the proposed Business tear-down (tests ran from pristine HEAD tree with Business module **present**).

---

## 4. Working-tree note

Current WT has `modules/business/` staged deleted and router/bootstrap/moment/governance modified. **Personal/Group tests were not re-run on WT** because P0 forbids mutating/restoring WT and WT may not typecheck. After approved cleanup, re-run the same Personal/Group set on a clean DB as the post-isolation gate.

---

## 5. Baseline recorded?

**Yes.** Inventory + HEAD worktree run recorded. Exit gate treats Personal/Group regression baseline as **recorded** (with documented Personal fixture failures on shared DB).

### Recommended follow-up (not P0)

1. Re-run on empty/throwaway DB or dedicated QA users.
2. After isolation approval, re-run same 14 files on the post-cleanup tree.
3. Keep Group invite tests distinct from `company-invite.test.ts`.
