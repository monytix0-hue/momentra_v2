# WP-P2.2 Migration Sequencing Audit

Runner: `backend/typescript/scripts/migrate.ts` with ledger `public.momentra_migration_ledger`.

| Migration | Manifest | Runner treatment | Ledger on disposable | Notes |
|---|---|---|---|---|
| V030 | present | **BLOCKED** (`isV030Blocked`) | absent | Production validation gate; never install-only |
| V103 | present (last) | **BLOCKED** unless `ALLOW_DESTRUCTIVE_V103=1`; migrator **refuses entirely** if that flag is set | **0** rows | Forbidden for WP-P2.2; not falsely marked applied |
| V104 | present | APPLIED | applied | Legacy `business.*` foundations (pre-biz) |
| V105 | present | APPLIED | applied | Legacy ledger integrity (pre-biz) |
| V106 | present (before V103) | APPLIED | applied | M1 `CREATE SCHEMA biz` |
| V107 | present (before V103) | APPLIED | applied | M2 tenant foundation tables |

Disposable ledger total after install: **104** (prior 102 + V106 + V107).  
Historical checksums/files unmodified. Fresh reset + remigrate verified locally.
