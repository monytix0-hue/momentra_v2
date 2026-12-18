# BUSINESS_MASTER_DATA_IMPLEMENTATION_REPORT

**Package:** NXT-B03  
**Authority:** `momentra_shared_master_data_v1.html` + industry exceptions  

## Coverage

| Entity | List | Search/filter | Add | Detail/archive | Backend |
|---|---|---|---|---|---|
| Products / services | Yes | Active/Archived/All + q | CreateProduct | UpdateProduct status | REUSE_VERIFIED |
| Materials | Yes (productKind filter) | Yes | CreateMaterial | Via product update | REUSE_VERIFIED |
| Categories | Yes | Yes | CreateCategory | Read | REUSE_VERIFIED |
| Units / UoM | Yes (listUoms) | Client filter | CreateUnitConversion gated on from/to ids | Read | PARTIAL — conversion form needs two UOMs |
| Customers | Yes (role=CUSTOMER) | Yes | CreateCustomer | Canonical party | REUSE_VERIFIED |
| Suppliers | Yes (role=SUPPLIER) | Yes | CreateSupplier | Same party model | REUSE_VERIFIED |
| Vendors / dealers / job-work / marketing clients | Via party roles when API returns them | Role filter | Not duplicated per role | Canonical shared party | REUSE where role present |
| Locations | Yes | Yes | CreateLocation (WAREHOUSE default kind) | Read | REUSE_VERIFIED |
| Financial accounts | Yes GET accounts | Enabled filter | Opening cash/bank cmds (not silent invent) | Read-only in gallery | Route MINIMUM_FIX closed |

## Field discipline

Form surfaces only pack-listed labels (name + optional notes carrying approved secondary fields). No invented statutory columns. GST % / HSN shown as approved product fields in catalog labels; rate calculation remains server-side.

## Gaps / dependencies

- Variant SKU deep-edit and nested subcategory picker UX: list/detail present; full variant matrix UI deferred pending richer product GET payloads.
- Opening balances: use RecordOpeningCash / RecordOpeningBank — not invented account create.
- Live persistence of master creates: **BLOCKED** (no disposable runtime).

## Hosts

- Android: `BusinessMasterDataHost` + `BusinessMasterCatalog`
- iOS: matching SwiftUI hosts
- Entry: Moment landing → Business essentials; Quick Add inline Add opens same host
