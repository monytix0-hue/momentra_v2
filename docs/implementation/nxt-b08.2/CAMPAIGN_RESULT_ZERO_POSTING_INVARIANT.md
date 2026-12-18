# Campaign Result Zero-Posting Invariant — NXT-B08.2

**Conditional approval satisfied.**

`RecordCampaignResult` / `CorrectCampaignResult` compare before/after snapshots of:

- `biz.journal_entry` count
- `biz.obligation` count
- `biz.inventory_movement` count
- journal_line net (`debit_base - credit_base`)
- `biz.inventory_balance.on_hand_qty` sum

Mismatch → command fails with `CAMPAIGN_RESULT_POSTING_LEAK` (no silent leak).

Journey assertion: counters unchanged across create + correct.  
Attributed results update analytics/Activity only — not authoritative accounting sales.
