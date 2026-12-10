# WP-P2.6 Database Catalog Conformance

## Migration
- Created: `frds/migrations/business/V109__biz_master_data_foundation.sql`
- Registered in `frds/manifest/MIGRATION_ORDER.txt` immediately before V103
- Applied on disposable only via `npm run migrate:install` with test guards
- Repeatability: re-executing V109 SQL is idempotent (`IF NOT EXISTS` / `ON CONFLICT DO NOTHING`)
- V103 ledger count: **0**

## Implemented totals (this package) vs architecture-wide
| Scope | Count |
|---|---|
| Architecture-wide proposed Business tables | 76 (registry) |
| M3 assigned creates | party, location, channel, category, uom, product (+ unit_conversion, party_relationship from entity map) |
| Tables created by V109 | **8** |
| Prior biz foundation retained | company, membership, invite, moment, capability, grant, approval_threshold_rule |

## Column conformance
Frozen `p13/columns.json` counts matched for: product(15), party(11), category(9), location(12), channel(9), unit_of_measure(9), unit_conversion(11), party_relationship(11).

Extra application metadata (default price, HSN, contact, address) stored in `attributes_json` / `tax_ids_json` / event payload — no silent freeze column inventing.

## Constraints / indexes (selected)
- Composite tenant FKs: category parent, product→category, location/channel→moment, party_relationship→party
- Active SKU uniqueness: `uq_product__company_sku_active` on `(company_id, lower(sku_code)) WHERE ACTIVE`
- UOM company+code uniqueness including system (null company coalesced)
- Unit conversion pair uniqueness: `uq_unit_conversion__company_pair` on `(company_id, from_uom_id, to_uom_id)`
- Location/product/party/channel status checks; product_kind / party_kind / location_kind enums

## Catalog verification (disposable, C)
- biz BASE TABLE count: **15**
- M3 column counts match frozen `p13/columns.json` exactly
- `PUBLIC` schema USAGE on biz: **false**
- V103 ledger count: **0**

## Privileges / RLS
- No RLS activated
- V109 REVOKEs PUBLIC on new tables; optional SELECT grant to `momentra_projection_worker`
- No dual writes to legacy `business.*`
