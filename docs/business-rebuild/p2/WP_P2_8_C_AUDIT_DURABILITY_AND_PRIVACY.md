# WP-P2.8-C Audit Durability and Privacy

Durable via platform `recordCommandSideEffects` → `audit.audit_record` + `events.domain_event` (+ outbox):
- BIZ_APPROVAL_POLICY_CONFIGURE / ApprovalPolicyConfigured
- BIZ_APPROVAL_STALE / ApprovalRequestsStaled
- BIZ_APPROVAL_SUBMIT / APPROVE / REJECT / WITHDRAW

Viewer denied policy list + queue (authz before aggregation).  
No invite secrets in approval payloads. Emergency still disabled; no retention deletion; no export activation.
