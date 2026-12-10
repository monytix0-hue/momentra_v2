# WP-P2.5 Implementation Scope Matrix

**Package:** WP-P2.5 — Moment lifecycle and capabilities  
**Baseline:** `business-v1-p2-4-complete` → `698585eadfe103d5ffcc5db22c4e86adbbe61e03`  
**Architecture freeze:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2`

| Item | Classification | Notes |
|---|---|---|
| REQ: five canonical Moment types | IMPLEMENT_NOW | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| CMD CreateMomentSetupDraft | IMPLEMENT_NOW | POST `/v1/biz/companies/{companyId}/setup-drafts` |
| CMD UpdateMomentSetup | IMPLEMENT_NOW | PATCH `/v1/biz/moments/{momentId}/setup` |
| CMD ConfigureMomentCapabilities | IMPLEMENT_NOW | PUT `/v1/biz/moments/{momentId}/capabilities` |
| CMD ActivateMoment | IMPLEMENT_NOW | POST `/v1/biz/moments/{momentId}/activate` |
| CMD UpdateAuthorizedMomentSettings | IMPLEMENT_NOW | PATCH `/v1/biz/moments/{momentId}/settings` |
| CMD CloseMoment / ArchiveMoment / ReopenMoment | IMPLEMENT_NOW | POST `/v1/biz/moments/{momentId}/lifecycle` |
| QRY listMomentTypes | IMPLEMENT_NOW | GET `/v1/biz/moment-types` |
| QRY listCompanyMoments | IMPLEMENT_NOW | GET `/v1/biz/companies/{companyId}/moments` (restricted masking) |
| QRY validateSetup | IMPLEMENT_NOW | POST `/v1/biz/moments/{momentId}/setup/validate` |
| QRY getCapabilities / available-actions | IMPLEMENT_NOW | Capability resolution foundation |
| Access grant CRUD APIs | DEFERRED | Reuse `biz.moment_grant` + AUTHZ-EVAL-01; no new grant management routes |
| Company Workspace / AssignRole | EXISTING_REUSE | WP-P2.3 / WP-P2.4 |
| runCommand / idempotency / outbox / audit | EXISTING_REUSE | Platform kit |
| V106/V107 foundation tables | EXISTING_REUSE | Seven biz tables |
| V108 additive lifecycle columns | IMPLEMENT_NOW | access_mode, setup_*, operating_model, dates |
| Finance / inventory / industry ops | DEFERRED | WP-P2.6+ / later packages |
| Shared master data | DEFERRED | WP-P2.6 |
| Client UI | NOT_APPLICABLE | Explicitly out of scope |
| Workers / schedulers | NOT_APPLICABLE | Not activated |
| Emergency access / exports | EXISTING_REUSE | Remain disabled |
| WP-OFF-02 / WP-OFF-03 | BLOCKED | Storage spike dependency |
| biz.draft (M11) shared draft engine | DEFERRED | Setup draft persisted on `biz.business_moment` per MomentConfiguration mapping |
