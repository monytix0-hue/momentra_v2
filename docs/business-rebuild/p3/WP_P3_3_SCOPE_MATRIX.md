# WP-P3.3 — Scope Matrix

Frozen package title: **Receivables and payables** (dependsOn WP-P3.2 / Batch F3).  
Authoritative anchors: `P3_TO_P11_EXECUTION_BATCH_PLAN.md`, p13 `tables.json` / `command-table-map.json`, acceptance aliases `AT-CMD-RecordOpeningReceivable` / `AT-CMD-RecordOpeningPayable`.

| Item | Classification |
|---|---|
| Canonical commands `RecordOpeningReceivable`, `RecordOpeningPayable` | IMPLEMENT_NOW |
| Domain entity OpeningReceivable / OpeningPayable → `biz.obligation` | IMPLEMENT_NOW |
| Table `biz.obligation` (V115) | IMPLEMENT_NOW |
| Query `GET /v1/biz/companies/:companyId/obligations` | IMPLEMENT_NOW |
| API via typed `/v1/biz/commands` gateway | IMPLEMENT_NOW |
| Permissions `PERM-FIN-POST` (write) / `PERM-FIN-READ` (list) | IMPLEMENT_NOW |
| Capability gate `SETUP_OPENING_BALANCES` | IMPLEMENT_NOW |
| Events `OpeningReceivableRecorded`, `OpeningPayableRecorded` | IMPLEMENT_NOW |
| Company AR/AP (+ EQUITY) account enablement on opening write | IMPLEMENT_NOW |
| Journal posting for `opening_ar` / `opening_ap` | DEFERRED — freeze table-map lists **no** journal tables; no frozen line template |
| Settlements / collections / allocations (`CollectMoney`, etc.) | BLOCKED — WP-P3.4 |
| Operational sale/purchase engines | BLOCKED — later packages |
| Inventory / stock opening (`RecordOpeningStock`) | BLOCKED — WP-P4 |
| Tax / FX engines | BLOCKED — WP-P3.5 / WP-P3.6 |
| Corrections / reversals | BLOCKED — WP-P3.7 |
| Risk classifier for opening commands | UNAVAILABLE — `NO_APPROVED_CLASSIFIER` (fail-closed only if policy requires risk) |
| Production posting / workers / schedulers | NOT_APPLICABLE / prohibited |
| Retail new-order / Own Campaign prohibitions | VERIFY_EXISTING (preserved) |
