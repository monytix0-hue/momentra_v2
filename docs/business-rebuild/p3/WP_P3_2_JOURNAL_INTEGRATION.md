# WP-P3.2 — Journal/Account Integration

| Field | FK | Status |
|---|---|---|
| journal_line.account_code | biz.system_account(account_code) | ADDED in V114 |

Company enablement (`company_account.enabled`) required for operational eligibility helper; scaffolding journal persist uses system catalog FK only.
Unknown account_code rejected by FK.
