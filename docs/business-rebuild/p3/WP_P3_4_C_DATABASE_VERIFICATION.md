# WP-P3.4-C — V117 Database Verification

Migration: `frds/migrations/business/V117__biz_settlement_foundation.sql`

## biz.settlement

| Property | Verified |
|---|---|
| Company ownership | FK → `biz.company` |
| Tenant moment | Composite FK `(company_id, moment_id)` → `business_moment` |
| Journal linkage | Optional FK → `journal_entry` ON DELETE RESTRICT |
| Direction | `settlement_kind` CHECK COLLECTION\|PAYMENT |
| Currency | `CHAR(3)` |
| Amount | `NUMERIC(19,4)` CHECK `> 0` |
| Lifecycle | status POSTED\|REVERSED\|VOID |
| Versioning | `version BIGINT` |
| Indexes | company+status; moment+created |
| PUBLIC | REVOKED |

## biz.settlement_allocation

| Property | Verified |
|---|---|
| Company FK | Yes |
| Settlement FK | Yes |
| Obligation FK | Yes |
| Uniqueness | UNIQUE (settlement_id, obligation_id) |
| Amount | CHECK `> 0` |
| PUBLIC | REVOKED |

## Catalog

Biz BASE TABLE count after V117: **25**. No destructive DDL. V103 not executed.
