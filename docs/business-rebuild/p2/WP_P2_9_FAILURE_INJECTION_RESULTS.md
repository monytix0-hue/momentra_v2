# WP-P2.9 Failure-Injection Results

| Injection | Result |
|---|---|
| Forced TX rollback | No durable publish (INT-ATC-008) |
| Redis disabled at dispatch | Remains PENDING (`pending_no_redis`) |
| Stale PROCESSING lock | Reclaimed to PENDING |
| Unsupported schema major | Consumer DEAD_LETTER |
| Legacy USER-scoped biz probe | Quarantined / DLQ (INT-ATC-025) |
| Duplicate consumer delivery | No duplicate SUCCEEDED effect |

Mocks did not substitute for disposable PG + isolated Redis verification.
