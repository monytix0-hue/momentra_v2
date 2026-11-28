# DST Figma Frame Map

Distribution · Metro Distribution frames in file `rknfN9EikSCdqmqXogR29o`.

Authority: [Moment Story v3 Unified Design + Backend Contract](../../reference/Momentra_Trading_Distribution_Moment_Story_v3_Unified_Design_Backend_Contract%20(1).docx) — Pulse / Moments / Life / Memory / Story share M01–M18; Dist changes labels and §06 emphasis only (UAT T17).

| Surface | Node | Frame | Code path (Android / iOS) |
|---|---|---|---|
| Pulse | `5:4890` | DST-PULSE-v12 · Metro Distribution | `DistributionActive`+`OperatingV12Screens` / `OperatingMomentHubView`+`OperatingV12Screens` |
| Moments | `5:5198` | DST-MOMENTS-v12 · Metro Distribution | same |
| Life | `5:5483` | DST-LIFE-v12 · Metro Distribution | same |
| Memory | `5:5777` | DST-MEMORY-v12 · Metro Distribution (+ Generate Story) | same → Story v3 `mode=distribution` |
| Hub | `5:6336` | DST-HUB-v11 · Metro Distribution | `DistributionQuickAddHub` / Dist hub in `OperatingMomentHubView` |

Tokens: `color.domain.distribution.screens.{pulse,moments,life,memory,quickAdd}` in `design/tokens/business.tokens.json`.

Contract §06 Dist emphasis:

- P1–P2: supplier procurement → receipt → channel deliveries → settlement
- P3: multi-buyer / channel mix and order execution
- P4: supplier payments + customer collections
- P5: PO, inbound receipts, multi-product outward
- P6–P7: principals/suppliers, buyers/channels, inbound/outbound queues

Story entry (Memory): Generate Business Story → options → preview → P1–P8 → save → share (same APIs as Trading).

## Capture LOV / picker sheets (DST-PICKER + DST-SHEET)

Same role as Trading pickers in [TRD_FIGMA_FRAME_MAP.md](TRD_FIGMA_FRAME_MAP.md) (`232:22291`–`232:22295` + utilities). Opened from Dist/Trading Quick Add via `SearchableOperatingLovSheet` / browser sheets — **not** the 18 View-all board sheets.

**Skip (canvas row labels only):** `243:22286`–`243:22290`.

| Group | Node | Frame | Code |
|---|---|---|---|
| People / channels / terms | `118:20480` | Customer | `OperatingLovKind.CUSTOMER` / BUYER |
| | `118:20548` | Staff | `STAFF` |
| | `43:17210` | Payee | `PAYEE` |
| | `43:16885` | Channel / route | `CHANNEL` |
| | `118:20616` | Payment terms | `PAYMENT_TERMS` |
| | `43:16820` | Payment method | `PAYMENT_METHOD` |
| Documents / pending | `43:16501` | Open invoices | `OPEN_INVOICES` |
| | `43:16565` | Open payables | `OPEN_PAYABLES` |
| | `43:16629` | Returnable sources | `RETURNABLE` |
| | `43:16693` | Pending deliveries | `PENDING_DELIVERIES` |
| | `43:16757` | Pending requests | `PENDING_REQUESTS` |
| | `36:15726` | Open orders | `OPEN_ORDERS` + browser `OperatingBrowserKind.OpenOrders` |
| Catalogue / location / ref | `118:20756` | Product | `PRODUCT` |
| | `43:17080` | UOM | `UOM` |
| | `118:28334` | Location | `LOCATION` |
| | `118:28264` | Reference / carrier | `CARRIER` |
| | `5:8508` | SKU browser | `OperatingPartsBrowserSheet` Parts (Dist chrome) |
| | `5:8568` | Batch FEFO | `OperatingBrowserKind.Batch` |
| Reasons / types / notes | `118:20686` | Reason | `REASON` |
| | `43:16950` | Stock reason | `STOCK_REASON` |
| | `43:17015` | Return reason | `RETURN_REASON` |
| | `43:17145` | Expense type | `EXPENSE_TYPE` |
| | `118:28404` | Note | `NOTE` |
| Amounts / qtys | `123:22054` | Amount now | `AMOUNT_NOW` |
| | `123:22119` | Document amount | `DOCUMENT_AMOUNT` |
| | `123:22184` | Line qty | `LINE_QTY` |
| | `123:22249` | Price | `PRICE` |
| | `123:22314` | Stock qty | `STOCK_QTY` |

Shared kit: APK `OperatingLovCatalog` + `OperatingLovOptionBuilders` + `SearchableOperatingLovSheet`; iOS `OperatingLovCatalog` + `OperatingLovOptionBuilders` + `SearchableOperatingLovSheet` + `OperatingPartsBrowserSheet`. Live rows from `GET …/operating` projection/masters; seed catalogs when prefs empty. No new write APIs.

## Quick Add bottom sheets (DST-QA-01…08)

Frames on Page 1 of `rknfN9EikSCdqmqXogR29o`. Sheets share the Trading capture shell — APK `OperatingCaptureSheet` (`distribution = true`) / iOS `TradingCaptureForm` (`isDistribution`). Copy SoT: APK `DistributionQuickAddCopy.kt` ↔ iOS `DistributionQuickAddCopy.swift`. Inline validation: `DistributionCaptureValidation` (both platforms) mirrors backend `validateTradingWrite` (`operating-trading-contract.ts`). Save: `POST /v1/business/moments/:id/operating-events` (revise = `PATCH …/:eventId` via `revisesEventId`), idempotency key scoped to the draft (retry reuses it, rotated after success).

| QA | Node | Frame | What is wired |
|---|---|---|---|
| DST-QA-01 Sale | `5:7126` | Record Sale · Bottom sheet | Context line, Received / Part paid / Pay later chips, sticky `saleFooter` ("Part paid · ₹90,000 stays in AR") |
| | `44:17332` | Record Sale · Received | Received → anonymous allowed, "Received · ₹… settled · no AR" |
| | `5:12203` | Record Sale · Pay later | Customer (M), due date |
| | `5:11955` | Record Sale · Itemized | Lines + delivery status (Fully / Partial / Later — no stock post) |
| | `44:17493` | Prefilled from SO-88 | Open orders picker → `parentEventId` |
| | `34:16767` | Validation error (Pay later) | Red field error "Customer is required for Pay later — anonymous only for fully received sales." + sticky "N fields need attention · draft kept"; backend returns the same message |
| DST-QA-02 Purchase | `5:7204` | Bottom sheet (Quick cost) | WHY `purchaseWhyQuick` — payable only, no stock |
| | `5:12093` | Itemized | WHY `purchaseWhyItemized` — stock only for received qty |
| | `44:17646` | Prefilled from PO-2204 | Open orders picker |
| DST-QA-03 Collection | `5:7277` | Bottom sheet | Open invoices (M), method LOV (`43:16820`), UPI ref / cheque no. (M for UPI & Cheque) → contract `paymentMethod` / `paymentReference` |
| | `39:15815` | Empty · no open AR | "NOTHING TO COLLECT" card + sticky "Nothing to allocate"; save blocked |
| DST-QA-04 Payment | `5:7331` | Bottom sheet | Open payables (M), method + reference as QA-03 |
| | `44:17101` | Empty · nothing open | "NOTHING TO PAY" card + sticky "Nothing to record" |
| DST-QA-05 Expense | `5:7384` | Bottom sheet (Quick) | Expense type (M); payee (M) when a balance remains; UPI/Cheque reference |
| | `5:12276` | Detailed | `expenseSubcategory` + `purpose` on the contract |
| DST-QA-06 Stock | `5:7447` | Bottom sheet | Sticky "Prior 184 → +16 → 200 pc" (prior = on-hand of the picked SKU); reasons gain `loss` (needs approval) + `expiry`; backend stamps `priorQuantity` on SET |
| DST-QA-07 Return | `5:6770` | Bottom sheet (Customer) | Returnable source (M), reason (M); sticky "Credit ₹… · +qty unit to stock" |
| | `5:12352` | Supplier return | Sticky "Debit ₹12,000 · +10 pc to stock" |
| | `44:17159` | Empty · nothing open | "NOTHING TO RETURN" card |
| DST-QA-08 Budget / Target | `5:6839` | Bottom sheet | Preview card "PREVIEW · V2 → V3 · OCT 2026", previous → new, delta; footnote "v3 replaces v2 · prior kept"; contract `budgetPeriodKind = MONTH` |

Unchanged by this pass (approved): QA-09…12, HOLD (`5:8214`), TRANSFER (`5:8328`), REPRINT (`5:8418`); SHIPMENT / DELIVERY sheets kept as-is; no void endpoint.

## Quick Add states (DST-QA-STATE) — Distribution + Trading only

Restaurant and Retail keep their own confirm flows.

| State | Node | Copy | Behaviour |
|---|---|---|---|
| Saved toast → hub | `34:16289` (toast `34:16855`) | "Saved · posted once" / "Pulse · Moments · Life · Memory updated" / **View** | Shown on the hub after save; View switches the shell to Pulse (APK `OperatingToastHost.onAction` → `selectBottomDestination(PULSE)`; iOS `OperatingHubSavedToast` → `onOpenPulse`) |
| Validation | `81:16461` | "Can't save yet" · Close / Back to hub | Client validation failure or backend 400 |
| Saving | `71:17930` | "Saving…" · Wait / Back to hub | Back to hub closes the sheet; the save finishes in the background and the toast lands on the hub (a background failure shows on the hub) |
| Permission | `71:17922` | "Permission denied … on this Moment" · Close / Back to hub | 401 / 403 / role errors |
| Discard | `71:17913` (DST twin `34:16757`) | "Discard this entry?" · Keep editing / Discard | Close / swipe with unsaved changes (iOS: `interactiveDismissDisabled` while dirty or saving) |

Code: APK `OperatingQaStates.kt` (`OperatingQaController`, `OperatingQaOverlay`) + `OperatingHubSavedToast` in `OperatingToast.kt`; hubs `DistributionQuickAdds.kt` / `TradingQuickAdds.kt`. iOS `OperatingQaStates.swift` (controller, overlay, toast) hosted by `TradingCaptureSheetHost`; toast in `OperatingMomentHubView`.

## Master forms (DST-MASTER / DST-FORM)

Extras live in `operating_master.payload` (no migration — backend `DISTRIBUTION_MASTER_PAYLOAD_KEYS`); PATCH merges the form over the stored payload so retail keys survive.

| Form | Node | Fields wired |
|---|---|---|
| Principals & dealers (list) | `5:7600` | List + New / Edit |
| New / Edit Principal or Dealer | `5:7799` | GST registration (Registered / **Composition** / Unregistered / Not sure → `gstRegistration`), phone, email, payment terms (Cash / NET 15 / 30 / 45), address, preferred, status |
| Warehouses & routes (list) | `5:7742` | List + New / Edit |
| Add / Edit Warehouse or Route | `5:7890` | In-charge / route lead, invoice printer, status |
| Catalogue & SKU (list) | `5:7660` | List + New / Edit; iOS also lists price lists here |
| Create SKU | `5:7969` | Category chips, pack / case size, status (+ existing unit, prices, HSN, GST) |
| Create price list | `5:8094` | Name, channel, valid from / to, GST rate, status, per-SKU prices → `POST /v1/companies/:id/operating-price-lists` |
| Invite & QR | `5:7516` | Unchanged |

Code: APK `OperatingMastersSheet.kt` + `DistributionMasterCopy.kt`; iOS `TradingMastersSheetHost.swift` + `DistributionMasterExtras.swift`.
