# CHECKPOINT_REPORT

**Package:** NXT-03.2E Personal budgets, bills and goals  
**Previous accepted package:** NXT-03.2B.2 PASS WITH GAPS  
**Preserved previous HEAD:** `cd444dee`  
**Checkpoint commit:** `93ad8b0ed5c6fa0e78b43bc4b8fb314eafe2f389`  
**Message:** `fix(account): remove device tokens safely during transactional account deletion`  
**Author:** `resolvingpoint-dot`  
**Push:** not performed  
**NXT-03.2E committed:** no

## Selective commit

Committed the verified NXT-03.2B.2 account deletion repair, acceptance tests, documentation and evidence against `docs/implementation/nxt-03.2b.2/BACKEND_WRITE_ALLOWLIST.md`.

Committed paths:

- `backend/api/src/modules/account/service.ts`
- `backend/api/src/api/v1/router.ts` (deletion transaction)
- `backend/api/src/api/middleware/auth.ts` (DELETED 401)
- `backend/api/tests/nxt-03.2b.2-account-deletion.test.ts`
- `docs/implementation/nxt-03.2b.2/**`
- `.trail/learnings/2026-12-16-account-deletion-repair-deletes-device-rows-resolvingpoint.md`

Unrelated dirty native/worktree paths stayed unstaged. Dirty V133/V134, credentials, local configuration and generated binaries were excluded.

`git show --stat 93ad8b0e` recorded 72 files. The checkpoint did not restore V131, V132 or V133.

## Learning

Title: Account deletion repair deletes device rows instead of nulling V033 push_token.

The committed learning records that V033 keeps `push_token TEXT NOT NULL`, so deletion removes the authenticated user's `platform.user_device` rows rather than writing a null token.

## Original backlog at checkpoint

| Check | Result |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| Hash | `40489f42212fcb4e17f5809956b979aa` |

Original container `momentra-test-postgres` was later stopped for isolated NXT-03.2E work. Volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` was preserved. Original backlog was not processed.

After NXT-03.2E isolated work, original Postgres was restored on `127.0.0.1:55432`. Hash remained `40489f42212fcb4e17f5809956b979aa`. Evidence: `evidence/outbox/01_original_outbox_after.txt`.

## Carry-forward still deferred

- Historical S1 409 and S2 `null !== 0`
- Original 498 drain
- 434 unsupported event routing decisions
- 8 historical Activity gaps
- 314 GRANT/POLICY restore errors
- Analytics enqueue failure
- Notification worker verification
- iOS Mac compilation and device verification
