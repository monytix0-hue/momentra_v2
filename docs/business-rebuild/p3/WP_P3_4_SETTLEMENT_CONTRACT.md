# WP-P3.4 Settlement Contract

Authority: frozen WP-P3.4 + DEC-FIN-SETTLE-ELIG-01 + AMD-FIN-001 completeness.

## Eligibility (all required)

| Condition | Enforcement |
|---|---|
| Same company | Obligation row `company_id` + FOR UPDATE |
| Valid party | Carried on obligation; journal line party for AR/AP |
| Eligible lifecycle | `OPEN` or `PARTIAL` only |
| Positive outstanding | Hard reject if ≤ 0 |
| JOURNAL_BACKED | `journal_entry_id` present + POSTED journal same company + `source_document_id = obligation_id` |
| Exact currency | Settlement currency == obligation == company base (D-10); no FX |
| Eligible tender account | `CASH` or `BANK` company account only |
| Authorization | `PERM-FIN-POST` + Moment grant |
| Approval | Shared AMD-D12 gate on command type |
| Resource version | Obligation `version` optimistic lock |

ACCOUNTING_INCOMPLETE ⇒ settlementEligible false ⇒ reject `SETTLEMENT_REQUIRES_JOURNAL_BACKED`.

No Owner/Admin override. No emergency override.

## Partial / full

- Partial → status `PARTIAL`, outstanding = prior − settlement
- Full → status `SETTLED`, outstanding = 0
- Over-settlement → `OVER_SETTLEMENT` (400)

## Corrections

Committed settlements are not deleted. Reversal/correction commands **unavailable** in this package.
