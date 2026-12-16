# ACTIVITY_PROJECTION_DEPENDENCY_REPORT

**Package:** NXT-03.2C  
**Activity projection verdict:** INCOMPLETE  
**Worker runtime verdict:** independent PASS for isolated recovery

## Existing ACK-only handler

`backend/workers/projection-worker/src/index.ts` still contains:

```
Bounded projection consumer — records event_consumer_state only.
Full projection rebuild algorithms are deferred past S0.
```

The handler inserts `events.event_consumer_state` for `PROJECTION_WORKER` with status `SUCCEEDED` and logs `consumer_ack_bounded`. It does not write `projection.recent_activity`.

NXT-03.2C tests treat that ACK as supported transport handling only.

## Current Personal Activity write path

Repaired `backend/api/src/modules/personal/life-expense.ts` already writes Activity in the financial transaction:

- create: `INSERT INTO projection.recent_activity` `EXPENSE_RECORDED` with `ON CONFLICT (user_id, source_event_id) DO NOTHING`
- edit / void / refund: update or insert the matching Activity row

`GET /v1/personal/activity` reads `projection.recent_activity` and returns `recentActivityId` (`backend/api/src/modules/projection/service.ts`).

Workers are not the Activity write path for current Personal life-expense commands. Starting recovered workers does not complete Personal Activity.

## NXT-03.2D implementation requirements

Do not start NXT-03.2D in this package. The remaining Activity work is:

1. Decide whether catch-up/replay of historical Personal events is required after worker runtime recovery.
2. If a projector is required, implement topic handlers that write `projection.recent_activity` keyed by the existing `domain_event_id` / `source_event_id`.
3. Keep `ON CONFLICT (user_id, source_event_id) DO NOTHING` so replay cannot duplicate Activity.
4. Preserve owner isolation already enforced by `user_id`.
5. Do not treat `consumer_ack_bounded` as Activity success.
6. Define unsupported-topic behavior. Current verified worker path ACKs unknown topics. If product quarantine is required, that handler does not exist yet and must be designed in 03.2D rather than assumed complete.
7. Do not backfill historical expenses unless an approved idempotent recovery plan exists.
8. Do not replay the original 498 PENDING rows as part of Activity work until the recovery approval package is accepted.
9. Keep life-expense in-transaction Activity writes. A projector is catch-up, not a replacement for the current command path.

## Independent reporting

| Surface | Status |
|---|---|
| Worker compilation, isolated startup, Redis/Postgres, outbox dispatch, retry, duplicate delivery | recovered and verified on isolated events |
| Personal Activity projection completeness | incomplete until required handlers are implemented and verified |
| Original 498 PENDING backlog recovery | not executed |

NXT-03.2C stops before NXT-03.2D.
