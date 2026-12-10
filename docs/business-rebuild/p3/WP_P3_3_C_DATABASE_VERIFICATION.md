# WP-P3.3-C — Database Verification

Disposable instance: `momentra-local-disposable-wp-p21` @ `127.0.0.1:55432`.

| Check | Result |
|---|---|
| Biz BASE TABLE count | **23** |
| `biz.obligation` present | PASS |
| PUBLIC SELECT | **false** |
| V115 in `momentra_migration_ledger` | PASS |
| V103 executions | **0** |

## Constraints (actual)

- `ck_obligation__kind` — RECEIVABLE \| PAYABLE
- `ck_obligation__status` — OPEN \| PARTIAL \| SETTLED \| VOID
- `ck_obligation__amounts` — non-negative; outstanding ≤ original
- FK company; composite FK `(company_id, moment_id)` → `business_moment`
- PK `obligation_id`
- Indexes: party+status, company, moment+created, company+status

## Completeness representation

No dedicated `journal_posting_status` column (would require amendment).  
Durable derived evidence: absence of `biz.journal_entry` with `source_document_id = obligation_id` → `ACCOUNTING_INCOMPLETE` / `DEFERRED_NO_FROZEN_TEMPLATE` on list API; `settlementEligible: false`.

## Not present (correct for this package)

`biz.settlement`, `biz.settlement_allocation`, opening journal template tables.
