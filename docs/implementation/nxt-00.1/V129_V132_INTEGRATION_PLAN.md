# NXT-00.1 — V129–V132 integration plan (proposal only)

**Status:** Proposal — **not applied**. No backend edits; no migrator runs in this phase.

---

## Objective

Bring Personal schema + API coherence from PMA tip `692a7f75` onto a **clean integration worktree**, without damaging dirty main or enabling Business.

---

## Recommended vehicle

1. Create (when approved) a worktree from `692a7f75` **or** rebase Next hosts onto that tip.  
2. Alternatively: cherry-pick migration commits + minimal API commits onto a branch from `227f4769`, resolving `backend/api` vs `backend/typescript` path mapping explicitly.  
3. **Never** apply first on production / shared remote DB.

---

## Step plan (approval-gated)

| Step | Action | Verify |
|------|--------|--------|
| 1 | Snapshot disposable DB or use `docker-compose.test-db.yml` style local instance | Port not prod |
| 2 | Ensure `MIGRATION_ORDER.txt` lists V129–V132 after V128 (copy from PMA) | `rg V129 frds/manifest` |
| 3 | Add four SQL files from PMA paths (shared V129/V132, personal V130/V131) | Files present |
| 4 | Run migrator **only** on disposable DB | Columns exist via `\d` |
| 5 | Align API tree (`backend/api` or typescript — pick one layout) with account/bootstrap selecting `birth_year` | `/v1/me` 200 |
| 6 | Layer V130–V132 + P03/P04/PMA services as needed for the active NXT slice | Suite subset green |
| 7 | Keep `BIZ_V1_RUNTIME` off; R03 isolation tests still pass | 501 on biz |

---

## Minimum slices

| Goal | Migrations | Code |
|------|------------|------|
| Auth bootstrap only | V129 | Account + device bootstrap |
| Personal money | V129–V130 | Finance personal-* + life-expense |
| Personal experience | V129–V131 | Life ops / movement |
| Attention duration UI | V129–V132 | Attention command + projection |

---

## Rollback

- Disposable: destroy volume / recreate.  
- Shared (if ever approved later): restore PITR/snapshot — **no FRDS down scripts**.  
- Code: revert branch; leave dirty main untouched.

---

## Explicit non-goals

- Enabling Business V1 runtime  
- Running V103  
- Blind merge of all 19 commits into dirty main  
- Changing native application identifiers as part of migration work  

---

## Gate to execute

Requires separate approval after NXT-00.1 review. Until then, document-only.
