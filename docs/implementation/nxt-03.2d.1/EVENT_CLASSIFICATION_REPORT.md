# EVENT_CLASSIFICATION_REPORT

**Package:** NXT-03.2D.1  
**Source:** recovery clone of the protected 498 PENDING backlog  
**Inventory:** `OUTBOX_EVENT_INVENTORY.csv`  
**Totals evidence:** `evidence/classification/01_classification_totals.txt`

Classification used the live projection-worker contract in `backend/workers/projection-worker/src/index.ts` and `ACTIVITY_EVENT_HANDLER_MATRIX.md`. No event was assumed eligible.

## Method

For each of the 498 outbox rows the inventory records:

- outbox and domain event identity
- topic / event name
- source aggregate
- owner (`actor_user_id`)
- creation and occurrence time
- attempt count
- expected handler
- required Activity outcome
- existing consumer state
- existing authoritative Activity record
- financial side-effect risk

Classes:

| Class | Rule |
|---|---|
| `ELIGIBLE_FOR_VERIFICATION` | Worker requires an Activity outcome and the clone already has that outcome |
| `ALREADY_COMPLETED` | `PROJECTION_WORKER` consumer already `SUCCEEDED` or `SKIPPED` |
| `MISSING_AUTHORITATIVE_ACTIVITY` | Worker requires an Activity outcome and the required row/representation is absent |
| `UNSUPPORTED_EVENT` | Worker transport ACK only; Activity is not verified on this topic |
| `INVALID_OR_INCONSISTENT` | Missing domain event, unexpected outbox status/attempt, or missing actor on a create topic |
| `REQUIRES_MANUAL_REVIEW` | Business topic or other unclassified case |

Consumer state on the clone was empty before rehearsal, so `ALREADY_COMPLETED` is 0.

## Totals

| Classification | Count |
|---|---|
| ELIGIBLE_FOR_VERIFICATION | 56 |
| ALREADY_COMPLETED | 0 |
| MISSING_AUTHORITATIVE_ACTIVITY | 8 |
| UNSUPPORTED_EVENT | 434 |
| INVALID_OR_INCONSISTENT | 0 |
| REQUIRES_MANUAL_REVIEW | 0 |
| **Total** | **498** |

56 + 8 + 434 = 498.

No Business topics were present. No invalid/inconsistent rows were found.

## Eligible topics

| Topic | Eligible |
|---|---|
| PERSONALEXPENSECREATED | 35 |
| PERSONALEXPENSEVOIDED | 6 |
| PERSONALEXPENSECONTEXTCHANGED | 4 |
| LIFEOBSERVATIONRECORDED | 4 |
| RELATIONSHIPACTIVITYRECORDED | 3 |
| ATTENTIONCAPTURED | 2 |
| INCOMERECORDED | 1 |
| PERSONALEXPENSEMOODSET | 1 |

## Missing authoritative Activity

| Topic | Missing |
|---|---|
| PERSONALEXPENSECREATED | 5 |
| PERSONALEXPENSECONTEXTCHANGED | 2 |
| PERSONALEXPENSEVOIDED | 1 |

These 8 events are listed in `HISTORICAL_ACTIVITY_GAP_REPORT.md`.

## Unsupported topics

434 events are transport-only for this worker. That includes Group finance and collaboration topics, Personal moment/setup/bill/budget topics, `MOVEMENTRECORDED`, `GOALCREATED`, and `LIFEOBSERVATIONVOIDED`. Some of those events already have command-side Activity rows. The worker still does not verify those topics, so they are not classified `ELIGIBLE_FOR_VERIFICATION`.

Group `GROUP_MEMBER_JOINED` Activity is owned by the joining member while `GroupInviteRedeemed` actor is the inviter. That pre-existing 50-row mismatch is Group command-side authorship, not a Personal ownership leak.

## Financial risk

Create/correct/void Personal expense topics, Group expense topics, settlements, and movements are `HIGH`. Bills and budgets are `MEDIUM`. Remaining topics are `LOW`. Recovery verification is read-only against finance; risk records exposure if a worker ever re-executed commands. This rehearsal did not re-execute commands.

## Rehearsal reconciliation

After isolated dispatch:

- 56 eligible events verified and consumer-acked
- 434 unsupported events transport-acked
- 8 missing-Activity events published by the dispatcher and refused by the worker
- 0 false acknowledgements

Evidence: `evidence/classification/02_rehearsal_outcome_totals.txt`.
