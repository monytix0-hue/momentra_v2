# P1.2 State Transition Contracts

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machines:** 24  
**Transitions:** 72  
**Principle:** commercial, physical, and settlement states stay independent.

## SetupDraft (`MomentSetup`)

States: `DRAFT`, `READY_FOR_REVIEW`, `ACTIVATING`, `ACTIVATED`, `DISCARDED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `UpdateMomentSetup` | `DRAFT` | owner |
| `DRAFT` | `ActivateMoment` | `ACTIVATED` | validated, idempotent |

## MomentLifecycle (`BusinessMoment`)

States: `DRAFT`, `ACTIVE`, `CLOSED`, `ARCHIVED`, `REOPENED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `ActivateMoment` | `ACTIVE` |  |
| `ACTIVE` | `CloseMoment` | `CLOSED` |  |
| `CLOSED` | `ReopenMoment` | `REOPENED` |  |
| `ACTIVE` | `ArchiveMoment` | `ARCHIVED` |  |
| `CLOSED` | `ArchiveMoment` | `ARCHIVED` |  |

## Quotation (`Quotation`)

States: `DRAFT`, `ISSUED`, `ACCEPTED`, `PARTIALLY_CONVERTED`, `FULLY_CONVERTED`, `EXPIRED`, `CANCELLED`, `SUPERSEDED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `IssueQuotation` | `ISSUED` |  |
| `ISSUED` | `AcceptQuotation` | `ACCEPTED` |  |
| `ACCEPTED` | `ConvertQuotation` | `PARTIALLY_CONVERTED` | remaining>0 |
| `PARTIALLY_CONVERTED` | `ConvertQuotation` | `FULLY_CONVERTED` | remaining==0 |
| `ISSUED` | `ReviseAndReissueQuotation` | `SUPERSEDED` |  |
| `EXPIRED` | `ReviseAndReissueQuotation` | `ISSUED` |  |

## CustomerOrder (`CustomerOrder`)

States: `OPEN`, `PARTIALLY_INVOICED`, `PARTIALLY_FULFILLED`, `CLOSED`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `OPEN` | `RecordSale` | `PARTIALLY_INVOICED` | invoice independent of dispatch |
| `OPEN` | `DispatchGoods` | `PARTIALLY_FULFILLED` |  |
| `OPEN` | `CancelCommitment` | `CANCELLED` |  |

## SupplierOrder (`SupplierOrder`)

States: `OPEN`, `PARTIALLY_INVOICED`, `PARTIALLY_RECEIVED`, `CLOSED`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `OPEN` | `RecordPurchase` | `PARTIALLY_INVOICED` |  |
| `OPEN` | `ReceiveGoods` | `PARTIALLY_RECEIVED` |  |
| `OPEN` | `CancelCommitment` | `CANCELLED` |  |

## Invoice (`SaleOrPurchaseInvoice`)

States: `POSTED`, `PARTIALLY_SETTLED`, `SETTLED`, `CREDITED`, `REVERSED`

| From | Command | To | Notes |
|---|---|---|---|
| `POSTED` | `CollectMoney` | `PARTIALLY_SETTLED` |  |
| `PARTIALLY_SETTLED` | `CollectMoney` | `SETTLED` |  |
| `POSTED` | `RecordCredit` | `CREDITED` |  |
| `POSTED` | `CorrectOrReversePostedRecord` | `REVERSED` |  |

## Settlement (`SettlementAllocation`)

States: `ALLOCATED`, `REVERSED`

| From | Command | To | Notes |
|---|---|---|---|
| `ALLOCATED` | `CorrectOrReversePostedRecord` | `REVERSED` |  |

## Reservation (`StockReservation`)

States: `ACTIVE`, `CONSUMED`, `RELEASED`

| From | Command | To | Notes |
|---|---|---|---|
| `ACTIVE` | `CompleteHandover` | `CONSUMED` |  |
| `ACTIVE` | `DispatchGoods` | `CONSUMED` |  |
| `ACTIVE` | `ReleaseReservation` | `RELEASED` |  |
| `ACTIVE` | `DispatchTransfer` | `CONSUMED` |  |

## PendingHandover (`PendingHandoverIssue`)

States: `OPEN`, `PARTIAL`, `COMPLETE`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `OPEN` | `CompleteHandover` | `PARTIAL` | partial qty |
| `PARTIAL` | `CompleteHandover` | `COMPLETE` |  |
| `OPEN` | `CompleteHandover` | `COMPLETE` |  |
| `OPEN` | `ReleaseReservation` | `CANCELLED` |  |

## ReceiptDispatch (`GoodsMovement`)

States: `POSTED`, `CORRECTED`

| From | Command | To | Notes |
|---|---|---|---|
| `POSTED` | `CorrectPhysicalMovement` | `CORRECTED` |  |

## ConnectedTransfer (`ConnectedTransfer`)

States: `REQUESTED`, `APPROVED`, `DISPATCHED`, `PART_RECEIVED`, `RECEIVED`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `REQUESTED` | `ApproveStockRequest` | `APPROVED` |  |
| `APPROVED` | `DispatchTransfer` | `DISPATCHED` |  |
| `DISPATCHED` | `ReceiveTransfer` | `PART_RECEIVED` |  |
| `PART_RECEIVED` | `ReceiveTransfer` | `RECEIVED` |  |
| `REQUESTED` | `ReleaseReservation` | `CANCELLED` |  |
| `APPROVED` | `ReleaseReservation` | `CANCELLED` | pre-dispatch |

## ReturnCredit (`ReturnCredit`)

States: `POSTED`, `REFUNDED`, `REVERSED`

| From | Command | To | Notes |
|---|---|---|---|
| `POSTED` | `RecordRefund` | `REFUNDED` |  |
| `POSTED` | `CorrectOrReversePostedRecord` | `REVERSED` |  |

## ProductionPlan (`ProductionPlan`)

States: `DRAFT`, `PLANNED`, `RELEASED`, `CLOSED`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `CreateProductionPlan` | `PLANNED` |  |
| `PLANNED` | `ApproveOrReleaseProductionPlan` | `RELEASED` |  |

## ProductionRun (`ProductionRun`)

States: `DRAFT`, `IN_PROGRESS`, `PENDING_QC`, `RELEASED`, `CLOSED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `StartProduction` | `IN_PROGRESS` |  |
| `IN_PROGRESS` | `RecordProductionOutputs` | `PENDING_QC` |  |
| `PENDING_QC` | `ReleaseAcceptedOutput` | `RELEASED` |  |

## QcDisposition (`QcLot`)

States: `PENDING`, `ACCEPTED`, `HELD`, `REJECTED`, `REWORK`

| From | Command | To | Notes |
|---|---|---|---|
| `PENDING` | `RecordQcDisposition` | `ACCEPTED` |  |
| `PENDING` | `RecordQcDisposition` | `HELD` |  |
| `PENDING` | `RecordQcDisposition` | `REJECTED` |  |
| `REJECTED` | `RecordRework` | `REWORK` |  |

## JobWork (`JobWorkOrder`)

States: `DRAFT`, `COMMITTED`, `IN_CUSTODY`, `PARTIALLY_BILLABLE`, `BILLED`, `CLOSED`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `CreateJobWorkOrder` | `COMMITTED` |  |
| `COMMITTED` | `RecordJobWorkCustodyMovement` | `IN_CUSTODY` |  |
| `IN_CUSTODY` | `RecordCompletedBillableWork` | `PARTIALLY_BILLABLE` |  |
| `PARTIALLY_BILLABLE` | `RecordJobWorkServiceInvoice` | `BILLED` |  |

## CreativeVersion (`CreativeVersion`)

States: `DRAFT`, `IN_REVIEW`, `APPROVED`, `CHANGES_REQUESTED`, `REJECTED`

| From | Command | To | Notes |
|---|---|---|---|
| `DRAFT` | `SubmitCreativeForApproval` | `IN_REVIEW` |  |
| `IN_REVIEW` | `DecideCreativeApproval` | `APPROVED` |  |
| `IN_REVIEW` | `DecideCreativeApproval` | `CHANGES_REQUESTED` |  |

## CampaignActivity (`CampaignActivity`)

States: `PLANNED`, `IN_PROGRESS`, `BLOCKED`, `DONE`, `CANCELLED`

| From | Command | To | Notes |
|---|---|---|---|
| `PLANNED` | `UpdateCampaignProgress` | `IN_PROGRESS` |  |
| `IN_PROGRESS` | `UpdateCampaignProgress` | `DONE` |  |

## CampaignResult (`ResultObservation`)

States: `RECORDED`, `SUPERSEDED`

| From | Command | To | Notes |
|---|---|---|---|
| `RECORDED` | `CorrectCampaignResult` | `SUPERSEDED` |  |

## ApprovalRequest (`ApprovalRequest`)

States: `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`

| From | Command | To | Notes |
|---|---|---|---|
| `PENDING` | `ApproveRequest` | `APPROVED` |  |
| `PENDING` | `RejectRequest` | `REJECTED` |  |
| `PENDING` | `WithdrawApprovalRequest` | `WITHDRAWN` |  |

## Draft (`DraftSnapshot`)

States: `ACTIVE`, `RESUMED`, `DISCARDED`, `CONSUMED`

| From | Command | To | Notes |
|---|---|---|---|
| `ACTIVE` | `ResumeDraft` | `RESUMED` |  |
| `ACTIVE` | `DiscardDraft` | `DISCARDED` |  |
| `RESUMED` | `FastSellCheckout` | `CONSUMED` |  |

## StoryGeneration (`StoryJob`)

States: `QUEUED`, `RUNNING`, `READY`, `FAILED`, `CANCELLED`, `SAVED`

| From | Command | To | Notes |
|---|---|---|---|
| `QUEUED` | `GenerateStory` | `RUNNING` |  |
| `RUNNING` | `SaveStorySnapshot` | `SAVED` |  |
| `RUNNING` | `CancelStoryGenerationJob` | `CANCELLED` |  |

## Expense (`Expense`)

States: `POSTED`, `PARTIALLY_PAID`, `PAID`, `REVERSED`

| From | Command | To | Notes |
|---|---|---|---|
| `POSTED` | `PaySomeone` | `PARTIALLY_PAID` |  |
| `PARTIALLY_PAID` | `PaySomeone` | `PAID` |  |

## ApprovalPolicy (`ApprovalThresholdRule`)

States: `ACTIVE`, `SUPERSEDED`

| From | Command | To | Notes |
|---|---|---|---|
| `ACTIVE` | `ConfigureApprovalPolicy` | `SUPERSEDED` |  |

