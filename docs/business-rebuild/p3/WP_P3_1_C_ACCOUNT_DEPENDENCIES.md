# WP-P3.1-C — Account Dependencies Matrix

| Journal field | Referenced entity | Required FK | Tenant | Eligibility | Migration | Acceptance |
|---|---|---|---|---|---|---|
| journal_line.account_code | biz.system_account.account_code | FK (additive) | global catalog | code must exist | WP-P3.2 | BLOCKED until P3.2 |
| (company enablement) | biz.company_account | company_id + account_code | company | enabled=true | WP-P3.2 | BLOCKED until P3.2 |

Frozen p13 journal_line lists account_code TEXT without FK; WP-P3.2 completes catalog + optional FK integration.
Operational posting remains unavailable until engines land.
