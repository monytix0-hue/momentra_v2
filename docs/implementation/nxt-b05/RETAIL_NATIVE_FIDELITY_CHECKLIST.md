# Retail native fidelity checklist — NXT-B05 (in progress)

Authority: `momentra_retail_v2_3.html` (effective JS `obsolete23`) + Retail Store V6.0 functional spec.
Accent: `#76D9FA`. Surfaces: Unified Obsidian.

## Blocked by V2.3 (`obsolete23`)

| Nav / flow | Native |
|---|---|
| Customer order create | Absent from Retail surfaces |
| Purchase order create | Absent |
| Orders / fulfilment boards | Absent |
| Commitments | Absent |
| Historic source records | Readable via shared projections/permissions only — not recreated |

## P0 counter paths

| Capability | Android | iOS | Notes |
|---|---|---|---|
| Fast Sell catalogue → basket → checkout → RecordSale | Done | Done | Toast: “Sale saved · Ready for next customer” |
| Category / subcategory chips + search | Done | Done | No invented barcode scanner |
| Qty +/−, unit price, remove via qty≤0 | Done | Done | |
| Tender: paid now / part / later + account | Done | Done | Walk-in allowed for FULL only when party exists |
| Quick Sale amount-only | Done | Done | `BizSalePurchaseMode.QUICK_AMOUNT` — no product lines |
| Itemized sale | Done | Done | Preferred `ITEMIZED` from Pulse tile |
| Collect / Pay / Expense / Return / Purchase | Done | Done | Shared Quick Add commands |
| Unified stock (receive / adjust / transfer) | Done | Done | Moments tiles → shared commands |
| Guided setup Retail stages | Done | Done | Catalog stages match V2.3/V6 list |
| Pulse sales + cash from server | Done | Done | Soft-fail; CTAs remain |

## Verification

| Check | Result |
|---|---|
| `RetailFastSellModelTest` | 6/6 PASS |
| `compileDebugKotlin` | PASS |
| iOS xcodebuild / device | NOT_EXECUTED |
| A059 visual vs HTML | NOT_EXECUTED |

## Open / next

- Device visual walkthrough vs HTML Fast Sell / Pulse compositions.
- Large-catalogue responsiveness evidence on device.
- Dedicated Retail Memory projection widgets (currently honest deferred copy; B09 story export).
- Confirm walk-in customer seeded in Retail activation path where FULL cash sales expect it.
