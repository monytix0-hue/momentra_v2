# WP-P2.9-C Persistence + Shared Outbox

## Migrations

No new migrations in WP-P2.9. Retained V011 `events.*` (+ related platform objects) satisfy persistence requirements.

## Objects used (durable)

| Concern | Table / mechanism |
|---|---|
| Event identity | `events.domain_event.domain_event_id` PK |
| Outbox identity | `events.outbox_event.outbox_event_id` PK; FK → domain_event |
| Dispatch state | `outbox_event.status` PENDING/PROCESSING/PUBLISHED/FAILED/DEAD_LETTER |
| Claim ownership | `locked_by`, `locked_at` |
| Claim recovery | `reclaimStaleProcessing` → PENDING when lease expired |
| Attempt counts | `attempt_count`, `max_attempts` |
| Retry scheduling | `available_at` + exponential backoff |
| Consumer identity | `events.event_consumer_state.consumer_code` |
| Processed-event identity | PK `(consumer_code, domain_event_id)` |
| Aggregate ordering | `domain_event.aggregate_version` + consumer SUCCEEDED watermark |
| Dead-letter evidence | `events.dead_letter_event` (outbox_event_id, domain_event_id, consumer_code, reason, timestamps) |

Tenant isolation: BUSINESS foundation events scoped COMPANY/MOMENT; partition_key = companyId.

Consumer dedupe is **PostgreSQL-durable**, not Redis-only or process-local.

## ENG-P14-04 shared outbox

- Queue name: `momentra-outbox` (constant `OUTBOX_QUEUE_NAME`)
- No competing Business outbox engine
- No unauthorized dedicated biz-* production topology
- Production queue activation: off (`BIZ_WORKERS_PRODUCTION_ENABLED=0`)
- Optional biz-* families remain unprovisioned

## Database catalog checkpoint

| Item | Value |
|---|---|
| Biz BASE TABLE count | **17** |
| V103 execution count | **0** |
| Remote DATABASE_URL fallback | none (fail-closed test safety) |
| Remote Redis fallback | none (disposable 56379 only) |
| RLS | deferred |
| PUBLIC schema revoke | preserved |
| Legacy Business quarantine | intact |
| Personal/Group schemas | preserved |

## Nine release gates (unchanged)

| Gate | State |
|---|---|
| REL-STAT-01 | OPEN |
| REL-PROD-HOLD-01 | OPEN |
| REL-BIZ-ROUTES-01 | OPEN |
| REL-OFF-AUTHZ-01 | DESIGN_LOCKED |
| REL-OFF-FIN-01 | OPEN |
| REL-OFF-INV-01 | OPEN |
| REL-OFF-MULTI-01 | OPEN |
| REL-EG-ACTIVATION-01 | DISABLED |
| REL-EG-RETENTION-Legal-01 | OPEN |

Emergency activation false; emergency exports disabled. WP-OFF-02/03 blocked pending storage spike.
