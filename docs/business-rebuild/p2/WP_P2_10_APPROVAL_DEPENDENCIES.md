# WP-P2.10 Approval Dependencies + D-12

## Implemented lifecycle (5)

ConfigureApprovalPolicy, SubmitApprovalRequest, ApproveRequest, RejectRequest, WithdrawApprovalRequest.

## Preserved semantics

Independent approval; immutable payload; policy-change invalidation; PENDING preserved; approved ≠ executed; four domain handlers fail-closed.

## D-12 deferred dimensions (REQ-P11A-D-12)

| Dimension | Requirement | Schema today | Status | Blocks |
|---|---|---|---|---|
| Amount/currency/action/Moment | Configurable thresholds | Present on `approval_threshold_rule` | PARTIAL | — |
| Quantity | D-12 qty threshold | **Missing column** | DEFERRED | Qty-gated posting approvals |
| Role | D-12 role dimension | **Missing** | DEFERRED | Role-scoped threshold rules |
| Location | D-12 location dimension | **Missing** | DEFERRED | Location-scoped thresholds |
| Risk | D-12 risk dimension | **Missing** | DEFERRED | Risk-scoped thresholds |
| UoM policy coupling | Where qty rules need UoM | Uses masters; threshold UoM col absent | DEFERRED | Qty+UoM gated approvals |

### Amendment proposal (if architecture change required)

- **Existing contract:** D-12 configurable rules by action/amount/currency/qty/role/Moment/location/risk  
- **Missing representation:** qty/role/location/risk(/UoM) columns on `biz.approval_threshold_rule`  
- **Proposed change:** additive nullable columns + validation in ConfigureApprovalPolicy (architecture amendment + migration)  
- **Affected:** approval commands, authz evaluation, acceptance for threshold matching, P3/P4 posting that consults policy  
- **Migration:** new V### additive only; no historical rewrite  
- **P3 impact:** does **not** block WP-P3.1 journal infrastructure entry review; **does** block unconditional activation of qty/role/location/risk-gated posting operations

Do not mark D-12 complete. Do not authorize affected operations while controls unavailable.
