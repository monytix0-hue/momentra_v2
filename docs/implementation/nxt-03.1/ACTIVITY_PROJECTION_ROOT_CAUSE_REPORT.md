# ACTIVITY_PROJECTION_ROOT_CAUSE_REPORT

**Workstream verdict: FAIL / NOT READY**

`GET /v1/personal/activity?limit=100` for disposable user `nxt03-personal-a` returned:

```json
{"data":{"items":[],"nextCursor":null},"status":"OK"}
```

Owner `5dca226f-6b98-5b0d-919a-9cb2aa7306f7` has **4** `finance.expense` rows and **0** `projection.recent_activity` rows. The empty GET is consistent with the read model. It is not a native mapping bug that hid existing owner rows.

No artificial projection rows were inserted. Native Activity was not fabricated for production.

## Trace

### Expense persistence

Owner expenses exist (`expense_sql.txt`): Coffee corrected POSTED 180, two RefundLunch POSTED 90, VoidTaxi VOIDED 40. Experience GET still reports `expenseCount: 2` and snapshot total `180.00` from expense facts, not from Activity.

### Domain event + outbox

`PersonalExpenseCreated` domain events exist for the owner (`personal_expense_created_actors.txt`, count 4). Matching outbox topics `PERSONALEXPENSECREATED` are **PENDING** with `attempt_count = 0` and null errors. Workers never claimed them.

### Worker consumption

No outbox-dispatcher, projection, notification, scheduler, analytics or memory worker process was running. `events.event_consumer_state`, `event_delivery_attempt` and `dead_letter_event` counts are 0.

Even if the projection worker were started, it only ACKs (`consumer_ack_bounded`) and does not write `projection.recent_activity` (`backend/workers/projection-worker/src/index.ts` L8–34).

### Activity read model

`projectionService.getPersonalActivity` reads `projection.recent_activity` where `user_id = $1` AND `domain_code = 'PERSONAL'` AND status is not VOIDED (`projection/service.ts` L1449–1500). Unique index `uq_recent_activity__user_event (user_id, source_event_id)` is present.

Other users have `EXPENSE_RECORDED` rows (`expense_recorded_activity_rows.txt`, 10 rows). None belong to the NXT-03 owner. Ownership filtering is working; the owner simply has no rows.

### API query

Route `GET /v1/personal/activity` is registered (`router.ts` L1483–1496). Default limit is 20; the handler caps at 50. Native requests `limit=100` (`PersonalApi.kt` L22–23). That cap is a secondary pagination limit, not the cause of `items: []`.

DTO maps `activityCode`, `title`, `occurredAt`, `activityPayload`. It **omits** `recentActivityId` even though the SQL selects it. Native then falls back to `recentActivityId` / `id` / `row-$idx` (`PersonalRepository.kt` L406–419). This is a follow-on mapping gap after rows exist.

### Native Activity mapping

Production Activity uses `GET v1/personal/activity`. DEBUG gallery uses `previewFixtureActivity()` and must not be treated as production Activity. Gallery Activity cards (`27_gallery_activity.png`, `28_gallery_activity_scroll.png`) are fixture rows.

### Why life-expense never fills Activity

HEAD `createPersonalLifeExpense` inserts the expense, domain event, outbox and audit. It does **not** insert `projection.recent_activity` (`rg recent_activity` on `life-expense.ts`: no match).

HEAD `finance.createExpense` and `personal-income.ts` insert `EXPENSE_RECORDED` / `INCOME_RECORDED` in the same transaction with `ON CONFLICT (user_id, source_event_id) DO NOTHING`. PMA `life-expense.ts` does the same (L417–444).

Pulse `widgetPayload` is empty. Experience totals still move because experience reads expense facts.

## Exact broken dependency

**Primary:** HEAD Personal life-expense create/refund/void never writes `projection.recent_activity`.

**Secondary:** Outbox workers cannot start because they import missing `backend/typescript/...` modules, and the projection worker would ACK without projecting Activity even after a retarget.

Workers are not the Activity write path used by HEAD moment expense or PMA life-expense. Starting workers alone will not populate Personal life-expense Activity.

V129–V132 schema presence does not write Activity rows.

## Remediation (approval required)

1. In `createPersonalLifeExpense`, after the domain event, insert `EXPENSE_RECORDED` into `projection.recent_activity` with the same payload contract as `finance.createExpense`, including `financialAccountId` once that field is honoured.
2. Void should mark payload status VOIDED (read already excludes VOIDED). Refund should insert the refund activity the way PMA does, still without fake backfill.
3. Include `recentActivityId` in the GET DTO so native ids are stable.
4. Do **not** backfill historical owner expenses into `recent_activity` unless an approved, idempotent recovery plan exists (`ON CONFLICT (user_id, source_event_id)`).
5. Do not start workers as a substitute for the life-expense Activity write.

## Tests after approval

- POST life-expense → GET activity contains that expense for the owner only
- Void removes it from GET activity
- Repeat post with the same domain event id does not duplicate (`ON CONFLICT`)
- Other users’ rows stay invisible
- Native reload after save shows the row without fixture data
