# WP-P2.9 Existing Infrastructure Reuse Map

| Capability | Path | Disposition |
|---|---|---|
| Domain event + outbox insert | `platform/events/outbox.ts` | Extended (envelope columns); single bus retained |
| Outbox claim / publish / reclaim | `platform/queue/outbox-dispatch.ts` | Reused unchanged |
| BullMQ queue | `platform/queue/outbox-queue.ts` | Reused; honors `redisConfigured()` disable flag |
| Outbox dispatcher process | `backend/workers/outbox-dispatcher` | Existing; not production-activated for Business |
| Projection worker ack | `backend/workers/projection-worker` | Existing bounded ack; biz bounded consumer separate |
| `events.*` tables | `frds/migrations/shared/V011__events.sql` | Reused (no new migration) |
| `runCommand` / idempotency | biz command executor + V110 | Reused |
| Personal/Group producers | existing modules | Untouched call paths; shared INSERT shape |
