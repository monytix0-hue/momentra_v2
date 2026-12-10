# WP-P2.2 Pre-Migration Baseline

Disposable DB before V106/V107 (after approved install-only of prior migrations).

| Metric | Value |
|---|---|
| PostgreSQL | 16.16 Alpine |
| Ledger rows | 102 |
| V103 applied | 0 |
| `biz` schema | absent |
| `business` tables | 40 |
| `personal` tables | 23 |
| `collaboration` tables | 30 |
| Extensions | pgcrypto, uuid-ossp, plpgsql |
| Roles | momentra_app + workers + momentra_test |
| Schemas | 20 product/platform (no `biz`) |
| Ledger tail | V105 … V097 (V103 absent) |
