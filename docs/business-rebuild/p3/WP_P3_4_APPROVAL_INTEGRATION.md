# WP-P3.4 Approval Integration

## Path

`executeBizCommand` invokes `assertApprovalGateOrThrow` for CollectMoney / PaySomeone with:

- `actionCode` = command type
- `amount` / `currencyCode` from payload
- company + optional moment

AMD-D12-001 any-match precedence preserved. Missing required evidence fails closed.

## Independent approval

SEC-P16-05 lifecycle commands unchanged (`SubmitApprovalRequest`, `ApproveRequest`, …).  
Approved settlement execution revalidates outstanding balance, JOURNAL_BACKED evidence, and account eligibility at execution time inside the settlement handler.

## Risk

Settlement-specific risk classifiers remain **UNAVAILABLE**.

- No automatic LOW fallback
- No hardcoded monetary risk thresholds
- If a matching approval policy requires risk evidence, gate fails closed

Integrity failures (over-settlement, currency mismatch, incomplete accounting) remain hard validation — not overridable risk.
