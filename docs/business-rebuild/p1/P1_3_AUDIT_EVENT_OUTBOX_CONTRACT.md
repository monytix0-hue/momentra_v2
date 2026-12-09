# P1.3 Audit, Event and Outbox Contract

Reuse `recordCommandSideEffects` / `insertDomainEventAndOutbox` patterns:

- Domain record + journal/inventory + audit + domain_event + outbox **one COMMIT**
- Workers tolerate duplicate delivery
- External notification/AI **not** required to complete authoritative TX
- Do not invent a second outbox
