# Reports + Document Center — Report (NXT-B08)

## Reports

Source: `momentra_reports_document_center_v1.html`.

| Report family | Status | Authoritative source |
|---|---|---|
| Sales / purchases | PARTIAL | Existing industry pulse / journal queries |
| Collections / payments | PARTIAL | Obligations + settlement commands |
| Expenses | PARTIAL | Expense commands where Moment eligible |
| Receivables / payables | PASS entry | Open obligations |
| Account activity | PARTIAL | Account balances / ledger reads |
| Inventory | PARTIAL | Stock / custody queries |
| Manufacturing / job work | PARTIAL | B06 production projections |
| Campaign spending / results | PARTIAL / BLOCKED | Spend OK; observed results schema-blocked |
| Tax summaries | DEFERRED | No invented GST consolidation |

Rules:

- No multi-currency invented consolidation.
- No second accounting engine — reuse verified reads.
- Drill-down / date / Moment filters only where query supports them.

Native Reports tab: honest entry points + Unavailable where unsupported.

## Document Center

| Capability | Status |
|---|---|
| Category browse | BLOCKED — no document-center query |
| Preview / download | BLOCKED for center; attachment URLs only via approved command responses |
| Share / retention | DEFERRED |
| Path / URL safety | PASS policy — no arbitrary filesystem exposure |

Document center remains gated until schema/command approval.
