# P1.5 Projection and Invalidation Contract

Reconciles P1.4 projection invalidation (32 baseline rules) into intelligence projections.

## Projections (24)

| projectionId | scope | incremental | authoritativeForWrites |
|---|---|---|---|
| biz.activity_summary | company_moment | True | False |
| biz.approval_queue | company_moment | True | False |
| biz.ar_ap | company_moment | True | False |
| biz.budgets | company_moment | True | False |
| biz.campaign_progress | company_moment | True | False |
| biz.capabilities | company_moment | True | False |
| biz.cash | company_moment | True | False |
| biz.catalogue | company_moment | True | False |
| biz.company_workspace | company_moment | True | False |
| biz.drafts | company_moment | True | False |
| biz.inventory_availability | company_moment | True | False |
| biz.jobwork_progress | company_moment | True | False |
| biz.locations | company_moment | True | False |
| biz.order_progress | company_moment | True | False |
| biz.parties | company_moment | True | False |
| biz.pending_handover | company_moment | True | False |
| biz.plans | company_moment | True | False |
| biz.production_progress | company_moment | True | False |
| biz.qc_status | company_moment | True | False |
| biz.transfer_progress | company_moment | True | False |
| business.finance | company_moment | True | False |
| business.memory | company_moment | True | False |
| business.moments | company_moment | True | False |
| business.pulse | company_moment | True | False |

## Event → metric invalidation (81; first 80 listed)

| eventFamily | metrics | projections |
|---|---|---|
| biz.v1.finance.SaleRecorded |  |  |
| biz.v1.finance.PurchaseRecorded |  |  |
| biz.v1.finance.ExpenseRecorded |  |  |
| biz.v1.finance.CollectionPosted |  |  |
| biz.v1.finance.PaymentPosted |  |  |
| biz.v1.finance.AdvanceRecorded |  |  |
| biz.v1.finance.AdvanceAllocated |  |  |
| biz.v1.finance.OpeningReceivableRecorded |  |  |
| biz.v1.finance.OpeningPayableRecorded |  |  |
| biz.v1.finance.CreditRecorded |  |  |
| biz.v1.finance.RefundRecorded |  |  |
| biz.v1.finance.FinancialCorrectionPosted |  |  |
| biz.v1.finance.TaxClassificationResolved |  |  |
| biz.v1.finance.FxSnapshotCaptured |  |  |
| biz.v1.finance.ClientInvoiceRecorded |  |  |
| biz.v1.finance.ClientCollectionRecorded |  |  |
| biz.v1.orders.QuotationCreated |  |  |
| biz.v1.orders.QuotationIssued |  |  |
| biz.v1.orders.QuotationRevised |  |  |
| biz.v1.orders.QuotationAccepted |  |  |
| biz.v1.orders.QuotationConverted |  |  |
| biz.v1.orders.CustomerOrderCreated |  |  |
| biz.v1.orders.SupplierOrderCreated |  |  |
| biz.v1.orders.CommitmentAmended |  |  |
| biz.v1.orders.CommitmentCancelled |  |  |
| biz.v1.inventory.OpeningStockRecorded |  |  |
| biz.v1.inventory.GoodsReceived |  |  |
| biz.v1.inventory.GoodsDispatched |  |  |
| biz.v1.inventory.HandoverCompleted |  |  |
| biz.v1.inventory.StockReserved |  |  |
| biz.v1.inventory.ReservationReleased |  |  |
| biz.v1.inventory.StockAdjusted |  |  |
| biz.v1.inventory.GoodsReturned |  |  |
| biz.v1.inventory.PhysicalMovementCorrected |  |  |
| biz.v1.inventory.OwnershipTagSet |  |  |
| biz.v1.transfer.StockRequested |  |  |
| biz.v1.transfer.StockRequestApproved |  |  |
| biz.v1.transfer.TransferInitiated |  |  |
| biz.v1.transfer.TransferDispatched |  |  |
| biz.v1.transfer.TransferReceived |  |  |
| biz.v1.transfer.TransferCancelled |  |  |
| biz.v1.transfer.CatalogueShared |  |  |
| biz.v1.mfg.BomCreated |  |  |
| biz.v1.mfg.BomRevised |  |  |
| biz.v1.mfg.ProductionPlanCreated |  |  |
| biz.v1.mfg.ProductionPlanApproved |  |  |
| biz.v1.mfg.ProductionStarted |  |  |
| biz.v1.mfg.ProductionProgressSaved |  |  |
| biz.v1.mfg.MaterialConsumed |  |  |
| biz.v1.mfg.UnusedMaterialsReturned |  |  |
| biz.v1.mfg.ProductionOutputRecorded |  |  |
| biz.v1.mfg.QcDispositionRecorded |  |  |
| biz.v1.mfg.AcceptedOutputReleased |  |  |
| biz.v1.mfg.ProductsPacked |  |  |
| biz.v1.mfg.ReworkRecorded |  |  |
| biz.v1.mfg.ProductionCostAllocated |  |  |
| biz.v1.jobwork.JobWorkOrderCreated |  |  |
| biz.v1.jobwork.CustodyDispatched |  |  |
| biz.v1.jobwork.CustodyReceived |  |  |
| biz.v1.jobwork.BillableWorkRecorded |  |  |
| biz.v1.jobwork.ServiceInvoiceRecorded |  |  |
| biz.v1.marketing.CampaignConfigured |  |  |
| biz.v1.marketing.CampaignActivityCreated |  |  |
| biz.v1.marketing.CampaignProgressUpdated |  |  |
| biz.v1.marketing.CampaignIssueReported |  |  |
| biz.v1.marketing.CreativeAssetUploaded |  |  |
| biz.v1.marketing.CreativeVersionCreated |  |  |
| biz.v1.marketing.CreativeSubmitted |  |  |
| biz.v1.marketing.CreativeApproved |  |  |
| biz.v1.marketing.CreativeRevisionRequested |  |  |
| biz.v1.marketing.CalendarActivityCreated |  |  |
| biz.v1.marketing.PublishingConfirmed |  |  |
| biz.v1.marketing.CampaignSpendRecorded |  |  |
| biz.v1.marketing.CampaignResultRecorded |  |  |
| biz.v1.marketing.CampaignResultCorrected |  |  |
| biz.v1.marketing.CampaignTargetsRevised |  |  |
| biz.v1.marketing.CampaignClosed |  |  |
| biz.v1.planning.TargetCreated |  |  |
| biz.v1.planning.TargetRevised |  |  |
| biz.v1.planning.BudgetCreated |  |  |

## Rules

- Prefer shared projections over duplicated industry-specific ones.
- Distinguish current operational projections from historical snapshots.
- Projections are **not** authoritative for stock consumption, financial posting, or source eligibility.
- Targeted invalidation; when unsafe, mark dirty and rebuild from authoritative facts.
- Handle duplicates, out-of-order, reversals, corrections, backdates, plan revisions, access changes, cost/tax completion.
