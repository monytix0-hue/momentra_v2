# WP-P2.9 Outbox Architecture (ENG-P14-04)

## Decision
**Use shared `momentra-outbox` initially.** Optional `biz-*` queues remain unprovisioned.

## Routing
- Durable rows: `events.domain_event` + `events.outbox_event` (same TX as command).
- Topic for freeze-registered biz events: `BIZ.V1.<FAMILY>.<EVENT>` (uppercase).
- PascalCase `event_name` preserved (DB CHECK); canonical type in `metadata.eventType`.
- Partition key: `companyId` for biz foundation events.

## Consumer isolation
- Consumer identity = `consumer_code` in `events.event_consumer_state`.
- Multiple consumers may process the same `domain_event_id` independently.
- Bounded biz consumer code: `BIZ_BOUNDED_PROJECTION` (test-gated).

## Namespace / queue ownership
- Queue name: `momentra-outbox` (platform-owned).
- Business does not own a separate Redis topology in P2.9.

## Retry / failure isolation / backpressure
- Dispatcher: FAILED → backoff via `available_at`; exhaustion → `DEAD_LETTER`.
- Consumer: retryable vs permanent classification; DLQ via `events.dead_letter_event`.
- No Redis-only dedupe for integrity.

## Operational dependencies
- Postgres (durable).
- Redis (transport only; absent → leave PENDING).
- REL-PROD-HOLD-01 OPEN — production Redis/outbox backlog unverified.
