# WP-P3.3-C — Acceptance Reconciliation

| ID | Class | Requirement | Result | Notes |
|---|---|---|---|---|
| AT-CMD-RecordOpeningReceivable | Obligation infra | Command commit via gateway | **PASS** | `biz-obligation-foundation.test.ts` |
| AT-CMD-RecordOpeningPayable | Obligation infra | Command commit via gateway | **PASS** | same |
| DB-MAP-AT-CMD-RecordOpeningReceivable | Obligation infra | Tables: obligation+audit+event+outbox+idempotency | **PASS** | Matches freeze table-map |
| DB-MAP-AT-CMD-RecordOpeningPayable | Obligation infra | same | **PASS** | |
| P33-ACC-01 | Catalog | V115 + PUBLIC revoke + 31 cmds | **PASS** | |
| P33-ACC-02 | Query | Tenant list + completeness fields | **PASS** | `ACCOUNTING_INCOMPLETE` visible |
| P33-ACC-03 | Authz | Capability denial | **PASS** | |
| P33-ACC-04 | Validation | Invalid amount | **PASS** | |
| P33-ACC-05 | Integrity | No invented journal | **PASS** | |
| P33-ACC-06 | Boundary | CollectMoney blocked | **PASS** | P3.4 |
| P33-ACC-07 | Accounting posting | Balanced opening journal | **DEFERRED** | No JT_OPENING_* in freeze |
| P33-ACC-08 | Settlement | Allocations | **BLOCKED** | WP-P3.4 |
| P33-ACC-09 | Risk | Deterministic classifier | **DEFERRED** | UNAVAILABLE / product decision |
| P33-ACC-10 | Inventory | No stock implication | **PASS** / N/A | |

## Distinction

- **Obligation infrastructure**: PASS → authorize `business-v1-p3-3-obligation-foundation`
- **Accounting posting completeness**: DEFERRED → do **not** authorize `business-v1-p3-3-complete`
