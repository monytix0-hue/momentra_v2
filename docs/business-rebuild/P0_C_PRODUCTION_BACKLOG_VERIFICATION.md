# P0-C Production Backlog Verification

**Date:** 2026-12-09

## Production access

**PRODUCTION_BACKLOG_VERIFICATION_PENDING**

No authorized production `DATABASE_URL` / Redis endpoint was available in this session (`productionAccess: false`).

This remains a **deployment blocker**, not a blocker for a verified local cleanup commit.

## Local / shared-dev probe (NOT production)

Read-only queries against the local env DB (no deletes, no ACK, no purge):

```sql
-- backlog statuses
SELECT status, count(*) FROM events.outbox_event
WHERE status IN ('PENDING','PROCESSING','FAILED','DEAD_LETTER')
GROUP BY 1;

-- business-ish topics (names only; no payloads)
SELECT status, left(topic_code, 80), count(*), min(created_at), max(created_at)
FROM events.outbox_event
WHERE topic_code ILIKE '%BUSINESS%' OR topic_code ILIKE '%COMPANY%' OR topic_code ILIKE '%OPERATING%'
GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 50;
```

### Observed (dev DB)

| Metric | Value |
|---|---|
| PENDING / PROCESSING / FAILED | **0 rows** in probe |
| DEAD_LETTER (all topics) | **93** |
| Business-ish topics | Dominantly `PUBLISHED` historical (`BUSINESSSETUPACTIVATED`, `COMPANYCREATED`, `BUSINESSEXPENSEPOSTED`, …) — counts recorded without payload contents |

Redis/BullMQ production depths: **not sampled** (no production Redis).

## Restrictions honored

- No queue purge
- No silent ACK
- No outbox deletion
- No event replay
- No production data modification
- No sensitive payloads in this report

## Operator follow-up (before deploy)

1. Run the SQL above on production read-replica.
2. Sample BullMQ waiting/delayed/active/failed for outbox/notification/analytics queues.
3. Confirm DEAD_LETTER / quarantined Business topics policy without purge of shared queues.
