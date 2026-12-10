# Accounting Completeness Contract

| State | Evidence |
|---|---|
| ACCOUNTING_INCOMPLETE | No valid linked journal (journal_entry_id null or verification fails) |
| JOURNAL_BACKED | Linked POSTED journal; same company; source_document_id=obligation; correct OPENING_* type; balanced; AR/AP+EQUITY; no SUSPENSE/SALES/EXPENSE |

Pre-V116 obligation-only rows remain ACCOUNTING_INCOMPLETE; no silent backfill.
settlementEligible remains false until WP-P3.4 eligibility stack passes (JOURNAL_BACKED necessary, not sufficient).
