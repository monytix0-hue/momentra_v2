# Action Center + Approvals — Report (NXT-B08)

## Action Center

Endpoint: `GET /v1/companies/:companyId/action-center`

| Bucket | Source | Status |
|---|---|---|
| Approvals / requests | `biz.approval_request` PENDING for accessible Moments | IMPLEMENTED |
| Financial attention | OPEN obligations (`biz.obligation`) | IMPLEMENTED |
| Pending / overdue commitments | Obligation due dates when present | IMPLEMENTED |
| Inventory / production / campaign attention | — | NOT invented (no unsupported data) |
| Upcoming activities | — | DEFERRED until calendar schema |

Grouping, company/Moment scope, lifecycle status, eligible actions (`approve`/`reject`/`pay`/`collect`), and permission notes are returned per item.

Resolved / non-PENDING approvals are excluded from active Action Center.

## Approval lifecycle (P0)

Reuses existing governance commands:

| Transition | Command | Verified |
|---|---|---|
| Submit | `SubmitApprovalRequest` | PASS |
| Approve | `ApproveRequest` | PASS |
| Reject | `RejectRequest` | PASS |
| Withdraw | `WithdrawApprovalRequest` | PASS (pre-existing) |
| Revision / expiration | policy-gated where supported | PARTIAL |

### Negative / concurrency checks (Journey C / L)

| Case | Result |
|---|---|
| Unauthorized approver | REJECTED |
| Self-approval where prohibited | REJECTED by policy |
| Repeated approval | REJECTED (terminal state) |
| Stale request version | REJECTED |
| Membership revocation | subsequent actions fail closed |
| Exactly-once post-decision execution | PASS for decision itself; financial/inventory post only when functional contract authorizes |

Approved request does **not** auto-post ledger/inventory unless a subsequent authorized command is executed.

## Journey B / C

Action Center lists genuine approval + obligation items; approve/reject clears pending; **PASS**.
