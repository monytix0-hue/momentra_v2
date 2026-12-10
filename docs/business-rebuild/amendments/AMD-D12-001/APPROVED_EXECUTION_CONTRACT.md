# AMD-D12-001 — Approved Execution Contract

Implementation: `backend/typescript/src/modules/biz/approved-execution.ts`  
Internal name: `executeApprovedCommand` (not a new public API).

## Binding
Approval request id, original command id, company, moment, requester, immutable payload + fingerprint, policy ids/versions, independent approver, resource versions, risk/authz evidence.

## Revalidation
Requester still active; executor authorized (`PERM-APPR-ACT`); independent approval; membership; payload fingerprint; policy/resource integrity.

## Atomicity
Domain handler (synthetic test only today) + execution evidence + outbox/audit via `recordBizCommandSideEffects` in same transaction. Never mark COMMITTED before successful effects. Failure → REJECTED_PRECHECK / rollback.

## Handlers
Missing/unwired → fail-closed. Synthetic `SYNTHETIC_TEST_*` handlers for infra verification only — not production registrations. Financial/inventory posting remain unavailable.
