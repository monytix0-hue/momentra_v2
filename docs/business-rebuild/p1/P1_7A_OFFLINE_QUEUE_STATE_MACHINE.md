# P1.7A Offline Queue State Machine

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

States: DRAFT, QUEUED, WAITING_FOR_DEPENDENCY, READY_TO_SYNC, SYNCING, RETRY_WAIT, AUTHORIZATION_REQUIRED, APPROVAL_PENDING, CONFLICT, REJECTED, COMMITTED, CANCELLED.

| From | To | Trigger | Terminal |
|---|---|---|---|
| DRAFT | QUEUED | user_submit | False |
| QUEUED | WAITING_FOR_DEPENDENCY | unresolved_dependency | False |
| WAITING_FOR_DEPENDENCY | READY_TO_SYNC | dependencies_committed | False |
| READY_TO_SYNC | SYNCING | sync_start | False |
| SYNCING | COMMITTED | server_ack_commit | True |
| SYNCING | APPROVAL_PENDING | approval_required | False |
| SYNCING | AUTHORIZATION_REQUIRED | auth_revalidation | False |
| SYNCING | CONFLICT | server_conflict | False |
| SYNCING | REJECTED | server_reject | True |
| SYNCING | RETRY_WAIT | transient_failure | False |
| RETRY_WAIT | READY_TO_SYNC | backoff_elapsed | False |
| * | CANCELLED | user_cancel_before_commit | True |
