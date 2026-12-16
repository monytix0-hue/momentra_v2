# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2D Personal Activity Projection  
**Published:** 2026-12-16, before NXT-03.2D source edits  
**Checkpoint:** `7d2e1aeb`  
**Architecture:** `ACTIVITY_ARCHITECTURE_DECISION.md`  
**Stop rule:** if correctness needs writes outside this list, stop for review. Do not introduce a competing Activity writer. Do not commit 03.2D until reviewed. Do not start NXT-04. Do not replay the original 498 PENDING rows.

## 1. Authorized writes

| File | Intended change |
|---|---|
| `backend/api/src/modules/work/service.ts` | Personal `MILESTONE_CREATE` writes `MILESTONE_RECORDED` in the same transaction, keyed by `MilestoneCreated` `domain_event_id`. Group/Business milestone paths stay unchanged except this Personal Activity insert. |
| `backend/workers/projection-worker/src/index.ts` | Keep 03.2C isolated startup. Verify required Personal Activity outcomes before consumer success. Do not INSERT/UPDATE `projection.recent_activity`. Keep unsupported-topic transport ACK. |
| `backend/api/tests/nxt-03.2d-personal-activity.test.ts` | Isolated Activity, idempotency, API, financial-safety, isolation, and unsupported-event acceptance tests |
| `docs/implementation/nxt-03.2d/**` | Reports and evidence |

Native Android/iOS sources stay read-only unless mapping against the corrected Activity contract is proven wrong. If a native mapping fix is required, stop and amend this allowlist before editing native files.

## 2. Read-only closure

- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- `backend/api/src/modules/finance/personal-income.ts`
- `backend/api/src/modules/finance/movement.ts`
- `backend/api/src/modules/personal/service.ts`
- `backend/api/src/modules/personal/life-ops-precision.ts`
- `backend/api/src/modules/projection/service.ts`
- `backend/api/src/api/v1/router.ts`
- `backend/api/src/platform/events/outbox.ts`
- `backend/workers/shared/runtime.ts`
- `backend/workers/outbox-dispatcher/src/index.ts`
- Existing 03.2 / 03.2A / 03.2C / Personal / Group / Business tests
- `Mobile apps/APK_NXT` and `Mobile apps/Momentra_next` Activity mapping

## 3. Forbidden writes

- `frds/migrations/**` and `frds/manifest/MIGRATION_ORDER.txt`
- Dirty V133, V131, V132
- V129 and V130 SQL bytes
- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- Business modules and `/v1/biz` flags
- Projection worker Activity INSERT/UPDATE
- Original database containing 498 PENDING events
- Production / remote databases and Redis
- `.env`, credentials
- Test assertion weakening
- Historical Activity backfill
- New event types

## 4. Isolated environment plan

1. Record original outbox census and hash.
2. Stop original Postgres without deleting volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`.
3. Start a new disposable Postgres on `127.0.0.1:55432` with a fresh 03.2D volume, approved DB name, marker, and V001–V130 chain.
4. Hold dirty V133 off disk during that install.
5. Start Redis on a dedicated loopback port other than `6379`, leftover `56379`, and 03.2C `56380` if those remain in use. Proposed: `56381`.
6. Start workers only against that isolated pair after identity checks.
7. After evidence, stop workers, stop the isolated pair, restore original Postgres, and reconfirm 498 PENDING / 0 PROCESSING and hash `40489f42212fcb4e17f5809956b979aa`.

## 5. Proceed

The allowlist matches authorized NXT-03.2D scope. Implementation may proceed on the files in section 1 only.
