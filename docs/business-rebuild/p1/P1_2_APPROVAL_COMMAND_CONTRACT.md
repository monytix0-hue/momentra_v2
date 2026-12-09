# P1.2 Approval and Maker-Checker Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Decision:** D-12

| Step | Command | Posts money/stock? |
|---|---|---|
| Draft | `SaveDraft` / domain drafts | No |
| Submit | `SubmitApprovalRequest` | **No** |
| Approve | `ApproveRequest` | Only after revalidation executes bound command |
| Reject / Withdraw | `RejectRequest` / `WithdrawApprovalRequest` | No |

## Rules

1. Submission never posts financial or inventory effects.
2. Approval binds to an immutable payload/version.
3. Before final post: revalidate source eligibility, stock (D-09), allocations, tax/FX.
4. Stale approval → `VERSION_CONFLICT` / `SOURCE_VERSION_CONFLICT`.
5. Approval cannot bypass stock, tax, source, or financial integrity.
6. Thresholds configurable; no hardcoded INR.
7. Mandatory QC / maker-checker remain active without optional monetary thresholds.

Approval command IDs: `ApproveStockRequest`, `ApproveOrReleaseProductionPlan`, `SubmitCreativeForApproval`, `DecideCreativeApproval`, `SubmitApprovalRequest`, `ApproveRequest`, `RejectRequest`, `WithdrawApprovalRequest`.
