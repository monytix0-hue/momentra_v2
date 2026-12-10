# WP-P2.2 Migration Repeatability

| Step | Result |
|---|---|
| Fresh reset (`reset-database.ts --confirm` under test mode) | PASS — drops `biz` + legacy product schemas |
| Full install-only including V106/V107 | PASS |
| Re-run install-only | PASS — V106/V107 SKIP (ledger) |
| Foundation acceptance after fresh init | 8/8 PASS |
| Duplicate objects | none |
| Ledger consistency | 104 rows; V103=0 |

Independent disposable instance used for all steps. Production rollback readiness is **not** claimed from local tests alone.
