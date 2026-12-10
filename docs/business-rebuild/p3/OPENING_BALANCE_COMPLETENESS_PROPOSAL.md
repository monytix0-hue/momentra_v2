# Opening Balance Completeness Proposal

## States (semantic; not new DB enums without amendment)

| Semantic state | Existing evidence |
|---|---|
| Setup not started | No SETUP_OPENING_BALANCES enablement / no opening obligations |
| Partially entered | ≥1 OPEN obligation; some expected parties missing (UX only) |
| Accounting-incomplete obligations | List: `accountingCompleteness=ACCOUNTING_INCOMPLETE`, `journalPosting=DEFERRED_NO_FROZEN_TEMPLATE` |
| Journal-backed obligations | `EXISTS journal_entry.source_document_id = obligation_id` → `JOURNAL_BACKED` |
| Reconciliation incomplete | Clearing/EQUITY imbalance across opening journals (needs A/B templates) |
| Finalization | Product decision — may be capability clear + all journal-backed |

## Presentation rules

- Never show verified zero GL balances from enablement-only or incomplete obligations.
- `settlementEligible` remains **false** until journal-backed **and** P3.4 engine + eligibility gate pass.
- Do not invent persisted status codes until AMD-FIN-001 authorizes columns (optional `accounting_status`).
