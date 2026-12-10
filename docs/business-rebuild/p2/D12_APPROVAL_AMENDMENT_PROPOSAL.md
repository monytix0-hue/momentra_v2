# D-12 Approval Architecture Amendment Proposal

**Status: PROPOSED — NOT APPROVED.**  
**Does not modify freeze commit/tag. Requires versioned supplement if approved.**

## Existing contract

D-12 / REQ-P11A-D-12: configurable thresholds by action, amount, currency, quantity, role, Moment, location, risk. No hardcoded amounts. Approval is not an integrity bypass. SEC-P16-05 separation of duties remains absolute.

## Missing representation

Frozen `biz.approval_threshold_rule` / ConfigureApprovalPolicy lack quantity (+UOM qualifier), role, location, and risk.

## Proposed change (supplement; not history rewrite)

1. Publish architecture supplement `momentra-business-v1-architecture` + amendment ID (e.g. `AMD-D12-THRESH-DIMS-1`) referencing freeze `c85b4cda…` without moving `business-v1-architecture-freeze`.
2. Additive migration (new V### only): typed nullable columns per recommended Alternative C/A.
3. Extend ConfigureApprovalPolicy / evaluation / OpenAPI / acceptance tests.
4. Fail-closed: rules that set a dimension require valid references; unmatched dimensions do not auto-approve.

## Affected surfaces

| Area | Impact |
|---|---|
| Tables | `biz.approval_threshold_rule` columns + indexes + FKs |
| Commands | ConfigureApprovalPolicy, SubmitApprovalRequest matching |
| Validation | Decimal qty, UOM compatibility, role template set, location tenant FK, risk enum |
| Authorization | No change to SEC-P16-05; evaluation inputs expand |
| States | No new approval states |
| Events/audit | Policy configure payloads include new dims (redaction rules unchanged) |
| Acceptance | New ATC for each dimension + negative cross-tenant cases |
| P3/P4 | Unblocks qty/role/location/risk-gated posting authorization |

## Migration implications

- Additive only; no rewrite of V111; no dual-write; no remote migration.
- Existing rows remain valid (NULL = dimension not constrained).
- Repeatability + ledger integrity required before activation.

## Dependent packages

- Amendment package (new, after approval) before enabling gated posting.
- Does **not** rewrite WP-P3.1 journal scaffolding eligibility.
- Blocks unconditional activation of posting commands that require missing dimensions.
