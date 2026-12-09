# P1.3 Logical Entity Model

Maps all 76 P1.1 domain entities to persistence owners in `biz`.

| Entity | Module | Tables |
|---|---|---|
| Company | company_access | biz.company |
| CompanyMembership | company_access | biz.company_membership |
| BusinessMoment | moment_lifecycle | biz.business_moment |
| MomentConfiguration | guided_setup | biz.business_moment, biz.moment_capability |
| ProductSku | catalogue_categories | biz.product |
| Material | catalogue_categories | biz.product |
| Category | catalogue_categories | biz.category |
| BomRecipe | catalogue_categories | biz.bom_recipe |
| UnitConversion | units_conversions | biz.unit_of_measure, biz.unit_conversion |
| Party | parties_relationships | biz.party |
| PrincipalRelationship | parties_relationships | biz.party_relationship |
| JobWorker | parties_relationships | biz.party |
| Location | locations | biz.location |
| Channel | catalogue_categories | biz.channel |
| TaxConfiguration | taxation | biz.tax_registration, biz.tax_classification |
| SaleInvoice | finance | biz.commercial_document |
| PurchaseInvoice | finance | biz.commercial_document |
| Expense | finance | biz.commercial_document |
| CollectionAllocation | finance | biz.obligation, biz.settlement_allocation |
| PaymentAllocation | finance | biz.obligation, biz.settlement_allocation |
| OpeningReceivable | finance | biz.obligation |
| OpeningPayable | finance | biz.obligation |
| CustomerOrder | orders_fulfilment | biz.commercial_order |
| SupplierOrder | orders_fulfilment | biz.commercial_order |
| Quotation | orders_fulfilment | biz.quotation |
| OrderLine | orders_fulfilment | biz.order_line |
| DispatchMovement | inventory | biz.inventory_movement |
| ReceiptMovement | inventory | biz.inventory_movement |
| StockAdjustment | inventory | biz.inventory_movement |
| StockLedgerEntry | inventory | biz.inventory_movement, biz.inventory_balance, biz.cost_layer |
| OpeningStock | inventory | biz.inventory_movement |
| ReturnCredit | finance | biz.commercial_document |
| ConnectedTransfer | connected_moments_transfers | biz.transfer |
| CatalogueShare | connected_moments_transfers | biz.catalogue_share_grant |
| PlanTargetVersion | plans_targets | biz.plan_target |
| ApprovalRequest | approvals | biz.approval_request |
| ActivityUpdate | activity_evidence | biz.activity_update |
| MediaAttachment | media_attachments | biz.evidence_attachment |
| DraftSnapshot | drafts | biz.draft |
| WidgetProjection | analytics | biz.projection_watermark |
| MomentStorySnapshot | memory_stories | biz.story_generation_job, biz.story_snapshot |
| ProductionPlan | manufacturing_production | biz.production_plan |
| ProductionRun | manufacturing_production | biz.production_run |
| QcLotDisposition | manufacturing_production | biz.production_output |
| PackConversion | manufacturing_production | biz.production_output |
| ReworkRun | manufacturing_production | biz.production_output |
| JobWorkOrder | manufacturing_production | biz.job_work_order |
| JobWorkCustodyMovement | manufacturing_production | biz.inventory_movement |
| JobWorkServiceInvoice | manufacturing_production | biz.commercial_document |
| CustodyStock | inventory | biz.inventory_movement, biz.inventory_balance |
| ProductionCostAllocation | manufacturing_production | biz.cost_layer, biz.production_cost_allocation |
| Machine | catalogue_categories | biz.product |
| CampaignMembership | company_access | biz.campaign |
| CampaignClient | parties_relationships | biz.party |
| CampaignActivity | marketing_campaigns | biz.campaign_activity |
| Milestone | marketing_campaigns | biz.campaign_activity |
| Deliverable | marketing_campaigns | biz.campaign_activity |
| CreativeVersion | marketing_campaigns | biz.creative_asset, biz.creative_version |
| ContentPlan | marketing_campaigns | biz.campaign, biz.campaign_activity, biz.creative_asset, biz.creative_version, biz.media_booking, biz.client_funding_receipt, biz.campaign_result_observation, biz.metric_definition, biz.commercial_document, biz.settlement, biz.obligation |
| PublishEvent | marketing_campaigns | biz.campaign, biz.campaign_activity, biz.creative_asset, biz.creative_version, biz.media_booking, biz.client_funding_receipt, biz.campaign_result_observation, biz.metric_definition, biz.commercial_document, biz.settlement, biz.obligation |
| MediaBooking | marketing_campaigns | biz.media_booking |
| ClientInvoice | finance | biz.commercial_document |
| ClientFundingReceipt | finance | biz.client_funding_receipt |
| ResultObservation | marketing_campaigns | biz.campaign_result_observation |
| MetricDefinition | plans_targets | biz.campaign_result_observation, biz.metric_definition |
| TaxClassificationState | taxation | biz.tax_classification, biz.tax_snapshot |
| StockOwnershipTag | inventory | biz.inventory_balance |
| RetailSourceRecovery | inventory | biz.legacy_source_map |
| PendingHandoverIssue | inventory | biz.stock_reservation, biz.pending_handover |
| StockReservation | inventory | biz.stock_reservation |
| ManualOverheadAllocation | manufacturing_production | biz.production_cost_allocation |
| JobWorkLineOwnership | manufacturing_production | biz.job_work_order |
| FxRateSnapshot | finance | biz.fx_snapshot |
| ApprovalThresholdRule | approvals | biz.approval_threshold_rule |
| FulfilmentQuantitySet | orders_fulfilment | biz.order_line |
| TaxJurisdictionConfig | taxation | biz.tax_jurisdiction |

**Orphan entities:** none.

See also `diagrams/P1_3_LOGICAL_ERD.md`.
