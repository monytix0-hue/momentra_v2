# WP-P2.9 Restart Recovery

- Abandoned PROCESSING claims reclaimed by `reclaimStaleProcessing`
- FAILED rows requeued with bounded exponential backoff
- Committed outbox rows retained across process restart
- Consumer SUCCEEDED markers durable in Postgres
