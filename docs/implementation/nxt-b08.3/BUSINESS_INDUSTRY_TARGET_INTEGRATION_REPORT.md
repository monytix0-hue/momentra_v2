# Industry target integration (B08.3)

## Approved metrics (V141)

`SALES_REVENUE`, `GROSS_MARGIN`, `EXPENSE_CAP`, `PRODUCTION_OUTPUT_QTY`, `CAMPAIGN_SPEND_CAP`, `CAMPAIGN_OBSERVED_RESULT`

## Bindings

| Industry | Target widgets | Source | Progress |
|----------|----------------|--------|----------|
| Trading & Distribution | Sales revenue / expense cap on Pulse Target & budget | `GET /targets` via `TradingProjectionLoader` | Not invented |
| Retail | Same loader when Retail uses trading pulse host patterns | ACTIVE targets only | No non-itemized product performance derivation |
| Manufacturing | `PRODUCTION_OUTPUT_QTY` selectable in Change-a-plan | DefineBusinessTarget | No invented capacity/standard costing |
| Client / Own Campaign | `CAMPAIGN_*` metrics + result recording | DefineBusinessTarget + RecordCampaignResult | Observed results only; zero financial posting |

## Change-a-plan

- Create plan / define target / revise with `expectedVersion`
- Historical targets remain `SUPERSEDED`; revisions create new ACTIVE rows
- Failed OCC leaves prior plan/target authoritative

## Honesty

Unavailable financial/operational facts stay Unavailable — never displayed as zero progress solely from missing actuals.
