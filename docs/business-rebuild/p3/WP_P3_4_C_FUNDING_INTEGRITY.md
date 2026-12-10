# WP-P3.4-C — Cash/Bank Funding Integrity

## Observed behaviour

| Topic | Actual |
|---|---|
| Account selection | `paymentAccountCode` ∈ {CASH, BANK}; default CASH |
| Ownership | Company accounts enabled via `enableCompanyAccounts` + `assertJournalAccountEligible` |
| Currency | Must match company base currency; cross-currency blocked |
| Funding evidence | Tender recorded in `settlement.tender_json`; journal Dr/Cr CASH or BANK |
| Available balance calculation | **Not implemented** — no ledger balance query prior to PaySomeone |
| Negative / overdraft | **No frozen overdraft policy enforced**; payment may credit CASH/BANK without verified prior funding |
| Opening cash/bank | No frozen `RecordOpeningCash` / `RecordOpeningBank` command IDs |

## Authority

Do not invent negative-cash or overdraft policy. Unknown balance ≠ verified zero. Test collection fixtures create BANK debit evidence for collection scenarios; PaySomeone against empty opening cash is not treated as verified funded cash.

## Classification

**GAP / DEFERRED** — funding availability controls unavailable; payment execution currently gated only by company account eligibility + JOURNAL_BACKED AP. Product decision required before claiming cash-control completeness. Not silently treated as zero opening cash.
