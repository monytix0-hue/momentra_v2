# WP-P2.8 Implementation Scope Matrix

**Package:** WP-P2.8 — Shared Approvals, Audit and Governance Foundation  
**Entry:** PASS — WP-P2.7 checkpoint `business-v1-p2-7-complete` @ `7439df049a37485d8e11691a34466724d2abb649`  
**Freeze:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` / `business-v1-architecture-freeze`  
**Branch:** `business-v4-clean` (implement-only; not committed)

## Classification legend
IMPLEMENT_NOW · EXISTING_REUSE · DEFERRED · BLOCKED · NOT_APPLICABLE

## Shared approval foundation

| Item | Class | Notes |
|---|---|---|
| `biz.approval_threshold_rule` (V111) | IMPLEMENT_NOW | D-12 configurable thresholds; no FX |
| `biz.approval_request` (V111) | IMPLEMENT_NOW | PENDING/APPROVED/REJECTED/WITHDRAWN/EXPIRED |
| ConfigureApprovalPolicy | IMPLEMENT_NOW | PERM-GOV-SETTINGS-WRITE; expires APPROVED on change |
| SubmitApprovalRequest | IMPLEMENT_NOW | PERM-APPR-SUBMIT; payload snapshot + hash |
| ApproveRequest | IMPLEMENT_NOW | PERM-APPR-ACT + SEC-P16-05 independence |
| RejectRequest | IMPLEMENT_NOW | PERM-APPR-ACT + independence |
| WithdrawApprovalRequest | IMPLEMENT_NOW | Submitter only + PERM-APPR-SUBMIT |
| Policy evaluation gate in executeBizCommand | IMPLEMENT_NOW | Fail-closed before domain dispatch |
| List approval policies / queue / get request | IMPLEMENT_NOW | Projection queries |
| ApproveStockRequest / production / creative | DEFERRED | Fail-closed APPROVAL_DOMAIN_ENGINE_UNAVAILABLE |
| Extended D-12 dims (qty/UOM/role/location/risk columns) | DEFERRED | Not in frozen table columns |
| Automatic FX conversion | NOT_APPLICABLE | Forbidden |
| Hardcoded INR thresholds | NOT_APPLICABLE | Forbidden |
| Finance / inventory / industry engines | DEFERRED | Out of package |
| Client UI | NOT_APPLICABLE | Out of package |
| Workers / schedulers | DEFERRED | Not activated |
| Competing approval executor | NOT_APPLICABLE | Reuses runCommand |

## Executable command count
P27 (24) + approval lifecycle (5) = **29** registered executable commands.  
Deferred approval-domain engines remain **4** fail-closed.
