# WP-P2.10 Command Conformance

| Metric | Value |
|---|---|
| Architecture-wide persistent commands | **130** |
| Executable foundation commands | **29** (unchanged from WP-P2.8 / WP-P2.9) |
| UI-only RejectRetailOrderCreation | NOT a persistent command |
| Offline classes | 76 queueable / 10 dependency-bound / 7 local-draft / 37 online-required |

## Equality check

`P28_IMPLEMENTED_COMMANDS.length === 29` and foundation `operationalCommands` deep-equal the registered set.

Verified properties across gateway + resource routes:

- Typed payloads (`schemaVersion: biz.v1` where applicable)
- Server-derived actor (spoof rejected)
- Company / Moment scope
- Idempotency key
- Resource version checks (stale → 409 in prior suites)
- Canonical errors
- Transaction-time authorization

Remaining 101 commands: **not activated**.
