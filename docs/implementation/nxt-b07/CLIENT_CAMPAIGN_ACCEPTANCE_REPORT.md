# Client Campaign acceptance report

## Scope
`CLIENT_CAMPAIGN` Moment — external client, commercial arrangements, invoice/collection, campaign spend.

## API journeys (nxt032f)

| Journey | Result |
|---|---|
| A Setup + activate | **PASS** |
| D+E Spend 30,000 + invoice 80,000 + collect 50,000 then final 30,000 | **PASS** |
| K Competing CollectMoney cannot over-settle | **PASS** |
| M Cross-tenant invoice denied | **PASS** |

## Deterministic fixture (Client)

| Item | Expected | Actual source | Verdict |
|---|---|---|---|
| Approved budget (setup note) | 100,000 INR illustrative | setupConfig — not a posted ledger | NOTE (not interchangeable with spend) |
| Campaign spend | 30,000 INR | RecordExpense + journal | **PASS** |
| Client invoice | 80,000 INR | RecordSale (agency fee) | **PASS** |
| Client collection | 50,000 then remainder | CollectMoney | **PASS** |
| Remaining receivable | 30,000 after partial | biz.obligation outstanding | **PASS** (before final collect) |
| Unspent budget ≠ receivable ≠ profit | distinct | recon CSV | **PASS** |

## Native
- Distinct Client setup stages including commercial.
- Pulse shows invoiced fees + client receivable.
- Quick Adds: RecordSale, CollectMoney, RecordExpense, PaySomeone.

## Gaps
Creative/calendar/result commands, dedicated marketing projections, device visual vs `momentra_marketing_campaigns_v1_0.html` — Gate B PARTIAL.
