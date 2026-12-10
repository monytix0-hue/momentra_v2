# WP-P2.5 Implementation Report — Moment Lifecycle

## Entry gate
- Branch: `business-v4-clean`
- WP-P2.4 checkpoint tag `business-v1-p2-4-complete` → commit `698585eadfe103d5ffcc5db22c4e86adbbe61e03` (annotated tag object ≠ commit; resolved via `^{}`)
- Architecture freeze tag → `c85b4cda437971cfebe43bf0b93b78fe56e97af2`
- P0 `7063dff8…`, P2.1 `55ed1234…`, P2.2 `5138412c…`, P2.3 `d3c54a65…` verified

## Runtime surface (`/v1/biz`)
### Commands
| Command | HTTP | Events |
|---|---|---|
| CreateMomentSetupDraft | POST …/setup-drafts | SetupDraftCreated |
| UpdateMomentSetup | PATCH …/setup | SetupUpdated |
| ConfigureMomentCapabilities | PUT …/capabilities | CapabilitiesConfigured |
| ActivateMoment | POST …/activate | MomentActivated |
| UpdateAuthorizedMomentSettings | PATCH …/settings | MomentSettingsUpdated |
| CloseMoment / ArchiveMoment / ReopenMoment | POST …/lifecycle | MomentClosed / MomentArchived / MomentReopened |

### Queries
- GET `/moment-types`
- GET `/companies/{companyId}/moments` (restricted masking; count = visible only)
- POST `/moments/{momentId}/setup/validate`
- GET `/moments/{momentId}/capabilities`
- GET `/moments/{momentId}/available-actions`

## Lifecycle
- SetupDraft: DRAFT → ACTIVATED via ActivateMoment (READY_FOR_REVIEW / ACTIVATING preserved as constraint values)
- MomentLifecycle: DRAFT→ACTIVE; ACTIVE→CLOSED; CLOSED→REOPENED; ACTIVE|CLOSED→ARCHIVED
- Incomplete campaign setup (missing operatingModel) rejected; draft preserved

## Capability foundation
- Architecture count 76 acknowledged
- Executable in P2.5: SETUP_GUIDED, SETUP_CAPABILITY_MULTISELECT, SETUP_CAMPAIGN_MODE
- Retail forbids QA_CUSTOMER_ORDER / QA_SUPPLIER_ORDER
- Own Campaign forbids MKT_CLIENT_INVOICE
- Deferred ops remain non-executable even if configured

## Security
- Server-derived actor; client owner/actor spoof rejected
- Company membership + PERM-MOMENT-WRITE for mutations
- Cross-company Moment ops → 404
- RESTRICTED Moments masked from list/get for non-granted non-bypass actors
- Owner/Admin audited bypass via AUTHZ-EVAL-01 (access gate only)

## Database
- Reused: biz.company, company_membership, company_invite, business_moment, moment_capability, moment_grant, approval_threshold_rule
- Created: none (additive columns only)
- Migration: `V108__biz_moment_lifecycle_setup.sql` applied on disposable DB
- V103: not executed; legacy `business` schema present

## Deferred
- Grant management APIs, shared master data (WP-P2.6), finance/inventory/industry workflows, workers, client UI, WP-OFF-02/03
