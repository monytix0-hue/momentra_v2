# ACTIVITY_EVENT_HANDLER_MATRIX

**Package:** NXT-03.2D  
**Published:** before 03.2D source edits  
**Writer rule:** command transaction owns Activity persistence. Projection worker verifies; it does not insert.

Topic codes below are `eventName.toUpperCase()`, matching `insertDomainEventAndOutbox`.

## Personal command handlers

| Operation | Route | Event | Topic | Activity owner | Activity code / representation | Worker verification |
|---|---|---|---|---|---|---|
| Expense creation | `POST /v1/personal/expenses` | `PersonalExpenseCreated` | `PERSONALEXPENSECREATED` | `life-expense.ts` `writeExpenseActivity` | INSERT `EXPENSE_RECORDED`; payload includes `expenseId`, amount, currency, category, subcategory, `financialAccountId`, `POSTED` | Row exists for `(actor, domain_event_id)` |
| Expense correction | `PATCH /v1/personal/expenses/:expenseId` | `PersonalExpenseContextChanged` | `PERSONALEXPENSECONTEXTCHANGED` | `life-expense.ts` UPDATE | Same Activity row; payload merge; `correctionEventId` | Source expense Activity exists and `correctionEventId` matches this event |
| Expense mood on correction | same PATCH when `moodCode` sent | `PersonalExpenseMoodSet` | `PERSONALEXPENSEMOODSET` | no separate Activity row | Expense Activity already updated by the correction path | Existing expense Activity remains present |
| Refund | `POST /v1/personal/expenses/:expenseId/refund` | `PersonalExpenseCreated` | `PERSONALEXPENSECREATED` | `writeExpenseActivity` | INSERT `REFUND_RECORDED`; payload `expenseId` is refund id, `reversedExpenseId` original | Row exists for `(actor, refund domain_event_id)` |
| Void | `POST /v1/personal/expenses/:expenseId/void` | `PersonalExpenseVoided` | `PERSONALEXPENSEVOIDED` | UPDATE payload | `status=VOIDED` on expense and linked refund Activity | Source Activity payload status is `VOIDED` |
| Income | `POST /v1/moments/:id/income` | `IncomeRecorded` | `INCOMERECORDED` | `personal-income.ts` INSERT | `INCOME_RECORDED` | Row exists for `(actor, domain_event_id)` |
| Income correction | `PATCH /v1/moments/:id/income/:incomeId` | `IncomeUpdated` | `INCOMEUPDATED` | UPDATE income Activity | Same row updated | Income Activity still present for `incomeId` |
| Income void | `DELETE /v1/moments/:id/income/:incomeId` | `IncomeVoided` | `INCOMEVOIDED` | UPDATE payload status | Existing void representation | Income Activity payload voided or otherwise matches current command contract |
| Workout / movement observation | `POST /v1/moments/:id/observations` `RECOVERY` | `LifeObservationRecorded` | `LIFEOBSERVATIONRECORDED` | `personal/service.ts` INSERT | `RECOVERY_RECORDED` | Row exists for `(actor, domain_event_id)` |
| Recovery | same observations `RECOVERY` | `LifeObservationRecorded` | `LIFEOBSERVATIONRECORDED` | INSERT | `RECOVERY_RECORDED` | Same |
| Mood and reflection | observations `MOOD` (QA-26 reflection posts mood) | `LifeObservationRecorded` | `LIFEOBSERVATIONRECORDED` | INSERT | `MOOD_RECORDED` | Same |
| Attention | `POST /v1/moments/:id/attention-captures` | `AttentionCaptured` | `ATTENTIONCAPTURED` | `life-ops-precision.ts` INSERT | `ATTENTION_CAPTURED` | Row exists |
| Personal milestone | `POST /v1/moments/:id/milestones` | `MilestoneCreated` | `MILESTONECREATED` | **gap:** work milestone currently writes none. PMA QA-25 requires `recent_activity` | Approved code already used elsewhere: `MILESTONE_RECORDED` | After the command-side write, row exists for `(actor, domain_event_id)` |
| Finance transfer / savings | `POST /v1/moments/:id/movements` | `MovementRecorded` | `MOVEMENTRECORDED` | No Activity write. PMA QA-03 projection is account position / pulse | No invented Activity code | Transport ACK only |
| Lifestyle / relationship / future item | existing Personal routes | matching recorded events | matching topics | Existing command INSERT | existing `*_RECORDED` codes | Row exists |

## Non-Personal / unsupported

| Topic class | Worker behavior |
|---|---|
| Synthetic `NXT032C*` / `NXT032D*` | Transport ACK. Do not invent Activity |
| Group topics already in command writers | Leave Group writers unchanged. Do not add a Personal Activity insert |
| Business topics | Business remains fail-closed. Worker must not activate Business |
| Unknown topic | Remain present. 03.2C verified non-drop. No product quarantine handler is added here |

## Idempotency

| Case | Required outcome |
|---|---|
| Command retry, same Idempotency-Key | `runCommand` returns first result. Activity row count unchanged |
| Repeated event delivery | Unique `(user_id, source_event_id)` keeps one row. Worker verification succeeds on the existing row |
| Multiple worker claims | Outbox `FOR UPDATE SKIP LOCKED` plus consumer unique `(consumer_code, domain_event_id)` |
| Worker restart | Redelivery verifies existing Activity, then ACKs |
| Handler failure | No `SUCCEEDED` until verification and ACK transaction succeed |
| Existing Activity row | Create verification passes; no second insert |
| Transactional write overlapping event processing | Worker reads the command row. It does not insert |

## Financial safety

Worker verification must not call expense, refund, void, income, or movement commands. Duplicate delivery must leave expense count, refund count, Bank association, and balances unchanged.
