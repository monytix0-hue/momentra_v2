# WP-P2.8 Database Conformance

## Migration
- File: `frds/migrations/business/V111__biz_approval_foundation.sql`
- Order: after V110, before V103
- `approval_threshold_rule` originally created in **V107**; V111 is idempotent + adds `company_action` index + **`approval_request`**

## Catalog
**17** biz BASE TABLEs after V111 (not 18). See `WP_P2_8_C_V111_CATALOG_VERIFICATION.md`.
