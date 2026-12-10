# WP-P2.9 Operational Observability

`collectBizOutboxObservability()` logs redacted counts:
pending/processing/published/failed/dead-letter, oldest pending age, consumer status counts, redisConfigured, worker activation flags.

No new external monitoring dependency.
