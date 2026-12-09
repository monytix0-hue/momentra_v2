# P0-B Worker Isolation Report

**Date:** 2026-12-09  
**Plan:** `P0_1_LEGACY_WORKER_ISOLATION_PLAN.md`

## Shared runtimes (RETAIN)

| Worker | Entry | Business module imports |
|---|---|---|
| outbox-dispatcher | `backend/workers/outbox-dispatcher/src/index.ts` | None |
| projection-worker | `backend/workers/projection-worker/src/index.ts` | None |
| notification-worker | `backend/workers/notification-worker/src/index.ts` | None |
| analytics-worker | `backend/workers/analytics-worker/src/index.ts` | None |
| scheduler | `backend/workers/scheduler/src/index.ts` | None |
| memory-worker | `backend/workers/memory-worker/src/index.ts` | None |

Workers depend on shared TypeScript sources under `backend/typescript/src/` (compiled via API package). After isolation, those sources no longer import `modules/business/*`.

## Application-level isolation applied

| Concern | Status |
|---|---|
| New Business commands | Blocked (routes 501; moment schema rejects BUSINESS) → no new Business outbox from retired APIs |
| `evaluateBusinessSignals` | Returns `[]` (`platform/notifications/signals/evaluate-business.ts`) |
| Projection Business scope | Empty actions (`projection/service.ts`) |
| Bootstrap Business inventory | `business: []`, `companies: []` |
| Notification allowlist Business copy | Entries retained (no FCM infra removal); no new Business events expected |
| Redis FLUSH / outbox TRUNCATE | **Not performed** |

## Pending legacy jobs / events

Operator read-only inventory (not executed against production in P0-B; run before cleanup commit soak):

```sql
SELECT status, left(topic_code, 80) AS topic, count(*)
FROM events.outbox_event
GROUP BY 1, 2
ORDER BY 3 DESC
LIMIT 100;
```

**Policy:** Allow dispatcher to deliver; consumers mark processed / no-op. Do **not** purge shared queues or silently ACK without processing path.

## Personal / Group processing

Personal+Group regression suites continue to exercise API → outbox write paths successfully (Group green). Scheduler still runs Personal/Group evaluators alongside empty Business evaluator.

## Gaps

- Live Redis BullMQ depth not sampled in this environment.
- Historical Business allowlist event names remain for decode safety.
