# WP-P2.7 Existing Infrastructure Reuse Map

| Component | Path | Reuse |
|---|---|---|
| runCommand | `platform/transaction/run-command.ts` | EXISTING_REUSE |
| Idempotency store | `platform/idempotency/store.ts` | EXISTING_REUSE |
| Outbox/audit | `platform/events/outbox.ts` | EXISTING_REUSE |
| Error envelope | `platform/errors/errors.ts` | EXISTING_REUSE (+ reasonCode) |
| Company/moment/master handlers | `modules/biz/*-commands.ts` | EXISTING_REUSE |
| AUTHZ-EVAL-01 | `modules/biz/authz/*` | EXISTING_REUSE |
| Offline TTL constants | `modules/biz/authz/offline-windows.ts` | EXISTING_REUSE |
| Invite persistResult redaction | company invite route | EXISTING_REUSE |
| New registry/executor/decimal/validation/V110 | `modules/biz/command-*`, `decimal.ts`, V110 | INTRODUCED |
