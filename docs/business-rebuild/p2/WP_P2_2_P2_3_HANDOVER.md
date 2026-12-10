# WP-P2.3 Handover (from WP-P2.2)

**Next eligible package:** `WP-P2.3` — Company workspace and membership

## Provided by WP-P2.2

- Schema `biz` exists
- Tables: `company`, `company_membership`, `company_invite` (+ moment foundation tables)
- Tenant FKs / uniques / checks / indexes for those tables
- Disposable test DB + safety guard with username + marker identity
- Legacy `business.*` preserved; V103 still forbidden

## WP-P2.3 must

- Implement Company Workspace / membership **application** commands and APIs only as authorized
- Not recreate foundation DDL already applied
- Keep unimplemented biz routes fail-closed
- Not activate finance/inventory/workers/emergency
- Re-run Personal/Group on disposable DB

## Do not start WP-P2.3 without explicit authorization
