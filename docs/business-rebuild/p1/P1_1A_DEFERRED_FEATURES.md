# P1.1A Deferred Features

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
Features explicitly deferred by approved decisions or still open downstream. Not silently approved.

## Deferred by approved decisions

| Decision | Deferred feature | Justification |
|---|---|---|
| D-02 | Automated commission / principal / specialized consignment settlement | Phase 1 custody tracking only |
| D-05 | Advanced absorption costing, machine-hour allocation, detailed cost centres, automated overhead allocation | Direct + manual overhead only |
| D-08 | Cross-company internal stock transfers | Same-company only |
| D-09 | Negative-stock overrides (even with approval) | Hard block |
| D-10 | Automatic FX rate feeds; advanced FX revaluation; cross-currency settlement & exchange-difference posting | Manual snapshots only until ENG-P13-03 |
| D-17 | Legacy Standard/MTO quotation write migration | Read-only until ENG-P13-06 mapping |
| D-24 | Full MRP and advanced capacity planning | Warn on plan; enforce on execution only |
| D-25 | Certified GST liability, ITC eligibility, filing readiness claims for any country without statutory validation | Recorded tax ≠ filing |

## Still deferred from P1.1 (unchanged)

| ID | Topic | Classification |
|---|---|---|
| D-14 | Legacy Business data compatibility / migration | DEFERRED_WITH_JUSTIFICATION |
| D-22 | Architecture diagrams / shared empty-state HTML | DEFERRED_WITH_JUSTIFICATION (`NOT_SUPPLIED`) |
| D-23 | Restaurant / Consumer Service | DEFERRED_WITH_JUSTIFICATION (out of baseline) |

## Downstream open (not approved)

- **`ENG-P13-01`** (ENGINEERING_ACCOUNTING_REVIEW): Inventory valuation method (FIFO/weighted/etc.) — D-05 does not approve a valuation method; record for P1.3
- **`ENG-P13-02`** (ENGINEERING_ACCOUNTING_REVIEW): Multi-output / by-product cost split formula — D-05/D-06 require explicit formula before implement
- **`ENG-P13-03`** (PRODUCT_OR_ACCOUNTING_REQUIRED): Cross-currency settlement and exchange-difference posting — D-10 disables until contracts approved
- **`ENG-P13-04`** (STATUTORY_REVIEW): Statutory India GST validation / filing readiness claims — D-25 allows recorded GST; certified liability/ITC/filing needs separate approval
- **`ENG-P13-05`** (STATUTORY_REVIEW): Transfer tax treatment across different registrations/jurisdictions — D-08 requires approved tax treatment before posting affected transfers
- **`ENG-P13-06`** (DATA_MIGRATION_REQUIRED): Legacy Standard/MTO quotation migration mapping — D-17 keeps legacy quotes read-only until mapping approved
- **`ENG-P13-07`** (DEFERRED_FEATURE): Automated commission / principal consignment settlement — D-02 Phase 1 custody only

## Production HOLD

`PRODUCTION_BACKLOG_VERIFICATION_PENDING` remains in effect from P0. No deploy.
