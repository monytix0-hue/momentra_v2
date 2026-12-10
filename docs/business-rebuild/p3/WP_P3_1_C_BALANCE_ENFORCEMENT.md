# WP-P3.1-C — Balance Enforcement

1. Application: `persistBalancedJournalEntry` decimal-safe sum equality.
2. DB: deferred constraint trigger on `journal_line` (`trg_journal_line_balance`).
3. DB: deferred constraint trigger on `journal_entry` INSERT (`trg_journal_entry_balanced`) rejects empty/unbalanced at commit.
4. Direct SQL unbalanced insert → `JOURNAL_UNBALANCED` (verified).
5. Direct SQL empty insert → `JOURNAL_EMPTY` (verified).
