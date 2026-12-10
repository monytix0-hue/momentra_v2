# WP-P2.5 Database Conformance

## Migration
- `V108__biz_moment_lifecycle_setup.sql` — additive only
- Applied on disposable: `127.0.0.1:55432` / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`
- V103 execution count: **0** (legacy schema `business` still present)

## Tables reused (7 foundation)
company, company_membership, company_invite, business_moment, moment_capability, moment_grant, approval_threshold_rule

## Columns added on `biz.business_moment`
| Column | Type | Constraint |
|---|---|---|
| access_mode | text | COMPANY \| RESTRICTED |
| description | text | nullable |
| operating_model | text | nullable |
| setup_status | text | SetupDraft states |
| setup_config_json | jsonb | default {} |
| starts_at / ends_at | timestamptz | nullable |

Lifecycle CHECK extended with REOPENED. Index `ix_business_moment__company_access`.

## Tenant integrity
- All Moment rows company-scoped
- Cross-company activate/update returns masked 404
- No hard-delete of Moment history
