# Database Amendment

Migration: `V116__biz_opening_accounting_amd_fin_001.sql`

- biz.company.accounting_cutover_on DATE NULL
- biz.obligation.original_obligation_on DATE NULL
- biz.obligation.opening_classification TEXT NULL CHECK NULL|'OPENING_BALANCE'
- biz.obligation.journal_entry_id UUID NULL FK → journal_entry
- Unique partial index on journal_entry_id

No V103. No modification of V106–V115. No automatic journal backfill.
Biz table count remains **23** (columns only).
