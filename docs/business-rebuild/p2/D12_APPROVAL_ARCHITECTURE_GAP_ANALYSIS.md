# D-12 Approval Architecture Gap Analysis

**Status: PROPOSED — NOT APPROVED. Not part of frozen architecture.**

## Approved product contract

- Decision **D-12** (`PRODUCT_OWNER_APPROVED`): company-configured rules by **action / amount / currency / qty / role / Moment / location / risk**; no hardcoded amounts; mandatory auth/QC still active; approval ≠ integrity bypass.
- Requirement **REQ-P11A-D-12** / surface **REQ-P11A-D12-THRESH** / capability `APPROVAL_CONFIG_THRESHOLDS`.
- Separation of duties locked by **SEC-P16-05** (`APPR-POL-DEFAULT`): independent approver; submitter cannot approve; no owner/admin/break-glass self-approval exceptions.

## Frozen schema / implementation today

`biz.approval_threshold_rule` (V111 / p13 columns) supports only:

| Present | Missing vs D-12 |
|---|---|
| action_code | quantity threshold |
| currency_code | unit-of-measure qualifier for quantity |
| threshold_amount | role dimension |
| moment_id (nullable scope) | location dimension |
| requires_approval, effective window, version | risk dimension |

ConfigureApprovalPolicy / SubmitApprovalRequest runtime mirrors the same partial surface (action/amount/currency/Moment). No qty/role/location/risk fields in command schemas.

## Inconsistencies

| Layer | State |
|---|---|
| Approved product requirement (D-12) | Full dimension list |
| Frozen p13 table/columns | Partial (amount/currency/action/Moment only) |
| Command schemas | Partial |
| Authorization / evaluation | Partial matching |
| Approval state machine | Lifecycle OK (PENDING→APPROVED/REJECTED/WITHDRAWN/EXPIRED) |
| Acceptance contracts | D-12 completeness not executable as PASS |
| Dependency graph | No explicit D-12 amendment package; posting packages assume threshold policy |

## Root cause

Product decision D-12 was approved with a broader dimension set than the schema that was frozen into p13 / V111. Implementation correctly followed the frozen schema and left qty/role/location/risk **deferred** rather than inventing columns. This is a **contract gap**, not a silent P2 implementation failure.

## UOM classification

D-12 text enumerates **qty** but does not name UOM as an independent policy dimension. Recommended interpretation for amendment review: **UOM is a required qualifier of quantity**, not a ninth independent dimension — unless product explicitly elevates it.

## What is NOT broken

- Independent approval lifecycle (5 commands)
- Immutable payload + policy-change invalidation semantics already implemented
- Approved ≠ executed (fail-closed domain handlers)
- SEC-P16-05 self-approval denial
- No hardcoded INR defaults
