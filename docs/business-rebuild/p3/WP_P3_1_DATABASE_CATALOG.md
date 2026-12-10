# WP-P3.1 — Database Catalog

| Table | Key columns |
|---|---|
| journal_entry | journal_entry_id, company_id, moment_id, business_effective_on, base_currency_code, source_command_id, status, reversal_of_journal_entry_id |
| journal_line | journal_line_id, journal_entry_id, company_id, account_code, debit_base, credit_base, txn_* |

Money precision: NUMERIC(19,4). Unique source per company. PUBLIC revoked.
