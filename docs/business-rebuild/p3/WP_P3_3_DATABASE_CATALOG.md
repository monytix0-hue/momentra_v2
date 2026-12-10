# WP-P3.3 — Database Catalog

Migration: `frds/migrations/business/V115__biz_obligation_foundation.sql`  
Manifest: appended in `frds/manifest/MIGRATION_ORDER.txt` (before V103 quarantine).

## Disposable verification

| Check | Result |
|---|---|
| `biz` BASE TABLE count | **23** (was 22 after V114) |
| `biz.obligation` present | PASS |
| PUBLIC privileges revoked | PASS (`has_table_privilege('public',…,'SELECT') = false`) |
| Ledger includes V115 | PASS (`momentra_migration_ledger`) |
| V103 executions | **0** |

## `biz.obligation` columns (freeze-aligned)

`obligation_id`, `company_id`, `moment_id`, `obligation_kind` (RECEIVABLE|PAYABLE), `party_id`, `source_document_id`, `currency_code CHAR(3)`, `original_amount`, `outstanding_amount`, `status`, `due_on`, `version`, audit timestamps/users.

## Constraints / indexes

- PK `obligation_id`
- CHECK kind / status / amount ordering (`outstanding <= original`, non-negative)
- FK company; composite FK `(company_id, moment_id)` → `business_moment`
- Indexes: party+status, company, moment+created, company+status

## Not created

Settlement/allocation tables, journal template tables, inventory tables, unauthorized chart structures.
