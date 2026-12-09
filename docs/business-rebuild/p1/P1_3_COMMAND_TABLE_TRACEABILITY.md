# P1.3 Command → Table Traceability

Mapped write commands: 130. Unmapped: 0 (none).

| Command | Kind | Module | Tables (abbrev) |
|---|---|---|---|
| CreateCompany | canonical | company_access | company |
| UpdateCompanySettings | canonical | company_access | company |
| InviteCompanyMember | canonical | company_access | business_moment, company, company_invite, company_membership, moment_grant |
| RedeemCompanyInvite | canonical | company_access | business_moment, company, company_invite, company_membership, moment_grant |
| AssignMomentRole | canonical | company_access | business_moment, company, company_invite, company_membership, moment_grant |
| ConfigureApprovalPolicy | canonical | approvals | approval_threshold_rule |
| RevokeAccess | canonical | company_access | company_membership, moment_grant |
| CreateMomentSetupDraft | draft | guided_setup | business_moment, draft, moment_capability |
| UpdateMomentSetup | draft | guided_setup | business_moment, draft, moment_capability |
| ConfigureMomentCapabilities | canonical | guided_setup | business_moment, draft, moment_capability |
| ActivateMoment | canonical | guided_setup | business_moment, draft, moment_capability |
| UpdateAuthorizedMomentSettings | canonical | guided_setup | business_moment, draft, moment_capability |
| CloseMoment | canonical | moment_lifecycle | business_moment |
| ArchiveMoment | canonical | moment_lifecycle | business_moment |
| ReopenMoment | canonical | moment_lifecycle | business_moment |
| CreateProduct | canonical | catalogue_categories | product |
| UpdateProduct | canonical | catalogue_categories | product |
| CreateMaterial | canonical | catalogue_categories | product |
| CreateCategory | canonical | catalogue_categories | category |
| CreateSubcategory | canonical | catalogue_categories | category, channel, product |
| CreateUnitConversion | canonical | units_conversions | unit_conversion, unit_of_measure |
| CreateCustomer | canonical | parties_relationships | party, party_relationship |
| CreateBuyer | canonical | parties_relationships | party, party_relationship |
| CreateSupplier | canonical | parties_relationships | party, party_relationship |
| CreatePrincipal | canonical | parties_relationships | party, party_relationship |
| CreateJobWorker | canonical | parties_relationships | party, party_relationship |
| CreateLocation | canonical | locations | location |
| CreateChannel | canonical | catalogue_categories | channel |
| CreateMachine | canonical | catalogue_categories | category, channel, product |
| CreateBomRecipe | canonical | catalogue_categories | bom_recipe |
| ReviseBomRecipe | canonical | catalogue_categories | bom_recipe |
| RecordSale | canonical | finance | commercial_document, fx_snapshot, journal_entry, obligation, tax_snapshot |
| RecordPurchase | canonical | finance | commercial_document, fx_snapshot, journal_entry, obligation, tax_snapshot |
| RecordExpense | canonical | finance | commercial_document, journal_entry |
| CollectMoney | canonical | finance | fx_snapshot, journal_entry, obligation, settlement, settlement_allocation |
| PaySomeone | canonical | finance | fx_snapshot, journal_entry, obligation, settlement, settlement_allocation |
| RecordCustomerAdvance | canonical | finance | advance, settlement |
| AllocateAdvance | canonical | finance | advance, journal_entry, obligation, settlement_allocation |
| RecordOpeningReceivable | canonical | finance | obligation |
| RecordOpeningPayable | canonical | finance | obligation |
| RecordCredit | canonical | finance | commercial_document, obligation, tax_snapshot |
| RecordRefund | canonical | finance | commercial_document, journal_entry, obligation, settlement |
| CorrectOrReversePostedRecord | correction | finance | commercial_document |
| ConfigureTaxProfile | canonical | taxation | tax_classification, tax_jurisdiction, tax_registration |
| ResolveIncompleteTaxClassification | canonical | taxation | tax_classification, tax_snapshot |
| CaptureFxSnapshot | canonical | finance | fx_snapshot |
| RecordClientInvoice | canonical | finance | commercial_document, obligation |
| RecordClientCollection | canonical | finance | journal_entry, obligation, settlement, settlement_allocation |
| CreateQuotation | canonical | orders_fulfilment | quotation |
| IssueQuotation | canonical | orders_fulfilment | quotation |
| ReviseAndReissueQuotation | canonical | orders_fulfilment | commercial_order, legacy_source_map, order_line, quotation, quotation_line, q... |
| AcceptQuotation | canonical | orders_fulfilment | commercial_order, legacy_source_map, order_line, quotation, quotation_line, q... |
| ConvertQuotation | canonical | orders_fulfilment | quotation |
| CreateCustomerOrder | canonical | orders_fulfilment | commercial_order |
| CreateSupplierOrder | canonical | orders_fulfilment | commercial_order |
| AmendCommitment | canonical | orders_fulfilment | commercial_order |
| CancelCommitment | canonical | orders_fulfilment | commercial_order |
| LinkInvoiceToSourceLines | canonical | orders_fulfilment | journal_entry |
| RejectRetailOrderCreation | ui_only | orders_fulfilment | (platform only / none) |
| RecordOpeningStock | canonical | inventory | cost_layer, inventory_movement |
| ReceiveGoods | canonical | inventory | cost_layer, inventory_movement |
| DispatchGoods | canonical | inventory | inventory_movement |
| CompleteHandover | canonical | inventory | inventory_movement, pending_handover, stock_reservation |
| ReserveStock | canonical | inventory | stock_reservation |
| ReleaseReservation | canonical | inventory | stock_reservation |
| AdjustStock | canonical | inventory | inventory_movement |
| RequestStockTransfer | canonical | connected_moments_transfers | catalogue_share_grant, inventory_balance, inventory_movement, stock_request, ... |
| ApproveStockRequest | approval | connected_moments_transfers | stock_request |
| InitiateTransfer | canonical | connected_moments_transfers | transfer |
| DispatchTransfer | canonical | connected_moments_transfers | inventory_movement, transfer |
| ReceiveTransfer | canonical | connected_moments_transfers | inventory_movement, transfer |
| ReturnGoods | canonical | inventory | inventory_movement |
| CorrectPhysicalMovement | correction | inventory | inventory_movement |
| ShareCatalogueItem | canonical | connected_moments_transfers | catalogue_share_grant |
| SetStockOwnershipTag | canonical | inventory | inventory_movement |
| FastSellCheckout | orchestration | finance | commercial_document, inventory_movement, journal_entry, pending_handover, set... |
| ApplySplitTender | canonical | finance | journal_entry |
| BuildRepeatSaleDraft | draft | finance | advance, commercial_document, commercial_document_line, fx_snapshot, journal_... |
| RecoverLegacyRetailFulfilment | canonical | inventory | legacy_source_map, pending_handover |
| CreateProductionPlan | canonical | manufacturing_production | production_plan |
| ApproveOrReleaseProductionPlan | approval | manufacturing_production | bom_line, bom_recipe, inventory_balance, inventory_movement, job_work_line, j... |
| StartProduction | canonical | manufacturing_production | production_run |
| SaveProductionProgress | draft | manufacturing_production | production_run |
| RecordMaterialConsumption | canonical | manufacturing_production | inventory_movement, production_run |
| ReturnUnusedMaterials | canonical | manufacturing_production | inventory_movement |
| RecordProductionOutputs | canonical | manufacturing_production | cost_layer, inventory_movement, production_run |
| RecordQcDisposition | canonical | manufacturing_production | bom_line, bom_recipe, inventory_balance, inventory_movement, job_work_line, j... |
| ReleaseAcceptedOutput | canonical | manufacturing_production | cost_layer, inventory_movement, production_run |
| PackProducts | canonical | manufacturing_production | inventory_movement |
| RecordRework | canonical | manufacturing_production | inventory_movement |
| CreateJobWorkOrder | canonical | manufacturing_production | job_work_order |
| RecordJobWorkCustodyMovement | canonical | manufacturing_production | bom_line, bom_recipe, inventory_balance, inventory_movement, job_work_line, j... |
| RecordCompletedBillableWork | canonical | manufacturing_production | job_work_order |
| RecordJobWorkServiceInvoice | canonical | manufacturing_production | journal_entry |
| AllocateProductionCost | canonical | manufacturing_production | journal_entry |
| CorrectProductionOrCustodyRecord | correction | manufacturing_production | bom_line, bom_recipe, inventory_balance, inventory_movement, job_work_line, j... |
| ConfigureCampaignObjectives | canonical | marketing_campaigns | campaign |
| CreateCampaignActivity | canonical | marketing_campaigns | campaign_activity |
| UpdateCampaignProgress | canonical | marketing_campaigns | campaign_activity |
| RecordCampaignIssue | canonical | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| UploadCreativeAssetMetadata | canonical | media_attachments | creative_asset, evidence_attachment |
| CreateCreativeVersion | canonical | marketing_campaigns | creative_asset, creative_version |
| SubmitCreativeForApproval | approval | marketing_campaigns | creative_version |
| DecideCreativeApproval | approval | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| CreateContentCalendarActivity | canonical | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| ConfirmPublishing | canonical | marketing_campaigns | campaign_activity |
| RecordCampaignSpend | canonical | finance | journal_entry, media_booking |
| RecordMediaBooking | canonical | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| RecordClientFunding | canonical | finance | advance, commercial_document, commercial_document_line, fx_snapshot, journal_... |
| RecordCampaignResult | canonical | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| CorrectCampaignResult | correction | marketing_campaigns | campaign, campaign_activity, campaign_result_observation, client_funding_rece... |
| ReviseCampaignPlan | canonical | plans_targets | budget, plan_target |
| CloseCampaign | canonical | marketing_campaigns | campaign |
| ReviseTarget | canonical | plans_targets | plan_target |
| ReviseBudget | canonical | plans_targets | budget |
| SubmitApprovalRequest | approval | approvals | approval_request |
| ApproveRequest | approval | approvals | approval_request |
| RejectRequest | approval | approvals | approval_request |
| WithdrawApprovalRequest | approval | approvals | approval_request |
| PostUpdate | canonical | activity_evidence | activity_update |
| ReportIssue | canonical | activity_evidence | activity_update |
| ResolveIssue | canonical | activity_evidence | activity_update |
| AttachEvidence | canonical | media_attachments | evidence_attachment |
| SaveDraft | draft | drafts | draft |
| ResumeDraft | draft | drafts | draft |
| DiscardDraft | draft | drafts | draft |
| GenerateStory | canonical | memory_stories | story_generation_job |
| SaveStorySnapshot | canonical | memory_stories | story_snapshot |
| RegenerateStoryVersion | canonical | memory_stories | story_snapshot |
| RequestStoryExport | canonical | memory_stories | story_generation_job |
| CancelStoryGenerationJob | canonical | memory_stories | story_generation_job, story_snapshot |
