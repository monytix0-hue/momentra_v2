# WP-P2.6 Acceptance Execution Matrix (C)

Disposable DB: `127.0.0.1:55432` / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`

Suite: `npx tsx --test tests/biz-master-data.test.ts` → **13 PASS / 0 FAIL**

| Case | Result |
|---|---|
| Foundation advertises WP-P2.6 master commands | PASS |
| CreateProduct + searchProducts; no stock side effects | PASS |
| Duplicate SKU + idempotent retry | PASS |
| Category hierarchy + cross-company parent | PASS |
| CreateCustomer/CreateSupplier multi-role + duplicate role | PASS |
| CreateLocation invalid kind + listUoms | PASS |
| UnitConversion dimension reject + compatible create + duplicate pair | PASS |
| CreateChannel + UpdateProduct archive + eligible filter + stale version | PASS |
| Cross-company / unauthorized create & search | PASS |
| CreateMaterial + actor spoof + audit/outbox | PASS |
| V109 repeatable | PASS |
| Gateway rejects RecordSale/Purchase/BOM/Machine/unknown | PASS |
| Concurrent duplicate SKU — one 200 + one 409; single row | PASS |
| Revoked membership denies product search | PASS |

Future finance/inventory/BOM contracts — not executed (deferred).
