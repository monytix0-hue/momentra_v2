# WP-P3.2-C — Acceptance Reconciliation

Frozen package: **Money accounts and opening balances** (dependsOn WP-P2.10).  
No discrete ATC-P3.2 IDs in freeze registries; contracts below are the assigned requirement classes from the package title + p13 tables + prior WP_P3_2_* matrices.

| ID | Requirement | Test | Assertion | Result | Evidence | Remaining dependency |
|---|---|---|---|---|---|---|
| P32-ACC-01 | `biz.system_account` present with class/normal_balance checks | `biz-financial-accounts.test.ts` | seed count 9; exact codes | PASS | V114 + disposable catalog | — |
| P32-ACC-02 | Deterministic idempotent system seed | migration + test | `ON CONFLICT DO NOTHING`; re-migrate SKIP | PASS | migrate ledger | — |
| P32-ACC-03 | `biz.company_account` tenant uniqueness | test + SQL | unique `(company_id,account_code)`; cross-company isolation | PASS | catalog test | — |
| P32-ACC-04 | Company enablement helpers idempotent | `enableDefaultCompanyAccounts` twice | equal enabledCount | PASS | test | — |
| P32-ACC-05 | Unknown account rejected | enable + journal | `UNKNOWN_SYSTEM_ACCOUNT` / FK | PASS | test | — |
| P32-ACC-06 | Journal line FK to system_account | persist + SQL | `fk_journal_line__account_code` | PASS | test + pg_constraint | — |
| P32-ACC-07 | No fabricated opening balances / journals on enablement | catalog test | journal count 0 after enable | PASS | test | — |
| P32-ACC-08 | Company account not auto-implying verified zero balances | architecture | helpers expose enablement only | PASS | financial-accounts.ts | statements deferred |
| P32-ACC-09 | Executable command baseline preserved | command registry | length 29; opening/posting cmds absent | PASS | test | — |
| P32-ACC-10 | Opening-balance posting (`RecordOpening*`) | — | — | **DEFERRED** | scope matrix | product + obligation/posting (P3.3+) |
| P32-ACC-11 | Financial statement / balance visibility APIs | — | — | **NOT_APPLICABLE** / deferred | no freeze routes | later finance queries |
| P32-ACC-12 | Currency on company_account | p13 table | no currency column in freeze | **NOT_APPLICABLE** | currency on journal/base | D-10 preserved |

## Gap classification

| Gap | Class |
|---|---|
| Opening-balance posting commands | Future-package / activation dependency |
| Operational sale/purchase/collection posting | Future-package (P3.3+) |
| Financial statement APIs | Not applicable to this package’s freeze command set |
| Company_account currency column | Not applicable (not in p13) |

Mandatory assigned infrastructure requirements: **PASS**.  
Full package title including opening balances: **PASS WITH GAPS** → infrastructure tag only.
