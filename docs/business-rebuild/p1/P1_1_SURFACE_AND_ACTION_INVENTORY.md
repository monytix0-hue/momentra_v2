# P1.1 Surface and Action Inventory

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/surface-registry.json`  
**P1.1A:** +15 surfaces for approved policies; see `P1_1A_REQUIREMENT_CHANGE_LOG.md`.  
**Inventoried surfaces/actions:** 198  
**Widget-like (Pulse/Moments/Life/Memory):** 83  
**Quick Add hub/sheets:** 75  
**Explicit FORBIDDEN rows:** 3

HTML route / Figma frame IDs are **provenance only**. Canonical command/query identifiers are in `proposedCommandOrQuery`.

Prototype frame registries are larger than this design index (Trading ~118 frames, Marketing 152 frames). Every **functional** action and widget family from the approved specs and final JS is represented below; decorative-only duplicate frames are collapsed to the stable requirement that owns the behavior.

## By surface kind


### AppState (6)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-SHARED-STATE-LOADING` | App state loading | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |
| `REQ-SHARED-STATE-EMPTY` | App state empty | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |
| `REQ-SHARED-STATE-ERROR` | App state error | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |
| `REQ-SHARED-STATE-RESTRICTED` | App state restricted | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |
| `REQ-SHARED-STATE-OFFLINE` | App state offline | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |
| `REQ-SHARED-STATE-APPROVAL-PENDING` | App state approval-pending | ALL | `RenderAppState` | — | All prototypes / T&D cm-states |

### ApprovalSheet (1)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-SHARED-APPROVAL-SHEET` | Review and approval sheets | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `OpenSHEET` | — | All specs / prototypes |

### ConnectedMoments (7)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-CM-HUB` | Connected Moments hub | TRADING_DISTRIBUTION | `OpenConnectedHub` | CM_TRANSFER | T&D §5 |
| `REQ-TD-CM-SHARE` | CM Share catalogue | TRADING_DISTRIBUTION | `ShareCatalogueProduct` | CM_SHARE | T&D §5 |
| `REQ-TD-CM-REQ` | CM Request stock | TRADING_DISTRIBUTION | `RequestStockTransfer` | CM_TRANSFER | T&D §5 |
| `REQ-TD-CM-XFER` | CM Transfer | TRADING_DISTRIBUTION | `ApproveTransferRequest` | CM_TRANSFER | T&D §5 |
| `REQ-TD-CM-WH` | CM Warehouse transfer | TRADING_DISTRIBUTION | `WarehouseTransfer` | CM_TRANSFER | T&D §5 |
| `REQ-TD-CM-HIST` | CM History | TRADING_DISTRIBUTION | `QueryTransferHistory` | CM_TRANSFER | T&D §5 |
| `REQ-TD-CM-STOCK` | CM Stock by location | TRADING_DISTRIBUTION | `QueryCmStock` | CM_TRANSFER | T&D §5 |

### Drafts (1)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-SHARED-DRAFTS` | Draft recovery | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `OpenDRAFTS` | — | All specs / prototypes |

### Export (1)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-SHARED-EXPORT` | Export / CSV | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `OpenEXPORT` | — | All specs / prototypes |

### Life (14)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-LIFE` | Life Business ecosystem | TRADING_DISTRIBUTION | `QueryLifeEcosystem` | WIDGET_LIFE | T&D §6 |
| `REQ-MFG-LIFE` | Life entity profiles | MANUFACTURING | `QueryLifeManufacturing` | WIDGET_LIFE | Mfg §7 |
| `REQ-RTL-LIFE` | Life retail | RETAIL_STORE | `QueryRetailLife` | WIDGET_LIFE | Retail §3 |
| `REQ-MKT-LIFE` | Life AN-L01–L04 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryCampaignLife` | WIDGET_LIFE | Mkt §4D |
| `REQ-TD-LIFE-1` | Life · Current business | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-TD-LIFE-2` | Life · Buyers & channels | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-TD-LIFE-3` | Life · Money moving | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-TD-LIFE-4` | Life · People & activity | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-TD-LIFE-5` | Life · Territory performance | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-TD-LIFE-6` | Life · Product & brand performance | TRADING_DISTRIBUTION | `QueryLifeDetail` | WIDGET_LIFE | T&D §6 |
| `REQ-MKT-AN-L01` | AN-L01 Life widget 1 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryL01` | WIDGET_LIFE | Mkt §4D |
| `REQ-MKT-AN-L02` | AN-L02 Life widget 2 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryL02` | WIDGET_LIFE | Mkt §4D |
| `REQ-MKT-AN-L03` | AN-L03 Life widget 3 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryL03` | WIDGET_LIFE | Mkt §4D |
| `REQ-MKT-AN-L04` | AN-L04 Life widget 4 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryL04` | WIDGET_LIFE | Mkt §4D |

### Memory (20)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-MEM` | Memory Business journey | TRADING_DISTRIBUTION | `QueryMemoryJourney` | WIDGET_MEMORY | T&D §6 |
| `REQ-MFG-MEM` | Memory production story | MANUFACTURING | `QueryMemoryManufacturing` | WIDGET_MEMORY | Mfg §7 |
| `REQ-RTL-MEM` | Memory retail | RETAIL_STORE | `QueryRetailMemory` | WIDGET_MEMORY | Retail §7 |
| `REQ-MKT-MEM` | Memory AN-ME* | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryCampaignMemory` | WIDGET_MEMORY | Mkt §4D |
| `REQ-TD-MEM-1` | Memory · Monthly Sales | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-2` | Memory · Monthly Purchases | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-3` | Memory · Money Collections | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-4` | Memory · Money Payments | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-5` | Memory · Fulfilment Dispatch | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-6` | Memory · Fulfilment Receipt | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-7` | Memory · People Customers | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-8` | Memory · People Suppliers | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-9` | Memory · Distribution Reorders | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-10` | Memory · Distribution Delivery | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-11` | Memory · Journal Money | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-TD-MEM-12` | Memory · Journal Operations | TRADING_DISTRIBUTION | `QueryMemoryDetail` | WIDGET_MEMORY | T&D §6 |
| `REQ-MKT-AN-ME01` | AN-ME01 Memory 1 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryME01` | WIDGET_MEMORY | Mkt §4D |
| `REQ-MKT-AN-ME02` | AN-ME02 Memory 2 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryME02` | WIDGET_MEMORY | Mkt §4D |
| `REQ-MKT-AN-ME03` | AN-ME03 Memory 3 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryME03` | WIDGET_MEMORY | Mkt §4D |
| `REQ-MKT-AN-ME04` | AN-ME04 Patterns & Decisions | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryME04` | WIDGET_MEMORY | Mkt §4D |

### Moments (20)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-MOM-ORDERS` | Moments Orders & commitments | TRADING_DISTRIBUTION | `QueryOrdersCommitments` | WIDGET_MOMENTS | T&D §6 |
| `REQ-TD-MOM-STOCK` | Moments Stock & products | TRADING_DISTRIBUTION | `QueryStockProducts` | WIDGET_MOMENTS | T&D §6 |
| `REQ-MFG-MOM` | Moments production widgets | MANUFACTURING | `QueryMomentsProduction` | WIDGET_MOMENTS | Mfg §7 |
| `REQ-RTL-MOM` | Moments retail | RETAIL_STORE | `QueryRetailMoments` | WIDGET_MOMENTS | Retail §3 |
| `REQ-MKT-MOM` | Moments AN-M01–M04 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryCampaignMoments` | WIDGET_MOMENTS | Mkt §4D |
| `REQ-TD-MOM-AN-M01` | AN-M01 Orders & Commitments | TRADING_DISTRIBUTION | `QueryM01` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-TD-MOM-AN-M04` | AN-M04 Open Commitments | TRADING_DISTRIBUTION | `QueryM04` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-TD-MOM-AN-M02` | AN-M02 Stock & Products | TRADING_DISTRIBUTION | `QueryM02` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-TD-MOM-AN-M03` | AN-M03 People & Network | TRADING_DISTRIBUTION | `QueryM03` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-TD-MOM-DEALER` | Dealer network | TRADING_DISTRIBUTION | `QueryDEALER` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-TD-MOM-WH` | Warehouse & logistics | TRADING_DISTRIBUTION | `QueryWH` | WIDGET_MOMENTS | T&D §6 / html-inventory |
| `REQ-MFG-MOM-PLANS` | Moments Production plans | MANUFACTURING | `QueryProductionPlans` | WIDGET_MOMENTS | Mfg §6-7 |
| `REQ-MFG-MOM-CO` | Moments Customer orders | MANUFACTURING | `QueryCustomerOrders` | WIDGET_MOMENTS | Mfg §6-7 |
| `REQ-MFG-MOM-PO` | Moments Purchase orders | MANUFACTURING | `QueryPurchaseOrders` | WIDGET_MOMENTS | Mfg §6-7 |
| `REQ-MFG-MOM-PEOPLE` | Moments People & commitments | MANUFACTURING | `QueryPeopleCommitments` | WIDGET_MOMENTS | Mfg §6-7 |
| `REQ-MFG-MOM-MONEY` | Moments Money commitments | MANUFACTURING | `QueryMoneyCommitments` | WIDGET_MOMENTS | Mfg §6-7 |
| `REQ-MKT-AN-M01` | AN-M01 Campaign Moment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryM01` | WIDGET_MOMENTS | Mkt §4D |
| `REQ-MKT-AN-M02` | AN-M02 People | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryM02` | WIDGET_MOMENTS | Mkt §4D |
| `REQ-MKT-AN-M03` | AN-M03 Channels & Network | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryM03` | WIDGET_MOMENTS | Mkt §4D |
| `REQ-MKT-AN-M04` | AN-M04 Open Commitments | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryM04` | WIDGET_MOMENTS | Mkt §4D |

### NestedMasterSheet (7)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-MASTER-PRODUCT` | Master product | TRADING_DISTRIBUTION | `CreateProduct` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-BUYER` | Master buyer | TRADING_DISTRIBUTION | `CreateBuyer` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-CUSTOMER` | Master customer | TRADING_DISTRIBUTION | `CreateCustomer` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-SUPPLIER` | Master supplier | TRADING_DISTRIBUTION | `CreateSupplier` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-LOCATION` | Master location | TRADING_DISTRIBUTION | `CreateLocation` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-PRINCIPAL` | Master principal | TRADING_DISTRIBUTION | `CreatePrincipal` | MASTER_PRODUCT | T&D §2 |
| `REQ-TD-MASTER-CATEGORY` | Categories CRUD | TRADING_DISTRIBUTION | `CreateCategory` | MASTER_PRODUCT | T&D §2 |

### Pulse (27)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-PULSE-FINANCE` | Pulse Finance | TRADING_DISTRIBUTION | `QueryPulseFinance` | WIDGET_PULSE | T&D §6 |
| `REQ-TD-PULSE-ATTN` | Pulse Needs attention | TRADING_DISTRIBUTION | `QueryNeedsAttention` | WIDGET_PULSE | T&D §6 |
| `REQ-TD-PULSE-PAY` | Pulse Payment readiness | TRADING_DISTRIBUTION | `QueryPaymentReadiness` | WIDGET_PULSE | T&D §6 |
| `REQ-TD-PULSE-TARGET` | Pulse Target & budget | TRADING_DISTRIBUTION | `QueryTargets` | WIDGET_PULSE, QA_PLAN | T&D §6 |
| `REQ-TD-PULSE-DIST` | Pulse Distribution overview | TRADING_DISTRIBUTION | `QueryDistributionOverview` | WIDGET_DISTRIBUTION | T&D §6 |
| `REQ-TD-PULSE-ACT` | Pulse Recent activity | TRADING_DISTRIBUTION | `QueryRecentActivity` | WIDGET_PULSE | T&D §6 |
| `REQ-TD-PULSE-GST` | Pulse GST position | TRADING_DISTRIBUTION | `QueryGstPosition` | WIDGET_GST | T&D §6 |
| `REQ-MFG-PULSE-WIM` | Pulse Work in motion | MANUFACTURING | `QueryWorkInMotion` | WIDGET_PULSE, MFG_START_PRODUCTION | Mfg §6 |
| `REQ-RTL-PULSE` | Pulse retail | RETAIL_STORE | `QueryRetailPulse` | WIDGET_PULSE, QA_FAST_SELL | Retail §3,§7 |
| `REQ-MKT-PULSE` | Pulse campaign AN-P01–P05 | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryCampaignPulse` | WIDGET_PULSE | Mkt §4D,§12 |
| `REQ-MFG-PULSE-ATTN` | Needs attention | MANUFACTURING | `QueryMfgAttention` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-QUAL` | Quality | MANUFACTURING | `QueryQuality` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-ORD` | Orders | MANUFACTURING | `QueryOpenOrders` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-MAT` | Materials | MANUFACTURING | `QueryMaterials` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-SALES` | Sales | MANUFACTURING | `QuerySales` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-COST` | Cost & profit | MANUFACTURING | `QueryCostProfit` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-COLLECT` | To collect | MANUFACTURING | `QueryToCollect` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-PAY` | To pay | MANUFACTURING | `QueryToPay` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-STOCK` | Stock | MANUFACTURING | `QueryStock` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-RHYTHM` | Production rhythm | MANUFACTURING | `QueryProductionRhythm` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-ACT` | Recent activity | MANUFACTURING | `QueryRecentActivity` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MFG-PULSE-GST` | GST position P06 | MANUFACTURING | `QueryGstPosition` | WIDGET_PULSE | Mfg §6-7 |
| `REQ-MKT-AN-P01` | AN-P01 Target & Budget | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryP01` | WIDGET_PULSE | Mkt §4D |
| `REQ-MKT-AN-P02` | AN-P02 Needs Attention | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryP02` | WIDGET_PULSE | Mkt §4D |
| `REQ-MKT-AN-P03` | AN-P03 Payment Readiness | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryP03` | WIDGET_PULSE | Mkt §4D |
| `REQ-MKT-AN-P04` | AN-P04 Finance | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryP04` | WIDGET_PULSE | Mkt §4D |
| `REQ-MKT-AN-P05` | AN-P05 Activity | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `QueryP05` | WIDGET_PULSE | Mkt §4D |

### QuickAddSheet (67)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-QA-QSALE` | Quick Sale | TRADING_DISTRIBUTION | `QuickSale` | QA_QUICK_SALE | T&D §3 |
| `REQ-TD-QA-ISALE` | Itemized Sale | TRADING_DISTRIBUTION | `RecordItemizedSale` | QA_ITEMIZED_SALE | T&D §3 |
| `REQ-TD-QA-QPUR` | Quick Purchase | TRADING_DISTRIBUTION | `QuickPurchase` | QA_QUICK_PURCHASE | T&D §3 |
| `REQ-TD-QA-IPUR` | Itemized Purchase | TRADING_DISTRIBUTION | `RecordItemizedPurchase` | QA_ITEMIZED_PURCHASE | T&D §3 |
| `REQ-TD-QA-COLLECT` | Collect money | TRADING_DISTRIBUTION | `CollectMoney` | QA_COLLECT | T&D §3 |
| `REQ-TD-QA-PAY` | Pay someone | TRADING_DISTRIBUTION | `PaySomeone` | QA_PAY | T&D §3 |
| `REQ-TD-QA-EXP` | Record expense | TRADING_DISTRIBUTION | `RecordExpense` | QA_EXPENSE | T&D §3 |
| `REQ-TD-QA-CORD` | Customer order | TRADING_DISTRIBUTION | `CreateCustomerOrder` | QA_CUSTOMER_ORDER | T&D §3 |
| `REQ-TD-QA-SORD` | Supplier order | TRADING_DISTRIBUTION | `CreateSupplierOrder` | QA_SUPPLIER_ORDER | T&D §3 |
| `REQ-TD-QA-DISP` | Dispatch goods | TRADING_DISTRIBUTION | `DispatchGoods` | QA_DISPATCH | T&D §3 |
| `REQ-TD-QA-RECV` | Receive goods | TRADING_DISTRIBUTION | `ReceiveGoods` | QA_RECEIVE | T&D §3 |
| `REQ-TD-QA-STK` | Update stock | TRADING_DISTRIBUTION | `UpdateStock` | QA_STOCK_ADJUST | T&D §3 |
| `REQ-TD-QA-RET` | Return goods | TRADING_DISTRIBUTION | `ReturnGoods` | QA_RETURN | T&D §3 |
| `REQ-TD-QA-PLAN` | Revise plan | TRADING_DISTRIBUTION | `RevisePlan` | QA_PLAN | T&D §3 |
| `REQ-TD-QA-UPD` | Post update | TRADING_DISTRIBUTION | `PostUpdate` | QA_UPDATE | T&D §3 |
| `REQ-TD-QA-REV` | Review request | TRADING_DISTRIBUTION | `ReviewRequest` | QA_APPROVAL | T&D §3 |
| `REQ-MFG-QA-PLAN` | Production Plan | MANUFACTURING | `CreateProductionPlan` | MFG_PRODUCTION_PLAN | Mfg §4 |
| `REQ-MFG-QA-START` | Start Production | MANUFACTURING | `StartProduction` | MFG_START_PRODUCTION | Mfg §4 |
| `REQ-MFG-QA-PACK` | Pack Products | MANUFACTURING | `PackProducts` | MFG_PACK | Mfg §4 |
| `REQ-MFG-QA-REWORK` | Rework | MANUFACTURING | `ReworkLot` | MFG_REWORK | Mfg §4 |
| `REQ-MFG-QA-JOB` | Job Work Order | MANUFACTURING | `CreateJobWorkOrder` | MFG_JOB_WORK | Mfg §4 |
| `REQ-RTL-FAST` | Fast Sell | RETAIL_STORE | `RecordFastSell` | QA_FAST_SELL | Retail §4 |
| `REQ-RTL-QA01` | Record sale quick/itemized | RETAIL_STORE | `RecordSale` | QA_QUICK_SALE, QA_ITEMIZED_SALE | Retail §3.1 |
| `REQ-RTL-QA02` | Record purchase | RETAIL_STORE | `RecordPurchase` | QA_ITEMIZED_PURCHASE | Retail §3.1 |
| `REQ-RTL-QA06` | Unified stock | RETAIL_STORE | `RecordStockEvent` | QA_STOCK_ADJUST | Retail §6 |
| `REQ-MKT-QA01` | Add Activity | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `AddActivity` | MKT_ACTIVITY | Mkt §4B |
| `REQ-MKT-QA03` | Record Spend | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `RecordCampaignSpend` | MKT_SPEND | Mkt §4B |
| `REQ-MKT-QA05` | Record Invoice | CLIENT_CAMPAIGN | `RecordClientInvoice` | MKT_CLIENT_INVOICE | Mkt §4B |
| `REQ-MKT-QA05-OWN-FORBID` | Own: Invoice forbidden | OWN_BUSINESS_CAMPAIGN | `—FORBIDDEN—` | MKT_CLIENT_INVOICE | Mkt §0 |
| `REQ-MKT-QA06` | Record Collection | CLIENT_CAMPAIGN | `RecordClientCollection` | MKT_CLIENT_COLLECTION | Mkt §4B |
| `REQ-MKT-QA10` | Campaign Result | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `RecordCampaignResult` | MKT_RESULT | Mkt §4B |
| `REQ-MKT-EXT-CREATIVE` | Add creative version | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `CreateCreativeVersion` | MKT_CREATIVE | Mkt §11 |
| `REQ-MKT-EXT-BOOKING` | Book media | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `CreateMediaBooking` | MKT_BOOKING | Mkt §11 |
| `REQ-MFG-QA-QSALE` | Quick Sale | MANUFACTURING | `QuickSale` | QA_QUICK_SALE | Mfg §3 / C1 |
| `REQ-MFG-QA-ISALE` | Itemized Sale | MANUFACTURING | `RecordItemizedSale` | QA_ITEMIZED_SALE | Mfg §3 / C1 |
| `REQ-MFG-QA-QPUR` | Quick Purchase | MANUFACTURING | `QuickPurchase` | QA_QUICK_PURCHASE | Mfg §3 / C1 |
| `REQ-MFG-QA-IPUR` | Itemized Purchase | MANUFACTURING | `RecordItemizedPurchase` | QA_ITEMIZED_PURCHASE | Mfg §3 / C1 |
| `REQ-MFG-QA-SO` | Sales Order | MANUFACTURING | `CreateSalesOrder` | QA_CUSTOMER_ORDER | Mfg §3 / C1 |
| `REQ-MFG-QA-PO` | Purchase Order | MANUFACTURING | `CreatePurchaseOrder` | QA_SUPPLIER_ORDER | Mfg §3 / C1 |
| `REQ-MFG-QA-QUOTE` | Quotation | MANUFACTURING | `CreateQuotation` | QA_QUOTATION | Mfg §3 / C1 |
| `REQ-MFG-QA-COLLECT` | Collect / Advance | MANUFACTURING | `CollectMoney` | QA_COLLECT | Mfg §3 / C1 |
| `REQ-MFG-QA-PAY` | Pay someone | MANUFACTURING | `PaySomeone` | QA_PAY | Mfg §3 / C1 |
| `REQ-MFG-QA-EXP` | Expense | MANUFACTURING | `RecordExpense` | QA_EXPENSE | Mfg §3 / C1 |
| `REQ-MFG-QA-DISP` | Dispatch | MANUFACTURING | `DispatchGoods` | QA_DISPATCH | Mfg §3 / C1 |
| `REQ-MFG-QA-RECV` | Receive | MANUFACTURING | `ReceiveGoods` | QA_RECEIVE | Mfg §3 / C1 |
| `REQ-MFG-QA-ADJ` | Stock adjustment | MANUFACTURING | `UpdateStock` | QA_STOCK_ADJUST | Mfg §3 / C1 |
| `REQ-MFG-QA-RET` | Return | MANUFACTURING | `ReturnGoods` | QA_RETURN | Mfg §3 / C1 |
| `REQ-MFG-QA-COST` | Allocate production cost | MANUFACTURING | `AllocateProductionCost` | MFG_COST_ALLOC | Mfg §3 / C1 |
| `REQ-RTL-QA03` | Collection | RETAIL_STORE | `CollectMoney` | QA_COLLECT | Retail §3.1 |
| `REQ-RTL-QA04` | Payment | RETAIL_STORE | `PaySomeone` | QA_PAY | Retail §3.1 |
| `REQ-RTL-QA05` | Expense | RETAIL_STORE | `RecordExpense` | QA_EXPENSE | Retail §3.1 |
| `REQ-RTL-RETURN` | Return & credit | RETAIL_STORE | `ReturnGoods` | QA_RETURN | Retail §3.1 |
| `REQ-RTL-QA09` | Revise plan | RETAIL_STORE | `RevisePlan` | QA_PLAN | Retail §3.1 |
| `REQ-RTL-QA10` | Issue/update | RETAIL_STORE | `PostUpdate` | QA_UPDATE | Retail §3.1 |
| `REQ-RTL-CM` | Connected Moments retail | RETAIL_STORE | `OpenConnectedHub` | CM_TRANSFER | Retail §3.1 |
| `REQ-MKT-QA02` | Update Progress | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `UpdateProgress` | MKT_PROGRESS | Mkt §4B/§11 |
| `REQ-MKT-QA04` | Record Payment | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `RecordCampaignPayment` | MKT_PAYMENT | Mkt §4B/§11 |
| `REQ-MKT-QA07` | Budget/Target revision | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `ReviseCampaignPlan` | QA_PLAN | Mkt §4B/§11 |
| `REQ-MKT-QA08` | Approval/Decision | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `RecordApproval` | QA_APPROVAL | Mkt §4B/§11 |
| `REQ-MKT-QA09` | Team Update/Issue | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `PostCampaignUpdate` | QA_UPDATE | Mkt §4B/§11 |
| `REQ-MKT-EXT-DELIV` | Add deliverable | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `CreateDeliverable` | MKT_MILESTONE | Mkt §4B/§11 |
| `REQ-MKT-EXT-MS` | Add milestone | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `CreateMilestone` | MKT_MILESTONE | Mkt §4B/§11 |
| `REQ-MKT-EXT-CONTENT` | Plan content | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `CreateContentPlan` | MKT_CONTENT | Mkt §4B/§11 |
| `REQ-MKT-EXT-PUB` | Confirm publishing | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `ConfirmPublish` | MKT_CONTENT | Mkt §4B/§11 |
| `REQ-MKT-EXT-FUND` | Client funding | CLIENT_CAMPAIGN | `RecordClientFunding` | MKT_CLIENT_FUNDING | Mkt §4B/§11 |
| `REQ-MKT-EXT-FUND-OWN-FORBID` | Own: funding forbidden | OWN_BUSINESS_CAMPAIGN | `—FORBIDDEN—` | MKT_CLIENT_FUNDING | Mkt §4B/§11 |
| `REQ-MKT-EXT-REFLECT` | Add reflection | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `AddReflection` | QA_UPDATE | Mkt §4B/§11 |

### QuickAddsHub (1)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-QA-HUB` | Quick Adds hub | TRADING_DISTRIBUTION | `OpenQuickAddHub` | — | T&D §3 |

### Settings (2)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-RTL-FORBIDDEN-ORDERS` | Retired order routes | RETAIL_STORE | `—FORBIDDEN—` | QA_CUSTOMER_ORDER | Retail §1,§3 |
| `REQ-SHARED-SETTINGS` | Settings | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `OpenSETTINGS` | — | All specs / prototypes |

### Setup (8)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-TD-SETUP-01` | Setup Your business | TRADING_DISTRIBUTION | `SaveSetupBusiness` | SETUP_GUIDED | T&D §2 |
| `REQ-TD-SETUP-02` | Setup Your people | TRADING_DISTRIBUTION | `SaveSetupPeople` | SETUP_GUIDED | T&D §2 |
| `REQ-TD-SETUP-03` | Setup Your plan | TRADING_DISTRIBUTION | `SaveSetupPlan` | SETUP_GUIDED | T&D §2 |
| `REQ-TD-SETUP-04` | Setup Activation review | TRADING_DISTRIBUTION | `ReviewActivation` | SETUP_GUIDED | T&D §2 |
| `REQ-TD-SETUP-05` | Setup Activated | TRADING_DISTRIBUTION | `ActivateMoment` | SETUP_GUIDED | T&D §2 |
| `REQ-MFG-SETUP` | Manufacturing 5-step setup | MANUFACTURING | `ActivateManufacturingMoment` | SETUP_GUIDED | Mfg App B |
| `REQ-RTL-SETUP` | Retail 4-step setup | RETAIL_STORE | `ActivateRetailMoment` | SETUP_GUIDED | Retail §2 |
| `REQ-MKT-SETUP` | Campaign 5-step setup | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `ActivateCampaignMoment` | SETUP_GUIDED, SETUP_CAMPAIGN_MODE | Mkt §4A |

### SourceDrilldown (1)

| Requirement ID | Title | Moment types | Command/Query | Capabilities | Source |
|---|---|---|---|---|---|
| `REQ-SHARED-SOURCE-DRILL` | Source drilldowns | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN | `OpenDRILL` | — | All specs / prototypes |


## Surface coverage checklist

| Surface class | Trading | Manufacturing | Retail | Client Campaign | Own Campaign |
|---|---|---|---|---|---|
| Guided setup | 5 steps | 5 steps | 4 steps | 5 steps | 5 steps |
| Pulse | Yes | Yes | Yes | Yes (AN-P*) | Yes |
| Moments | Yes | Yes | Yes (no order cards) | Yes (AN-M*) | Yes |
| Quick Adds hub + sheets | Yes | Yes (+ production) | Yes (orders blocked) | Yes (10 core) | Yes (8 core) |
| Nested master sheets | Yes | Yes | Yes | Yes | Yes (no Client+) |
| Life | Yes | Yes | Yes | Yes | Yes |
| Memory / Stories | Yes | Yes | Yes | Yes | Yes |
| Review/approval | Yes | Yes | Yes | Yes | Yes |
| Source drilldowns | Yes | Yes | Yes | Yes | Yes |
| Settings / drafts / states | Yes | Yes | Yes | Yes | Yes |
| Loading/empty/error/restricted | Shared app states inventoried | | | | |

## Notes

- Retail hub may still show a blocked “New order” tile in HTML; production must remove dead CTAs (RTL23-27).
- Own Campaign finance gates are both UI and API reject.
- Missing shared empty-state HTML asset: states taken from in-prototype demos only (`NOT_SUPPLIED` in baseline manifest).
