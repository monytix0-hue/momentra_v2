# P1.1 Industry Capability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/capabilities.json`  
**Capability count:** 76 (P1.1A)  
**P1.1A:** Product-owner approved policies locked; see `product-decisions.json`.

Values: **REQUIRED** | **OPTIONAL** | **CONDITIONAL** | **FORBIDDEN**

Capability availability is **not** user authorization.

## Enforced exclusions

- RETAIL_STORE FORBIDDEN: create new customer orders or purchase orders
- OWN_BUSINESS_CAMPAIGN FORBIDDEN: client invoices and client collections
- Campaign attributed sales do not create accounting sales
- Manufacturing customer-owned custody does not become company-owned inventory
- Internal stock transfers do not automatically create revenue
- Amount-only sales and purchases do not infer physical stock quantities
- Capability availability is not user authorization
- P1.1A D-01: amount-only never invents stock; unknown tax ≠ zero tax
- P1.1A D-02: Phase 1 custody tags only; no commission settlement automation
- P1.1A D-04: deferred handover uses reservation + pending issue, not a second sale
- P1.1A D-08: Connected Moment transfers same-company only
- P1.1A D-09: negative available stock hard-blocked; approval cannot bypass
- P1.1A D-10: no silent FX conversion; cross-currency settlement disabled until approved

## Matrix

| ID | Label | Group | Trading | Mfg | Retail | Client Campaign | Own Campaign | Notes |
|---|---|---|---|---|---|---|---|---|
| `SETUP_GUIDED` | Guided setup | setup | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED | 5 steps T&D/Mfg/Mkt; 4 steps Retail |
| `SETUP_GST` | GST/tax configuration | setup | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL | Conditional when tax enabled |
| `SETUP_OPENING_BALANCES` | Opening stock/AR/AP | setup | OPTIONAL | OPTIONAL | OPTIONAL | FORBIDDEN | FORBIDDEN | Marketing uses budget/funding not AR/AP openings |
| `SETUP_CAPABILITY_MULTISELECT` | Industry capability multi-select | setup | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN | Retail subtype fixed; Campaign mode Client/Own |
| `SETUP_CAMPAIGN_MODE` | Campaign mode Client vs Own | setup | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED | Immutable after financial posting |
| `MASTER_PRODUCT` | Product/SKU master | catalogue | REQUIRED | REQUIRED | REQUIRED | OPTIONAL | OPTIONAL | Marketing offering optional |
| `MASTER_MATERIAL` | Material master | catalogue | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MASTER_BOM` | BOM/Recipe | catalogue | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MASTER_PARTY_CUSTOMER` | Customer/buyer party | parties | REQUIRED | REQUIRED | OPTIONAL | FORBIDDEN | FORBIDDEN | Retail walk-in anonymous OK; Marketing uses client/vendor |
| `MASTER_PARTY_SUPPLIER` | Supplier/payee | parties | REQUIRED | REQUIRED | REQUIRED | OPTIONAL | OPTIONAL |  |
| `MASTER_PRINCIPAL` | Principal/brand relationship | parties | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | Non-financial |
| `MASTER_LOCATION` | Location | locations | REQUIRED | REQUIRED | REQUIRED | OPTIONAL | OPTIONAL |  |
| `MASTER_CHANNEL` | Channel | catalogue | OPTIONAL | OPTIONAL | REQUIRED | REQUIRED | REQUIRED |  |
| `MASTER_JOB_WORKER` | Job worker/subcontractor | parties | FORBIDDEN | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | When job work enabled |
| `MASTER_MACHINE` | Machine | catalogue | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `QA_QUICK_SALE` | Quick amount sale | commercial | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_ITEMIZED_SALE` | Itemized sale | commercial | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_FAST_SELL` | Fast Sell counter basket | commercial | FORBIDDEN | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_QUICK_PURCHASE` | Quick amount purchase | commercial | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_ITEMIZED_PURCHASE` | Itemized purchase | commercial | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_COLLECT` | Collect money / AR allocation | commercial | REQUIRED | REQUIRED | REQUIRED | CONDITIONAL | FORBIDDEN | Client: collection; Own: FORBIDDEN client collect |
| `QA_PAY` | Pay someone / AP allocation | commercial | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED | Marketing vendor payment |
| `QA_EXPENSE` | Record expense/spend | commercial | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `QA_CUSTOMER_ORDER` | Create customer/sales order | orders | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN | Retail FORBIDDEN |
| `QA_SUPPLIER_ORDER` | Create purchase/supplier order | orders | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN | Retail FORBIDDEN |
| `QA_QUOTATION` | Create quotation | orders | OPTIONAL | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | Eligibility + partial conversion (D-17); commitment only |
| `QA_DISPATCH` | Dispatch goods | inventory | REQUIRED | REQUIRED | CONDITIONAL | FORBIDDEN | FORBIDDEN | Retail via handover/stock not order dispatch |
| `QA_RECEIVE` | Receive goods | inventory | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_STOCK_ADJUST` | Update/adjust stock | inventory | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_RETURN` | Return goods / credit | commercial | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN |  |
| `QA_PLAN` | Revise plan/targets/budget | plans | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `QA_UPDATE` | Post update/issue | activity | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `QA_APPROVAL` | Review/approval decision | approvals | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `CM_SHARE` | Catalogue share | connected | OPTIONAL | OPTIONAL | OPTIONAL | FORBIDDEN | FORBIDDEN | Same-company catalogue share (D-08) |
| `CM_TRANSFER` | Cross-Moment stock transfer | connected | OPTIONAL | OPTIONAL | OPTIONAL | FORBIDDEN | FORBIDDEN | Same-company only (D-08); reject cross-company; no artificial revenue |
| `MFG_PRODUCTION_PLAN` | Production plan | manufacturing | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_START_PRODUCTION` | Start/complete production run | manufacturing | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_QC` | QC disposition | manufacturing | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_PACK` | Pack products | manufacturing | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_REWORK` | Rework lot | manufacturing | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_JOB_WORK` | Job work order Give/Take | manufacturing | FORBIDDEN | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_JOB_CUSTODY` | Job work custody movement | manufacturing | FORBIDDEN | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | Customer-owned ≠ company inventory |
| `MFG_JOB_BILL` | Job work service invoice | manufacturing | FORBIDDEN | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN |  |
| `MFG_COST_ALLOC` | Production cost allocation | manufacturing | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | Direct + manual overhead per D-05; not advanced absorption |
| `MKT_ACTIVITY` | Add activity | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED |  |
| `MKT_PROGRESS` | Update progress | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED |  |
| `MKT_SPEND` | Record campaign spend | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED |  |
| `MKT_PAYMENT` | Record vendor payment | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED |  |
| `MKT_CLIENT_INVOICE` | Record client invoice | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | FORBIDDEN | Own FORBIDDEN |
| `MKT_CLIENT_COLLECTION` | Record client collection | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | FORBIDDEN | Own FORBIDDEN |
| `MKT_CLIENT_FUNDING` | Record client funding | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | OPTIONAL | FORBIDDEN | Own FORBIDDEN; not fee revenue |
| `MKT_RESULT` | Campaign result observation | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | REQUIRED | REQUIRED | Not accounting sale |
| `MKT_CREATIVE` | Creative version | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | OPTIONAL | OPTIONAL |  |
| `MKT_CONTENT` | Content plan / publish | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | OPTIONAL | OPTIONAL |  |
| `MKT_BOOKING` | Media booking commitment | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | OPTIONAL | OPTIONAL | Commitment ≠ incurred until spend |
| `MKT_MILESTONE` | Milestone / deliverable | marketing | FORBIDDEN | FORBIDDEN | FORBIDDEN | OPTIONAL | OPTIONAL |  |
| `WIDGET_PULSE` | Pulse surface widgets | analytics | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `WIDGET_MOMENTS` | Moments surface widgets | analytics | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `WIDGET_LIFE` | Life surface widgets | analytics | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `WIDGET_MEMORY` | Memory surface widgets | analytics | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED |  |
| `WIDGET_DISTRIBUTION` | Distribution overview widgets | analytics | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | When Distribute/Dealership |
| `WIDGET_GST` | GST position widget | analytics | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL |  |
| `EXPORT_REPORT` | Export/reporting | analytics | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL |  |
| `STORY_MOMENT` | Moment Stories | memory | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL |  |
| `TAX_AMOUNT_ONLY_STATES` | Amount-only tax classification states | taxation | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | States NOT_APPLICABLE/TAX_INCLUDED/TAX_EXTRA/NOT_RECORDED; incompleteness visible; no fabricated heads |
| `INV_OWNERSHIP_TAGS` | Stock ownership/custody tags | inventory | REQUIRED | CONDITIONAL | OPTIONAL | FORBIDDEN | FORBIDDEN | Company-owned/consignment/agency/customer custody separation; Phase 1 no commission settlement |
| `RTL_SOURCE_RECOVERY` | Retail source-linked fulfilment recovery | inventory | FORBIDDEN | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | Recover physical movement against verified sale/purchase; no order/PO/fulfil nav |
| `RTL_DEFERRED_HANDOVER` | Retail deferred handover with reservation | commercial | FORBIDDEN | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | Reserve available; pending issue; complete against original sale |
| `MFG_MANUAL_OVERHEAD` | Manual overhead allocation to production | manufacturing | FORBIDDEN | OPTIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | Allocate from eligible expenses; no duplicate expense; suppress unsupported margins |
| `MFG_OWNERSHIP_MATRIX` | Job work per-line ownership matrix | manufacturing | FORBIDDEN | CONDITIONAL | FORBIDDEN | FORBIDDEN | FORBIDDEN | Explicit ownership on inputs/outputs/scrap/by-products; block ambiguous posts |
| `INV_NEGATIVE_HARD_BLOCK` | Negative available stock hard block | inventory | REQUIRED | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | No override; corrections via adjustment only |
| `FX_MANUAL_SNAPSHOT` | Manual FX snapshots for multi-currency | finance | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL | OPTIONAL | Immutable txn FX; cross-currency settlement disabled until ENG-P13-03 |
| `APPROVAL_CONFIG_THRESHOLDS` | Configurable approval thresholds | approvals | REQUIRED | REQUIRED | REQUIRED | REQUIRED | REQUIRED | No hardcoded INR; mandatory QC/maker-checker still apply |
| `METRICS_INDEPENDENT_FULFIL` | Independent order/invoice/movement metrics | analytics | REQUIRED | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN | No blended progress; dual remaining |
| `MFG_PLAN_OVERCOMMIT_WARN` | Production plan overcommit warn | manufacturing | FORBIDDEN | REQUIRED | FORBIDDEN | FORBIDDEN | FORBIDDEN | Warn on plan; enforce stock on execution (D-09) |
| `TAX_INDIA_FIRST_ENGINE` | Country-aware tax; India GST first | taxation | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL | CONDITIONAL | Extensible; unsupported jurisdictions non-claiming; no certified filing without statutory review |
