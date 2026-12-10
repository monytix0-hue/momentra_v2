# WP-P2.8-C Command Registry Conformance

## Executable set (29) — exact equality verified
24 prior + 5 lifecycle:
ConfigureApprovalPolicy, SubmitApprovalRequest, ApproveRequest, RejectRequest, WithdrawApprovalRequest

Aliases: ConfigureApproval, SubmitApproval, WithdrawApproval.

## Fail-closed domain engines (4) — “APPROVAL_READY ≠ engine ready”
ApproveStockRequest, ApproveOrReleaseProductionPlan, SubmitCreativeForApproval, DecideCreativeApproval  
reasonCode: `APPROVAL_DOMAIN_ENGINE_UNAVAILABLE`

Foundation status `APPROVAL_READY` means shared approval lifecycle + audit foundation only — **not** finance/inventory/production readiness.
