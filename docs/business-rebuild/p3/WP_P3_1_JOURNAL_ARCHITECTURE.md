# WP-P3.1 — Journal Architecture

Canonical entities: `biz.journal_entry`, `biz.journal_line` (frozen p13).  
Shared finance journal path; no parallel ledger; no legacy Business dual-write.  
Company scope, optional Moment attribution, source_command_id, base currency, POSTED/REVERSED status, reversal linkage.  
Helper: `persistBalancedJournalEntry` — internal only.
