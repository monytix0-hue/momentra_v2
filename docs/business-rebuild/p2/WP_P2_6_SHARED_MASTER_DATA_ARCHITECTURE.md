# WP-P2.6 Shared Master-Data Architecture Report

## Ownership
- Company Workspace is the ownership boundary for product, party, category, location, channel, UOM conversion.
- Products/parties/categories have **no cross-company sharing**.
- Locations/channels may optionally associate a same-company Moment.
- A company may operate multiple Moments against the same shared masters; search is authorized through Moment context without copying rows per Moment.

## Identity rules
- Product: company-scoped active SKU uniqueness (`lower(sku_code)`); names are not globally unique; no silent merge; no auto-SKU generation.
- Party: single `party_id`; primary `party_kind`; additional roles in `tax_ids_json.additionalRoles` via CreateCustomer/CreateSupplier with `existingPartyId`; duplicate role rejected.
- Category: company-scoped parent FK; max depth 1 (category → subcategory).
- UOM: system catalogue (`company_id NULL`) + optional company codes; conversions require positive decimal-safe factor.

## Archival
- UpdateProduct `status=ARCHIVED`; eligible search defaults to ACTIVE only.
- Soft archive only — no hard-delete of referenced masters.
- Archived categories cannot be used for new product associations.

## Tax / money metadata
- India GST first operational model: HSN/SAC and GSTIN accepted as master metadata only.
- Default prices stored in `attributes_json` with ISO currency; never posted as revenue or inventory valuation.
- REL-STAT-01: master tax changes do not rewrite historical transaction evidence (no transaction tables written).

## Offline
- Registry classifies several master commands OFFLINE_QUEUEABLE*; server does not install client stores (WP-OFF-02/03 blocked).
- Mutations still require online server authz/idempotency in this package.
