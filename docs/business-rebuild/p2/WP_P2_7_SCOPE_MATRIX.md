# WP-P2.7 Implementation Scope Matrix

**Package:** WP-P2.7 — Shared Command Infrastructure and Transaction Integrity  
**Entry:** PASS — WP-P2.6 checkpoint `business-v1-p2-6-complete` @ `1c97384e46308c5a9dcedc5473301f61b606178f`  
**Freeze:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` / `business-v1-architecture-freeze`  
**Feat parent:** `41e0b3f4c223e673516bb70cb72667ba3842e50b`

## Classification legend
IMPLEMENT_NOW · EXISTING_REUSE · DEFERRED · BLOCKED · NOT_APPLICABLE

## Shared infrastructure

| Item | Class | Notes |
|---|---|---|
| Canonical command registration (defined/implemented/registered/enabled/executable) | IMPLEMENT_NOW | `command-registry.ts` |
| Typed executeBizCommand envelope | IMPLEMENT_NOW | Extended acknowledgements + offline evidence fields |
| POST /v1/biz/commands gateway consolidation | IMPLEMENT_NOW | All 24 implemented handlers |
| Shared validation helpers | IMPLEMENT_NOW | `command-validation.ts` |
| Decimal-safe money/qty + largest-remainder | IMPLEMENT_NOW | `decimal.ts` (no float money) |
| Idempotency via platform.idempotency_record | EXISTING_REUSE | `runCommand` |
| biz.command_idempotency_extension mirror | IMPLEMENT_NOW | V110 |
| Optimistic concurrency helper / expectedVersion | EXISTING_REUSE + IMPLEMENT_NOW | Handlers + gateway expectedSourceVersion |
| Transaction boundary (authz + mutation + idem + audit + outbox) | EXISTING_REUSE | Single `runCommand` / `withTransaction` |
| AUTHZ-EVAL-01 | EXISTING_REUSE | Handlers revalidate inside TX |
| Approval engine / policy CRUD | DEFERRED | Fail-closed APPROVAL_REQUIRED |
| Offline client persistence (WP-OFF-02/03) | BLOCKED | Server metadata + TTL constants only |
| Finance/inventory/posting engines | DEFERRED | |
| Workers / schedulers / projections | DEFERRED | Not activated |
| RejectRetailOrderCreation | NOT_APPLICABLE | UI-only nonpersistent |

## Implemented executable commands (24)

Company (6): CreateCompany, UpdateCompanySettings, InviteCompanyMember, RedeemCompanyInvite, RevokeAccess, AssignRole  
Moment (8): CreateMomentSetupDraft, UpdateMomentSetup, ConfigureMomentCapabilities, ActivateMoment, UpdateAuthorizedMomentSettings, CloseMoment, ArchiveMoment, ReopenMoment  
Master (10): CreateProduct, UpdateProduct, CreateMaterial, CreateCategory, CreateSubcategory, CreateCustomer, CreateSupplier, CreateLocation, CreateChannel, CreateUnitConversion  

Architecture catalog remains 130 persistent + 1 ui_only — not all registered as handlers.
