# P1.7A Offline Command Eligibility

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

## Counts by eligibility

| Category | Count |
|---|---|
| LOCAL_DRAFT_ONLY | 7 |
| NOT_APPLICABLE | 1 |
| OFFLINE_QUEUEABLE | 76 |
| OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | 10 |
| ONLINE_REQUIRED | 37 |

## Full registry

| Command | Eligibility | Justification |
|---|---|---|
| AcceptQuotation | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| ActivateMoment | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| AdjustStock | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| AllocateAdvance | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| AllocateProductionCost | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| AmendCommitment | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| ApplySplitTender | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| ApproveOrReleaseProductionPlan | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ApproveRequest | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ApproveStockRequest | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ArchiveMoment | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| AssignMomentRole | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| AttachEvidence | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| BuildRepeatSaleDraft | LOCAL_DRAFT_ONLY | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CancelCommitment | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CancelStoryGenerationJob | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CaptureFxSnapshot | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CloseCampaign | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CloseMoment | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CollectMoney | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CompleteHandover | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| ConfigureApprovalPolicy | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ConfigureCampaignObjectives | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ConfigureMomentCapabilities | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ConfigureTaxProfile | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| ConfirmPublishing | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| ConvertQuotation | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CorrectCampaignResult | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CorrectOrReversePostedRecord | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CorrectPhysicalMovement | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CorrectProductionOrCustodyRecord | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CreateBomRecipe | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateBuyer | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateCampaignActivity | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | parent in offline dependency graph |
| CreateCategory | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateChannel | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateCompany | ONLINE_REQUIRED | governance, approval, correction, story, or settings |
| CreateContentCalendarActivity | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateCreativeVersion | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateCustomer | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | parent in offline dependency graph |
| CreateCustomerOrder | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | parent in offline dependency graph |
| CreateJobWorkOrder | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateJobWorker | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateLocation | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateMachine | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateMaterial | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateMomentSetupDraft | LOCAL_DRAFT_ONLY | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreatePrincipal | OFFLINE_QUEUEABLE | meaningful offline operational command under DEC-P17A-OFFLINE-V1 |
| CreateProduct | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | parent in offline dependency graph |
| CreateProductionPlan | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | parent in offline dependency graph |

*Showing 50 of 131 — see `registries/p17a-closure/`.*

Retail: `CreateCustomerOrder` / `CreateSupplierOrder` remain online-required. `RejectRetailOrderCreation` is NOT_APPLICABLE (ui_only).
