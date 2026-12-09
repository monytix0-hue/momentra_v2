# P1.1A Decision Traceability Matrix
**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`

| Decision | Approved policy | Policy REQ | New/updated capabilities | New/updated entities | Surfaces | Acceptance |
|---|---|---|---|---|---|---|
| `D-01` | Explicit classification or incomplete tax | `REQ-P11A-D-01` | `TAX_AMOUNT_ONLY_STATES` | `TaxClassificationState` | `REQ-P11A-D01-TAX-STATE`, `REQ-TD-QA-QSALE`, `REQ-RTL-QA01`, `REQ-MFG-QA-QSALE` | TD5-05, TD5-06, RTL23-01 |
| `D-02` | Custody tracking only in Phase 1 | `REQ-P11A-D-02` | `INV_OWNERSHIP_TAGS` | `StockOwnershipTag` | `REQ-P11A-D02-OWNERSHIP` | extend catalogues |
| `D-03` | Source-linked recovery | `REQ-P11A-D-03` | `RTL_SOURCE_RECOVERY` | `RetailSourceRecovery` | `REQ-P11A-D03-RECOVERY`, `REQ-RTL-FORBIDDEN-ORDERS` | RTL23-08, RTL23-27 |
| `D-04` | Allow with stock reservation | `REQ-P11A-D-04` | `RTL_DEFERRED_HANDOVER` | `PendingHandoverIssue`, `StockReservation` | `REQ-P11A-D04-DEFER`, `REQ-P11A-D04-PENDING`, `REQ-RTL-FAST` | RTL23-05, RTL23-08 |
| `D-05` | Direct costs plus manual overhead allocation | `REQ-P11A-D-05` | `MFG_MANUAL_OVERHEAD` | `ManualOverheadAllocation` | `REQ-P11A-D05-OVERHEAD`, `REQ-MFG-QA-COST` | extend catalogues |
| `D-06` | Explicit per-line ownership matrix | `REQ-P11A-D-06` | `MFG_OWNERSHIP_MATRIX` | `JobWorkLineOwnership` | `REQ-P11A-D06-OWN-MATRIX` | extend catalogues |
| `D-08` | Same-company only | `REQ-P11A-D-08` | updated existing | updated existing | `REQ-P11A-D08-SAMECO`, `REQ-TD-CM-HUB`, `REQ-TD-CM-SHARE`, `REQ-TD-CM-REQ`, `REQ-TD-CM-XFER`, `REQ-TD-CM-WH`, `REQ-TD-CM-HIST` | TD5-26, TD5-27, TD5-28 |
| `D-09` | Hard block | `REQ-P11A-D-09` | `INV_NEGATIVE_HARD_BLOCK` | updated existing | `REQ-P11A-D09-BLOCK` | TD5-30, MFG81 concurrency |
| `D-10` | Multi-currency with manual FX snapshots | `REQ-P11A-D-10` | `FX_MANUAL_SNAPSHOT` | `FxRateSnapshot` | `REQ-P11A-D10-FX` | extend catalogues |
| `D-12` | Configurable; no hardcoded amounts | `REQ-P11A-D-12` | `APPROVAL_CONFIG_THRESHOLDS` | `ApprovalThresholdRule` | `REQ-P11A-D12-THRESH` | extend catalogues |
| `D-15` | Independent order, invoice and movement metrics | `REQ-P11A-D-15` | `METRICS_INDEPENDENT_FULFIL` | `FulfilmentQuantitySet` | `REQ-P11A-D15-METRICS` | TD5-14, TD5-15, TD5-16 |
| `D-17` | Eligibility rules plus partial conversion | `REQ-P11A-D-17` | updated existing | updated existing | `REQ-P11A-D17-CONVERT`, `REQ-MFG-QA-QUOTE` | extend catalogues |
| `D-24` | Warn during planning; enforce during execution | `REQ-P11A-D-24` | `MFG_PLAN_OVERCOMMIT_WARN` | updated existing | `REQ-P11A-D24-WARN`, `REQ-MFG-QA-PLAN` | extend catalogues |
| `D-25` | India first plus extensible international engine | `REQ-P11A-D-25` | `TAX_INDIA_FIRST_ENGINE` | `TaxJurisdictionConfig` | `REQ-P11A-D25-TAXCFG` | TD5-02, RTL23-17 |

## Architecture invariants preserved

- Shared finance, inventory, tax, authorization, analytics foundations.
- Retail cannot create new customer orders or purchase orders.
- Own Campaign cannot create client invoices or collections.
- Campaign attribution cannot auto-post accounting sales.
- Exactly five Moment types; no Restaurant/Consumer in baseline.
