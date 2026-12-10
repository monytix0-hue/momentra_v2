# WP-P2.9-C Exact Event Registry Conformance

Source: `backend/typescript/src/modules/biz/events/registry.ts`  
Schema version (all foundation): `1.0.0`  
Namespace: `biz.v1`  
DB persistence: PascalCase `event_name` (V011 CHECK)  
Canonical metadata: `metadata.eventType = biz.v1.<family>.<Name>` when freeze-registered

## Counts

| Class | Count | Notes |
|---|---|---|
| REGISTERED (canonical domain) | **26** | Bridge to freeze eventType |
| EXTENSION_EVIDENCE | **1** | `ApprovalRequestsStaled` — no freeze ID |
| SECURITY_AUDIT | **1** | `RestrictedMomentOwnerAdminBypass` — audit-only |
| Foundation definitions total | **28** | Sum of above |
| Freeze total events | 121 | Remainder DEFINED-only / other packages |
| Foundation DEFINED-only gap (not produced) | 7 | MasterArchived + 4 activity + 2 drafts (handover) |

## Conformance matrix (REGISTERED)

| event_name (DB) | metadata.eventType | family | Producing command(s) | Aggregate | Status |
|---|---|---|---|---|---|
| CompanyCreated | biz.v1.company.CompanyCreated | company | CreateCompany | COMPANY | IMPLEMENTED |
| CompanySettingsUpdated | biz.v1.company.CompanySettingsUpdated | company | UpdateCompanySettings | COMPANY | IMPLEMENTED |
| MemberInvited | biz.v1.company.MemberInvited | company | InviteCompanyMember | COMPANY | IMPLEMENTED |
| MemberJoined | biz.v1.company.MemberJoined | company | RedeemCompanyInvite | COMPANY | IMPLEMENTED |
| RoleAssigned | biz.v1.company.RoleAssigned | company | AssignRole | COMPANY | IMPLEMENTED |
| AccessRevoked | biz.v1.company.AccessRevoked | company | RevokeAccess | COMPANY | IMPLEMENTED |
| ApprovalPolicyConfigured | biz.v1.company.ApprovalPolicyConfigured | company | ConfigureApprovalPolicy | COMPANY | IMPLEMENTED |
| SetupDraftCreated | biz.v1.moment.SetupDraftCreated | moment | CreateMomentSetupDraft | MOMENT | IMPLEMENTED |
| SetupUpdated | biz.v1.moment.SetupUpdated | moment | UpdateMomentSetup | MOMENT | IMPLEMENTED |
| CapabilitiesConfigured | biz.v1.moment.CapabilitiesConfigured | moment | ConfigureMomentCapabilities | MOMENT | IMPLEMENTED |
| MomentActivated | biz.v1.moment.MomentActivated | moment | ActivateMoment | MOMENT | IMPLEMENTED |
| MomentSettingsUpdated | biz.v1.moment.MomentSettingsUpdated | moment | UpdateAuthorizedMomentSettings | MOMENT | IMPLEMENTED |
| MomentClosed | biz.v1.moment.MomentClosed | moment | CloseMoment | MOMENT | IMPLEMENTED |
| MomentArchived | biz.v1.moment.MomentArchived | moment | ArchiveMoment | MOMENT | IMPLEMENTED |
| MomentReopened | biz.v1.moment.MomentReopened | moment | ReopenMoment | MOMENT | IMPLEMENTED |
| ProductUpserted | biz.v1.master.ProductUpserted | master | CreateProduct, UpdateProduct | MASTER | IMPLEMENTED |
| MaterialUpserted | biz.v1.master.MaterialUpserted | master | CreateMaterial | MASTER | IMPLEMENTED — **canonical** |
| PartyUpserted | biz.v1.master.PartyUpserted | master | CreateCustomer, CreateSupplier | MASTER | IMPLEMENTED |
| LocationUpserted | biz.v1.master.LocationUpserted | master | CreateLocation | MASTER | IMPLEMENTED |
| CategoryUpserted | biz.v1.master.CategoryUpserted | master | CreateCategory, CreateSubcategory | MASTER | IMPLEMENTED |
| ChannelUpserted | biz.v1.master.ChannelUpserted | master | CreateChannel | MASTER | IMPLEMENTED |
| UnitConversionConfigured | biz.v1.master.UnitConversionConfigured | master | CreateUnitConversion | MASTER | IMPLEMENTED |
| ApprovalSubmitted | biz.v1.approvals.ApprovalSubmitted | approvals | SubmitApprovalRequest | APPROVAL | IMPLEMENTED |
| ApprovalApproved | biz.v1.approvals.ApprovalApproved | approvals | ApproveRequest | APPROVAL | IMPLEMENTED |
| ApprovalRejected | biz.v1.approvals.ApprovalRejected | approvals | RejectRequest | APPROVAL | IMPLEMENTED |
| ApprovalWithdrawn | biz.v1.approvals.ApprovalWithdrawn | approvals | WithdrawApprovalRequest | APPROVAL | IMPLEMENTED |

## Reconciled specials

| Identifier | Classification | Authority |
|---|---|---|
| MaterialUpserted | **Canonical domain event** | Freeze-registered bridge; CreateMaterial producer |
| ApprovalRequestsStaled | **Authorized extension** | EXTENSION_EVIDENCE; policy-change invalidation from ConfigureApprovalPolicy; `canonicalEventType=null` |
| RestrictedMomentOwnerAdminBypass | **Audit-only evidence** | SECURITY_AUDIT; authz.moment-access; not domain fan-out |
| Finance / inventory / industry events | **Unsupported here** | Not introduced |

## PascalCase bridge rules verified

- Exact event type mapping for REGISTERED names
- Schema version `1.0.0`; unsupported version → dead letter
- Unknown freeze-unmapped names reject canonical mapping (`canonicalEventType=null` only for extensions)
- No Personal/Group misrouting; BUSINESS_BIZ envelope domain
- No legacy Business replay (INT-ATC-025)
- Historical `event_name` rows not renamed

Checkpoint correction: `CompanySettingsUpdated.producers` = `['UpdateCompanySettings']` only (CreateCompany emits `CompanyCreated`).
