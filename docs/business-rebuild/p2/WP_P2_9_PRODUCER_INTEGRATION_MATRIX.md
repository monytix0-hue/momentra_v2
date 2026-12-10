# WP-P2.9 Producer Integration Matrix (29 commands)

All P28 executable commands emit via `recordBizCommandSideEffects` inside the command transaction.

| Command | eventName | canonicalEventType |
|---|---|---|
| CreateCompany | CompanyCreated | biz.v1.company.CompanyCreated |
| UpdateCompanySettings | CompanySettingsUpdated | biz.v1.company.CompanySettingsUpdated |
| InviteCompanyMember | MemberInvited | biz.v1.company.MemberInvited |
| RedeemCompanyInvite | MemberJoined | biz.v1.company.MemberJoined |
| RevokeAccess | AccessRevoked | biz.v1.company.AccessRevoked |
| AssignRole | RoleAssigned | biz.v1.company.RoleAssigned |
| CreateMomentSetupDraft | SetupDraftCreated | biz.v1.moment.SetupDraftCreated |
| UpdateMomentSetup | SetupUpdated | biz.v1.moment.SetupUpdated |
| ConfigureMomentCapabilities | CapabilitiesConfigured | biz.v1.moment.CapabilitiesConfigured |
| ActivateMoment | MomentActivated | biz.v1.moment.MomentActivated |
| UpdateAuthorizedMomentSettings | MomentSettingsUpdated | biz.v1.moment.MomentSettingsUpdated |
| CloseMoment | MomentClosed | biz.v1.moment.MomentClosed |
| ArchiveMoment | MomentArchived | biz.v1.moment.MomentArchived |
| ReopenMoment | MomentReopened | biz.v1.moment.MomentReopened |
| CreateProduct | ProductUpserted | biz.v1.master.ProductUpserted |
| CreateMaterial | MaterialUpserted | biz.v1.master.MaterialUpserted |
| UpdateProduct | ProductUpserted | biz.v1.master.ProductUpserted |
| CreateCategory / CreateSubcategory | CategoryUpserted | biz.v1.master.CategoryUpserted |
| CreateCustomer / CreateSupplier | PartyUpserted | biz.v1.master.PartyUpserted |
| CreateLocation | LocationUpserted | biz.v1.master.LocationUpserted |
| CreateChannel | ChannelUpserted | biz.v1.master.ChannelUpserted |
| CreateUnitConversion | UnitConversionConfigured | biz.v1.master.UnitConversionConfigured |
| ConfigureApprovalPolicy | ApprovalPolicyConfigured (+ Staled evidence) | biz.v1.company.ApprovalPolicyConfigured |
| SubmitApprovalRequest | ApprovalSubmitted | biz.v1.approvals.ApprovalSubmitted |
| ApproveRequest | ApprovalApproved | biz.v1.approvals.ApprovalApproved |
| RejectRequest | ApprovalRejected | biz.v1.approvals.ApprovalRejected |
| WithdrawApprovalRequest | ApprovalWithdrawn | biz.v1.approvals.ApprovalWithdrawn |

Atomicity: domain mutation + idempotency + audit + domain_event + outbox in one TX. No external publish before commit. Idempotent replay does not duplicate events.
