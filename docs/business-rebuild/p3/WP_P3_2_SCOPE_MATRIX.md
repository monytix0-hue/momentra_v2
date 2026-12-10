# WP-P3.2 — Scope Matrix

Frozen package: Money accounts and opening balances (dependsOn WP-P2.10).

| Item | Classification |
|---|---|
| biz.system_account | IMPLEMENT_NOW |
| biz.company_account | IMPLEMENT_NOW |
| Deterministic system account seed | IMPLEMENT_NOW |
| Idempotent company account enablement helpers | IMPLEMENT_NOW |
| Journal line → system_account FK | IMPLEMENT_NOW (P3.1 dependency) |
| Opening-balance posting commands | DEFERRED / BLOCKED |
| Operational sales/purchase/expense/collection/payment | BLOCKED |
| New public account HTTP routes | NOT_APPLICABLE (no freeze commandIds) |
| Chart inventiveness / jurisdiction packs | NOT_APPLICABLE |
