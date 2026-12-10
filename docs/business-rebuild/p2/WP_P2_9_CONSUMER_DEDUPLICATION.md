# WP-P2.9 Consumer Deduplication

- Table: `events.event_consumer_state` UNIQUE `(consumer_code, domain_event_id)`
- Helpers: `platform/events/consumer-state.ts` (`claimConsumerEvent`, succeed/fail/skip, DLQ)
- Verified: first delivery, identical redelivery → `duplicate_skip`, independent consumer codes, no Redis-only marker
- Marker committed only after required bounded effects (same TX)
