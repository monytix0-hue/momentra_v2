# WP-P2.7 Audit and Outbox Integration

- Reuses `recordCommandSideEffects` inside command transactions
- Event names remain biz.v1 PascalCase from prior packages
- Duplicate retries do not duplicate domain effects (idempotent replay)
- Rollback removes uncommitted event effects
- Workers/consumers not activated
