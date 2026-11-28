# RTL Figma Frame Map — Retail Store (`RETAIL_STORE`)

Figma file `rknfN9EikSCdqmqXogR29o`, section **`5:76429` Retail · Harbor Mart**. Brand: Harbor Mart · tagline **Stock. Sell. Settle.** Accent rose `#F43F5E`, canvas `#0B0A1F`.

Architecture: [BUSINESS_BACKEND.md](../architecture/BUSINESS_BACKEND.md). Sibling maps: [MFG_FIGMA_FRAME_MAP.md](MFG_FIGMA_FRAME_MAP.md), [MTO_FIGMA_FRAME_MAP.md](MTO_FIGMA_FRAME_MAP.md).

Story: mode `retail`, watermark `rtl-v3`, Share / hero **“Net sales”**. P3 is a RING; a missing target renders **“—”**, never a zero. Retail Story is used only for `RETAIL_STORE` — Trading, Distribution, Marketing Client, Marketing Own, Standard Production, and Made-to-Order Stories stay untouched.

Utilities are real APIs: **Park bill** = `HOLD` + `holdStatus=HELD` + `parkedBillStatus=PARKED` (no revenue/stock/tender/GST until Charge); **Charge** / **Void** revise the same parked draft (`CHARGED` / `VOIDED`); **Transfer** = `TRANSFER` + `stockAction=TRANSFER` at cost, `amount` null; **Reprint** = `GET` document `kind=INVOICE` of a posted (non-parked, non-voided) `SALE`, same `documentNumber`, `reprint: true`. There is no new Return Quick Add tile.

POS Sale is one sheet (`5:79236`, `5:79400`, `5:79482`): Itemized scan cart + Hold recall + Quick amount. `tracked: true` only on itemized tracked SKU lines; a quick amount never moves stock; credit requires a named customer. Sales Order (`CONFIRMED` allowed) is split from Purchase Order (`orderSide: PURCHASE`, commitment, never posts GST).

Inventory (live `use_figma` / section children, 26 Nov 2026 IST): **95 product frames** and **26 skipped row labels** (text annotations, not product UI). The section also contains 4 `RTL-APP-STATE` loading **instances** (`5:84194`–`5:84197`, Pulse / Moments / Life / Memory loading) which are not product frames — they map to existing V12 loading chrome. 95 + 4 + 26 = 125 direct children.

Every number on these surfaces comes from posted operating events or setup prefs. Empty states stay empty — we never fabricate zeros. Restaurant and Consumer Service stay out of this pass.

| # | Node | Frame | Backend | Android | iOS | Tests |
|---|---|---|---|---|---|---|
| 1 | `5:76729` | RTL-PULSE-v12 · Harbor Mart | `operating-widget-service` Pulse P01–P06 (hide P06 when gstTracking ≠ YES); real widget sources only | `RetailStoreActive` + `OperatingV12PulseScreen` | `OperatingV12PulseScreen` via `OperatingMomentHubView` | BE widget tests; AND `RetailStoreCaptureTest` / iOS `RetailCaptureTests` GST toggle |
| 2 | `5:77050` | RTL-HUB-v5 · Harbor Mart | `operating-catalog.ts` RETAIL_STORE Quick Add hub — real write tiles; utilities are not chrome-only | `OperatingV12Hub` retail groups | `OperatingV12HubScreen` + `TradingCaptureSheetHost` → `RetailCaptureForm` | AND/iOS Quick Add + capture tests |
| 3 | `5:77318` | RTL-QA-02 · Record Purchase | `POST` `PURCHASE` — real supplier masters, never demo amounts | Purchase capture in `OperatingQuickSheet` / retail | `RetailCaptureForm` PURCHASE | Capture posting / money tests |
| 4 | `5:77482` | RTL-QA-03 · Record Collection | `POST` `COLLECTION` against open AR from `paymentReadiness` | Collection capture + empty state | `RetailCaptureForm` COLLECTION | Empty-state / payment-readiness tests |
| 5 | `5:77572` | RTL-QA-04 · Record Payment | `POST` `PAYMENT` against open AP | Payment capture + empty state | `RetailCaptureForm` PAYMENT | Empty-state copy tests |
| 6 | `5:77662` | RTL-QA-05 · Record Expense | `POST` `SPEND` | Expense capture | `RetailCaptureForm` SPEND | Capture posting tests |
| 7 | `5:77744` | RTL-QA-06 · Stock Update | `POST` `STOCK` (amount null; location on contract) | Stock capture | `RetailCaptureForm` STOCK | Stock / transfer tests |
| 8 | `5:77826` | RTL-QA-07 · Sales Order | `POST` `ORDER` `orderSide=SALE`; `orderStatus` may be `CONFIRMED` — commitment, not revenue | Sales Order capture | `RetailCaptureForm` ORDER / CONFIRMED | AND/iOS `orderStatusWire("Confirmed") == CONFIRMED` |
| 9 | `5:78015` | RTL-QA-08 · Status / Assignment | `POST` `UPDATE` `updateType=STATUS` | Status capture | `RetailCaptureForm` STATUS | Capture posting tests |
| 10 | `5:78097` | RTL-QA-09 · Budget / Target Revision | `POST` `BUDGET` / `TARGET` — revises setup, never fabricates a target | Budget / target capture | `RetailCaptureForm` BUDGET / TARGET | Widget / story target tests |
| 11 | `5:78170` | RTL-QA-10 · Issue / Approval / Update | `POST` `ISSUE` / `APPROVAL` / `UPDATE` | Issue / approval capture | `RetailCaptureForm` ISSUE / APPROVAL | Capture posting tests |
| 12 | `5:78244` | RTL-MOMENTS-v12 · Harbor Mart | Moments boards M01–M04 from `operating-widget-service` | `OperatingV12MomentsScreen` Harbor early-return: My Retail Business, People, Business Network, Open Commitments | Same titles in `OperatingV12MomentsScreen` | 18-title tests |
| 13 | `5:78494` | RTL-LIFE-v12 · Harbor Mart | Life boards L01–L04 | `OperatingV12LifeScreen`: Current Business, Sales & Orders, Money Moving, Operations / Stock | Same Harbor titles | 18-title tests |
| 14 | `5:78753` | RTL-MEMORY-v12 · Harbor Mart | Memory boards ME01–ME04 | `OperatingV12MemoryScreen`: Monthly / Money Memory, People & Activity (`ME3`), Patterns & Decisions | Same; ME3 code is `ME3` not `fulfilment` | 18-title tests (never “Fulfilment”) |
| 15 | `5:79236` | RTL-QA-01-ALT · POS Sale | `POST` `SALE`; `tracked: true` only on itemized tracked SKU lines; credit requires a named customer | One POS Sale sheet — Itemized cart | `RetailCaptureForm` SALE Itemized (`5:79236`) | POS tracked vs quick + named credit tests |
| 16 | `5:79400` | RTL-QA-01-ALT · POS Sale · Hold recall | Recall parked activity; Charge via `PATCH`/`revisesEventId` + `parkedBillStatus=CHARGED` | POS Hold recall chip restores cart from real activity | `RetailCaptureForm` HOLD_RECALL | Parked recall tests |
| 17 | `5:79482` | RTL-QA-01-ALT · POS Sale · Quick amount | `POST` `SALE` amount-only — never moves stock (`tracked` omitted) | POS Quick amount chip | `RetailCaptureForm` QUICK | Quick amount never-moves-stock tests |
| 18 | `5:79609` | RTL-QA-07 · Purchase Order | `POST` `ORDER` `orderSide=PURCHASE` — commitment, never posts GST | Purchase Order (split from Sales Order) | `RetailCaptureForm` PURCHASE_ORDER | `isPurchaseOrder` / `orderSideWire` tests |
| 19 | `5:79807` | RTL-MASTER · Invite & QR | Existing masters / invite APIs — no new table | `TradingMastersSheet` invite | `TradingMastersSheetHost` | Existing masters tests |
| 20 | `5:79891` | RTL-MASTER · Suppliers | `GET/POST/PATCH` operating masters `SUPPLIER` | Suppliers tab | Masters suppliers tab | Existing masters tests |
| 21 | `5:79951` | RTL-MASTER · Catalogue | Masters `PRODUCT`/`SKU` including `tracked` | Catalogue tab | Masters catalogue tab | Tracked SKU tests (itemized path) |
| 22 | `5:80031` | RTL-MASTER · Locations | Masters `LOCATION` / `STORE` / `WAREHOUSE` | Locations tab | Masters locations + transfer pickers | Transfer two-sided tests |
| 23 | `5:80088` | RTL-FORM · New / Edit Supplier | Master write API | New/Edit supplier form | Masters form | Existing masters tests |
| 24 | `5:80179` | RTL-FORM · Add / Edit Location | Master write API | Add/Edit location form | Masters form | Existing masters tests |
| 25 | `5:80258` | RTL-MASTER · Create Product / SKU | Master write API; `tracked` on SKU | Create product / SKU | Masters form | Tracked flag on line tests |
| 26 | `5:80383` | RTL-MASTER · Create Stock Item | Master write API | Create stock item | Masters form | Existing masters tests |
| 27 | `5:80503` | RTL-QA-HOLD · Park bill · Register 2 | `POST` `eventType=HOLD` + `holdStatus=HELD` + `parkedBillStatus=PARKED` + `entryMode` + `lines`. Charge: `revisesEventId` + `parkedBillStatus=CHARGED` + `paymentState` + `channelName` (+ named customer if balance remains). Void: `parkedBillStatus=VOIDED`. No revenue/stock/tender/GST until Charge. | `RetailCaptureSheets` Park / Charge / Void — not Trading Hold | `RetailCaptureForm` HOLD — not Trading Hold layout | Park / Charge / Void draft tests |
| 28 | `5:80617` | RTL-QA-TRANSFER · Stock transfer | `POST` `eventType=TRANSFER` (server remaps) + `stockAction=TRANSFER` + `transferFromName`/`transferToName` + `quantity>0` + `amount=null`. No GST within same GSTIN. | `RetailCaptureSheets` Transfer — not Trading Transfer | `RetailCaptureForm` TRANSFER | Transfer two-sided / amount-null tests |
| 29 | `5:80707` | RTL-QA-REPRINT · Reprint receipt | `GET /operating-events/:id/document?kind=INVOICE` for posted (non-parked, non-voided) `SALE`; same `documentNumber`, `reprint: true` | `RetailCaptureSheets` Reprint — not Trading Reprint | `RetailCaptureForm` REPRINT via `getOperatingDocument` | Reprint eligibility + kind=INVOICE tests |
| 30 | `5:80797` | RTL-SETUP-v6 · Harbor Mart | Existing setup prefs / GST flags — no new migration | Retail setup | Retail setup via existing setup sheets | GST YES/NO toggle tests |
| 31 | `5:81351` | RTL-SHEET · View all · Pulse · Target & Budget | `GET /widgets/P01/sources` — no fabricated zeros | `RetailViewAllSheet` P01 | `RetailViewAllSheet` P01 Target & Budget | 18 Harbor titles tests |
| 32 | `5:81450` | RTL-SHEET · View all · Pulse · Needs Attention | `GET /widgets/P04/sources` | `RetailViewAllSheet` P04 | `RetailViewAllSheet` P04 Needs Attention | 18-title tests |
| 33 | `5:81537` | RTL-SHEET · View all · Pulse · Payment Readiness | `GET /widgets/P03/sources` | `RetailViewAllSheet` P03 | `RetailViewAllSheet` P03 Payment Readiness | 18-title tests |
| 34 | `5:81617` | RTL-SHEET · View all · Pulse · Finance | `GET /widgets/P02/sources` | `RetailViewAllSheet` P02 | `RetailViewAllSheet` P02 Finance | 18-title tests |
| 35 | `5:81710` | RTL-SHEET · View all · Pulse · Activity | `GET /widgets/P05/sources` | `RetailViewAllSheet` P05 | `RetailViewAllSheet` P05 Activity | 18-title tests |
| 36 | `5:81802` | RTL-SHEET · View all · Pulse · GST Position | `GET /widgets/P06/sources`; hidden when gstTracking ≠ YES | `RetailViewAllSheet` P06 hidden off GST | Same P06 GST toggle | P06 GST toggle tests |
| 37 | `5:81897` | RTL-SHEET · View all · Moments · My Retail Business | `GET /widgets/M01/sources` | `RetailViewAllSheet` M01 | `RetailViewAllSheet` M01 My Retail Business | 18-title tests |
| 38 | `5:81997` | RTL-SHEET · View all · Moments · People | `GET /widgets/M02/sources` | `RetailViewAllSheet` M02 People (not Open Commitments) | `RetailViewAllSheet` M02 People | canonicalId M2→M02 tests |
| 39 | `5:82091` | RTL-SHEET · View all · Moments · Business Network | `GET /widgets/M03/sources` | `RetailViewAllSheet` M03 | `RetailViewAllSheet` M03 Business Network | 18-title tests |
| 40 | `5:82177` | RTL-SHEET · View all · Moments · Open Commitments | `GET /widgets/M04/sources` | `RetailViewAllSheet` M04 Open Commitments (not People) | `RetailViewAllSheet` M04 | canonicalId M4→M04 tests |
| 41 | `5:82277` | RTL-SHEET · View all · Life · Current Business | `GET /widgets/L01/sources` | `RetailViewAllSheet` L01 Current Business | `RetailViewAllSheet` L01 | 18-title tests |
| 42 | `5:82359` | RTL-SHEET · View all · Life · Sales & Orders | `GET /widgets/L02/sources` — never Trading “Dealers & Channels” | `RetailViewAllSheet` L02 Sales & Orders | `RetailViewAllSheet` L02 | 18-title tests |
| 43 | `5:82467` | RTL-SHEET · View all · Life · Money Moving | `GET /widgets/L03/sources` | `RetailViewAllSheet` L03 | `RetailViewAllSheet` L03 Money Moving | 18-title tests |
| 44 | `5:82560` | RTL-SHEET · View all · Life · Operations / Stock | `GET /widgets/L04/sources` | `RetailViewAllSheet` L04 Operations / Stock | `RetailViewAllSheet` L04 | 18-title tests |
| 45 | `5:82661` | RTL-SHEET · View all · Memory · Monthly Memory | `GET /widgets/ME01/sources` | `RetailViewAllSheet` ME01 | `RetailViewAllSheet` ME01 Monthly Memory | 18-title tests |
| 46 | `5:82754` | RTL-SHEET · View all · Memory · Money Memory | `GET /widgets/ME02/sources` | `RetailViewAllSheet` ME02 | `RetailViewAllSheet` ME02 Money Memory | 18-title tests |
| 47 | `5:82846` | RTL-SHEET · View all · Memory · People & Activity | `GET /widgets/ME03/sources` — never “Fulfilment” | `RetailViewAllSheet` ME03 People & Activity | `RetailViewAllSheet` ME03 | canonicalId fulfilment→ME03 tests |
| 48 | `5:82927` | RTL-SHEET · View all · Memory · Patterns & Decisions | `GET /widgets/ME04/sources` | `RetailViewAllSheet` ME04 Patterns & Decisions | `RetailViewAllSheet` ME04 | 18-title tests |
| 49 | `5:83015` | RTL-PICKER · Date · Harbor Mart | Period `from`/`to` query on widget sources | Date picker on View-all / capture | `RetailViewAllSheet` custom period DatePickers | Period query reused from `ClientMarketingViewAll` |
| 50 | `5:83139` | RTL-PICKER · Month · Harbor Mart | Period presets THIS_MONTH / LAST_MONTH / … | Month chips | Period chips on View-all / Story config | Existing period tests |
| 51 | `5:83196` | RTL-PICKER · Date & time · Harbor Mart | `occurredAt` ISO-8601 on writes | Date-time on capture | `RetailCaptureForm` `occurredAt` | Existing occurredAt encoding |
| 52 | `5:83266` | RTL-SHEET · Switch Moment | Existing moment switcher — no Retail fork | Switch Moment sheet | Existing switch Moment | Existing shell tests |
| 53 | `5:83327` | RTL-STORY-CONFIG · IG · Create story | Story v3 start; mode `retail`, watermark `rtl-v3:{momentId}:{cutoff}:v{n}` | `OperatingStoryConfigSheet` + `StoryFlavor.RETAIL` | `OperatingStoryConfigSheet` flavor `RetailStory.flavor` (does not fall through to Trading `.default`) | `RetailStoryTests` flavor / watermark |
| 54 | `5:83397` | RTL-STORY-GENERATING · IG · Composing | `composeRetailStoreStoryPages` in progress | Story composing copy (`StoryFlavor.RETAIL`) | `TradingStoryExperience` + `RetailStory.flavor.composingLine` | `RetailStoryTests` flavor copy |
| 55 | `5:83430` | RTL-STORY-P1 · IG · THE BUSINESS MOMENT | P1 title from `composeRetailStoreStoryPages` | Retail Story P1 | `RetailStory.pages[0]` | P1–P8 chapter tests |
| 56 | `5:83489` | RTL-STORY-P2 · IG · A BUSINESS IN MOTION | P2 | Retail Story P2 | `RetailStory.pages[1]` | P1–P8 tests |
| 57 | `5:83574` | RTL-STORY-P3 · IG · WHAT THE BUSINESS EARNED | P3 `{ kind: RING, value, max: 100, unit: PERCENT }`; null value renders “—” never a zero; hero is Net sales | `StoryFlavor.RETAIL` ringChart + “Net sales” | `RetailStory` + `StoryRingChartModel.from` em dash | `RetailStoryTests` P3 RING “—” / Net sales |
| 58 | `5:83644` | RTL-STORY-P4 · IG · MONEY MOVING | P4 | Retail Story P4 | `RetailStory.pages[3]` | P1–P8 tests |
| 59 | `5:83710` | RTL-STORY-P5 · IG · THE WORK BEHIND IT | P5 | Retail Story P5 | `RetailStory.pages[4]` | P1–P8 tests |
| 60 | `5:83792` | RTL-STORY-P6 · IG · THE PEOPLE BEHIND IT | P6 | Retail Story P6 | `RetailStory.pages[5]` | P1–P8 tests |
| 61 | `5:83880` | RTL-STORY-P7 · IG · WHAT CARRIES FORWARD | P7 | Retail Story P7 | `RetailStory.pages[6]` | P1–P8 tests |
| 62 | `5:83978` | RTL-STORY-P8 · IG · THE STORY SO FAR | P8 | Retail Story P8 | `RetailStory.pages[7]` | P1–P8 tests |
| 63 | `5:84051` | RTL-STORY-SAVED · IG · Saved | Persisted story snapshot (mode `retail`, watermark `rtl-v3`) | Saved story state | `TradingStoryExperience` saved | Story snapshot tests / `RetailStoryTests` |
| 64 | `5:84105` | RTL-STORY-SHARE · IG · Share sheet | Share verb / hero **Net sales** | Share sheet `StoryFlavor.RETAIL` | `RetailStory.flavor.shareVerb` / `heroCaption` = “Net sales” | Share text contains “Net sales” |
| 65 | `70:27248` | RTL-SHEET · Search actions (hub) | Existing hub search over real Quick Adds | Hub search sheet | Hub search | Existing hub tests |
| 66 | `71:17938` | RTL-QA-STATE · Saving… → toast | In-flight save; draft-scoped `idempotencyKey` is reused on retry | `OperatingQaController` Saving | `OperatingQaController` + `RetailCaptureForm` | Idempotency preserved-until-success tests |
| 67 | `71:18293` | RTL-QA-STATE · Saved toast → hub | Top hub toast 4.2s; action “View” → Pulse; write failures never show Saved | `OperatingQaStates.showSaved` / Retail in toast set | `usesQaSavedToast` includes Retail; confirm-only banner dropped | Failed write never Saved (form rethrows / `onSaveFailed` only) |
| 68 | `71:18665` | RTL-QA-STATE · Discard changes? (overlay) | Client-only; discard rotates a fresh key | `OperatingQaOverlay` Discard | `OperatingQaOverlay` via `TradingCaptureSheetHost` | QA overlay coverage on manufacturing/trading + Retail host wiring |
| 69 | `71:18674` | RTL-QA-STATE · Permission denied (overlay) | Server 403 / permission `fieldErrors` | Permission overlay | `onSaveFailed` → permission overlay | Field-error mapping tests |
| 70 | `71:18682` | RTL-QA-STATE · Loading (overlay) | Projection / widget load | Loading overlay | Loading overlay | Existing QA state tests |
| 71 | `75:16791` | RTL-SHEET · Item browser | Masters catalogue browser for POS itemized cart | Item browser / SKU picker | `RetailCaptureForm` cart SKU picker | Tracked vs untracked line tests |
| 72 | `81:16608` | RTL-QA-STATE · Validation error (overlay) | Inline `fieldErrors`: `holdStatus`, `transferFromName`, `transferToName`, `quantity`, `channelName`, `counterpartyName`, `entryMode`, `paymentState` | `OperatingQaOverlay` Validation + inline errors | `RetailCaptureForm.fieldErrors` + `RetailCapture.fieldForServerMessage` | Validation mapping tests |
| 73 | `81:16616` | RTL-QA-02 · Record Purchase · invalid · missing required | Validation on required purchase fields — no Saved toast | Invalid purchase state | `RetailCaptureForm` validation | Validation overlay tests |
| 74 | `116:19757` | RTL-PICKER · Supplier · Harbor Mart | Supplier masters | Supplier picker | Counterparty / supplier field | Existing masters picker tests |
| 75 | `116:19821` | RTL-PICKER · Payee · Harbor Mart | Payee from masters / payments | Payee picker | Payment counterparty | Existing tests |
| 76 | `116:19885` | RTL-PICKER · Customer · Harbor Mart | Named customer required for credit / remaining balance | Customer picker | `counterpartyName` + credit validation | Named credit tests |
| 77 | `116:19948` | RTL-PICKER · Staff · Harbor Mart | Staff masters (`staffName`) | Staff picker | Existing staff field where present | Existing masters tests |
| 78 | `116:20011` | RTL-PICKER · Category · Harbor Mart | Expense / catalogue category | Category picker | Existing category field | Existing tests |
| 79 | `116:20119` | RTL-PICKER · Reason · Harbor Mart | Hold / stock / update reason | Reason picker | Park / stock notes | Existing tests |
| 80 | `116:20182` | RTL-PICKER · Stock reason · Harbor Mart | `stockReason` on STOCK / TRANSFER | Stock reason | Transfer / stock forms | Transfer tests |
| 81 | `116:20263` | RTL-PICKER · Current qty · Harbor Mart | On-hand qty from real stock, never a stub zero | Current qty | Quantity fields | quantity > 0 tests |
| 82 | `116:20344` | RTL-PICKER · Preview qty · Harbor Mart | Preview of posted quantity | Preview qty | Quantity fields | quantity tests |
| 83 | `116:20425` | RTL-PICKER · Decision · Harbor Mart | Approval / decision fields | Decision picker | APPROVAL / ISSUE fields | Existing tests |
| 84 | `118:26807` | RTL-PICKER · Location · Harbor Mart | Location masters for transfer / stock | From / To location pickers | `RetailCaptureForm` locationPicker | Transfer from≠to tests |
| 85 | `118:26878` | RTL-PICKER · Linked PO / purchase · Harbor Mart | Parent purchase / PO from real activity | Parent picker | `parentEventId` on related writes | Existing parent-picker tests |
| 86 | `118:26949` | RTL-PICKER · Reference · Harbor Mart | Payment / document reference | Reference field | Existing payment reference | Existing tests |
| 87 | `118:27020` | RTL-PICKER · Bill / print · Harbor Mart | Posted SALE list for reprint (`documentNumber`) | Reprint source picker | `RetailCaptureForm` reprintSources | `isPostedSaleForReprint` tests |
| 88 | `118:27091` | RTL-PICKER · Type · Harbor Mart | Event / master type chips | Type chips | Mode chips on Retail form | Copy tests |
| 89 | `118:27162` | RTL-PICKER · Channel · Harbor Mart | `channelName` from `life.channels` + contract | Channel / counter picker | `RetailCaptureForm` channelPicker + `fieldErrors.channelName` | Channel required tests |
| 90 | `118:27233` | RTL-PICKER · GST · Harbor Mart | GST flags from setup; P06 hidden when ≠ YES; PO never posts GST | GST picker / View GST | GST hidden P06; PO `taxMode=NONE` | P06 GST toggle + PO never-GST tests |
| 91 | `118:27304` | RTL-PICKER · Ship / deliver · Harbor Mart | Delivery / shipment fields when present | Ship / deliver picker | Existing delivery fields | Existing tests |
| 92 | `118:27375` | RTL-PICKER · Notify / title · Harbor Mart | Title / notification copy | Title field | `RetailCaptureForm` title | Existing tests |
| 93 | `118:27446` | RTL-PICKER · Date value · Harbor Mart | Date value for custom period / occurredAt | Date value picker | Date pickers | Existing period tests |
| 94 | `120:21965` | RTL-SHEET · View GST | GST position from real `gstPosition` / P06 sources — hidden when GST off | View GST sheet | P06 View-all / GST hidden state | P06 GST toggle tests |
| 95 | `120:22020` | RTL-SHEET · Scan / attach | Scan / attach into itemized cart (tracked SKU lookup) | Scan / attach | Itemized cart SKU add (barcode when master has one) | Tracked SKU line tests |

## Skipped row labels (26)

These are section annotations in Figma, not product UI. They are listed so the section inventory is complete; they have no Backend / Android / iOS / test surface.

| # | Node | Label |
|---|---|---|
| 1 | `252:22259` | Row label · Main tabs — Pulse, Moments, Life, Memory, Hub |
| 2 | `252:22260` | Row label · Setup |
| 3 | `252:22261` | Row label · Masters — invite, suppliers, catalogue, locations |
| 4 | `252:22262` | Row label · Master forms — new or edit supplier, add or edit location, create product or SKU, create stock item |
| 5 | `252:22263` | Row label · Quick Add · POS Sale — default, hold recall, quick amount |
| 6 | `252:22264` | Row label · Quick Add · Record Purchase — default, validation error |
| 7 | `252:22265` | Row label · Quick Add · Record Collection |
| 8 | `252:22266` | Row label · Quick Add · Record Payment |
| 9 | `252:22267` | Row label · Quick Add · Record Expense |
| 10 | `252:22268` | Row label · Quick Add · Stock Update |
| 11 | `252:22269` | Row label · Quick Add · Sales Order and Purchase Order |
| 12 | `252:22270` | Row label · Quick Add · Status / Assignment |
| 13 | `252:22271` | Row label · Quick Add · Budget / Target Revision |
| 14 | `252:22272` | Row label · Quick Add · Issue / Approval / Update |
| 15 | `252:22273` | Row label · Quick Add utilities — park bill, stock transfer, reprint receipt |
| 16 | `252:22274` | Row label · Quick Add · Save, discard and other states |
| 17 | `252:22275` | Row label · View all · Pulse |
| 18 | `252:22276` | Row label · View all · Moments |
| 19 | `252:22277` | Row label · View all · Life |
| 20 | `252:22278` | Row label · View all · Memory |
| 21 | `252:22279` | Row label · Stories — create, composing, chapters 1–8, saved, share |
| 22 | `252:22280` | Row label · App states — Pulse, Moments, Life, Memory loading |
| 23 | `252:22281` | Row label · Utility sheets — View GST, scan or attach, search actions, item browser, switch Moment |
| 24 | `252:22282` | Row label · Pickers · dates |
| 25 | `252:22283` | Row label · Pickers · people, category, reason and decision |
| 26 | `252:22284` | Row label · Pickers · values — quantity, location, linked PO, reference, bill, type, channel, GST, ship or deliver, notify, date value |

## Binding Retail rules

- Journey: **Stock → sell → collect → replenish → settle**.
- Order = commitment only; posted **Sale** owns revenue once; Collection/Payment allocate only (never duplicate facts).
- Quick amount ≠ SKU movement; itemized tracked SKU lines fulfil immediately and post one linked stock reduction; credit sales need a named customer.
- Parked bills are non-posting drafts on the existing operating-event / `OperatingContract` JSON (`parkedBillStatus`) — no new table and no new SQL migration.
- Capture: Android `RetailCapture` / `RetailCaptureSheets` / `RetailStoreActive`; iOS `RetailCapture` / `RetailCaptureForm` / `RetailViewAllSheet` / `RetailStory`. Trading Hold / Transfer / Reprint layouts are not opened for Retail.
- View-all titles are the Harbor Mart set above — never Trading “Dealers & Channels” or “Fulfilment”.

## Widget map (18 Harbor Mart widgets)

| Id | Title | Notes |
|---|---|---|
| P01 | Target & Budget | `GET /widgets/P01/sources` |
| P02 | Finance | `GET /widgets/P02/sources` |
| P03 | Payment Readiness | `GET /widgets/P03/sources` |
| P04 | Needs Attention | `GET /widgets/P04/sources` |
| P05 | Activity | `GET /widgets/P05/sources` |
| P06 | GST Position — hidden when GST ≠ YES | `GET /widgets/P06/sources` |
| M01 | My Retail Business | `GET /widgets/M01/sources` |
| M02 | People | `GET /widgets/M02/sources` |
| M03 | Business Network | `GET /widgets/M03/sources` |
| M04 | Open Commitments | `GET /widgets/M04/sources` |
| L01 | Current Business | `GET /widgets/L01/sources` |
| L02 | Sales & Orders | `GET /widgets/L02/sources` |
| L03 | Money Moving | `GET /widgets/L03/sources` |
| L04 | Operations / Stock | `GET /widgets/L04/sources` |
| ME01 | Monthly Memory | `GET /widgets/ME01/sources` |
| ME02 | Money Memory | `GET /widgets/ME02/sources` |
| ME03 | People & Activity | `GET /widgets/ME03/sources` |
| ME04 | Patterns & Decisions | `GET /widgets/ME04/sources` |

Pulse metric groups (when present): `ATTENTION`, `TARGET_BUDGET`, `PAYMENT_READINESS`, `FINANCE`, `ACTIVITY`, `GST`.

