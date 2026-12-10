# WP-P2.7 Database Conformance

## Migration
- `V110__biz_command_idempotency_extension.sql`
- Registered in `frds/manifest/MIGRATION_ORDER.txt` before V103
- Applied on disposable DB; repeatable (IF NOT EXISTS)

## Catalog (disposable verification)
- biz BASE TABLE count: **16** (was 15; +command_idempotency_extension)
- V110 columns: **9** (matches freeze)
- PUBLIC USAGE on biz: false
- V103 ledger count: **0**
- No RLS; projection-worker SELECT grant optional

## Not created
- approval_request (WP-P2.8 / M11)
- finance/inventory tables
