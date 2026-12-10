# WP-P2.7 Idempotency Verification

## Source of truth
| Layer | Role |
|---|---|
| `platform.idempotency_record` via `runCommand` / `acquireIdempotency` | **Authoritative execution identity** (operation_code + idempotency_key + request_hash + advisory lock) |
| `biz.command_idempotency_extension` (V110) | **Company-scoped fingerprint mirror only** — never an independent competing execution authority |

## Binding / safeguards verified
- Command identity scope: `operation_code` + `idempotency_key`
- Canonical payload fingerprint: `hashRequest(body)`
- Company binding on mirror (`company_id` NOT NULL + FK)
- Actor binding: server-derived `RequestContext` (spoof rejected)
- Resource context: `resource_type` / `resource_id` on complete
- Required acknowledgement cannot override integrity
- Duplicate prevention via unique key + advisory lock
- Consistent replay of stored `response_payload`
- Failure recovery: FAILED → re-PROCESSING; thrown execute rolls back TX
- No orphan extension rows after rollback
- No conflicting successful execution records for identical success path
- Invite mint-once: raw code returned once; `persistResult` / `mapReplay` null secrets

## Concurrent / multi-instance
Independent HTTP/pool connections; PostgreSQL advisory locks — not process-local locking.
Identical concurrent CreateProduct → one domain + one audit + one outbox.
Conflicting payload → `IDEMPOTENCY_CONFLICT`.
Same key across tenants with different body → conflict (no cross-disclose).
