# P1.1A Approved Product Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`business-rebuild-p0-complete`)  
**Approver:** product_owner  
**Date:** 2026-12-09  
**Machine-readable:** `registries/product-decisions.json`

All **14** decisions previously `PRODUCT_APPROVAL_REQUIRED` are now **PRODUCT_OWNER_APPROVED**.  
Approved policies supersede conflicting prototype behavior and unresolved P1.1 alternatives. Original baseline specs remain unchanged on disk; overrides are recorded via decision/requirement IDs.

## Decisions

### D-01 — Quick amount tax treatment

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Explicit classification or incomplete tax
- **Approved behavior:** Amount-only sale/purchase with tax states NOT_APPLICABLE|TAX_INCLUDED|TAX_EXTRA|NOT_RECORDED; never invent qty/stock; never fabricate GST heads or present unknown as zero
- **Modules:** Finance, Taxation, Analytics
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE
- **Specification:** Trading V5.1 §3/§4; Manufacturing V8.1 App F; Retail V6.0 §5.1

### D-02 — Consignment and agency ownership

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Custody tracking only in Phase 1
- **Approved behavior:** Explicit owner/custodian/location; separate company-owned/consignment/agency/customer custody; no auto valuation/COGS/revenue; defer commission settlement
- **Modules:** Inventory, Finance, Trading ext
- **Moment types:** TRADING_DISTRIBUTION
- **Specification:** Trading V5.1 §1 consignment/agency

### D-03 — Retail legacy fulfilment

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Source-linked recovery
- **Approved behavior:** Preserve historic records; authorized physical recovery against verified sale/purchase source; no restored order/PO/fulfil navigation
- **Modules:** Orders, Inventory, Retail
- **Moment types:** RETAIL_STORE
- **Specification:** Retail V6.0 §1/§3/§9; RTL23-08/27

### D-04 — Retail deferred handover

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Allow with stock reservation
- **Approved behavior:** Fast Sell default immediate handover; deferred creates commercial post + atomic reserve + pending issue; complete against original sale; no new sale; no retail order module
- **Modules:** Retail, Inventory, Finance
- **Moment types:** RETAIL_STORE
- **Specification:** Retail V6.0 §4/§9; RTL23-08

### D-05 — Manufacturing costing

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Direct costs plus manual overhead allocation
- **Approved behavior:** Material/labour/processing/packaging + manual overhead from eligible expenses; distinguish production/carrying/COGS/unallocated; suppress unsupported margins; defer advanced absorption
- **Modules:** Manufacturing, Finance, Analytics
- **Moment types:** MANUFACTURING
- **Specification:** Manufacturing V8.1 E1/App H/§6

### D-06 — Job work ownership

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Explicit per-line ownership matrix
- **Approved behavior:** Capture ownership of inputs/outputs/scrap/by-products; Take customer-owned default custody; block ambiguous ownership-changing commands; billing independent of custody
- **Modules:** Manufacturing, Inventory, Finance
- **Moment types:** MANUFACTURING
- **Specification:** Manufacturing V8.1 §4/D1/E1

### D-08 — Cross-Moment inventory sharing

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Same-company only
- **Approved behavior:** Allow CM share/request/transfer within same company; reject cross-company; no artificial revenue; tax-jurisdiction gate when statutory obligations apply
- **Modules:** Connected Moments, Tax, Inventory
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE
- **Specification:** Trading V5.1 §5; Retail §6; Manufacturing Connected

### D-09 — Negative stock

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Hard block
- **Approved behavior:** No negative-stock overrides; nonnegative available under concurrency for all decreasing commands; corrections via explicit adjustment with audit; approval cannot bypass
- **Modules:** Inventory, Governance
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE
- **Specification:** Trading V5.1 stock; Manufacturing essentials/App H

### D-10 — Currency and FX

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Multi-currency with manual FX snapshots
- **Approved behavior:** Base + transaction currency; ISO; precision; immutable FX snapshots; no silent conversion; defer auto feeds/revaluation; cross-currency settlement disabled until approved
- **Modules:** Finance
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN
- **Specification:** Trading V5.1 §4 international; Manufacturing international; Retail currency

### D-12 — Approval thresholds

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Configurable; no hardcoded amounts
- **Approved behavior:** Company-configured rules by action/amount/currency/qty/role/Moment/location/risk; no INR HTML defaults; mandatory auth/QC still active; approval ≠ integrity bypass
- **Modules:** Approvals, Governance
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN
- **Specification:** Trading purchase approval; Manufacturing §8; Marketing §6

### D-15 — Fulfilment metrics

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Independent order, invoice and movement metrics
- **Approved behavior:** Independent ordered/invoiced/received/dispatched/delivered/returned/cancelled/reserved; settlement independent; dual remaining calculations; no blended progress
- **Modules:** Orders, Analytics, Inventory
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING
- **Specification:** Trading V5.1 §3.1 / M14

### D-17 — Quotation conversion

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Eligibility rules plus partial conversion
- **Approved behavior:** Lifecycle Draft→…→Superseded; convert only issued+accepted; partial conversion; creates commitment only; legacy Standard/MTO read-only until migration mapping approved
- **Modules:** Orders, Manufacturing
- **Moment types:** MANUFACTURING, TRADING_DISTRIBUTION
- **Specification:** Manufacturing V8.1 §3/§9/App H

### D-24 — Production overcommit

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** Warn during planning; enforce during execution
- **Approved behavior:** Plans may exceed materials with warnings; no auto consume/reserve; reservations only available qty; execution enforces D-09; defer MRP/capacity
- **Modules:** Manufacturing, Inventory, Approvals
- **Moment types:** MANUFACTURING
- **Specification:** Manufacturing V8.1 D1 / App H

### D-25 — Country taxation

- **Status:** PRODUCT_OWNER_APPROVED (2026-12-09)
- **Previous classification:** PRODUCT_APPROVAL_REQUIRED
- **Approved policy:** India first plus extensible international engine
- **Approved behavior:** Shared country-aware tax contract; India GST first priority subject to review; unsupported jurisdictions: non-tax ops + explicit manual tax; no certified filing claims; snapshots immutable
- **Modules:** Taxation, Finance, Analytics
- **Moment types:** TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN
- **Specification:** Trading §4; Manufacturing GST; Retail §8; Marketing tax


## Downstream questions NOT auto-approved

| ID | Title | Classification | Decision refs |
|---|---|---|---|
| `ENG-P13-01` | Inventory valuation method (FIFO/weighted/etc.) | ENGINEERING_ACCOUNTING_REVIEW | D-05 |
| `ENG-P13-02` | Multi-output / by-product cost split formula | ENGINEERING_ACCOUNTING_REVIEW | D-05, D-06 |
| `ENG-P13-03` | Cross-currency settlement and exchange-difference posting | PRODUCT_OR_ACCOUNTING_REQUIRED | D-10 |
| `ENG-P13-04` | Statutory India GST validation / filing readiness claims | STATUTORY_REVIEW | D-25 |
| `ENG-P13-05` | Transfer tax treatment across different registrations/jurisdictions | STATUTORY_REVIEW | D-08 |
| `ENG-P13-06` | Legacy Standard/MTO quotation migration mapping | DATA_MIGRATION_REQUIRED | D-17 |
| `ENG-P13-07` | Automated commission / principal consignment settlement | DEFERRED_FEATURE | D-02 |

These remain open for P1.2/P1.3 engineering, accounting, statutory, or data-migration review. They are **not** product-owner approved by P1.1A.
