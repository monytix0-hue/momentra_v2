# P1.7A-F Requirement Reconciliation

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

- Original denominator: **230**
- Added prior P1.7A: **24**
- Added P1.7A-F: **4**
- **Total:** 258
- `REQ-SHARED-STATE-EMPTY`: **PARTIAL** (visual source gap preserved)
- `REQ-SRC-RTL-NOORD`: **NOT_APPLICABLE_WITH_ACCEPTANCE**

## New requirements

| ID | Title | Status |
|---|---|---|
| REQ-OFF-AUTHZ-TTL | Per-class offline authorization TTL matrix | COVERED |
| REQ-OFF-AUTHZ-EVIDENCE | Server-issued offline authorization evidence | COVERED |
| REQ-EG-NOTIFY-PERSIST | Atomic emergency activation and owner notify obligation persist | COVERED |
| REQ-EG-NOTIFY-DELIVERY | Post-activation notification delivery retry dedupe and escalation | COVERED |
