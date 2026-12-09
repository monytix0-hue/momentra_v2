# P1.6 Industry Security Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Moment-type guards (from command registry)

| Guard | Commands |
|---|---|
| Retail forbids orders | `CreateCustomerOrder`, `CreateSupplierOrder` forbidden on `RETAIL_STORE` |
| Own Campaign forbids client AR | `RecordClientInvoice`, `RecordClientCollection`, `CollectMoney`, `RecordClientFunding` forbidden on `OWN_BUSINESS_CAMPAIGN` |
| UI-only retail rejection | `RejectRetailOrderCreation` — deny server execution |

## Capability gates

Commands declare `requiredCapabilities`; authorization fails with `CAPABILITY_NOT_AVAILABLE` when Moment setup disables capability.
