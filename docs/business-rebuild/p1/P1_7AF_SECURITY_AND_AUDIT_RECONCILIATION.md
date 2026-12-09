# P1.7A-F Security and Audit Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

Baseline audit event types: **13**. Baseline threat controls: **5**. Final threat controls (with offline/EG subtypes): **10**.

Baseline 13 audit / 5 threats preserved; expansions are subtypes/scenarios without fabricating historical 18-count claims

| Control | Area | Mitigation |
|---|---|---|
| THR-OFF-AUTHZ-01 | offline_authorization | Stale revoked permission honored offline beyond class TTL |
| THR-OFF-QUEUE-01 | offline_queue | Tampered local queue replay or privilege escalation at sync |
| THR-OFF-CACHE-01 | offline_cache | Sensitive balance or profit cache served after evidence expiry |
| THR-EG-NOTIFY-01 | emergency_notify | Activation without durable owner notification obligation record |
| THR-EG-NOTIFY-02 | emergency_notify | Termination delayed pending external delivery |
