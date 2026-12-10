# WP-P3.4 Domain Architecture

## Engine reuse

Settlement uses the shared Finance path:

1. `executeBizCommand` → `runCommand` transaction boundary
2. `assertApprovalGateOrThrow` (AMD-D12-001 any-match policies)
3. Authz: active membership + Moment grant + `PERM-FIN-POST`
4. `assertObligationSettlementEligible` (DEC-FIN-SETTLE-ELIG-01)
5. Company account enablement + `assertJournalAccountEligible`
6. `persistBalancedJournalEntry` (JT_COLLECTION / JT_PAYMENT)
7. Persist `biz.settlement` + `biz.settlement_allocation`
8. Optimistic-lock obligation outstanding/status update
9. Audit + domain event + outbox via `recordBizCommandSideEffects`
10. Platform + business idempotency mirrors

No parallel settlement ledger. No industry-specific cash books.

## Source model

- One settlement → one primary obligation allocation in this batch
- Obligation must be JOURNAL_BACKED with matching company journal
- Original obligation amount immutable; outstanding reduced exactly

## Moment prohibitions

- `OWN_BUSINESS_CAMPAIGN`: client collection/payment forbidden
- Retail order engines remain unavailable (unchanged)

## Deferred architecture

- Multi-obligation allocations / AllocateAdvance
- Settlement reversal commands
- Cash/bank availability & overdraft policy beyond account eligibility
- FX difference posting (JT_FX_DIFFERENCE_BLOCKED preserved)
