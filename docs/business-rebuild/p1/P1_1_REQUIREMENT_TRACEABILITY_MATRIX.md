# P1.1 Requirement Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/requirement-registry.json`  
**Requirement rows:** 230 (P1.1A)

Every requirement traces to an approved baseline specification section and/or HTML final-JS behavior. Figma node IDs are provenance only.

## Source-document seeds

| Requirement ID | Title | Source | Kind | Moment types |
|---|---|---|---|---|

| `REQ-SRC-TD-POSTING` | Canonical posting separation | Trading V5.1 §1.1 | invariant | TRADING_DISTRIBUTION |
| `REQ-SRC-TD-QA` | Quick Add contracts | Trading V5.1 §3 | command | TRADING_DISTRIBUTION |
| `REQ-SRC-TD-CM` | Connected Moments transfers | Trading V5.1 §5 | workflow | TRADING_DISTRIBUTION |
| `REQ-SRC-TD-WIDGETS` | Pulse/Moments/Life/Memory | Trading V5.1 §6 | surface | TRADING_DISTRIBUTION |
| `REQ-SRC-TD-ACCEPT` | Acceptance TD5-01–36 | Trading V5.1 §acceptance | acceptance | TRADING_DISTRIBUTION |
| `REQ-SRC-MFG-UNIFY` | Unified manufacturing moment | Manufacturing V8.1 §1 | architecture | MANUFACTURING |
| `REQ-SRC-MFG-PROD` | Production/job work sheets | Manufacturing V8.1 §4 | command | MANUFACTURING |
| `REQ-SRC-MFG-POST` | Posting permissions | Manufacturing V8.1 §8 | invariant | MANUFACTURING |
| `REQ-SRC-MFG-ACCEPT` | Acceptance MFG81-01–30 | Manufacturing V8.1 App G | acceptance | MANUFACTURING |
| `REQ-SRC-RTL-INVAR` | Binding retail invariants | Retail V6.0 §1.1 | invariant | RETAIL_STORE |
| `REQ-SRC-RTL-FAST` | Fast Sell | Retail V6.0 §4 | command | RETAIL_STORE |
| `REQ-SRC-RTL-NOORD` | No new orders/PO | Retail V6.0 §1/§3 | forbidden | RETAIL_STORE |
| `REQ-SRC-RTL-ACCEPT` | Acceptance RTL23-01–38 | Retail V6.0 §10 | acceptance | RETAIL_STORE |
| `REQ-SRC-MKT-TYPES` | Client vs Own campaign | Marketing V6.0 §0 | architecture | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| `REQ-SRC-MKT-QA` | Marketing QA-01–10 | Marketing V6.0 §4B | command | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| `REQ-SRC-MKT-WIDGETS` | 17 AN-* widgets | Marketing V6.0 §4D | surface | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| `REQ-SRC-MKT-PERMS` | Roles & privilege matrix | Marketing V6.0 §6 | permission | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| `REQ-SRC-MKT-ACCEPT` | Acceptance AT-01–40 / ATT-01–12 | Marketing V6.0 §9/§5 | acceptance | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |


## Surface-derived requirements (183)

Full list lives in `registries/requirement-registry.json` and is mirrored in `P1_1_SURFACE_AND_ACTION_INVENTORY.md`.

| Requirement ID | Title | Source | Command/Query | Capabilities | Acceptance |
|---|---|---|---|---|---|

| `REQ-TD-PULSE-FINANCE` | Pulse Finance | T&D §6 | `QueryPulseFinance` | WIDGET_PULSE | TD5-34 |
| `REQ-TD-PULSE-ATTN` | Pulse Needs attention | T&D §6 | `QueryNeedsAttention` | WIDGET_PULSE | — |
| `REQ-TD-PULSE-PAY` | Pulse Payment readiness | T&D §6 | `QueryPaymentReadiness` | WIDGET_PULSE | — |
| `REQ-TD-PULSE-TARGET` | Pulse Target & budget | T&D §6 | `QueryTargets` | WIDGET_PULSE, QA_PLAN | — |
| `REQ-TD-PULSE-DIST` | Pulse Distribution overview | T&D §6 | `QueryDistributionOverview` | WIDGET_DISTRIBUTION | TD5-01 |
| `REQ-TD-PULSE-ACT` | Pulse Recent activity | T&D §6 | `QueryRecentActivity` | WIDGET_PULSE | — |
| `REQ-TD-PULSE-GST` | Pulse GST position | T&D §6 | `QueryGstPosition` | WIDGET_GST | TD5-02 |
| `REQ-TD-MOM-ORDERS` | Moments Orders & commitments | T&D §6 | `QueryOrdersCommitments` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-STOCK` | Moments Stock & products | T&D §6 | `QueryStockProducts` | WIDGET_MOMENTS | — |
| `REQ-TD-LIFE` | Life Business ecosystem | T&D §6 | `QueryLifeEcosystem` | WIDGET_LIFE | — |
| `REQ-TD-MEM` | Memory Business journey | T&D §6 | `QueryMemoryJourney` | WIDGET_MEMORY | — |
| `REQ-TD-QA-HUB` | Quick Adds hub | T&D §3 | `OpenQuickAddHub` | — | — |
| `REQ-TD-QA-QSALE` | Quick Sale | T&D §3 | `QuickSale` | QA_QUICK_SALE | TD5-05 |
| `REQ-TD-QA-ISALE` | Itemized Sale | T&D §3 | `RecordItemizedSale` | QA_ITEMIZED_SALE | TD5-07 |
| `REQ-TD-QA-QPUR` | Quick Purchase | T&D §3 | `QuickPurchase` | QA_QUICK_PURCHASE | TD5-06 |
| `REQ-TD-QA-IPUR` | Itemized Purchase | T&D §3 | `RecordItemizedPurchase` | QA_ITEMIZED_PURCHASE | — |
| `REQ-TD-QA-COLLECT` | Collect money | T&D §3 | `CollectMoney` | QA_COLLECT | TD5-18 |
| `REQ-TD-QA-PAY` | Pay someone | T&D §3 | `PaySomeone` | QA_PAY | TD5-20 |
| `REQ-TD-QA-EXP` | Record expense | T&D §3 | `RecordExpense` | QA_EXPENSE | TD5-21 |
| `REQ-TD-QA-CORD` | Customer order | T&D §3 | `CreateCustomerOrder` | QA_CUSTOMER_ORDER | TD5-13 |
| `REQ-TD-QA-SORD` | Supplier order | T&D §3 | `CreateSupplierOrder` | QA_SUPPLIER_ORDER | TD5-13 |
| `REQ-TD-QA-DISP` | Dispatch goods | T&D §3 | `DispatchGoods` | QA_DISPATCH | TD5-15 |
| `REQ-TD-QA-RECV` | Receive goods | T&D §3 | `ReceiveGoods` | QA_RECEIVE | TD5-17 |
| `REQ-TD-QA-STK` | Update stock | T&D §3 | `UpdateStock` | QA_STOCK_ADJUST | TD5-25 |
| `REQ-TD-QA-RET` | Return goods | T&D §3 | `ReturnGoods` | QA_RETURN | TD5-23 |
| `REQ-TD-QA-PLAN` | Revise plan | T&D §3 | `RevisePlan` | QA_PLAN | TD5-31 |
| `REQ-TD-QA-UPD` | Post update | T&D §3 | `PostUpdate` | QA_UPDATE | — |
| `REQ-TD-QA-REV` | Review request | T&D §3 | `ReviewRequest` | QA_APPROVAL | TD5-32 |
| `REQ-TD-SETUP-01` | Setup Your business | T&D §2 | `SaveSetupBusiness` | SETUP_GUIDED | TD5-01 |
| `REQ-TD-SETUP-02` | Setup Your people | T&D §2 | `SaveSetupPeople` | SETUP_GUIDED | — |
| `REQ-TD-SETUP-03` | Setup Your plan | T&D §2 | `SaveSetupPlan` | SETUP_GUIDED | TD5-03 |
| `REQ-TD-SETUP-04` | Setup Activation review | T&D §2 | `ReviewActivation` | SETUP_GUIDED | — |
| `REQ-TD-SETUP-05` | Setup Activated | T&D §2 | `ActivateMoment` | SETUP_GUIDED | — |
| `REQ-TD-CM-HUB` | Connected Moments hub | T&D §5 | `OpenConnectedHub` | CM_TRANSFER | TD5-26 |
| `REQ-MFG-PULSE-WIM` | Pulse Work in motion | Mfg §6 | `QueryWorkInMotion` | WIDGET_PULSE, MFG_START_PRODUCTION | — |
| `REQ-MFG-QA-PLAN` | Production Plan | Mfg §4 | `CreateProductionPlan` | MFG_PRODUCTION_PLAN | MFG81 |
| `REQ-MFG-QA-START` | Start Production | Mfg §4 | `StartProduction` | MFG_START_PRODUCTION | MFG81 |
| `REQ-MFG-QA-PACK` | Pack Products | Mfg §4 | `PackProducts` | MFG_PACK | — |
| `REQ-MFG-QA-REWORK` | Rework | Mfg §4 | `ReworkLot` | MFG_REWORK | — |
| `REQ-MFG-QA-JOB` | Job Work Order | Mfg §4 | `CreateJobWorkOrder` | MFG_JOB_WORK | — |
| `REQ-MFG-SETUP` | Manufacturing 5-step setup | Mfg App B | `ActivateManufacturingMoment` | SETUP_GUIDED | B6 |
| `REQ-MFG-MOM` | Moments production widgets | Mfg §7 | `QueryMomentsProduction` | WIDGET_MOMENTS | — |
| `REQ-MFG-LIFE` | Life entity profiles | Mfg §7 | `QueryLifeManufacturing` | WIDGET_LIFE | — |
| `REQ-MFG-MEM` | Memory production story | Mfg §7 | `QueryMemoryManufacturing` | WIDGET_MEMORY | — |
| `REQ-RTL-PULSE` | Pulse retail | Retail §3,§7 | `QueryRetailPulse` | WIDGET_PULSE, QA_FAST_SELL | — |
| `REQ-RTL-FAST` | Fast Sell | Retail §4 | `RecordFastSell` | QA_FAST_SELL | RTL23-05 |
| `REQ-RTL-QA01` | Record sale quick/itemized | Retail §3.1 | `RecordSale` | QA_QUICK_SALE, QA_ITEMIZED_SALE | RTL23-01 |
| `REQ-RTL-QA02` | Record purchase | Retail §3.1 | `RecordPurchase` | QA_ITEMIZED_PURCHASE | RTL23-10 |
| `REQ-RTL-QA06` | Unified stock | Retail §6 | `RecordStockEvent` | QA_STOCK_ADJUST | RTL23-21 |
| `REQ-RTL-FORBIDDEN-ORDERS` | Retired order routes | Retail §1,§3 | `—FORBIDDEN—` | QA_CUSTOMER_ORDER | RTL23-27 |
| `REQ-RTL-SETUP` | Retail 4-step setup | Retail §2 | `ActivateRetailMoment` | SETUP_GUIDED | RTL23-37 |
| `REQ-RTL-MEM` | Memory retail | Retail §7 | `QueryRetailMemory` | WIDGET_MEMORY | RTL23-32 |
| `REQ-RTL-MOM` | Moments retail | Retail §3 | `QueryRetailMoments` | WIDGET_MOMENTS | — |
| `REQ-RTL-LIFE` | Life retail | Retail §3 | `QueryRetailLife` | WIDGET_LIFE | — |
| `REQ-MKT-PULSE` | Pulse campaign AN-P01–P05 | Mkt §4D,§12 | `QueryCampaignPulse` | WIDGET_PULSE | — |
| `REQ-MKT-MOM` | Moments AN-M01–M04 | Mkt §4D | `QueryCampaignMoments` | WIDGET_MOMENTS | — |
| `REQ-MKT-LIFE` | Life AN-L01–L04 | Mkt §4D | `QueryCampaignLife` | WIDGET_LIFE | — |
| `REQ-MKT-MEM` | Memory AN-ME* | Mkt §4D | `QueryCampaignMemory` | WIDGET_MEMORY | — |
| `REQ-MKT-QA01` | Add Activity | Mkt §4B | `AddActivity` | MKT_ACTIVITY | AT-02 |
| `REQ-MKT-QA03` | Record Spend | Mkt §4B | `RecordCampaignSpend` | MKT_SPEND | AT-04 |
| `REQ-MKT-QA05` | Record Invoice | Mkt §4B | `RecordClientInvoice` | MKT_CLIENT_INVOICE | AT-06 |
| `REQ-MKT-QA05-OWN-FORBID` | Own: Invoice forbidden | Mkt §0 | `—FORBIDDEN—` | MKT_CLIENT_INVOICE | AT-11 |
| `REQ-MKT-QA06` | Record Collection | Mkt §4B | `RecordClientCollection` | MKT_CLIENT_COLLECTION | AT-07 |
| `REQ-MKT-QA10` | Campaign Result | Mkt §4B | `RecordCampaignResult` | MKT_RESULT | AT-08/10 |
| `REQ-MKT-SETUP` | Campaign 5-step setup | Mkt §4A | `ActivateCampaignMoment` | SETUP_GUIDED, SETUP_CAMPAIGN_MODE | AT-01 |
| `REQ-MKT-EXT-CREATIVE` | Add creative version | Mkt §11 | `CreateCreativeVersion` | MKT_CREATIVE | — |
| `REQ-MKT-EXT-BOOKING` | Book media | Mkt §11 | `CreateMediaBooking` | MKT_BOOKING | — |
| `REQ-SHARED-STATE-LOADING` | App state loading | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-SHARED-STATE-EMPTY` | App state empty | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-SHARED-STATE-ERROR` | App state error | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-SHARED-STATE-RESTRICTED` | App state restricted | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-SHARED-STATE-OFFLINE` | App state offline | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-SHARED-STATE-APPROVAL-PENDING` | App state approval-pending | All prototypes / T&D cm-states | `RenderAppState` | — | — |
| `REQ-TD-MOM-AN-M01` | AN-M01 Orders & Commitments | T&D §6 / html-inventory | `QueryM01` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-AN-M04` | AN-M04 Open Commitments | T&D §6 / html-inventory | `QueryM04` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-AN-M02` | AN-M02 Stock & Products | T&D §6 / html-inventory | `QueryM02` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-AN-M03` | AN-M03 People & Network | T&D §6 / html-inventory | `QueryM03` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-DEALER` | Dealer network | T&D §6 / html-inventory | `QueryDEALER` | WIDGET_MOMENTS | — |
| `REQ-TD-MOM-WH` | Warehouse & logistics | T&D §6 / html-inventory | `QueryWH` | WIDGET_MOMENTS | — |
| `REQ-TD-LIFE-1` | Life · Current business | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-LIFE-2` | Life · Buyers & channels | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-LIFE-3` | Life · Money moving | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-LIFE-4` | Life · People & activity | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-LIFE-5` | Life · Territory performance | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-LIFE-6` | Life · Product & brand performance | T&D §6 | `QueryLifeDetail` | WIDGET_LIFE | — |
| `REQ-TD-MEM-1` | Memory · Monthly Sales | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-2` | Memory · Monthly Purchases | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-3` | Memory · Money Collections | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-4` | Memory · Money Payments | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-5` | Memory · Fulfilment Dispatch | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-6` | Memory · Fulfilment Receipt | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-7` | Memory · People Customers | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-8` | Memory · People Suppliers | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-9` | Memory · Distribution Reorders | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-10` | Memory · Distribution Delivery | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-11` | Memory · Journal Money | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MEM-12` | Memory · Journal Operations | T&D §6 | `QueryMemoryDetail` | WIDGET_MEMORY | — |
| `REQ-TD-MASTER-PRODUCT` | Master product | T&D §2 | `CreateProduct` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-BUYER` | Master buyer | T&D §2 | `CreateBuyer` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-CUSTOMER` | Master customer | T&D §2 | `CreateCustomer` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-SUPPLIER` | Master supplier | T&D §2 | `CreateSupplier` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-LOCATION` | Master location | T&D §2 | `CreateLocation` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-PRINCIPAL` | Master principal | T&D §2 | `CreatePrincipal` | MASTER_PRODUCT | — |
| `REQ-TD-MASTER-CATEGORY` | Categories CRUD | T&D §2 | `CreateCategory` | MASTER_PRODUCT | — |
| `REQ-TD-CM-SHARE` | CM Share catalogue | T&D §5 | `ShareCatalogueProduct` | CM_SHARE | — |
| `REQ-TD-CM-REQ` | CM Request stock | T&D §5 | `RequestStockTransfer` | CM_TRANSFER | — |
| `REQ-TD-CM-XFER` | CM Transfer | T&D §5 | `ApproveTransferRequest` | CM_TRANSFER | — |
| `REQ-TD-CM-WH` | CM Warehouse transfer | T&D §5 | `WarehouseTransfer` | CM_TRANSFER | — |
| `REQ-TD-CM-HIST` | CM History | T&D §5 | `QueryTransferHistory` | CM_TRANSFER | — |
| `REQ-TD-CM-STOCK` | CM Stock by location | T&D §5 | `QueryCmStock` | CM_TRANSFER | — |
| `REQ-MFG-PULSE-ATTN` | Needs attention | Mfg §6-7 | `QueryMfgAttention` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-QUAL` | Quality | Mfg §6-7 | `QueryQuality` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-ORD` | Orders | Mfg §6-7 | `QueryOpenOrders` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-MAT` | Materials | Mfg §6-7 | `QueryMaterials` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-SALES` | Sales | Mfg §6-7 | `QuerySales` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-COST` | Cost & profit | Mfg §6-7 | `QueryCostProfit` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-COLLECT` | To collect | Mfg §6-7 | `QueryToCollect` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-PAY` | To pay | Mfg §6-7 | `QueryToPay` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-STOCK` | Stock | Mfg §6-7 | `QueryStock` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-RHYTHM` | Production rhythm | Mfg §6-7 | `QueryProductionRhythm` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-ACT` | Recent activity | Mfg §6-7 | `QueryRecentActivity` | WIDGET_PULSE | — |
| `REQ-MFG-PULSE-GST` | GST position P06 | Mfg §6-7 | `QueryGstPosition` | WIDGET_PULSE | — |
| `REQ-MFG-MOM-PLANS` | Moments Production plans | Mfg §6-7 | `QueryProductionPlans` | WIDGET_MOMENTS | — |
| `REQ-MFG-MOM-CO` | Moments Customer orders | Mfg §6-7 | `QueryCustomerOrders` | WIDGET_MOMENTS | — |
| `REQ-MFG-MOM-PO` | Moments Purchase orders | Mfg §6-7 | `QueryPurchaseOrders` | WIDGET_MOMENTS | — |
| `REQ-MFG-MOM-PEOPLE` | Moments People & commitments | Mfg §6-7 | `QueryPeopleCommitments` | WIDGET_MOMENTS | — |
| `REQ-MFG-MOM-MONEY` | Moments Money commitments | Mfg §6-7 | `QueryMoneyCommitments` | WIDGET_MOMENTS | — |
| `REQ-MFG-QA-QSALE` | Quick Sale | Mfg §3 / C1 | `QuickSale` | QA_QUICK_SALE | — |
| `REQ-MFG-QA-ISALE` | Itemized Sale | Mfg §3 / C1 | `RecordItemizedSale` | QA_ITEMIZED_SALE | — |
| `REQ-MFG-QA-QPUR` | Quick Purchase | Mfg §3 / C1 | `QuickPurchase` | QA_QUICK_PURCHASE | — |
| `REQ-MFG-QA-IPUR` | Itemized Purchase | Mfg §3 / C1 | `RecordItemizedPurchase` | QA_ITEMIZED_PURCHASE | — |
| `REQ-MFG-QA-SO` | Sales Order | Mfg §3 / C1 | `CreateSalesOrder` | QA_CUSTOMER_ORDER | — |
| `REQ-MFG-QA-PO` | Purchase Order | Mfg §3 / C1 | `CreatePurchaseOrder` | QA_SUPPLIER_ORDER | — |
| `REQ-MFG-QA-QUOTE` | Quotation | Mfg §3 / C1 | `CreateQuotation` | QA_QUOTATION | — |
| `REQ-MFG-QA-COLLECT` | Collect / Advance | Mfg §3 / C1 | `CollectMoney` | QA_COLLECT | — |
| `REQ-MFG-QA-PAY` | Pay someone | Mfg §3 / C1 | `PaySomeone` | QA_PAY | — |
| `REQ-MFG-QA-EXP` | Expense | Mfg §3 / C1 | `RecordExpense` | QA_EXPENSE | — |
| `REQ-MFG-QA-DISP` | Dispatch | Mfg §3 / C1 | `DispatchGoods` | QA_DISPATCH | — |
| `REQ-MFG-QA-RECV` | Receive | Mfg §3 / C1 | `ReceiveGoods` | QA_RECEIVE | — |
| `REQ-MFG-QA-ADJ` | Stock adjustment | Mfg §3 / C1 | `UpdateStock` | QA_STOCK_ADJUST | — |
| `REQ-MFG-QA-RET` | Return | Mfg §3 / C1 | `ReturnGoods` | QA_RETURN | — |
| `REQ-MFG-QA-COST` | Allocate production cost | Mfg §3 / C1 | `AllocateProductionCost` | MFG_COST_ALLOC | — |
| `REQ-RTL-QA03` | Collection | Retail §3.1 | `CollectMoney` | QA_COLLECT | — |
| `REQ-RTL-QA04` | Payment | Retail §3.1 | `PaySomeone` | QA_PAY | — |
| `REQ-RTL-QA05` | Expense | Retail §3.1 | `RecordExpense` | QA_EXPENSE | — |
| `REQ-RTL-RETURN` | Return & credit | Retail §3.1 | `ReturnGoods` | QA_RETURN | — |
| `REQ-RTL-QA09` | Revise plan | Retail §3.1 | `RevisePlan` | QA_PLAN | — |
| `REQ-RTL-QA10` | Issue/update | Retail §3.1 | `PostUpdate` | QA_UPDATE | — |
| `REQ-RTL-CM` | Connected Moments retail | Retail §3.1 | `OpenConnectedHub` | CM_TRANSFER | — |
| `REQ-MKT-AN-P01` | AN-P01 Target & Budget | Mkt §4D | `QueryP01` | WIDGET_PULSE | — |
| `REQ-MKT-AN-P02` | AN-P02 Needs Attention | Mkt §4D | `QueryP02` | WIDGET_PULSE | — |
| `REQ-MKT-AN-P03` | AN-P03 Payment Readiness | Mkt §4D | `QueryP03` | WIDGET_PULSE | — |
| `REQ-MKT-AN-P04` | AN-P04 Finance | Mkt §4D | `QueryP04` | WIDGET_PULSE | — |
| `REQ-MKT-AN-P05` | AN-P05 Activity | Mkt §4D | `QueryP05` | WIDGET_PULSE | — |
| `REQ-MKT-AN-M01` | AN-M01 Campaign Moment | Mkt §4D | `QueryM01` | WIDGET_MOMENTS | — |
| `REQ-MKT-AN-M02` | AN-M02 People | Mkt §4D | `QueryM02` | WIDGET_MOMENTS | — |
| `REQ-MKT-AN-M03` | AN-M03 Channels & Network | Mkt §4D | `QueryM03` | WIDGET_MOMENTS | — |
| `REQ-MKT-AN-M04` | AN-M04 Open Commitments | Mkt §4D | `QueryM04` | WIDGET_MOMENTS | — |
| `REQ-MKT-AN-L01` | AN-L01 Life widget 1 | Mkt §4D | `QueryL01` | WIDGET_LIFE | — |
| `REQ-MKT-AN-L02` | AN-L02 Life widget 2 | Mkt §4D | `QueryL02` | WIDGET_LIFE | — |
| `REQ-MKT-AN-L03` | AN-L03 Life widget 3 | Mkt §4D | `QueryL03` | WIDGET_LIFE | — |
| `REQ-MKT-AN-L04` | AN-L04 Life widget 4 | Mkt §4D | `QueryL04` | WIDGET_LIFE | — |
| `REQ-MKT-AN-ME01` | AN-ME01 Memory 1 | Mkt §4D | `QueryME01` | WIDGET_MEMORY | — |
| `REQ-MKT-AN-ME02` | AN-ME02 Memory 2 | Mkt §4D | `QueryME02` | WIDGET_MEMORY | — |
| `REQ-MKT-AN-ME03` | AN-ME03 Memory 3 | Mkt §4D | `QueryME03` | WIDGET_MEMORY | — |
| `REQ-MKT-AN-ME04` | AN-ME04 Patterns & Decisions | Mkt §4D | `QueryME04` | WIDGET_MEMORY | — |
| `REQ-MKT-QA02` | Update Progress | Mkt §4B/§11 | `UpdateProgress` | MKT_PROGRESS | — |
| `REQ-MKT-QA04` | Record Payment | Mkt §4B/§11 | `RecordCampaignPayment` | MKT_PAYMENT | — |
| `REQ-MKT-QA07` | Budget/Target revision | Mkt §4B/§11 | `ReviseCampaignPlan` | QA_PLAN | — |
| `REQ-MKT-QA08` | Approval/Decision | Mkt §4B/§11 | `RecordApproval` | QA_APPROVAL | — |
| `REQ-MKT-QA09` | Team Update/Issue | Mkt §4B/§11 | `PostCampaignUpdate` | QA_UPDATE | — |
| `REQ-MKT-EXT-DELIV` | Add deliverable | Mkt §4B/§11 | `CreateDeliverable` | MKT_MILESTONE | — |
| `REQ-MKT-EXT-MS` | Add milestone | Mkt §4B/§11 | `CreateMilestone` | MKT_MILESTONE | — |
| `REQ-MKT-EXT-CONTENT` | Plan content | Mkt §4B/§11 | `CreateContentPlan` | MKT_CONTENT | — |
| `REQ-MKT-EXT-PUB` | Confirm publishing | Mkt §4B/§11 | `ConfirmPublish` | MKT_CONTENT | — |
| `REQ-MKT-EXT-FUND` | Client funding | Mkt §4B/§11 | `RecordClientFunding` | MKT_CLIENT_FUNDING | — |
| `REQ-MKT-EXT-FUND-OWN-FORBID` | Own: funding forbidden | Mkt §4B/§11 | `—FORBIDDEN—` | MKT_CLIENT_FUNDING | — |
| `REQ-MKT-EXT-REFLECT` | Add reflection | Mkt §4B/§11 | `AddReflection` | QA_UPDATE | — |
| `REQ-SHARED-SETTINGS` | Settings | All specs / prototypes | `OpenSETTINGS` | — | — |
| `REQ-SHARED-DRAFTS` | Draft recovery | All specs / prototypes | `OpenDRAFTS` | — | — |
| `REQ-SHARED-EXPORT` | Export / CSV | All specs / prototypes | `OpenEXPORT` | — | — |
| `REQ-SHARED-APPROVAL-SHEET` | Review and approval sheets | All specs / prototypes | `OpenSHEET` | — | — |
| `REQ-SHARED-SOURCE-DRILL` | Source drilldowns | All specs / prototypes | `OpenDRILL` | — | — |


## Acceptance ID catalogues (from specs)

| Catalogue | Range | Source |
|---|---|---|
| Trading TD5 | TD5-01 … TD5-36 | Trading V5.1 |
| Trading Story T | T01 … T20 | Trading Appendix A |
| Manufacturing MFG81 | MFG81-01 … MFG81-30 | Manufacturing Appendix G |
| Manufacturing RP | RP-01 … RP-15 | Mfg baseline §17 (by reference) |
| Retail RTL23 | RTL23-01 … RTL23-38 | Retail V6.0 §10 |
| Marketing AT | AT-01 … AT-40 | Marketing V6.0 §9 |
| Marketing ATT | ATT-01 … ATT-12 | Marketing V6.0 §5 |

## Coverage statement

- All four approved specifications reconciled → seed `REQ-SRC-*` rows.
- All four HTML prototypes inspected (final JS) → surface requirements + FORBIDDEN rows.
- All five Moment types appear in moment-types registry and matrix columns.
- Gaps (`NOT_SUPPLIED` diagrams/empty states) recorded in baseline reconciliation; no substituted older assets.
