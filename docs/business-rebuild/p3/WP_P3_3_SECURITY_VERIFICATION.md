# WP-P3.3 — Security Verification

| Control | Result |
|---|---|
| Active company membership required | PASS |
| `PERM-FIN-POST` for opening writes | PASS (`assertAuthorized`) |
| `PERM-FIN-READ` for obligation list | PASS |
| Moment capability `SETUP_OPENING_BALANCES` required | PASS |
| Cross-company party rejected | PASS (party lookup scoped by company_id) |
| Tenant-aware list query (`company_id` filter) | PASS |
| PUBLIC SELECT on `biz.obligation` revoked | PASS |
| No default profit / statement API | PASS (not exposed) |
| Uninitialized balances not represented as verified zero | PASS (enablement ≠ balance) |
| Restricted-moment / financialSensitivity operational | PASS (authz resource flags) |
| Production workers / schedulers | DISABLED (`BIZ_WORKERS_PRODUCTION_ENABLED=0`, `BIZ_SCHEDULERS_ENABLED=0`) |
| Remote DB/Redis | 0 (disposable only) |
| V103 | 0 |

## Visibility

List endpoint returns obligation operational fields only; no fabricated financial statements or source redaction bypass.
