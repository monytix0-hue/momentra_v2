# WP-P2.3 Infrastructure Reuse Map

| Capability | Source | Classification |
|---|---|---|
| Firebase / dev auth | `api/middleware/auth.ts` | EXISTING_REUSE |
| RequestContext | `platform/request-context` | EXISTING_REUSE |
| `runCommand` + idempotency | `platform/transaction/run-command.ts` | EXISTING_REUSE |
| Transactions / pool | `platform/database/pool.ts` | EXISTING_REUSE |
| Outbox + audit | `platform/events/outbox.ts` `recordCommandSideEffects` | EXISTING_REUSE |
| AppError / envelopes | `platform/errors` | EXISTING_REUSE |
| Test DB safety | `platform/database/test-database-safety.ts` | EXISTING_REUSE |
| `biz.company` / membership / invite | V106/V107 | EXISTING_REUSE |
| Feature gate (non-authz) | `modules/biz/feature-gate.ts` | EXISTING_REUSE |
| Fail-closed catch-all | `modules/biz/fail-closed.ts` | EXISTING_REUSE |
