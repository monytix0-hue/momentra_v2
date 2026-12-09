# P1.5A Shared Outbox Contract

**Decision:** ENG-P14-04  
**Status:** APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED  
**Approval evidence:** Product owner explicitly approved engineering decision dispositions (P1.5A authorization)

## Verified retained infrastructure

| Component | Path / note |
|---|---|
| Transactional outbox insert | `backend/typescript/src/platform/events/outbox.ts` (`insertDomainEventAndOutbox`, `recordCommandSideEffects`) |
| Outbox queue | `backend/typescript/src/platform/queue/outbox-queue.ts` — queueId `momentra-outbox` (existing) |
| Dispatcher worker | `backend/workers/outbox-dispatcher` |
| Command transaction | `backend/typescript/src/platform/transaction/run-command.ts` |

## Approved topology

- Reuse shared outbox + `momentra-outbox` for initial Business implementation
- Event namespace `biz.v1.*`; company-scoped identities; idempotent consumers
- Legacy Business events remain quarantined
- Personal/Group processing compatibility preserved
- Optional `biz-*` queues remain **unprovisioned** logical classifications until measured need + authorized infra change

## Design requirements to reconcile at implementation

Namespace routing · consumer eligibility · dedup · job identity · retry/DLQ · backpressure · fairness · observability · projection rebuild / AI-Story workload isolation.

Where shared dispatcher lacks a verified isolation feature, record an implementation dependency — do not invent capabilities.

## Production restrictions (HOLD)

Do not start workers, provision queues, replay legacy events, activate schedules, modify production Redis, or deploy Business consumers during P1.5A.

Registry: `registries/p15a/implementation-decision-registry.json` · P1.4 `queue-registry.json`
