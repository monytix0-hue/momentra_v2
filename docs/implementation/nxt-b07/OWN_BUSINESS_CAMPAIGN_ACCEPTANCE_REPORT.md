# Own Business Campaign acceptance report

## Scope
`OWN_BUSINESS_CAMPAIGN` Moment — own brand/products/services; **no** external client commercial ops.

## API journeys (nxt032f)

| Journey | Result |
|---|---|
| B Setup without external client; `MKT_CLIENT_INVOICE` rejected | **PASS** |
| F RecordSale + CollectMoney → 403; RecordExpense allowed | **PASS** |
| H Invented RecordSale for “attributed sales” → 403; no inventory movement | **PASS** |

## Deterministic fixture (Own)

| Item | Expected | Actual source | Verdict |
|---|---|---|---|
| Approved budget | 100,000 INR illustrative | setup note | NOTE |
| Eligible spend | 30,000 INR | RecordExpense when exercised | **PASS** (F) |
| Observed leads / attributed sales | 300 / 20 illustrative | **no** RecordCampaignResult cmd | **BLOCKED** — do not invent |
| Cost per lead | 100 INR if definition + data exist | insufficient persisted results | **UNAVAILABLE** |
| External client receivable | none | UI hidden + API deny | **PASS** |
| Auto accounting sale / inventory from attributed outcomes | none | Journey H | **PASS** |

## Native
- Setup stages: brand, audience, channels/activities, schedule, budget/targets, team, approvals — **no** client/commercial.
- Pulse hides client receivable; copy states attributed sales are not accounting sales.
- Quick Adds: RecordExpense, PaySomeone only.

## Gaps
Result/observation persistence, device visual, Story mapping for Own (render B09).
