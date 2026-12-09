# P1.7A Offline Acceptance Contracts

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

| ID | Scenario | Status |
|---|---|---|
| OFF-ATC-001 | Offline sale queued and committed after reconnect | PROPOSED |
| OFF-ATC-002 | Offline purchase queued and committed | PROPOSED |
| OFF-ATC-003 | Duplicate replay produces one posting | PROPOSED |
| OFF-ATC-004 | App restart preserves pending queue | PROPOSED |
| OFF-ATC-005 | Network failure after server commit | PROPOSED |
| OFF-ATC-006 | Two-device overselling conflict | PROPOSED |
| OFF-ATC-007 | Insufficient stock rejection | PROPOSED |
| OFF-ATC-008 | Real-world sale evidence retained after rejection | PROPOSED |
| OFF-ATC-009 | Offline product creation followed by sale | PROPOSED |
| OFF-ATC-010 | Parent command rejection blocks dependent command | PROPOSED |
| OFF-ATC-011 | Dependency cycle rejected | PROPOSED |
| OFF-ATC-012 | Offline collection against already-settled invoice | PROPOSED |
| OFF-ATC-013 | Stale payment allocation conflict | PROPOSED |
| OFF-ATC-014 | Tax configuration changed before synchronization | PROPOSED |
| OFF-ATC-015 | FX evidence remains immutable | PROPOSED |
| OFF-ATC-016 | Closed accounting period conflict | PROPOSED |
| OFF-ATC-017 | Revoked company membership | PROPOSED |
| OFF-ATC-018 | Revoked restricted-Moment grant | PROPOSED |
| OFF-ATC-019 | Finance permission revoked before synchronization | PROPOSED |
| OFF-ATC-020 | Company switching isolates pending commands | PROPOSED |
| OFF-ATC-021 | Logout with pending transactions | PROPOSED |
| OFF-ATC-022 | Expired offline authorization | PROPOSED |
| OFF-ATC-023 | Approval-required sale remains pending | PROPOSED |
| OFF-ATC-024 | Offline self-approval rejected | PROPOSED |
| OFF-ATC-025 | Offline emergency access rejected | PROPOSED |
| OFF-ATC-026 | Retail order creation remains forbidden | PROPOSED |
| OFF-ATC-027 | Own Campaign client invoice remains forbidden | PROPOSED |
| OFF-ATC-028 | Customer-owned material is not valued as company stock | PROPOSED |
| OFF-ATC-029 | Offline production overcommit rejected at execution | PROPOSED |
| OFF-ATC-030 | Unknown-cost acknowledgement preserved | PROPOSED |
| OFF-ATC-031 | Incomplete profit remains suppressed | PROPOSED |
| OFF-ATC-032 | Largest-remainder allocation remains deterministic | PROPOSED |
| OFF-ATC-033 | Local queue tampering detected or rejected | PROPOSED |
| OFF-ATC-034 | Browser storage failure handled safely | PROPOSED |
| OFF-ATC-035 | Queue cancellation before commitment | PROPOSED |
| OFF-ATC-036 | Cancellation after commitment requires correction | PROPOSED |
| OFF-ATC-037 | Temporary ID mapping remains consistent | PROPOSED |
| OFF-ATC-038 | Partial synchronization preserves unresolved commands | PROPOSED |
| OFF-ATC-039 | Provisional metrics remain distinguishable | PROPOSED |
| OFF-ATC-040 | Personal and Group regression protection | PROPOSED |

All scenarios remain PROPOSED / NOT_EXECUTED.
