# P1.4 Transactional Outbox Contract
Reuse `recordCommandSideEffects` / `momentra-outbox`. Atomic with domain writes.
`jobId=outboxEventId`. At-least-once transport; effectively-once via durable dedupe. No second outbox.
