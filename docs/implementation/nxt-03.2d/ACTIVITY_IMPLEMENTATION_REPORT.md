# ACTIVITY_IMPLEMENTATION_REPORT

**Package:** NXT-03.2D Personal Activity Projection  
**Checkpoint:** `7d2e1aeb`  
**Architecture:** `ACTIVITY_ARCHITECTURE_DECISION.md`  
**Allowlist:** `BACKEND_WRITE_ALLOWLIST.md`  
**Commit:** not performed  
**Push:** not performed

## Implemented architecture

Command-side in-transaction writes remain the Activity owner for newly posted supported Personal commands. The projection worker verifies the already-persisted Activity outcome, then records consumer completion. The worker does not INSERT or UPDATE `projection.recent_activity`.

NXT-03.2C isolated worker startup remains. `consumer_ack_bounded` is still a transport log. It now carries `activityVerified`. Successful consumer completion for required Personal Activity topics happens only after verification succeeds.

## Authorized source changes

| File | Change |
|---|---|
| `backend/api/src/modules/work/service.ts` | After Personal `MILESTONE_CREATE` audit, INSERT `MILESTONE_RECORDED` keyed by `MilestoneCreated` `domain_event_id`, `ON CONFLICT (user_id, source_event_id) DO NOTHING`. Group/Business paths stay unchanged. |
| `backend/workers/projection-worker/src/index.ts` | Add `verifyRequiredActivity` and call it from `markConsumerProcessed` before `PROJECTION_WORKER` success. No Activity writes. Isolated boot preserved. |
| `backend/api/tests/nxt-03.2d-personal-activity.test.ts` | Isolated Activity, idempotency, API, financial-safety, isolation, and unsupported-event acceptance tests. Gated by `NXT032D_ACTIVITY=1` and `NXT032D_ISOLATED_DB=1`. |
| `docs/implementation/nxt-03.2d/**` | Reports and evidence |

`backend/api/src/modules/work/service.ts` remains an untracked live API source, matching the rest of `backend/api/src/modules/work/`. HEAD `7d2e1aeb` does not track that tree.

## Milestone Activity write

`createMilestone` (`backend/api/src/modules/work/service.ts` L110–179):

- Governance still requires `MILESTONE_CREATE`.
- Missing `goalId` still calls `ensureDefaultGoal` (L91–108), which may call `createGoal` and therefore `GOAL_CREATE`.
- After audit, Personal moments INSERT:

```
MILESTONE_RECORDED
payload { milestoneId, goalId, title, status, targetAt }
identity (user_id, source_event_id=domainEventId)
```

Supported Personal work-milestone path on the isolated catalog:

| Moment type | `MILESTONE_CREATE` | `GOAL_CREATE` | POST `/milestones` |
|---|---|---|---|
| `LIFE_RHYTHM` | absent | absent | 403 `GOVERNANCE_DENIED` |
| `FUTURE_MILESTONE` | present | absent | 403 because `ensureDefaultGoal` → `createGoal` |
| `FUTURE_GOAL` | present | present | 201 and one `MILESTONE_RECORDED` row |

Evidence: `evidence/sql/05_milestone_capabilities.txt`, `evidence/runtime/04_nxt032d_activity.log`.

Future-item kind `MILESTONE` already wrote `MILESTONE_RECORDED` keyed by `itemId` (`backend/api/src/modules/personal/future-precision.ts` L182–196). That writer was left unchanged.

No capability was newly enabled.

## Worker verification

`CREATE_ACTIVITY_TOPICS` (`backend/workers/projection-worker/src/index.ts` L20–30):

`PERSONALEXPENSECREATED`, `INCOMERECORDED`, `LIFEOBSERVATIONRECORDED`, `ATTENTIONCAPTURED`, `LIFEOPSADJUSTED`, `LIFESTYLEACTIVITYRECORDED`, `RELATIONSHIPACTIVITYRECORDED`, `FUTUREITEMRECORDED`, `MILESTONECREATED`.

`verifyRequiredActivity` L44–177:

- Non-Personal `MILESTONECREATED` is `transport_only`.
- Create topics require `(actor_user_id, domain_event_id)`.
- Expense correction requires the source Activity row with matching `correctionEventId`.
- Expense mood set requires the existing expense Activity row.
- Void topics require payload `status=VOIDED`.
- All other topics remain `transport_only`.

`markConsumerProcessed` L179–220 verifies first. Verified topics log `activity_projection_verified`. Consumer state is then written `SUCCEEDED`. `consumer_ack_bounded` includes `activityVerified`.

If verification fails, the transaction throws. Consumer success is not recorded.

## Unchanged owners

These writers were already present and were not edited:

| Operation | Owner | Representation |
|---|---|---|
| Expense create | `life-expense.ts` `writeExpenseActivity` L249–277, create L524 | INSERT `EXPENSE_RECORDED` |
| Expense correction | `updatePersonalLifeExpense` L660–682 | UPDATE same row; `correctionEventId` |
| Refund | refund L777 | INSERT `REFUND_RECORDED` |
| Void | void L825–857 | payload `status=VOIDED` |
| Income create | `personal-income.ts` L137–141 | INSERT `INCOME_RECORDED` |
| Income update/void | L276–290 / L351–356 | UPDATE matching income Activity |
| Workout / recovery / mood | `personal/service.ts` L120–141 | `{TYPE}_RECORDED` |
| Attention | `life-ops-precision.ts` L262–267 | `ATTENTION_CAPTURED` |
| Finance `TRANSFER` | `movement.ts` L23–73 | no Activity write |

PMA QA-03 Transfer projection remains account position / pulse, not `recent_activity`. Workout/movement observation remains `RECOVERY`. Reflection posts `MOOD`.

## Preserved constraints

- `life-expense.ts` SHA-256 `7fabcacf5dda156db97dff1e9362ae72d49509c382e9c42039f211b381df31dd`
- `financial-account.ts` SHA-256 `1a53c0a24bc846977787f431820e1ca178d8882153b5e1e377b2d6c8518d0ff0`
- V129 `45381d31…`, V130 `7d72e71f…`
- `shared/runtime.ts` `e76f4451…`, dispatcher `9cef1f53…`
- No schema change. Unique index `uq_recent_activity__user_event` already existed (`evidence/sql/02_recent_activity_indexes.txt`).
- `npx tsc --noEmit` exit 0 (`evidence/runtime/09_api_tsc_after_impl.txt`)

## Isolated execution

Workers ran only against `momentra-nxt032d-postgres` / Redis `127.0.0.1:56381` after identity checks. Original `momentra-test-postgres` stayed stopped until restore. Evidence: `evidence/runtime/08_*.log`, `evidence/outbox/06_original_*`.

## Not done here

- No competing worker Activity writer
- No historical backfill
- No original 498-event drain
- No native source change
- No commit
- NXT-04 not started
