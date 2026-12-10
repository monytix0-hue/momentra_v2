# WP-P3.4 Accounting Reconciliation

Synthetic disposable fixtures (`biz-settlement-foundation.test.ts`):

## Collection

| Step | Effect |
|---|---|
| Opening AR | 100,000 JOURNAL_BACKED (Dr AR / Cr EQUITY) |
| CollectMoney 30,000 BANK | Dr BANK 30,000 / Cr AR 30,000 |
| Outstanding | 70,000 PARTIAL |
| New sales revenue | **0** |
| Opening EQUITY lines | Unchanged by collection |

## Payment

| Step | Effect |
|---|---|
| Opening AP | 60,000 JOURNAL_BACKED (Dr EQUITY / Cr AP) |
| PaySomeone 20,000 CASH | Dr AP 20,000 / Cr CASH 20,000 |
| Outstanding | 40,000 |
| New purchase expense | **0** |

## Over-settlement

Collect 70,000.01 against 70,000 outstanding → `OVER_SETTLEMENT` / HTTP 400; no journal.

## Source linkage

Settlement journal `source_document_id` = settlement_id; allocation row links settlement ↔ obligation; obligation `journal_entry_id` remains the opening/source journal (unchanged).
