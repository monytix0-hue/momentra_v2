# P1.2 Idempotency and Concurrency

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Platform:** `acquireIdempotency` advisory lock + `platform.idempotency_record`.

Idempotency protects the entire atomic `runCommand` (composed postings + outbox).

| Scenario | Expected |
|---|---|
| Identical retry | Replay committed payload |
| Same key, different hash | `IDEMPOTENCY_CONFLICT` |
| Timeout after commit | Retry replays |
| Redis down | DB TX + advisory lock remain authoritative |

| Concurrency case | Guarantee |
|---|---|
| Concurrent collections | Remaining check; loser over-allocation or version conflict |
| Concurrent last-unit sale | `INSUFFICIENT_AVAILABLE_QUANTITY` |
| Concurrent reservation / quote conversion / production consume / transfer receive / cost alloc | Atomic remaining; structured conflict |
| Stale approval | Revalidate; version conflict |
| Failed TX | No partial writes; no outbox |

See `P1_2_P1_3_DATABASE_REQUIREMENTS.md` for required locks/constraints.
