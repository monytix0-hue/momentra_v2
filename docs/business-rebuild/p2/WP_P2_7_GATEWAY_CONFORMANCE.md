# WP-P2.7 Gateway Conformance

Path: `POST /v1/biz/commands`  
Entry: `executeBizCommand` → registered allowlist only.

Verified:
- Valid registered CreateProduct
- Unknown/unimplemented/future finance rejected (`UNSUPPORTED_COMMAND`)
- Invalid schema version rejected
- Invalid typed payload rejected
- Actor spoof rejected (`ACTOR_SPOOF_REJECTED` / 403)
- Cross-company rejected
- Approval-bound fail-closed
- UI-only rejected
- Direct resource routes remain functional (company settings patch)
