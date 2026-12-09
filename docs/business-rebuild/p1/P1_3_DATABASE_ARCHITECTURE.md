# P1.3 Database Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`business-rebuild-p0-complete`)  
**Phase:** Design only — no migration execution, no runtime registration.

## Ownership boundaries

Proposed **new isolated schema** `biz` for rebuild authoritative tables. Legacy **`business.*` remains preserved and read-only** for rebuild purposes (P0 policy; V103 forbidden).

Shared retained platform (reuse, do not duplicate):

- `platform.idempotency_record` via `runCommand`
- `events.domain_event` + `events.outbox_event`
- `audit.audit_record`
- `withTransaction` / `withUserConnection` (`request.jwt.claim.sub`)

Logical modules map 1:1 to P1.1 entity modules: company/access, moments, masters, finance/journal, tax/FX, inventory/valuation, quotations/orders, transfers, manufacturing/job-work, marketing, plans, approvals, activity, drafts, memory, projections.

## Classification of tables

| Class | Role |
|---|---|
| authoritative | Mutable domain truth with optimistic `version` |
| immutable_posting | Append-only posted money/qty/tax/FX/journal |
| versioned_config | Effective-dated configuration |
| derived_balance | Transactionally maintained balances (not projection-authorized alone) |
| read_projection | Rebuildable watermarks / future P1.5 widgets |
| operational_job | Async jobs, legacy maps |
| legacy_readonly | Existing `business.*` (not redefined here) |

## Money and quantities

- Money: `NUMERIC(19,4)` (no float)
- Quantities: `NUMERIC(18,6)`
- FX rates: `NUMERIC(18,8)`
- Rounding: line → document → journal/allocation boundaries; txn-currency reconcile separately from base journal balance

## Key equations (inventory)

- `available_qty = on_hand_qty - reserved_qty - held_qty` for company-owned sellable stock
- In-transit tracked separately (`in_transit_qty`); not double-subtracted from available
- Third-party custody (`owner_kind != COMPANY`) excluded from company valuation layers
- D-09: reject any update that would make `available_qty < 0`

## Posting ownership

- One shared finance journal path (`journal_entry`/`journal_line`)
- One shared inventory movement path (`inventory_movement` + balance update)
- Marketing uses shared commercial/settlement tables; **no campaign subledger**
- Orders/quotations/plans/approvals/drafts/observations create **no** journal by default (`JT_NONE`)

## RLS stance

Legacy migrations enable RLS on some `business.*` tables. For `biz`: **optional defense-in-depth RLS** using existing `security.*` helpers is appropriate, but **must not substitute** application authorization in command handlers. Workers use backend roles; no unrestricted service-role exposure to clients. Connection pooling must continue setting `request.jwt.claim.sub` inside transactions when RLS is enabled.

## Counts

See `registries/p13/_p13_counts.json` (generated).

## Enriched counts

- Relationships: 94
- Constraints: 174
- Indexes: 157
