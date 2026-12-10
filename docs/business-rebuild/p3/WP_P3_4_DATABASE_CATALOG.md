# WP-P3_4 Database Catalog

Migration: **V117__biz_settlement_foundation.sql** (additive; listed in `frds/manifest/MIGRATION_ORDER.txt`).

Do not modify V106–V116. V103 not executed.

## Tables added

### biz.settlement

- PK `settlement_id`
- Tenant FKs: company, (company, moment)
- Kind CHECK: `COLLECTION` | `PAYMENT`
- Status CHECK: `POSTED` | `REVERSED` | `VOID`
- Amount CHECK: `amount > 0`
- Optional FK to `biz.journal_entry`
- PUBLIC privileges revoked; projection worker SELECT if role exists

### biz.settlement_allocation

- PK `allocation_id`
- FKs: company, settlement, obligation
- UNIQUE (settlement_id, obligation_id)
- Amount CHECK: `allocated_amount > 0`
- PUBLIC revoked

## Catalog counts (disposable after V117)

| Metric | Value |
|---|---|
| biz BASE TABLE count | **25** |
| Latest migration | **V117** |
| System accounts | 9 (unchanged) |
