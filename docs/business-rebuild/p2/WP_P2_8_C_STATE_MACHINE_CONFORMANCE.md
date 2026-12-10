# WP-P2.8-C Approval State-Machine Conformance

## Design states → durable CHECK
| Design (p16) | Durable status | Notes |
|---|---|---|
| draft | (not persisted) | Submit creates PENDING |
| submitted | PENDING | |
| approved | APPROVED | |
| rejected | REJECTED | |
| withdrawn | WITHDRAWN | |
| stale | EXPIRED | |
| executed | APPROVED | Execution audited separately; transition deferred |

## Transitions verified
| From → To | Event | Implemented |
|---|---|---|
| → PENDING | ApprovalSubmitted | YES |
| PENDING → APPROVED | ApprovalApproved | YES |
| PENDING → REJECTED | ApprovalRejected | YES |
| PENDING → WITHDRAWN | ApprovalWithdrawn | YES |
| APPROVED → EXPIRED | source_or_policy_changed | YES (policy configure) |
| APPROVED → executed | command_executed | **DEFERRED** (gate remains fail-closed) |

## Policy-change expiration resolution
- **Authorized** by frozen SM `approved → stale` / `source_or_policy_changed`.
- Triggers on ConfigureApprovalPolicy for matching `company_id` + `action_code`.
- Moment: company-wide change invalidates all matching action APPROVED; moment-scoped invalidates that moment + company-wide rows.
- PENDING / REJECTED / WITHDRAWN unaffected.
- Unrelated `action_code` APPROVED preserved.
- Concurrent decide: FOR UPDATE + version → one success, peer 409/400.
- Audit: `BIZ_APPROVAL_STALE` + event `ApprovalRequestsStaled`.
