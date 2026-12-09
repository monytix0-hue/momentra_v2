# P1.2 Surface → Command Mapping

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/surface-command-map.json`

## Counts

| Classification | Count |
|---|---:|
| Read-only / query | 99 |
| UI-only forbidden | 3 |
| Write mapped | 95 |
| System invariants | 1 |
| Unmapped writes | 0 |

## Quick Adds vs canonical commands

P1.1A reported **68** Quick Add hub/sheet surfaces. They collapse onto shared canonical commands with modes (e.g. `RecordSale` for Quick / Itemized; `FastSellCheckout` orchestration). Canonical command count (131 total / 110 canonical) is lower than surface count by design.

## Write mapping

| Surface ID | Canonical command | Kind |
|---|---|---|
| `REQ-TD-QA-QSALE` | `RecordSale` | canonical |
| `REQ-TD-QA-ISALE` | `RecordSale` | canonical |
| `REQ-TD-QA-QPUR` | `RecordPurchase` | canonical |
| `REQ-TD-QA-IPUR` | `RecordPurchase` | canonical |
| `REQ-TD-QA-COLLECT` | `CollectMoney` | canonical |
| `REQ-TD-QA-PAY` | `PaySomeone` | canonical |
| `REQ-TD-QA-EXP` | `RecordExpense` | canonical |
| `REQ-TD-QA-CORD` | `CreateCustomerOrder` | canonical |
| `REQ-TD-QA-SORD` | `CreateSupplierOrder` | canonical |
| `REQ-TD-QA-DISP` | `DispatchGoods` | canonical |
| `REQ-TD-QA-RECV` | `ReceiveGoods` | canonical |
| `REQ-TD-QA-STK` | `AdjustStock` | canonical |
| `REQ-TD-QA-RET` | `ReturnGoods` | canonical |
| `REQ-TD-QA-PLAN` | `ReviseTarget` | canonical |
| `REQ-TD-QA-UPD` | `PostUpdate` | canonical |
| `REQ-TD-QA-REV` | `ApproveRequest` | approval |
| `REQ-TD-SETUP-01` | `UpdateMomentSetup` | draft |
| `REQ-TD-SETUP-02` | `UpdateMomentSetup` | draft |
| `REQ-TD-SETUP-03` | `UpdateMomentSetup` | draft |
| `REQ-TD-SETUP-04` | `UpdateMomentSetup` | draft |
| `REQ-TD-SETUP-05` | `ActivateMoment` | canonical |
| `REQ-MFG-QA-PLAN` | `CreateProductionPlan` | canonical |
| `REQ-MFG-QA-START` | `StartProduction` | canonical |
| `REQ-MFG-QA-PACK` | `PackProducts` | canonical |
| `REQ-MFG-QA-REWORK` | `RecordRework` | canonical |
| `REQ-MFG-QA-JOB` | `CreateJobWorkOrder` | canonical |
| `REQ-MFG-SETUP` | `ActivateMoment` | canonical |
| `REQ-RTL-FAST` | `FastSellCheckout` | orchestration |
| `REQ-RTL-QA01` | `RecordSale` | canonical |
| `REQ-RTL-QA02` | `RecordPurchase` | canonical |
| `REQ-RTL-QA06` | `AdjustStock` | canonical |
| `REQ-RTL-SETUP` | `ActivateMoment` | canonical |
| `REQ-MKT-QA01` | `CreateCampaignActivity` | canonical |
| `REQ-MKT-QA03` | `RecordCampaignSpend` | canonical |
| `REQ-MKT-QA05` | `RecordClientInvoice` | canonical |
| `REQ-MKT-QA06` | `RecordClientCollection` | canonical |
| `REQ-MKT-QA10` | `RecordCampaignResult` | canonical |
| `REQ-MKT-SETUP` | `ActivateMoment` | canonical |
| `REQ-MKT-EXT-CREATIVE` | `CreateCreativeVersion` | canonical |
| `REQ-MKT-EXT-BOOKING` | `RecordMediaBooking` | canonical |
| `REQ-TD-MASTER-PRODUCT` | `CreateProduct` | canonical |
| `REQ-TD-MASTER-BUYER` | `CreateBuyer` | canonical |
| `REQ-TD-MASTER-CUSTOMER` | `CreateCustomer` | canonical |
| `REQ-TD-MASTER-SUPPLIER` | `CreateSupplier` | canonical |
| `REQ-TD-MASTER-LOCATION` | `CreateLocation` | canonical |
| `REQ-TD-MASTER-PRINCIPAL` | `CreatePrincipal` | canonical |
| `REQ-TD-MASTER-CATEGORY` | `CreateCategory` | canonical |
| `REQ-TD-CM-SHARE` | `ShareCatalogueItem` | canonical |
| `REQ-TD-CM-REQ` | `RequestStockTransfer` | canonical |
| `REQ-TD-CM-XFER` | `ApproveStockRequest` | approval |
| `REQ-TD-CM-WH` | `InitiateTransfer` | canonical |
| `REQ-MFG-QA-QSALE` | `RecordSale` | canonical |
| `REQ-MFG-QA-ISALE` | `RecordSale` | canonical |
| `REQ-MFG-QA-QPUR` | `RecordPurchase` | canonical |
| `REQ-MFG-QA-IPUR` | `RecordPurchase` | canonical |
| `REQ-MFG-QA-SO` | `CreateCustomerOrder` | canonical |
| `REQ-MFG-QA-PO` | `CreateSupplierOrder` | canonical |
| `REQ-MFG-QA-QUOTE` | `CreateQuotation` | canonical |
| `REQ-MFG-QA-COLLECT` | `CollectMoney` | canonical |
| `REQ-MFG-QA-PAY` | `PaySomeone` | canonical |
| `REQ-MFG-QA-EXP` | `RecordExpense` | canonical |
| `REQ-MFG-QA-DISP` | `DispatchGoods` | canonical |
| `REQ-MFG-QA-RECV` | `ReceiveGoods` | canonical |
| `REQ-MFG-QA-ADJ` | `AdjustStock` | canonical |
| `REQ-MFG-QA-RET` | `ReturnGoods` | canonical |
| `REQ-MFG-QA-COST` | `AllocateProductionCost` | canonical |
| `REQ-RTL-QA03` | `CollectMoney` | canonical |
| `REQ-RTL-QA04` | `PaySomeone` | canonical |
| `REQ-RTL-QA05` | `RecordExpense` | canonical |
| `REQ-RTL-RETURN` | `ReturnGoods` | canonical |
| `REQ-RTL-QA09` | `ReviseTarget` | canonical |
| `REQ-RTL-QA10` | `PostUpdate` | canonical |
| `REQ-MKT-QA02` | `UpdateCampaignProgress` | canonical |
| `REQ-MKT-QA04` | `PaySomeone` | canonical |
| `REQ-MKT-QA07` | `ReviseCampaignPlan` | canonical |
| `REQ-MKT-QA08` | `ApproveRequest` | approval |
| `REQ-MKT-QA09` | `PostUpdate` | canonical |
| `REQ-MKT-EXT-DELIV` | `CreateCampaignActivity` | canonical |
| `REQ-MKT-EXT-MS` | `CreateCampaignActivity` | canonical |
| `REQ-MKT-EXT-CONTENT` | `CreateContentCalendarActivity` | canonical |
| `REQ-MKT-EXT-PUB` | `ConfirmPublishing` | canonical |
| `REQ-MKT-EXT-FUND` | `RecordClientFunding` | canonical |
| `REQ-MKT-EXT-REFLECT` | `PostUpdate` | canonical |
| `REQ-P11A-D01-TAX-STATE` | `ResolveIncompleteTaxClassification` | canonical |
| `REQ-P11A-D02-OWNERSHIP` | `SetStockOwnershipTag` | canonical |
| `REQ-P11A-D03-RECOVERY` | `RecoverLegacyRetailFulfilment` | canonical |
| `REQ-P11A-D04-DEFER` | `CompleteHandover` | canonical |
| `REQ-P11A-D05-OVERHEAD` | `AllocateProductionCost` | canonical |
| `REQ-P11A-D06-OWN-MATRIX` | `CreateJobWorkOrder` | canonical |
| `REQ-P11A-D08-SAMECO` | `InitiateTransfer` | canonical |
| `REQ-P11A-D10-FX` | `CaptureFxSnapshot` | canonical |
| `REQ-P11A-D12-THRESH` | `ConfigureApprovalPolicy` | canonical |
| `REQ-P11A-D17-CONVERT` | `ConvertQuotation` | canonical |
| `REQ-P11A-D24-WARN` | `CreateProductionPlan` | canonical |
| `REQ-P11A-D25-TAXCFG` | `ConfigureTaxProfile` | canonical |

Read-only, forbidden, and system-invariant rows are in the JSON map.
