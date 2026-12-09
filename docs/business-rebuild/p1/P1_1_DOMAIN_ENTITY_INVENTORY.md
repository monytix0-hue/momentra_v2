# P1.1 Domain Entity Inventory

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/domain-entities.json`  
**Entity count:** 76 (P1.1A)

Ownership: `company` | `moment` | `shared`. Lifecycle strings are design-time summaries from approved specs.

| Entity | Module | Ownership | Moment types | Lifecycle | Sources |
|---|---|---|---|---|---|
| `Company` | company_access | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | T&D L7 |
| `CompanyMembership` | company_access | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `BusinessMoment` | moment_lifecycle | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | DRAFT→ACTIVE→COMPLETED→REOPENED | — |
| `MomentConfiguration` | guided_setup | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `ProductSku` | catalogue_categories | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `Material` | catalogue_categories | company | MANUFACTURING |  | — |
| `Category` | catalogue_categories | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `BomRecipe` | catalogue_categories | company | MANUFACTURING | versioned | — |
| `UnitConversion` | units_conversions | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `Party` | parties_relationships | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `PrincipalRelationship` | parties_relationships | company | TRADING_DISTRIBUTION |  | — |
| `JobWorker` | parties_relationships | company | MANUFACTURING |  | — |
| `Location` | locations | company | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `Channel` | catalogue_categories | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `TaxConfiguration` | taxation | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | enable/disable | — |
| `SaleInvoice` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | posted; tax snapshot | — |
| `PurchaseInvoice` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `Expense` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `CollectionAllocation` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN |  | — |
| `PaymentAllocation` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `OpeningReceivable` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `OpeningPayable` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `CustomerOrder` | orders_fulfilment | moment | TRADING_DISTRIBUTION, MANUFACTURING | commitment | — |
| `SupplierOrder` | orders_fulfilment | moment | TRADING_DISTRIBUTION, MANUFACTURING | commitment | — |
| `Quotation` | orders_fulfilment | moment | MANUFACTURING, TRADING_DISTRIBUTION | accept→commitment | — |
| `OrderLine` | orders_fulfilment | moment | TRADING_DISTRIBUTION, MANUFACTURING | ordered/invoiced/fulfilled independent | — |
| `DispatchMovement` | inventory | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `ReceiptMovement` | inventory | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `StockAdjustment` | inventory | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `StockLedgerEntry` | inventory | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `OpeningStock` | inventory | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `ReturnCredit` | finance | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `ConnectedTransfer` | connected_moments_transfers | shared | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | Requested→…→Received/Cancelled | — |
| `CatalogueShare` | connected_moments_transfers | shared | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |  | — |
| `PlanTargetVersion` | plans_targets | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | effective-dated | — |
| `ApprovalRequest` | approvals | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `ActivityUpdate` | activity_evidence | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `MediaAttachment` | media_attachments | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `DraftSnapshot` | drafts | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `WidgetProjection` | analytics | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `MomentStorySnapshot` | memory_stories | moment | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE | immutable versioned | — |
| `ProductionPlan` | manufacturing_production | moment | MANUFACTURING | draft→planned→released→closed | — |
| `ProductionRun` | manufacturing_production | moment | MANUFACTURING | draft→in progress→pending QC→released | — |
| `QcLotDisposition` | manufacturing_production | moment | MANUFACTURING | pending→accepted/held/rejected/rework | — |
| `PackConversion` | manufacturing_production | moment | MANUFACTURING |  | — |
| `ReworkRun` | manufacturing_production | moment | MANUFACTURING |  | — |
| `JobWorkOrder` | manufacturing_production | moment | MANUFACTURING | Give/Take commitment | — |
| `JobWorkCustodyMovement` | manufacturing_production | moment | MANUFACTURING |  | — |
| `JobWorkServiceInvoice` | manufacturing_production | moment | MANUFACTURING |  | — |
| `CustodyStock` | inventory | moment | MANUFACTURING | customer-owned separate | — |
| `ProductionCostAllocation` | manufacturing_production | moment | MANUFACTURING |  | — |
| `Machine` | catalogue_categories | company | MANUFACTURING |  | — |
| `CampaignMembership` | company_access | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `CampaignClient` | parties_relationships | moment | CLIENT_CAMPAIGN |  | — |
| `CampaignActivity` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `Milestone` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `Deliverable` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `CreativeVersion` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | immutable versions | — |
| `ContentPlan` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `PublishEvent` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |
| `MediaBooking` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | commitment until incurred | — |
| `ClientInvoice` | finance | moment | CLIENT_CAMPAIGN |  | — |
| `ClientFundingReceipt` | finance | moment | CLIENT_CAMPAIGN | not fee revenue | — |
| `ResultObservation` | marketing_campaigns | moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | not accounting sale | — |
| `MetricDefinition` | plans_targets | company | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |  | — |

## Module grouping

Shared modules host the entities above. Industry-specific entities:

- **Trading extensions:** `PrincipalRelationship`, Connected transfer family, distribution-oriented projections.
- **Manufacturing:** `ProductionPlan`, `ProductionRun`, `QcLotDisposition`, `PackConversion`, `ReworkRun`, `JobWorkOrder`, custody stock, cost allocation, `BomRecipe`, `Material`, `Machine`.
- **Retail:** Same commercial/stock entities; **no** new `CustomerOrder`/`SupplierOrder` creation; Fast Sell is a sale command path, not a separate entity type.
- **Marketing:** Campaign activities, milestones, creatives, content/publish, bookings, client invoice/funding (Client only), result observations.

## Dependencies (high level)

- Invoices depend on parties + optional order lines; settlements allocate to invoices only.
- Stock movements depend on SKU + location + compatible UOM; never on amount-only invoices alone.
- Production runs depend on optional plan/BOM; accepted QC before sellable stock.
- Job custody depends on job work order ownership flags.
- Campaign results depend on metric definitions; never post own-mode attributed sales as ledger sales.


## P1.1A additions

New/updated entities are in `registries/domain-entities.json` with `approvedDecisionIds`. Notable additions: `TaxClassificationState`, `StockOwnershipTag`, `PendingHandoverIssue`, `StockReservation`, `ManualOverheadAllocation`, `JobWorkLineOwnership`, `FxRateSnapshot`, `ApprovalThresholdRule`, `FulfilmentQuantitySet`, quotation lifecycle states, `TaxJurisdictionConfig`.
