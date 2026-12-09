# P1.7A-F Offline Expiry and Recovery

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

## Expiry behaviors

| Phase | Rule |
|---|---|
| CACHE_READ | Serve cached payload only when authorization evidence covers artifact class and not expired |
| QUEUE_SUBMIT | Allow local enqueue only for queueable eligibility with valid evidence for TRANSACTION class |
| PRE_SYNC | Revalidate or refresh server evidence; block commit when expired |
| POST_EXPIRY | Fail-closed: hide sensitive classes online-only; purge or quarantine stale cache |

**Clock policy:** server_expiresAt_authoritative. **Multi-class:** shortest_ttl_wins.

Reauthorization is required before server commit when evidence is stale; expired sensitive caches fail closed.
