# WP-P2.9 Event Contract Conformance

Exact matrix: `WP_P2_9_C_EVENT_REGISTRY_CONFORMANCE.md`.

## Counts (exact)
- **26** REGISTERED canonical bridges
- **1** EXTENSION_EVIDENCE (`ApprovalRequestsStaled`)
- **1** SECURITY_AUDIT (`RestrictedMomentOwnerAdminBypass`)
- Schema version: `1.0.0`

## Persistence vs freeze
- Freeze `eventType`: `biz.v1.<family>.<Name>`
- DB `event_name`: PascalCase (V011 CHECK)
- Bridge: `modules/biz/events/registry.ts` — no silent rename

## Envelope metadata (required freeze fields)
Stored across columns + `metadata` JSON:
`eventType`, `eventSchemaVersion`, `domain=BUSINESS_BIZ`, `companyId`, `momentId`, `commandId`, aggregate identity/version, correlation/causation/actor via columns.

## Extension evidence (not freeze-registered)
- `ApprovalRequestsStaled` — approved-request invalidation on policy change (P2.8)
- `RestrictedMomentOwnerAdminBypass` — security audit signal

Do not invent freeze IDs for these without architecture amendment.

`CompanySettingsUpdated` producers: `UpdateCompanySettings` only.
