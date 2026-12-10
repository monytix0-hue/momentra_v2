# WP-P2.6 Implementation Scope Matrix

**Package:** WP-P2.6 — Shared Master Data Foundation  
**Entry:** PASS — WP-P2.5 checkpoint `business-v1-p2-5-complete` @ `9d61691389517fa2cedb9a7bbb107af118fc308f`  
**Freeze:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` / `business-v1-architecture-freeze`  
**Migration stage:** M3

## Classification legend
IMPLEMENT_NOW · EXISTING_REUSE · DEFERRED · BLOCKED · NOT_APPLICABLE

## Entities / tables

| Item | Class | Notes |
|---|---|---|
| biz.unit_of_measure | IMPLEMENT_NOW | System seed + company-scoped |
| biz.unit_conversion | IMPLEMENT_NOW | CreateUnitConversion |
| biz.category | IMPLEMENT_NOW | Parent depth ≤ 1 |
| biz.party | IMPLEMENT_NOW | CreateCustomer / CreateSupplier |
| biz.party_relationship | IMPLEMENT_NOW | DDL ready; multi-role via tax_ids_json.additionalRoles in P2.6 |
| biz.location | IMPLEMENT_NOW | |
| biz.channel | IMPLEMENT_NOW | |
| biz.product | IMPLEMENT_NOW | FINISHED/MATERIAL/SERVICE/SEMI_FINISHED/OTHER |
| Machine table / CreateMachine | DEFERRED | No M3 machine table |
| BOM / CreateBomRecipe | DEFERRED | Manufacturing package |
| Tax registration / classification tables | DEFERRED | M4+; HSN/GST metadata in attributes_json / tax_ids_json only |
| Stock / cost_layer / obligation | DEFERRED | No posting from master creates |
| Company / Membership / Moment / Authz | EXISTING_REUSE | WP-P2.3–P2.5 |
| runCommand / outbox / audit / idempotency | EXISTING_REUSE | |

## Commands

| Command | Class |
|---|---|
| CreateProduct | IMPLEMENT_NOW |
| UpdateProduct | IMPLEMENT_NOW |
| CreateMaterial | IMPLEMENT_NOW (product_kind=MATERIAL) |
| CreateCategory | IMPLEMENT_NOW |
| CreateSubcategory | IMPLEMENT_NOW |
| CreateCustomer | IMPLEMENT_NOW |
| CreateSupplier | IMPLEMENT_NOW |
| CreateLocation | IMPLEMENT_NOW |
| CreateChannel | IMPLEMENT_NOW |
| CreateUnitConversion | IMPLEMENT_NOW |
| CreateMachine / BOM / production / finance | DEFERRED |

## Queries / API

| Operation | Path | Class |
|---|---|---|
| executeBizCommand | POST /v1/biz/commands | IMPLEMENT_NOW |
| searchProducts | GET /v1/biz/moments/{momentId}/products | IMPLEMENT_NOW |
| searchCategories | GET …/categories | IMPLEMENT_NOW |
| searchParties | GET …/parties | IMPLEMENT_NOW |
| searchLocations | GET …/locations | IMPLEMENT_NOW |
| listChannels | GET …/channels | IMPLEMENT_NOW |
| listUoms | GET /v1/biz/companies/{companyId}/uoms | IMPLEMENT_NOW |

## Permissions / events

| Item | Class |
|---|---|
| PERM-MASTER-WRITE | EXISTING_REUSE (Owner/Admin/Manager) |
| PERM-LOC-WRITE | EXISTING_REUSE (with CreateLocation) |
| PERM-MOMENT-READ | EXISTING_REUSE (search authz) |
| ProductUpserted / PartyUpserted / CategoryUpserted / LocationUpserted / ChannelUpserted / UnitConversionConfigured | IMPLEMENT_NOW (PascalCase outbox names) |
| AUTHZ-EVAL-01 | EXISTING_REUSE |

## Explicitly deferred / blocked
- Finance/inventory posting, opening balances, FIFO, BOM execution, retail checkout, campaign billing, AI, full approval engine, emergency, client UI
- WP-OFF-02 / WP-OFF-03 client offline stores — BLOCKED
- Workers / schedulers — not activated
