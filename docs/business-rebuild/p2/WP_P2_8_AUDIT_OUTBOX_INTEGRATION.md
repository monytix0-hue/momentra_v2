# WP-P2.8 Audit and Outbox Integration

**Reuse:** platform `recordCommandSideEffects` inside `runCommand` transaction (no competing audit system).

| Command | auditActionCode | eventName | aggregateType |
|---|---|---|---|
| ConfigureApprovalPolicy | BIZ_APPROVAL_POLICY_CONFIGURE | ApprovalPolicyConfigured | APPROVAL_POLICY |
| SubmitApprovalRequest | BIZ_APPROVAL_SUBMIT | ApprovalSubmitted | APPROVAL_REQUEST |
| ApproveRequest | BIZ_APPROVAL_APPROVE | ApprovalApproved | APPROVAL_REQUEST |
| RejectRequest | BIZ_APPROVAL_REJECT | ApprovalRejected | APPROVAL_REQUEST |
| WithdrawApprovalRequest | BIZ_APPROVAL_WITHDRAW | ApprovalWithdrawn | APPROVAL_REQUEST |

Persistence verified on disposable DB:
- `audit.audit_record` for ConfigureApprovalPolicy
- `events.domain_event` (+ outbox via platform insert path)

Workers remain inactive; events are durable but not dispatched by this package.
