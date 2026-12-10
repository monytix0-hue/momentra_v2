# Opening Balance Reconciliation Proposal

## Existing records

| Class | Handling |
|---|---|
| Disposable test fixtures | Disposable DB only; no production backfill |
| Local/dev obligation-only rows | Remain ACCOUNTING_INCOMPLETE until authorized finalization |
| Production | **No access / no automatic backfill** in this review |

## Future reconciliation (design-only)

1. Source-linked: journal `source_document_id = obligation_id`, `source_command_id` stable.
2. Idempotent: unique `(company_id, source_command_id)`.
3. Atomic: journal header+lines + completeness transition in one TX.
4. Duplicate prevention: reject second journal for same obligation source.
5. No silent historical sales/purchases; no GST/ITC inference.

## Cutover / date semantics (proposal)

| Concept | Proposal |
|---|---|
| Company accounting start | Company settings (existing/future) — product |
| Opening effective date | Separate from `due_on`; product must authorize field |
| Historical obligation date | Optional memo / future column — not fabricated sales date |
| Recorded timestamp | Server `created_at` |
| Reporting period | Effective date drives period; must not inflate current revenue/expense |
| Backdating | Approval-bound; risk product decision |
| TZ | UTC storage; company locale display only |

## Corrections (P3.7; not implemented)

Prefer source-linked reversal after journal post; limited edit-before-finalization only if explicitly allowed; never delete committed journals.
