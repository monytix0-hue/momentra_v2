# P1.7A-F Authorization Class Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

## Classes

| Class | Title | Max TTL (h) | Online only |
|---|---|---|---|
| AUTHZ-OPS-24H | Non-sensitive cached operational data | 24 | False |
| AUTHZ-PRODUCT-STOCK-24H | Permitted product and stock information | 24 | False |
| AUTHZ-TXN-12H | Eligible transaction queuing | 12 | False |
| AUTHZ-SENSITIVE-BAL-4H | Sensitive financial balances | 4 | False |
| AUTHZ-PROFIT-MARGIN-ONLINE | Profit and margin visibility | ONLINE_ONLY | True |
| AUTHZ-GOVERNANCE-ONLINE | Sensitive governance mutations and settings | ONLINE_ONLY | True |
| AUTHZ-APPROVAL-ONLINE | Approval decisions and authority | ONLINE_ONLY | True |
| AUTHZ-EMERGENCY-ONLINE | Emergency access operations | ONLINE_ONLY | True |
| AUTHZ-SENSITIVE-EXPORT-ONLINE | Sensitive exports and story export | ONLINE_ONLY | True |

## Commands (131)

| Command | Eligibility | Auth class |
|---|---|---|
| AcceptQuotation | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| ActivateMoment | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| AdjustStock | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| AllocateAdvance | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| AllocateProductionCost | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| AmendCommitment | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| ApplySplitTender | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| ApproveOrReleaseProductionPlan | ONLINE_REQUIRED | AUTHZ-APPROVAL-ONLINE |
| ApproveRequest | ONLINE_REQUIRED | AUTHZ-APPROVAL-ONLINE |
| ApproveStockRequest | ONLINE_REQUIRED | AUTHZ-APPROVAL-ONLINE |
| ArchiveMoment | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| AssignMomentRole | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| AttachEvidence | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| BuildRepeatSaleDraft | LOCAL_DRAFT_ONLY | AUTHZ-OPS-24H |
| CancelCommitment | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CancelStoryGenerationJob | ONLINE_REQUIRED | AUTHZ-SENSITIVE-EXPORT-ONLINE |
| CaptureFxSnapshot | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CloseCampaign | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CloseMoment | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CollectMoney | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CompleteHandover | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| ConfigureApprovalPolicy | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| ConfigureCampaignObjectives | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| ConfigureMomentCapabilities | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| ConfigureTaxProfile | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| ConfirmPublishing | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| ConvertQuotation | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CorrectCampaignResult | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CorrectOrReversePostedRecord | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CorrectPhysicalMovement | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CorrectProductionOrCustodyRecord | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CreateBomRecipe | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateBuyer | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateCampaignActivity | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | AUTHZ-TXN-12H |
| CreateCategory | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateChannel | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateCompany | ONLINE_REQUIRED | AUTHZ-GOVERNANCE-ONLINE |
| CreateContentCalendarActivity | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateCreativeVersion | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateCustomer | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | AUTHZ-TXN-12H |
| CreateCustomerOrder | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | AUTHZ-TXN-12H |
| CreateJobWorkOrder | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateJobWorker | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateLocation | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateMachine | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateMaterial | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateMomentSetupDraft | LOCAL_DRAFT_ONLY | AUTHZ-OPS-24H |
| CreatePrincipal | OFFLINE_QUEUEABLE | AUTHZ-TXN-12H |
| CreateProduct | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | AUTHZ-TXN-12H |
| CreateProductionPlan | OFFLINE_QUEUEABLE_WITH_DEPENDENCIES | AUTHZ-TXN-12H |

*Showing 50 of 131 — see `registries/p17af/`.*

## Queries (99)

| Query | Auth class |
|---|---|
| Q-REQ-TD-PULSE-FINANCE | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-ATTN | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-PAY | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-TARGET | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-DIST | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-ACT | AUTHZ-OPS-24H |
| Q-REQ-TD-PULSE-GST | AUTHZ-OPS-24H |
| Q-REQ-TD-MOM-ORDERS | AUTHZ-OPS-24H |
| Q-REQ-TD-MOM-STOCK | AUTHZ-PRODUCT-STOCK-24H |
| Q-REQ-TD-LIFE | AUTHZ-OPS-24H |
| Q-REQ-TD-MEM | AUTHZ-OPS-24H |
| Q-REQ-TD-QA-HUB | AUTHZ-OPS-24H |
| Q-REQ-TD-CM-HUB | AUTHZ-OPS-24H |
| Q-REQ-MFG-PULSE-WIM | AUTHZ-OPS-24H |
| Q-REQ-MFG-MOM | AUTHZ-OPS-24H |
| Q-REQ-MFG-LIFE | AUTHZ-OPS-24H |
| Q-REQ-MFG-MEM | AUTHZ-OPS-24H |
| Q-REQ-RTL-PULSE | AUTHZ-OPS-24H |
| Q-REQ-RTL-MEM | AUTHZ-OPS-24H |
| Q-REQ-RTL-MOM | AUTHZ-OPS-24H |
| Q-REQ-RTL-LIFE | AUTHZ-OPS-24H |
| Q-REQ-MKT-PULSE | AUTHZ-OPS-24H |
| Q-REQ-MKT-MOM | AUTHZ-OPS-24H |
| Q-REQ-MKT-LIFE | AUTHZ-OPS-24H |
| Q-REQ-MKT-MEM | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-LOADING | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-EMPTY | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-ERROR | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-RESTRICTED | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-OFFLINE | AUTHZ-OPS-24H |
| Q-REQ-SHARED-STATE-APPROVAL-PENDING | AUTHZ-APPROVAL-ONLINE |
| Q-REQ-TD-MOM-AN-M01 | AUTHZ-OPS-24H |
| Q-REQ-TD-MOM-AN-M04 | AUTHZ-OPS-24H |
| Q-REQ-TD-MOM-AN-M02 | AUTHZ-OPS-24H |
| Q-REQ-TD-MOM-AN-M03 | AUTHZ-OPS-24H |

*Showing 35 of 99 — see `registries/p17af/`.*

Full metric/widget/drilldown map: `metric-widget-drilldown-authorization-class-map.json` (464 entries).
