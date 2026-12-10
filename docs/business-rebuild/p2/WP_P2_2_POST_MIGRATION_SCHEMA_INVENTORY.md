# WP-P2.2 Post-Migration Schema Inventory

| Object | Actual |
|---|---|
| `biz` schema | present |
| Tables | approval_threshold_rule, business_moment, company, company_invite, company_membership, moment_capability, moment_grant |
| Column counts | 14 / 11 / 12 / 10 / 10 / 11 / 11 (match registry) |
| Foreign keys | 8 |
| Unique constraints | 5 |
| Check constraints | 4 |
| Indexes (incl. PK/UQ) | 30 |
| Ledger rows | 104 |
| V106/V107 applied | yes |
| V103 applied | 0 |
| `business` tables | 40 (unchanged) |
| `personal` tables | 23 (unchanged) |
| PUBLIC USAGE on `biz` | false |
