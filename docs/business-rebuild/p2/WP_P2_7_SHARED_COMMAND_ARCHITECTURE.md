# WP-P2.7 Shared Command Architecture

## Layers
1. **HTTP** — resource routes + `POST /v1/biz/commands`
2. **Registration** — architecture-defined vs implemented allowlist (`command-registry.ts`)
3. **Envelope** — `biz.v1` schema; server-derived actor; acknowledgements cannot override integrity
4. **Execution** — `executeBizCommand` → `runCommand` → domain handler
5. **Durability** — `platform.idempotency_record` (authoritative) + optional `biz.command_idempotency_extension`
6. **Side effects** — `recordCommandSideEffects` (audit + outbox) inside the same transaction

## Fail-closed rules
- Unknown / unimplemented → `UNSUPPORTED_COMMAND`
- Approval-kind → `APPROVAL_REQUIRED` (WP-P2.8)
- UI-only → `UI_ONLY_NONPERSISTENT`
- Unsupported schema → `UNSUPPORTED_SCHEMA_VERSION`
- Actor/owner spoof → `GOVERNANCE_DENIED` / `ACTOR_SPOOF_REJECTED`

## No competing bus
Platform `runCommand` remains the only write transaction processor.
