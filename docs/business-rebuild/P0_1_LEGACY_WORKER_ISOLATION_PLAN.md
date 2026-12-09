# P0.1 Legacy Worker / Outbox Isolation Plan

**Date:** 2026-12-09  
**Constraint:** No truncation of outbox/domain events; no Redis FLUSH; no Business file deletion in this phase.

---

## 1. Runtime map (RETAIN workers)

| Process | Path | Business coupling |
|---|---|---|
| outbox-dispatcher | `backend/workers/outbox-dispatcher` | Polls `events.outbox_event`; enqueues BullMQ |
| projection-worker | `backend/workers/projection-worker` | Consumes outbox queue; marks processed |
| notification-worker | `backend/workers/notification-worker` | FCM + allowlist/dispatch |
| analytics-worker | `backend/workers/analytics-worker` | Analytics jobs; BUSINESS context map |
| scheduler | `backend/workers/scheduler` | Reminders / derived signals |
| memory-worker | `backend/workers/memory-worker` | Memory upkeep |

No Business-only worker packages exist.

---

## 2. Pending work identification (read-only queries)

Run on staging/production **read-only** before cleanup commit (operators):

```sql
-- Outbox backlog by topic (Business-ish names are uppercase event topics)
SELECT status, left(topic_code, 80) AS topic, count(*) 
FROM events.outbox_event
GROUP BY 1, 2
ORDER BY 3 DESC
LIMIT 100;

SELECT count(*) FROM events.outbox_event
WHERE status IN ('PENDING', 'PROCESSING', 'FAILED');
```

BullMQ (when Redis available): job counts on outbox / notification / analytics queues via existing `logOutboxStatusCounts` in `platform/queue/outbox-dispatch.ts`.

Scheduler: Business-derived signal evaluators in `platform/notifications/signals/evaluate-business.ts`.

---

## 3. Safe isolation strategy (application-level)

| Concern | Strategy |
|---|---|
| New Business commands | Stop after route/module isolation — no new outbox rows |
| Existing outbox rows | Allow dispatcher to deliver; consumers **mark processed** / no-op handlers — do not `TRUNCATE events.outbox_event` |
| Notification allowlist events (`BusinessIssueCreated`, `CompanyMemberAdded`, `BusinessMemoryCreated`, …) | Keep allowlist entries or map to no-op copy; **do not** remove FCM infra |
| `evaluate-business.ts` | Return empty / no signals |
| Analytics `mapAnalyticsContext(... BUSINESS)` | Idle branch OK |
| Projection hints `business.*` | Stop publishing after route wipe |
| Scheduler ticks | Skip Business evaluators |

---

## 4. What not to do

- Global Redis FLUSHALL  
- Delete `events.domain_event` history  
- Drop notification decision audit for investigation  
- Run V103 to “clear” worker dependencies  

---

## 5. Verification after approved cleanup

1. Outbox PENDING count stable or draining.  
2. Notification worker healthy; Personal/Group notifications still send.  
3. No crash loops on missing Business modules.  
4. Admin soak metrics ignore Business or show zero.

---

## 6. Status

Isolation plan **documented**. No worker changes applied in P0.1.
