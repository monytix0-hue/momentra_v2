# Marketing financial integrity report

## Commands reused (P28 executable — not catalog-inferred)

| Action | Command | Client | Own |
|---|---|---|---|
| Campaign spend | `RecordExpense` | allowed | allowed |
| Vendor settle | `PaySomeone` | allowed | allowed |
| Client invoice | `RecordSale` | allowed | **403** `OWN_CAMPAIGN_SALE_FORBIDDEN` |
| Client collection | `CollectMoney` | allowed | **403** `OWN_CAMPAIGN_COLLECTION_FORBIDDEN` |

## Posting rules verified

1. Invoice revenue and collection cash are separate journal effects (Journey D+E).
2. Collection does not repost invoice revenue.
3. Campaign spend is separate from client billing.
4. Competing collections: first settles; second fails with settlement-eligibility / outstanding guard (Journey K).
5. Idempotency keys on command posts; no orphan obligations on denied Own commercial attempts (Journey F).
6. No independent GST fields introduced on expense/settlement forms for Marketing.

## Cash seeding note
Campaign Moments cannot `RecordOpeningCash` (`MOMENT_TYPE_NOT_APPLICABLE`). Journeys seed company cash via a companion `TRADING_DISTRIBUTION` Moment with `SETUP_OPENING_BALANCES`, then operate on the campaign Moment accounts.

## Concurrency / corrections
- Over-settlement blocked.
- Duplicate Own commercial posts leave no financial effect.
- Full reverse/correct suite for Marketing invoices remains PARTIAL (shared correction foundation exists; dedicated Marketing correction matrix deferred).
