# WP-P3.3 — Approval Integration

## Applicability

Opening receivable/payable commands run through the shared command gateway (`runCommand`) with AMD-D12-001 / AUTHZ-EVAL-01 evaluation available for policies that match action + amount + currency + role + company + moment dimensions.

## Evidence supplied / fail-closed

| Dimension | Opening obligation path |
|---|---|
| Action | Command type (`RecordOpeningReceivable` / `RecordOpeningPayable`) |
| Amount / currency | Parsed money decimal + ISO code |
| Quantity/UOM | Not applicable (amount-only) |
| Requester role | Membership role template |
| Location | Not required for opening |
| Risk | `classifyCommandRisk` → **UNAVAILABLE** (`NO_APPROVED_CLASSIFIER`) |
| Company / Moment | Required; moment must be ACTIVE/REOPENED |
| Resource versions | Moment capability + membership checks |

If a policy rule requires `risk_class` and classifier is unavailable → **blocked** (`RISK_CLASSIFICATION_UNAVAILABLE`). Unrelated non-risk policies may still match.

## Approved execution

No separate synthetic-only path for opening obligations: domain effects are real `biz.obligation` inserts. `executeApprovedCommand` remains for approval-bound engines; opening commands are directly executable when authorized and not policy-blocked.

## Independent approver / stale policy

Covered by existing WP-P2.8 / AMD-D12 suites (not re-opened). Opening commands do not mark approval EXECUTED before commit; they do not invent approval completion evidence.
