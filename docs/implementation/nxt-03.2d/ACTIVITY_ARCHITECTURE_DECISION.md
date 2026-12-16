# ACTIVITY_ARCHITECTURE_DECISION

**Package:** NXT-03.2D  
**Status:** Established. Implementation may proceed.  
**Competing writers:** forbidden  
**Original 498-event backlog:** untouched  
**Stop rule used:** architecture is not ambiguous and does not require replacing the command-side Activity path.

## Binding authorities used

- `docs/architecture/ARCHITECTURE.md` — writes are commands; reads are projections; workers refresh projections
- `docs/implementation/nxt-03.1/ACTIVITY_PROJECTION_ROOT_CAUSE_REPORT.md`
- `docs/implementation/nxt-03.2/ACTIVITY_PROJECTION_IMPLEMENTATION_REPORT.md`
- `docs/implementation/nxt-03.2c/ACTIVITY_PROJECTION_DEPENDENCY_REPORT.md`
- `docs/implementation/nxt-03.2c/OUTBOX_RECOVERY_APPROVAL_PACKAGE.md`
- `docs/implementation/nxt-03.2a/NXT_03_2A_IMPLEMENTATION_AND_VERIFICATION_REPORT.md`
- `docs/implementation/personal-master-acceptance/03_QUICK_ADD_29_ACTION_MATRIX.md`
- `docs/implementation/personal-master-acceptance/05_FUNCTIONAL_GAP_CLOSURE.md`
- `frds/migrations/shared/V014__projection.sql` `projection.recent_activity`
- Current live command services and `GET /v1/personal/activity`

## Decision

**Authoritative Personal Activity persistence for newly posted supported commands is the command transaction.**

That transaction:

1. writes the domain fact
2. inserts `events.domain_event` and `events.outbox_event`
3. writes or updates `projection.recent_activity` on the same `PoolClient`

**Canonical Activity identity** is the existing unique constraint `uq_recent_activity__user_event (user_id, source_event_id)`, where `source_event_id` is the command's `domain_event_id`. Inserts use `ON CONFLICT (user_id, source_event_id) DO NOTHING`.

**The projection worker is not an Activity writer in this package.** NXT-03.2C recovered isolated worker runtime. The worker still ACKs. ACK-only completion is transport, not Activity correctness.

NXT-03.2D may make consumer completion succeed only after the required **already-persisted** Activity outcome is verified. Verification is a read of `projection.recent_activity`. It is not a second insert path.

**Asynchronous rebuild** remains the long-term worker role in `ARCHITECTURE.md` (`projection-worker` rebuilds projection rows). That rebuild is still the S0 deferred algorithm. Replacing command-side writes with a worker projector would be a substantial architectural replacement and is **not** approved here.

**Historical catch-up** of events whose commands never wrote Activity is backlog recovery. It requires separate approval. This package does not replay, backfill, or drain the original 498 PENDING rows.

## Who writes Activity now

Command-side writers already present in live `backend/api`:

| Command / service | Activity write | Event emitted |
|---|---|---|
| `createPersonalLifeExpense` | INSERT `EXPENSE_RECORDED` | `PersonalExpenseCreated` |
| `updatePersonalLifeExpense` | UPDATE existing expense Activity | `PersonalExpenseContextChanged`; optional `PersonalExpenseMoodSet` |
| `refundPersonalLifeExpense` | INSERT `REFUND_RECORDED` | `PersonalExpenseCreated` on the refund row |
| `voidPersonalLifeExpense` | UPDATE payload `status=VOIDED` on expense and linked refund Activity | `PersonalExpenseVoided` |
| `finance.createExpense` / update / void | INSERT / UPDATE `EXPENSE_RECORDED` | moment expense events |
| `createPersonalIncome` / update / void | INSERT / UPDATE `INCOME_RECORDED` | `IncomeRecorded` / `IncomeUpdated` / `IncomeVoided` |
| `recordObservation` | INSERT `{TYPE}_RECORDED` (`RECOVERY`, `MOOD`, `RHYTHM`, `WELLBEING`) | `LifeObservationRecorded` |
| `recordAttentionCapture` | INSERT `ATTENTION_CAPTURED` | `AttentionCaptured` |
| `recordLifeOpsAdjust` | INSERT `LIFE_OPS_ADJUSTED` | `LifeOpsAdjusted` |
| lifestyle / relationship / future-item commands | INSERT matching `*_RECORDED` | recorded events |
| `recordCommandSideEffects` | optional insert when `activity` is supplied | caller event |
| `recordMovement` (`MOVEMENT_RECORD`) | **no Activity write** | `MovementRecorded` |
| `createMilestone` (`MILESTONE_CREATE`) | **currently no Activity write** | `MilestoneCreated` |

PMA QA-25 names `POST /v1/moments/:id/milestones` projection `recent_activity`. That is an approved contract gap, not a new event type. NXT-03.2D may add a command-side `MILESTONE_RECORDED` write for Personal milestones, keyed by the existing `MilestoneCreated` domain event id.

PMA QA-03 Transfer lists projection `account position; personal_pulse`, not `recent_activity`. Finance `TRANSFER` / `SAVINGS_DEPOSIT` therefore stay non-writers. Workout/movement observations already write Activity through `LifeObservationRecorded`.

PMA QA-26 Reflection posts a MOOD observation. There is no separate reflection command. Mood Activity is `MOOD_RECORDED`.

## Which events require projection processing

For this package, "projection processing" means:

1. The command already persisted the Activity outcome in-transaction.
2. Outbox dispatch delivers the event.
3. The projection consumer verifies the required Activity outcome, then records consumer completion.

Create-style topics that must already have a row for `(actor_user_id, domain_event_id)`:

- `PERSONALEXPENSECREATED`
- `INCOMERECORDED`
- `LIFEOBSERVATIONRECORDED`
- `ATTENTIONCAPTURED`
- `LIFEOPSADJUSTED`
- `LIFESTYLEACTIVITYRECORDED`
- `RELATIONSHIPACTIVITYRECORDED`
- `FUTUREITEMRECORDED`
- `MILESTONECREATED` after the Personal command-side write exists

Correction/void topics that must already have the matching source Activity in the approved representation:

- `PERSONALEXPENSECONTEXTCHANGED` — original expense Activity updated, `correctionEventId` equals this event
- `PERSONALEXPENSEVOIDED` — source Activity payload `status=VOIDED`
- `INCOMEUPDATED` / `INCOMEVOIDED`
- `LIFESTYLEACTIVITYVOIDED` / `RELATIONSHIPACTIVITYVOIDED`

`PERSONALEXPENSEMOODSET` does not create a separate Activity row. Mood on an expense stays a field of the expense correction path.

Unsupported, synthetic, Group, and Business topics keep the 03.2C transport ACK path. They must not be deleted. They must not invent Activity rows.

## Whether transactional writes are authoritative

Yes, for newly generated supported Personal commands. GET `/v1/personal/activity` already reads those rows. Native clients already map that GET. A worker insert would duplicate the same logical records unless it reused the same `(user_id, source_event_id)`. That second insert path is a competing writer and is not introduced.

## Whether async projection is required

Not as a replacement writer.

Required in this package:

- keep command-side writes
- verify required Activity outcomes before treating consumer completion as Activity-complete
- keep worker isolation from 03.2C

Not required in this package:

- worker INSERT into `projection.recent_activity`
- historical backfill
- original 498-event replay

## Overlap of synchronous and asynchronous paths

They can overlap only as:

- command writes Activity
- worker later verifies that row and ACKs

They must not overlap as two inserts of the same event. If a worker restart redelivers an event, verification succeeds because the command row already exists. `ON CONFLICT DO NOTHING` remains the insert idempotency contract for command retries.

## Corrections and deletions

| Operation | Representation | GET behavior |
|---|---|---|
| Expense correction | UPDATE title, `occurred_at`, payload; keep original `recent_activity_id` and original `source_event_id` | Corrected row remains visible |
| Refund | New `REFUND_RECORDED` row keyed by refund domain event | Visible as a refund record |
| Void | UPDATE payload `status=VOIDED`; row remains stored | GET excludes `status=VOIDED` |
| Income correction/void | UPDATE matching income Activity | Void follows existing payload status contract |
| Observation/attention/recovery/mood | Insert on create; no approved delete command in this package | Remain visible unless a later approved void exists |

## Implementation authorization

Architecture is clear enough to implement:

1. Keep all existing command-side Activity writers.
2. Add the missing Personal milestone command-side Activity write using existing `MILESTONE_RECORDED` and `MilestoneCreated`.
3. Make the projection worker verify required Activity outcomes before consumer success. Do not let it write Activity.
4. Do not change financial-account repair, V129/V130 bytes, Business fail-closed behavior, or the original backlog.

If a later finding required worker-side Activity inserts as a replacement for command writes, implementation would stop for review. That finding is not present.
