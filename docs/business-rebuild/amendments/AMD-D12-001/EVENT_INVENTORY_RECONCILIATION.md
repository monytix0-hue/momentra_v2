# AMD-D12-001 — Event Inventory Reconciliation

| Class | Count | Notes |
|---|---|---|
| REGISTERED (canonical bridge) | 26 | Unchanged freeze set |
| EXTENSION_EVIDENCE | 2 | `ApprovalRequestsStaled` (P2.8) + **`ApprovedCommandExecuted` (AMD-D12-001)** |
| SECURITY_AUDIT | 1 | `RestrictedMomentOwnerAdminBypass` |
| Total foundationDefined | 29 | |

## ApprovedCommandExecuted
- Identifier: `ApprovedCommandExecuted` (PascalCase DB compatibility)
- Canonical type: null (extension evidence — not finance posting)
- Family: approvals
- Producer: `executeApprovedCommand`
- Trigger: successful synthetic/approved execution commit path
- Payload: executionId, approvalRequestId, targetCommandId, synthetic flag
- Aggregate: APPROVAL_REQUEST / approvalRequestId
- Outbox: shared `momentra-outbox` via `recordBizCommandSideEffects`
- No fictional sales/purchase/collection posting events
