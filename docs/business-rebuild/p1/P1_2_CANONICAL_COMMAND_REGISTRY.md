# P1.2 Canonical Command Registry

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/command-registry.json`  
**Total:** 131

## activity_evidence (3)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `PostUpdate` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ReportIssue` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ResolveIssue` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## approvals (5)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ApproveRequest` | approval | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12, D-09 | none_until_bound_command_posts/none_until_bound_command_posts/none |
| `ConfigureApprovalPolicy` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `RejectRequest` | approval | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `SubmitApprovalRequest` | approval | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `WithdrawApprovalRequest` | approval | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |

## catalogue_categories (9)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CreateBomRecipe` | canonical | MANUFACTURING | — | none/none/none |
| `CreateCategory` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |
| `CreateChannel` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateMachine` | canonical | MANUFACTURING | — | none/none/none |
| `CreateMaterial` | canonical | MANUFACTURING | — | none/none/none |
| `CreateProduct` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateSubcategory` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |
| `ReviseBomRecipe` | canonical | MANUFACTURING | — | none/none/none |
| `UpdateProduct` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |

## company_access (6)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AssignMomentRole` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `CreateCompany` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `InviteCompanyMember` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RedeemCompanyInvite` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RevokeAccess` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `UpdateCompanySettings` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-10, D-25 | none/none/none |

## connected_moments_transfers (6)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ApproveStockRequest` | approval | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08, D-09 | none/none/none |
| `DispatchTransfer` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08, D-09 | none/transfer_dispatch/none |
| `InitiateTransfer` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08, D-09 | none/none/gate_if_jurisdiction |
| `ReceiveTransfer` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08, D-09 | none/transfer_receipt/none |
| `RequestStockTransfer` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08 | none/none/none |
| `ShareCatalogueItem` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-08 | none/none/none |

## drafts (3)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `DiscardDraft` | draft | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ResumeDraft` | draft | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `SaveDraft` | draft | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## finance (20)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AllocateAdvance` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | — | advance_allocation/none/none |
| `ApplySplitTender` | canonical | RETAIL_STORE | — | tender_allocation/none/none |
| `BuildRepeatSaleDraft` | draft | RETAIL_STORE | — | none/none/none |
| `CaptureFxSnapshot` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-10 | fx_snapshot/none/none |
| `CollectMoney` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN | D-10 | cash_allocation/none/none |
| `CorrectOrReversePostedRecord` | correction | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | reversal_replacement/as_applicable/preserve_original_snapshots |
| `FastSellCheckout` | orchestration | RETAIL_STORE | D-04, D-01, D-09 | invoice_ar_and_tender/issue_or_reserve/snapshot_or_incomplete |
| `PaySomeone` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-10 | cash_allocation/none/none |
| `RecordCampaignSpend` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | expense_ap_or_cash/none/none |
| `RecordClientCollection` | canonical | CLIENT_CAMPAIGN | — | cash_allocation/none/none |
| `RecordClientFunding` | canonical | CLIENT_CAMPAIGN | — | funding_liability/none/none |
| `RecordClientInvoice` | canonical | CLIENT_CAMPAIGN | — | client_ar/none/snapshot_or_incomplete |
| `RecordCredit` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-01, D-25 | credit/none_unless_return/original_snapshot |
| `RecordCustomerAdvance` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | — | advance_liability/none/none |
| `RecordExpense` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-10 | expense_ap_or_cash/none/none_standalone_calculator |
| `RecordOpeningPayable` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | opening_ap/none/none |
| `RecordOpeningReceivable` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | opening_ar/none/none |
| `RecordPurchase` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-01, D-10, D-25 | invoice_ap/none_unless_receipt/snapshot_or_incomplete |
| `RecordRefund` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-10 | cash_refund/none/none |
| `RecordSale` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-01, D-10, D-25 | invoice_ar/none_unless_handover/snapshot_or_incomplete |

## guided_setup (5)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ActivateMoment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ConfigureMomentCapabilities` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateMomentSetupDraft` | draft | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `UpdateAuthorizedMomentSettings` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12, D-25 | none/none/none |
| `UpdateMomentSetup` | draft | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-25 | none/none/none |

## inventory (11)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AdjustStock` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-09 | none/adjustment/none |
| `CompleteHandover` | canonical | RETAIL_STORE | D-04, D-09 | none/issue_from_reservation/none |
| `CorrectPhysicalMovement` | correction | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-09 | none/correction/none |
| `DispatchGoods` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-09, D-15 | none/dispatch/none |
| `ReceiveGoods` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-09, D-15 | none/receipt/none |
| `RecordOpeningStock` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-02, D-09 | none/opening_adjustment/none |
| `RecoverLegacyRetailFulfilment` | canonical | RETAIL_STORE | D-03, D-09 | none/recovery_issue/none |
| `ReleaseReservation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-04, D-09 | none/none/none |
| `ReserveStock` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-09, D-04 | none/none/none |
| `ReturnGoods` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-09 | none_or_linked_credit/return/none |
| `SetStockOwnershipTag` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-02, D-06 | none/tag_only/none |

## locations (1)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CreateLocation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |

## manufacturing_production (17)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AllocateProductionCost` | canonical | MANUFACTURING | D-05 | cost_allocation_not_expense/none/none |
| `ApproveOrReleaseProductionPlan` | approval | MANUFACTURING | D-24, D-12 | none/none/none |
| `CorrectProductionOrCustodyRecord` | correction | MANUFACTURING | D-06 | none/as_applicable/none |
| `CreateJobWorkOrder` | canonical | MANUFACTURING | D-06 | commitment_only/none/estimate_only |
| `CreateProductionPlan` | canonical | MANUFACTURING | D-24 | none/none/none |
| `PackProducts` | canonical | MANUFACTURING | D-09 | none/pack_conversion/none |
| `RecordCompletedBillableWork` | canonical | MANUFACTURING | D-06 | none/none/none |
| `RecordJobWorkCustodyMovement` | canonical | MANUFACTURING | D-06, D-09, D-02 | none/custody_only/none |
| `RecordJobWorkServiceInvoice` | canonical | MANUFACTURING | D-06 | service_invoice/none/snapshot |
| `RecordMaterialConsumption` | canonical | MANUFACTURING | D-09 | none/consumption/none |
| `RecordProductionOutputs` | canonical | MANUFACTURING | D-06 | none/none_until_qc_release/none |
| `RecordQcDisposition` | canonical | MANUFACTURING | — | none/none/none |
| `RecordRework` | canonical | MANUFACTURING | — | none/rework/none |
| `ReleaseAcceptedOutput` | canonical | MANUFACTURING | D-09 | none/release_accepted/none |
| `ReturnUnusedMaterials` | canonical | MANUFACTURING | D-09 | none/return_unused/none |
| `SaveProductionProgress` | draft | MANUFACTURING | — | none/none/none |
| `StartProduction` | canonical | MANUFACTURING | D-09, D-24 | none/none/none |

## marketing_campaigns (13)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CloseCampaign` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ConfigureCampaignObjectives` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ConfirmPublishing` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CorrectCampaignResult` | correction | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateCampaignActivity` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateContentCalendarActivity` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CreateCreativeVersion` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `DecideCreativeApproval` | approval | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `RecordCampaignIssue` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RecordCampaignResult` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RecordMediaBooking` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | commitment_only/none/none |
| `SubmitCreativeForApproval` | approval | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `UpdateCampaignProgress` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## media_attachments (2)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AttachEvidence` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `UploadCreativeAssetMetadata` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## memory_stories (5)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CancelStoryGenerationJob` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `GenerateStory` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RegenerateStoryVersion` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `RequestStoryExport` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `SaveStorySnapshot` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## moment_lifecycle (3)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ArchiveMoment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `CloseMoment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |
| `ReopenMoment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | — | none/none/none |

## orders_fulfilment (11)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `AcceptQuotation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-17 | none/none/none |
| `AmendCommitment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-15 | commitment_amend/none/estimate_only |
| `CancelCommitment` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-15 | commitment_cancel/none/none |
| `ConvertQuotation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-17 | commitment_only/none/none |
| `CreateCustomerOrder` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-15 | commitment_only/none/estimate_only |
| `CreateQuotation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-17 | none/none/estimate_only |
| `CreateSupplierOrder` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-15 | commitment_only/none/estimate_only |
| `IssueQuotation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-17 | none/none/estimate_only |
| `LinkInvoiceToSourceLines` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-15 | invoice_link_only/none/none |
| `RejectRetailOrderCreation` | ui_only | RETAIL_STORE | D-03 | none/none/none |
| `ReviseAndReissueQuotation` | canonical | TRADING_DISTRIBUTION, MANUFACTURING | D-17 | none/none/estimate_only |

## parties_relationships (5)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CreateBuyer` | canonical | TRADING_DISTRIBUTION | — | none/none/none |
| `CreateCustomer` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |
| `CreateJobWorker` | canonical | MANUFACTURING | — | none/none/none |
| `CreatePrincipal` | canonical | TRADING_DISTRIBUTION | — | none/none/none |
| `CreateSupplier` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |

## plans_targets (3)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ReviseBudget` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `ReviseCampaignPlan` | canonical | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |
| `ReviseTarget` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-12 | none/none/none |

## taxation (2)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `ConfigureTaxProfile` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | D-25 | none/none/config_only |
| `ResolveIncompleteTaxClassification` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | D-01, D-25 | tax_classification_only/none/complete_snapshot |

## units_conversions (1)

| Command ID | Kind | Moment types | Decisions | Posting (fin/inv/tax) |
|---|---|---|---|---|
| `CreateUnitConversion` | canonical | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | — | none/none/none |

Full field contracts, errors, and events: see companion P1.2 docs and JSON registries.
