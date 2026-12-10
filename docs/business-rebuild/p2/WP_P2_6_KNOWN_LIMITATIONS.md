# WP-P2.6 Known Limitations

1. Address fields for locations are accepted on create and recorded in audit/event payload; frozen columns lack `address_json` — not persisted as a first-class column.
2. Party contact lives inside `tax_ids_json.contact` (only JSONB column on party) — masked for unauthorized readers.
3. Measurement dimension is enforced via system UOM catalogue codes, not a separate DB dimension column (absent from frozen columns).
4. Category/channel lack frozen `version` columns — optimistic concurrency via version is applied where columns exist (product/party/location).
5. CreateMaterial emits `ProductUpserted` (Material is `product_kind`, shared identity); no separate Material table.
6. party_relationship table is provisioned; multi-role in P2.6 uses `additionalRoles` on the same party row rather than requiring relationship rows.
7. Offline eligibility is registry-documented only; no client queue implementation.
