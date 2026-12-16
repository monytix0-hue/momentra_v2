# WORKER_IDEMPOTENCY_REPORT

**Package:** NXT-03.2C  
**Log:** `evidence/runtime/02_nxt032c_worker_runtime.log`  
**Financial writes:** actual Personal expense and refund commands on the isolated database

## Duplicate delivery

Test 8 published `NXT032CDUPLICATE`, attempted a second claim, and enqueued the same `outboxEventId` again. The second claim did not return the published row. Consumer state stayed one `PROJECTION_WORKER` row.

## Concurrent claiming

Test 9 claimed two new events from two worker ids at once. The combined claim set had unique `outbox_event_id` values.

## Retry and handler failure

Test 10 requeued a `FAILED` row after backoff and published it.  
Test 11 threw once in the projection processor. BullMQ retried. Consumer `SUCCEEDED` was written only after the later successful attempt. Outbox `PUBLISHED` is the dispatch boundary, not the product handler outcome. The test waited for the consumer row before treating handler success as complete.

## Restart / interrupted processing

Test 12 used `skipPublishAck` so the row stayed `PROCESSING` under the crashed worker id. After a stale lock, reclaim returned it to `PENDING`. Restarted dispatcher and projection published it.

## Financial side effects

Test 14 created a Bank account, posted a Personal expense of `40.0000` on that account, then refunded `10.0000`. Those commands generated isolated outbox events.

After duplicate dispatch and projection ACK:

| Check | Result |
|---|---|
| Expense + refund row count | unchanged at 2 |
| `projection.recent_activity` count | unchanged |
| Selected financial account | both rows remained on the Bank account |
| Other user Activity GET | did not contain `NXT032C Financial` |
| Owner Activity GET | 200 |

Worker retries and duplicate deliveries did not create a second expense, a second refund, a second Activity row, or a changed selected account. Cross-user Activity remained isolated.

NXT-03.2A account-association acceptance was re-run on the isolated database: **7 pass / 0 fail**. Log: `evidence/regression/nxt-03.2a-acceptance.log`

## What this does not prove

ACK-only projection does not write Activity. Financial idempotency here is the existing in-transaction life-expense / refund path plus duplicate worker delivery that does not re-execute those commands. A future Activity projector must keep the `(user_id, source_event_id)` `ON CONFLICT` contract.
