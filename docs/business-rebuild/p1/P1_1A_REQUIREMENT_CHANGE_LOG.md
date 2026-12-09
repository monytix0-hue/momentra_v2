# P1.1A Requirement Change Log

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Rule:** Stable IDs preserved; no silent deletion of P1.1 requirements.

## Registry count delta

| Metric | Before P1.1A | After P1.1A | Δ |
|---|---:|---:|---:|
| Moment types | 5 | 5 | 0 |
| Capabilities | 64 | 76 | 12 |
| Domain entities | 65 | 76 | 11 |
| Surfaces/actions | 183 | 198 | 15 |
| Requirements | 201 | 230 | 29 |

## Per-decision changes

### D-01 — Quick amount tax treatment

| Field | Value |
|---|---|
| Original requirement IDs | `D-01` seed → `REQ-P11A-D-01`; related surfaces listed below |
| Approved decision ID | `D-01` |
| Source specification | Trading V5.1 §3/§4; Manufacturing V8.1 App F; Retail V6.0 §5.1 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Amount-only sale/purchase with tax states NOT_APPLICABLE|TAX_INCLUDED|TAX_EXTRA|NOT_RECORDED; never invent qty/stock; never fabricate GST heads or present unknown as zero |
| Affected modules | Finance, Taxation, Analytics |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |
| New requirements | `REQ-P11A-D-01`, `REQ-P11A-D01-TAX-STATE` |
| Updated surfaces/reqs | `REQ-TD-QA-QSALE`, `REQ-RTL-QA01`, `REQ-MFG-QA-QSALE` |
| New entities | `TaxClassificationState` |
| New capabilities | `TAX_AMOUNT_ONLY_STATES` |
| Acceptance tests | TD5-05, TD5-06, RTL23-01 |

### D-02 — Consignment and agency ownership

| Field | Value |
|---|---|
| Original requirement IDs | `D-02` seed → `REQ-P11A-D-02`; related surfaces listed below |
| Approved decision ID | `D-02` |
| Source specification | Trading V5.1 §1 consignment/agency |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Explicit owner/custodian/location; separate company-owned/consignment/agency/customer custody; no auto valuation/COGS/revenue; defer commission settlement |
| Affected modules | Inventory, Finance, Trading ext |
| Affected Moment types | TRADING_DISTRIBUTION |
| New requirements | `REQ-P11A-D-02`, `REQ-P11A-D02-OWNERSHIP` |
| Updated surfaces/reqs | — |
| New entities | `StockOwnershipTag` |
| New capabilities | `INV_OWNERSHIP_TAGS` |
| Acceptance tests | extend existing industry catalogues |

### D-03 — Retail legacy fulfilment

| Field | Value |
|---|---|
| Original requirement IDs | `D-03` seed → `REQ-P11A-D-03`; related surfaces listed below |
| Approved decision ID | `D-03` |
| Source specification | Retail V6.0 §1/§3/§9; RTL23-08/27 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Preserve historic records; authorized physical recovery against verified sale/purchase source; no restored order/PO/fulfil navigation |
| Affected modules | Orders, Inventory, Retail |
| Affected Moment types | RETAIL_STORE |
| New requirements | `REQ-P11A-D-03`, `REQ-P11A-D03-RECOVERY` |
| Updated surfaces/reqs | `REQ-RTL-FORBIDDEN-ORDERS` |
| New entities | `RetailSourceRecovery` |
| New capabilities | `RTL_SOURCE_RECOVERY` |
| Acceptance tests | RTL23-08, RTL23-27 |

### D-04 — Retail deferred handover

| Field | Value |
|---|---|
| Original requirement IDs | `D-04` seed → `REQ-P11A-D-04`; related surfaces listed below |
| Approved decision ID | `D-04` |
| Source specification | Retail V6.0 §4/§9; RTL23-08 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Fast Sell default immediate handover; deferred creates commercial post + atomic reserve + pending issue; complete against original sale; no new sale; no retail order module |
| Affected modules | Retail, Inventory, Finance |
| Affected Moment types | RETAIL_STORE |
| New requirements | `REQ-P11A-D-04`, `REQ-P11A-D04-DEFER`, `REQ-P11A-D04-PENDING` |
| Updated surfaces/reqs | `REQ-RTL-FAST` |
| New entities | `PendingHandoverIssue`, `StockReservation` |
| New capabilities | `RTL_DEFERRED_HANDOVER` |
| Acceptance tests | RTL23-05, RTL23-08 |

### D-05 — Manufacturing costing

| Field | Value |
|---|---|
| Original requirement IDs | `D-05` seed → `REQ-P11A-D-05`; related surfaces listed below |
| Approved decision ID | `D-05` |
| Source specification | Manufacturing V8.1 E1/App H/§6 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Material/labour/processing/packaging + manual overhead from eligible expenses; distinguish production/carrying/COGS/unallocated; suppress unsupported margins; defer advanced absorption |
| Affected modules | Manufacturing, Finance, Analytics |
| Affected Moment types | MANUFACTURING |
| New requirements | `REQ-P11A-D-05`, `REQ-P11A-D05-OVERHEAD` |
| Updated surfaces/reqs | `REQ-MFG-QA-COST` |
| New entities | `ManualOverheadAllocation` |
| New capabilities | `MFG_MANUAL_OVERHEAD` |
| Acceptance tests | extend existing industry catalogues |

### D-06 — Job work ownership

| Field | Value |
|---|---|
| Original requirement IDs | `D-06` seed → `REQ-P11A-D-06`; related surfaces listed below |
| Approved decision ID | `D-06` |
| Source specification | Manufacturing V8.1 §4/D1/E1 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Capture ownership of inputs/outputs/scrap/by-products; Take customer-owned default custody; block ambiguous ownership-changing commands; billing independent of custody |
| Affected modules | Manufacturing, Inventory, Finance |
| Affected Moment types | MANUFACTURING |
| New requirements | `REQ-P11A-D-06`, `REQ-P11A-D06-OWN-MATRIX` |
| Updated surfaces/reqs | — |
| New entities | `JobWorkLineOwnership` |
| New capabilities | `MFG_OWNERSHIP_MATRIX` |
| Acceptance tests | extend existing industry catalogues |

### D-08 — Cross-Moment inventory sharing

| Field | Value |
|---|---|
| Original requirement IDs | `D-08` seed → `REQ-P11A-D-08`; related surfaces listed below |
| Approved decision ID | `D-08` |
| Source specification | Trading V5.1 §5; Retail §6; Manufacturing Connected |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Allow CM share/request/transfer within same company; reject cross-company; no artificial revenue; tax-jurisdiction gate when statutory obligations apply |
| Affected modules | Connected Moments, Tax, Inventory |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |
| New requirements | `REQ-P11A-D-08`, `REQ-P11A-D08-SAMECO` |
| Updated surfaces/reqs | `REQ-TD-CM-HUB`, `REQ-TD-CM-SHARE`, `REQ-TD-CM-REQ`, `REQ-TD-CM-XFER`, `REQ-TD-CM-WH`, `REQ-TD-CM-HIST`, `REQ-TD-CM-STOCK`, `REQ-RTL-CM` |
| New entities | — |
| New capabilities | — |
| Acceptance tests | TD5-26, TD5-27, TD5-28 |

### D-09 — Negative stock

| Field | Value |
|---|---|
| Original requirement IDs | `D-09` seed → `REQ-P11A-D-09`; related surfaces listed below |
| Approved decision ID | `D-09` |
| Source specification | Trading V5.1 stock; Manufacturing essentials/App H |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | No negative-stock overrides; nonnegative available under concurrency for all decreasing commands; corrections via explicit adjustment with audit; approval cannot bypass |
| Affected modules | Inventory, Governance |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE |
| New requirements | `REQ-P11A-D-09`, `REQ-P11A-D09-BLOCK` |
| Updated surfaces/reqs | — |
| New entities | — |
| New capabilities | `INV_NEGATIVE_HARD_BLOCK` |
| Acceptance tests | TD5-30, MFG81 concurrency |

### D-10 — Currency and FX

| Field | Value |
|---|---|
| Original requirement IDs | `D-10` seed → `REQ-P11A-D-10`; related surfaces listed below |
| Approved decision ID | `D-10` |
| Source specification | Trading V5.1 §4 international; Manufacturing international; Retail currency |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Base + transaction currency; ISO; precision; immutable FX snapshots; no silent conversion; defer auto feeds/revaluation; cross-currency settlement disabled until approved |
| Affected modules | Finance |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| New requirements | `REQ-P11A-D-10`, `REQ-P11A-D10-FX` |
| Updated surfaces/reqs | — |
| New entities | `FxRateSnapshot` |
| New capabilities | `FX_MANUAL_SNAPSHOT` |
| Acceptance tests | extend existing industry catalogues |

### D-12 — Approval thresholds

| Field | Value |
|---|---|
| Original requirement IDs | `D-12` seed → `REQ-P11A-D-12`; related surfaces listed below |
| Approved decision ID | `D-12` |
| Source specification | Trading purchase approval; Manufacturing §8; Marketing §6 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Company-configured rules by action/amount/currency/qty/role/Moment/location/risk; no INR HTML defaults; mandatory auth/QC still active; approval ≠ integrity bypass |
| Affected modules | Approvals, Governance |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| New requirements | `REQ-P11A-D-12`, `REQ-P11A-D12-THRESH` |
| Updated surfaces/reqs | — |
| New entities | `ApprovalThresholdRule` |
| New capabilities | `APPROVAL_CONFIG_THRESHOLDS` |
| Acceptance tests | extend existing industry catalogues |

### D-15 — Fulfilment metrics

| Field | Value |
|---|---|
| Original requirement IDs | `D-15` seed → `REQ-P11A-D-15`; related surfaces listed below |
| Approved decision ID | `D-15` |
| Source specification | Trading V5.1 §3.1 / M14 |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Independent ordered/invoiced/received/dispatched/delivered/returned/cancelled/reserved; settlement independent; dual remaining calculations; no blended progress |
| Affected modules | Orders, Analytics, Inventory |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING |
| New requirements | `REQ-P11A-D-15`, `REQ-P11A-D15-METRICS` |
| Updated surfaces/reqs | — |
| New entities | `FulfilmentQuantitySet` |
| New capabilities | `METRICS_INDEPENDENT_FULFIL` |
| Acceptance tests | TD5-14, TD5-15, TD5-16 |

### D-17 — Quotation conversion

| Field | Value |
|---|---|
| Original requirement IDs | `D-17` seed → `REQ-P11A-D-17`; related surfaces listed below |
| Approved decision ID | `D-17` |
| Source specification | Manufacturing V8.1 §3/§9/App H |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Lifecycle Draft→…→Superseded; convert only issued+accepted; partial conversion; creates commitment only; legacy Standard/MTO read-only until migration mapping approved |
| Affected modules | Orders, Manufacturing |
| Affected Moment types | MANUFACTURING, TRADING_DISTRIBUTION |
| New requirements | `REQ-P11A-D-17`, `REQ-P11A-D17-CONVERT` |
| Updated surfaces/reqs | `REQ-MFG-QA-QUOTE` |
| New entities | — |
| New capabilities | — |
| Acceptance tests | extend existing industry catalogues |

### D-24 — Production overcommit

| Field | Value |
|---|---|
| Original requirement IDs | `D-24` seed → `REQ-P11A-D-24`; related surfaces listed below |
| Approved decision ID | `D-24` |
| Source specification | Manufacturing V8.1 D1 / App H |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Plans may exceed materials with warnings; no auto consume/reserve; reservations only available qty; execution enforces D-09; defer MRP/capacity |
| Affected modules | Manufacturing, Inventory, Approvals |
| Affected Moment types | MANUFACTURING |
| New requirements | `REQ-P11A-D-24`, `REQ-P11A-D24-WARN` |
| Updated surfaces/reqs | `REQ-MFG-QA-PLAN` |
| New entities | — |
| New capabilities | `MFG_PLAN_OVERCOMMIT_WARN` |
| Acceptance tests | extend existing industry catalogues |

### D-25 — Country taxation

| Field | Value |
|---|---|
| Original requirement IDs | `D-25` seed → `REQ-P11A-D-25`; related surfaces listed below |
| Approved decision ID | `D-25` |
| Source specification | Trading §4; Manufacturing GST; Retail §8; Marketing tax |
| Previous behavior | PRODUCT_APPROVAL_REQUIRED / unresolved alternatives in P1.1 register |
| Approved behavior | Shared country-aware tax contract; India GST first priority subject to review; unsupported jurisdictions: non-tax ops + explicit manual tax; no certified filing claims; snapshots immutable |
| Affected modules | Taxation, Finance, Analytics |
| Affected Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| New requirements | `REQ-P11A-D-25`, `REQ-P11A-D25-TAXCFG` |
| Updated surfaces/reqs | — |
| New entities | `TaxJurisdictionConfig` |
| New capabilities | `TAX_INDIA_FIRST_ENGINE` |
| Acceptance tests | TD5-02, RTL23-17 |


## Deletions

**None.** No P1.1 requirement IDs were removed.
