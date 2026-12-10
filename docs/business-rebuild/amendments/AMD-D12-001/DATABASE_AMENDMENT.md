# AMD-D12-001 — Database Amendment

## Migrations
| ID | File | Purpose |
|---|---|---|
| V112 | `frds/migrations/business/V112__biz_approval_d12_policy_dimensions.sql` | Typed policy dims + `approved_command_execution` |
| V113 | `frds/migrations/business/V113__biz_journal_foundation.sql` | Journal scaffolding |

V106–V111 unchanged. V103 not executed.

## Quantity precision
**NUMERIC(18,6)** — matches canonical p13 quantity / `parseQuantityDecimal` scale. Proposal NUMERIC(19,4) rejected for quantity (money remains NUMERIC(19,4) on journal lines).

## Columns added to `biz.approval_threshold_rule`
- `threshold_quantity NUMERIC(18,6) NULL` — positive when set; paired with UOM
- `quantity_uom_id UUID NULL` — FK `biz.unit_of_measure`
- `role_template_id TEXT NULL` — `ROLE-TPL-%` only
- `location_id UUID NULL` — FK `biz.location`
- `risk_class TEXT NULL` — LOW|MEDIUM|HIGH|CRITICAL

NULL = unconstrained (PD-D12-04). Existing rules remain valid.

## Execution evidence
`biz.approved_command_execution` — statuses COMMITTED | REJECTED_PRECHECK | ROLLED_BACK. No invented EXECUTED approval_request status.

## Journal
`biz.journal_entry` + `biz.journal_line` with deferred balance trigger; `account_code TEXT` (no FK to unavailable accounts). Unique `(company_id, source_command_id)`.
