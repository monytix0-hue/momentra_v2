# CHECKPOINT_REPORT — NXT-03.2A → NXT-03.2B

**NXT-03.2A checkpoint:** `3c0b3e49cadce2821dce0f63d1aa3a994c20ad1f`  
**Message:** `fix(personal): enforce explicit financial account selection and refund association`  
**Time:** 2026-12-16 13:01:51 +0530  
**Author:** resolvingpoint-dot \<resolvingpoint@gmail.com\>

**Parent / prior checkpoint remains:** NXT-03.1 `e43f39eeac2f5308efa49373c1773e9a6459812c`  
**NXT-03 remains:** `875705d6eb15d47468de43d137825b8f2e899fcb`  
**NXT-02 remains:** `fe003653`

**Branch:** `business-v4-clean` (no upstream; **not pushed**)

NXT-03.2A PASS WITH GAPS was accepted. This local checkpoint records the verified Personal money repair. NXT-03.2B did not create a second commit. Migration files were not restored. Workers were not started. Existing outbox rows were not replayed.

## Allowlist verification

Source: `docs/implementation/nxt-03.2a/BACKEND_WRITE_ALLOWLIST.md`

Staged and committed only the approved NXT-03.2A write set:

| Path | Role |
|---|---|
| `backend/api/src/modules/finance/financial-account.ts` | Explicit selected id never falls through to Primary Cash |
| `backend/api/src/modules/personal/life-expense.ts` | Required UUID; refund original account; blank selected id fails closed |
| `backend/api/tests/nxt-03.2a-personal-account.test.ts` | Disposable acceptance |
| `docs/implementation/nxt-03.2a/BACKEND_WRITE_ALLOWLIST.md` | Write boundary |
| `docs/implementation/nxt-03.2a/NXT_03_2A_IMPLEMENTATION_AND_VERIFICATION_REPORT.md` | Verification |
| `docs/implementation/nxt-03.2a/evidence/backend/disposable-identity.json` | Disposable identity |
| `docs/implementation/nxt-03.2a/evidence/backend/nxt-03.2a-acceptance.log` | 7 pass / 0 fail |
| `docs/implementation/nxt-03.2a/evidence/backend/nxt-03.2a-regression.log` | 44 pass / 2 historical fail of 46 |
| `.trail/learnings/2026-12-16-explicit-selected-financial-account-ids-never-resolvingpoint.md` | Trail learning |

`git show --stat 3c0b3e49`: **9 files, 2157 insertions.**

After the checkpoint, HEAD tracks those three `backend/api` files. The rest of live `backend/api/` remains untracked working-tree source.

The two evidence logs are covered by `*.log` in `.gitignore` and were force-added so the checkpoint keeps disposable evidence. A secret scan of those logs found no connection URLs or keys.

## Exclusions

Not staged:

- credentials, `.env`, Firebase admin JSON, keystores, `local.properties`
- generated OpenAPI / design outputs
- native Android / iOS dirty paths
- `frds/manifest/MIGRATION_ORDER.txt` dirty V133 line
- untracked `frds/migrations/group/V133__planning_item_packing_fields.sql`
- remaining untracked `backend/api/**` files outside the 03.2A allowlist
- workers, Business modules, production configuration
- NXT-03.2B reports (this package)

`git status` after the checkpoint still shows a large pre-existing dirty working tree. Those paths were left unstaged.

## Learning saved

Title: **Explicit selected financial account ids never fall back to Primary Cash.**

File: `.trail/learnings/2026-12-16-explicit-selected-financial-account-ids-never-resolvingpoint.md`

Recorded decision:

- Personal life-expense `financialAccountId` stays required.
- Refunds use the original owned ACTIVE account.
- `resolveUserAccount` treats any provided account id, including a blank string, as an explicit selection and fails closed.
- Primary Cash is selected or created only when the caller omitted the id (`undefined` / `null`).
- Omitted-account fallback remains supported only where the verified API contract still permits an omitted id: personal income, moment-scoped expense create/update, movement, and financial-account list bootstrap.
- Personal life-expense create, refund, and bill mark-paid must not substitute Primary Cash.

## Push

This checkpoint was created locally only. Nothing was pushed.
