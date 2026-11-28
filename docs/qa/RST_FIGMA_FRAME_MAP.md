# RST Figma Frame Map — Restaurant Food (`RESTAURANT_FOOD`)

Figma file `rknfN9EikSCdqmqXogR29o`, section **`5:86049` Restaurant · Spice Route**. Brand: Spice Route · tagline **Order. Serve. Collect.** Accent ember `#EA580C` (wine `#881337`) on canvas `#1C1917`.

Architecture: [BUSINESS_BACKEND.md](../architecture/BUSINESS_BACKEND.md). Sibling maps: [RTL_FIGMA_FRAME_MAP.md](RTL_FIGMA_FRAME_MAP.md), [MFG_FIGMA_FRAME_MAP.md](MFG_FIGMA_FRAME_MAP.md), [MTO_FIGMA_FRAME_MAP.md](MTO_FIGMA_FRAME_MAP.md). Honesty: [RESTAURANT_MISSING_APIS.md](../implementation/RESTAURANT_MISSING_APIS.md). Contract (Food / Restaurant column only): [Momentra_Retail_Food_Consumer_Integrated_Functional_UI_Analytics_Contract_v5.docx](../../reference/Momentra_Retail_Food_Consumer_Integrated_Functional_UI_Analytics_Contract_v5.docx).

Story: mode `restaurant`, watermark `rst-v3`, ember `#EA580C`, Share / hero **“Net sales”**. P3 is a RING; a missing target renders **“—”**, never a zero. There is no `SINCE_BEGINNING` period. Restaurant Story is used only for `RESTAURANT_FOOD` — Retail, Trading, Distribution, Marketing Client, Marketing Own, Standard Production, Made-to-Order, and Consumer Services Stories stay untouched.

Utilities are real APIs: **KOT Send** = `ORDER` + `kotAction=SEND` (no revenue/stock); **KOT Fire** = `UPDATE` + `kotAction=FIRE` (release `heldLines`, no revenue/stock); **KOT Reprint** = `GET /business/moments/:momentId/operating-events/:eventId/document?kind=KOT`, same `kotId` / `documentNumber`, `reprint: true`. Hub utilities are strictly `KOT_SEND`, `KOT_FIRE`, `KOT_REPRINT`, `PURCHASE_ORDER`. Leftover Trading Hold / Transfer / Reprint notices are not shown on Restaurant.

POS Sale is one sheet with three lanes: In-dining (`5:89019`, `tableName` + `covers`, optional `serviceCharge`), Cloud / aggregator (`5:89194`, `platformOrderId`; revenue posts now, platform settlement is a later Collection), Takeaway (`5:89359`, `packaging`). A quick amount never moves stock. Recipe auto-consumption stays excluded. Sales Order (Accepted / Preparing / Ready / Fulfilled / Cancelled → `PLACED` / `PREPARING` / `READY` / `COMPLETED` / `CANCELLED`) is split from Purchase Order (`orderSide: PURCHASE`, commitment, never posts GST).

Inventory (live `get_metadata` / section children, 26 Nov 2026 IST): **96 product frames** (including 4 `RST-APP-STATE` loading instances `5:94292`–`5:94295`, Pulse / Moments / Life / Memory) and **26 skipped row labels** (text annotations, not product UI). 96 + 26 = 122 direct children.

Every number on these surfaces comes from posted operating events or setup prefs. Empty states stay empty — we never fabricate zeros. This pass is **`RESTAURANT_FOOD` only**. Do not treat Retail Store or Consumer Service frames as Restaurant SoT. `TRADING_WHOLESALE`, `DISTRIBUTION_DEALERSHIP`, `CLIENT_CAMPAIGN`, `OWN_BUSINESS_CAMPAIGN`, `STANDARD_PRODUCTION`, `MADE_TO_ORDER`, `RETAIL_STORE`, and `CONSUMER_SERVICE` stay untouched.

| # | Node | Frame | Backend | Android | iOS | Tests |
|---|---|---|---|---|---|---|
| 1 | `5:86459` | RST-PULSE-v12 · Spice Route | operating-widget-service Pulse P01–P06 (hide P06 when gstTracking ≠ YES); real widget sources only; never fabricate zeros | RestaurantFoodActive + OperatingV12PulseScreen | OperatingV12PulseScreen via OperatingMomentHubView | BE widget tests; AND RestaurantFoodCaptureTest / iOS RestaurantCaptureTests GST toggle |
| 2 | `5:86892` | RST-HUB-v5 · Spice Route | operating-catalog.ts RESTAURANT_FOOD Quick Add hub; utilities strictly KOT_SEND, KOT_FIRE, KOT_REPRINT, PURCHASE_ORDER (not chrome-only) | OperatingV12Hub restaurant groups; no Hold/Transfer/Reprint tiles | OperatingV12HubScreen + TradingCaptureSheetHost → RestaurantCaptureForm; leftover HOLD/TRANSFER/REPRINT ignored | AND/iOS Quick Add + capture tests |
| 3 | `5:87134` | RST-QA-02 · Record Purchase | POST PURCHASE — real vendor masters, never demo amounts | Purchase capture in OperatingQuickSheet / restaurant | RestaurantCaptureForm PURCHASE | Capture posting tests |
| 4 | `5:87284` | RST-QA-03 · Record Collection | POST COLLECTION against open AR from paymentReadiness (cloud platform settlement is a later Collection) | Collection capture + empty state | RestaurantCaptureForm COLLECTION | Empty-state / payment-readiness tests |
| 5 | `5:87366` | RST-QA-04 · Record Payment | POST PAYMENT against open AP | Payment capture + empty state | RestaurantCaptureForm PAYMENT | Empty-state copy tests |
| 6 | `5:87441` | RST-QA-05 · Record Expense | POST SPEND | Expense capture | RestaurantCaptureForm SPEND | Capture posting tests |
| 7 | `5:87516` | RST-QA-06 · Stock Update | POST STOCK (amount null; location on contract). Never posts revenue. Recipe auto-consumption stays excluded. | Stock capture | RestaurantCaptureForm STOCK | Stock tests |
| 8 | `5:87592` | RST-QA-07 · Sales Order | POST ORDER orderSide=SALES; Accepted/Preparing/Ready/Fulfilled/Cancelled → PLACED/PREPARING/READY/COMPLETED/CANCELLED — commitment, not revenue | Sales Order capture | RestaurantCaptureForm ORDER | AND/iOS normalizeOrderStatus tests |
| 9 | `5:87800` | RST-QA-08 · Status / Assignment | POST UPDATE updateType=STATUS | Status capture | RestaurantCaptureForm STATUS | Capture posting tests |
| 10 | `5:87894` | RST-QA-09 · Budget / Target Revision | POST BUDGET / TARGET — revises setup, never fabricates a target | Budget / target capture | RestaurantCaptureForm BUDGET / TARGET | Widget / story target tests |
| 11 | `5:87963` | RST-QA-10 · Issue / Approval / Update | POST ISSUE / APPROVAL / UPDATE | Issue / approval capture | RestaurantCaptureForm ISSUE / APPROVAL | Capture posting tests |
| 12 | `5:88043` | RST-MOMENTS-v12 · Spice Route | Moments boards M01–M04 from operating-widget-service | OperatingV12MomentsScreen: My Restaurant, People, Business Network, Open Commitments | Same titles in OperatingV12MomentsScreen | 18-title tests |
| 13 | `5:88372` | RST-LIFE-v12 · Spice Route | Life boards L01–L04 | OperatingV12LifeScreen: Current Service, Sales & Orders, Money Moving, Operations / Stock | Same Spice Route titles (never Trading Current Business / Buyers & Channels / People & Activity on L4) | 18-title tests |
| 14 | `5:88696` | RST-MEMORY-v12 · Spice Route | Memory boards ME01–ME04 | OperatingV12MemoryScreen: Monthly / Money Memory, People & Activity (ME3), Patterns & Decisions | Same; ME3 code is ME3 not fulfilment (never Fulfilment Memory) | 18-title tests |
| 15 | `5:89019` | RST-QA-01-ALT · POS · In-dining | POST SALE; tableName + covers; optional serviceCharge JSON; quick amount never moves stock; itemized posts the bill; recipe auto-consumption excluded | Restaurant POS In-dining in OperatingQuickSheet | RestaurantCaptureForm SALE lane In-dining | AND/iOS POS In-dining draft + validation tests |
| 16 | `5:89194` | RST-QA-01-ALT · POS · Cloud | POST SALE with platformOrderId; revenue posts now; platform settlement is a later Collection; no double-counted fees | Restaurant POS Cloud | RestaurantCaptureForm SALE lane Cloud | AND/iOS Cloud draft / platformOrderId tests |
| 17 | `5:89359` | RST-QA-01-ALT · POS · Takeaway | POST SALE with packaging; quick amount never moves stock | Restaurant POS Takeaway | RestaurantCaptureForm SALE lane Takeaway | AND/iOS Takeaway packaging tests |
| 18 | `5:89520` | RST-QA-KOT · Send · In-dining | POST ORDER kotAction=SEND; no revenue/stock; orderStatus PLACED; heldLines on contract | KOT Send — not Trading Hold | RestaurantCaptureForm KOT_SEND via recordOperatingEvent | AND/iOS kotSendDraft tests |
| 19 | `5:89634` | RST-QA-KOT · Fire · In-dining | POST UPDATE kotAction=FIRE; release heldLines; no revenue/stock | KOT Fire — not Trading Transfer | RestaurantCaptureForm KOT_FIRE | AND/iOS kotFireDraft tests |
| 20 | `5:89724` | RST-QA-KOT · Reprint · Cloud | GET /operating-events/:id/document?kind=KOT; same kotId / documentNumber, reprint: true; never posts a new order | KOT Reprint — not Trading Reprint / not chrome-only | RestaurantCaptureForm KOT_REPRINT via getOperatingDocument | AND/iOS isValidKotReprint tests |
| 21 | `5:89814` | RST-QA-07-PO · Purchase Order | POST ORDER orderSide=PURCHASE — commitment, never posts a bill, stock, or GST | Purchase Order (split from Sales Order) | RestaurantCaptureForm PURCHASE_ORDER | isPurchaseOrder tests |
| 22 | `5:90028` | RST-MASTER · Create Menu Dish | POST operating master kind=MENU_DISH (restaurant chrome only; default kind stays PRODUCT outside restaurant) | OperatingMastersSheet MENU_DISH under restaurantChrome | TradingMastersSheetHost catalogue default MENU_DISH when subtype=RESTAURANT_FOOD | Existing masters tests |
| 23 | `5:90159` | RST-MASTER · Create Raw Material | Master write API for raw / ingredient items | Masters catalogue form | Masters form | Existing masters tests |
| 24 | `5:90285` | RST-MASTER · Invite & QR | Existing masters / invite APIs — no new table | TradingMastersSheet invite | TradingMastersSheetHost Invite tab | Existing masters tests |
| 25 | `5:90369` | RST-MASTER · Vendors | GET/POST/PATCH operating masters SUPPLIER / PRINCIPAL | Vendors tab | Masters principals tab | Existing masters tests |
| 26 | `5:90431` | RST-MASTER · Menu | Masters MENU_DISH (plus existing PRODUCT/SKU rows) | Menu / catalogue tab under restaurantChrome | Masters catalogue; kinds include MENU_DISH only for restaurant | Existing masters tests |
| 27 | `5:90539` | RST-MASTER · Stations | Masters STATION (default kind stays WAREHOUSE outside restaurant chrome) | Stations / locations tab under restaurantChrome | Masters locations default STATION when subtype=RESTAURANT_FOOD | Existing masters tests |
| 28 | `5:90612` | RST-SETUP-v6 · Spice Route | Existing setup prefs / GST flags — no new migration (never V030/V103) | Restaurant setup | Existing setup sheets | GST YES/NO toggle tests |
| 29 | `5:91165` | RST-FORM · New / Edit Vendor | Master write API | New/Edit vendor form | Masters form | Existing masters tests |
| 30 | `5:91262` | RST-FORM · Add / Edit Station | Master write API kind=STATION | Add/Edit station form | Masters form | Existing masters tests |
| 31 | `5:91345` | RST-SHEET · View all · Pulse · Target & Budget | GET /widgets/P01/sources — no fabricated zeros | RestaurantViewAllSheet P01 | RestaurantViewAllSheet P01 Target & Budget | 18 Spice Route title + P06 GST tests |
| 32 | `5:91446` | RST-SHEET · View all · Pulse · Needs Attention | GET /widgets/P04/sources — no fabricated zeros | RestaurantViewAllSheet P04 | RestaurantViewAllSheet P04 Needs Attention | 18 Spice Route title + P06 GST tests |
| 33 | `5:91555` | RST-SHEET · View all · Pulse · Payment Readiness | GET /widgets/P03/sources — no fabricated zeros | RestaurantViewAllSheet P03 | RestaurantViewAllSheet P03 Payment Readiness | 18 Spice Route title + P06 GST tests |
| 34 | `5:91644` | RST-SHEET · View all · Pulse · Finance | GET /widgets/P02/sources — no fabricated zeros | RestaurantViewAllSheet P02 | RestaurantViewAllSheet P02 Finance | 18 Spice Route title + P06 GST tests |
| 35 | `5:91737` | RST-SHEET · View all · Pulse · Activity | GET /widgets/P05/sources — no fabricated zeros | RestaurantViewAllSheet P05 | RestaurantViewAllSheet P05 Activity | 18 Spice Route title + P06 GST tests |
| 36 | `5:91831` | RST-SHEET · View all · Pulse · GST Position | GET /widgets/P06/sources — hidden when gstTracking ≠ YES — no fabricated zeros | RestaurantViewAllSheet P06 | RestaurantViewAllSheet P06 GST Position | 18 Spice Route title + P06 GST tests |
| 37 | `5:91927` | RST-SHEET · View all · Moments · My Restaurant | GET /widgets/M01/sources — no fabricated zeros | RestaurantViewAllSheet M01 | RestaurantViewAllSheet M01 My Restaurant | 18 Spice Route title + P06 GST tests |
| 38 | `5:92028` | RST-SHEET · View all · Moments · People | GET /widgets/M02/sources — no fabricated zeros | RestaurantViewAllSheet M02 | RestaurantViewAllSheet M02 People | 18 Spice Route title + P06 GST tests |
| 39 | `5:92135` | RST-SHEET · View all · Moments · Business Network | GET /widgets/M03/sources — no fabricated zeros | RestaurantViewAllSheet M03 | RestaurantViewAllSheet M03 Business Network | 18 Spice Route title + P06 GST tests |
| 40 | `5:92230` | RST-SHEET · View all · Moments · Open Commitments | GET /widgets/M04/sources — no fabricated zeros | RestaurantViewAllSheet M04 | RestaurantViewAllSheet M04 Open Commitments | 18 Spice Route title + P06 GST tests |
| 41 | `5:92328` | RST-SHEET · View all · Life · Current Service | GET /widgets/L01/sources — no fabricated zeros | RestaurantViewAllSheet L01 | RestaurantViewAllSheet L01 Current Service | 18 Spice Route title + P06 GST tests |
| 42 | `5:92422` | RST-SHEET · View all · Life · Sales & Orders | GET /widgets/L02/sources — no fabricated zeros | RestaurantViewAllSheet L02 | RestaurantViewAllSheet L02 Sales & Orders | 18 Spice Route title + P06 GST tests |
| 43 | `5:92531` | RST-SHEET · View all · Life · Money Moving | GET /widgets/L03/sources — no fabricated zeros | RestaurantViewAllSheet L03 | RestaurantViewAllSheet L03 Money Moving | 18 Spice Route title + P06 GST tests |
| 44 | `5:92624` | RST-SHEET · View all · Life · Operations / Stock | GET /widgets/L04/sources — no fabricated zeros | RestaurantViewAllSheet L04 | RestaurantViewAllSheet L04 Operations / Stock | 18 Spice Route title + P06 GST tests |
| 45 | `5:92725` | RST-SHEET · View all · Memory · Monthly Memory | GET /widgets/ME01/sources — no fabricated zeros | RestaurantViewAllSheet ME01 | RestaurantViewAllSheet ME01 Monthly Memory | 18 Spice Route title + P06 GST tests |
| 46 | `5:92829` | RST-SHEET · View all · Memory · Money Memory | GET /widgets/ME02/sources — no fabricated zeros | RestaurantViewAllSheet ME02 | RestaurantViewAllSheet ME02 Money Memory | 18 Spice Route title + P06 GST tests |
| 47 | `5:92922` | RST-SHEET · View all · Memory · People & Activity | GET /widgets/ME03/sources — no fabricated zeros | RestaurantViewAllSheet ME03 | RestaurantViewAllSheet ME03 People & Activity | 18 Spice Route title + P06 GST tests |
| 48 | `5:93015` | RST-SHEET · View all · Memory · Patterns & Decisions | GET /widgets/ME04/sources — no fabricated zeros | RestaurantViewAllSheet ME04 | RestaurantViewAllSheet ME04 Patterns & Decisions | 18 Spice Route title + P06 GST tests |
| 49 | `5:93113` | RST-PICKER · Date · Spice Route | Occurred-at / date on real writes | Date chips in restaurant capture | RestaurantCaptureForm date field | Capture tests |
| 50 | `5:93237` | RST-PICKER · Month · Spice Route | Period query on widget sources / story range | Month period on View-all / Story | RestaurantViewAllSheet + TradingStoryExperience period chips (no SINCE_BEGINNING) | Story period tests |
| 51 | `5:93294` | RST-PICKER · Date & time · Spice Route | occurredAt ISO-8601 on POST | Date-time field | RestaurantCaptureForm occurredAt | Capture tests |
| 52 | `5:93364` | RST-SHEET · Switch Moment | Existing moment switch — no restaurant-specific API | Hub switch Moment | Existing hub switch | Existing hub tests |
| 53 | `5:93425` | RST-STORY-CONFIG · IG · Create story | Story v3 start; mode restaurant, watermark rst-v3:{momentId}:{cutoff}:v{n} | OperatingStoryConfigSheet + StoryFlavor.RESTAURANT | OperatingStoryConfigSheet flavor RestaurantStory.flavor (does not fall through to Trading .default); startTradingStoryPreview mode=restaurant | RestaurantStoryTests flavor / watermark |
| 54 | `5:93495` | RST-STORY-GENERATING · IG · Composing | composeRestaurantStoryPages in progress (restaurant-story-v3.ts) | Story composing copy (StoryFlavor.RESTAURANT) | TradingStoryExperience + RestaurantStory.flavor.composingLine | RestaurantStoryTests flavor copy |
| 55 | `5:93528` | RST-STORY-P1 · IG · THE BUSINESS MOMENT | P1 title from composeRestaurantStoryPages | Restaurant Story P1 | RestaurantStory.pages[0] | P1–P8 chapter tests |
| 56 | `5:93587` | RST-STORY-P2 · IG · A BUSINESS IN MOTION | P2 | Restaurant Story P2 | RestaurantStory.pages[1] | P1–P8 tests |
| 57 | `5:93672` | RST-STORY-P3 · IG · WHAT THE BUSINESS EARNED | P3 { kind: RING, value, max: 100, unit: PERCENT }; null value renders “—” never a zero; hero is Net sales | StoryFlavor.RESTAURANT ringChart + “Net sales” | RestaurantStory + StoryRingChartModel.from em dash | RestaurantStoryTests P3 RING “—” / Net sales |
| 58 | `5:93742` | RST-STORY-P4 · IG · MONEY MOVING | P4 | Restaurant Story P4 | RestaurantStory.pages[3] | P1–P8 tests |
| 59 | `5:93808` | RST-STORY-P5 · IG · THE WORK BEHIND IT | P5 | Restaurant Story P5 | RestaurantStory.pages[4] | P1–P8 tests |
| 60 | `5:93890` | RST-STORY-P6 · IG · THE PEOPLE BEHIND IT | P6 | Restaurant Story P6 | RestaurantStory.pages[5] | P1–P8 tests |
| 61 | `5:93978` | RST-STORY-P7 · IG · WHAT CARRIES FORWARD | P7 | Restaurant Story P7 | RestaurantStory.pages[6] | P1–P8 tests |
| 62 | `5:94076` | RST-STORY-P8 · IG · THE STORY SO FAR | P8 | Restaurant Story P8 | RestaurantStory.pages[7] | P1–P8 tests |
| 63 | `5:94149` | RST-STORY-SAVED · IG · Saved | Saved story preview / persist APIs | Story saved chrome | TradingStoryExperience save path + RestaurantStory.flavor | Story tests |
| 64 | `5:94203` | RST-STORY-SHARE · IG · Share sheet | Share pack; hero / verb “Net sales” | Share sheet (StoryFlavor.RESTAURANT.shareVerb) | RestaurantStory.shareText / flavor.shareVerb “Net sales” | RestaurantStoryTests share / Net sales |
| 65 | `5:94292` | RST-APP-STATE · Pulse · Loading | Existing projection load — no fabricated zeros while loading | V12 Pulse loading chrome | OperatingMomentHubView loading | Existing hub loading |
| 66 | `5:94293` | RST-APP-STATE · Moments · Loading | Existing projection load — no fabricated zeros while loading | V12 Moments loading chrome | OperatingMomentHubView loading | Existing hub loading |
| 67 | `5:94294` | RST-APP-STATE · Life · Loading | Existing projection load — no fabricated zeros while loading | V12 Life loading chrome | OperatingMomentHubView loading | Existing hub loading |
| 68 | `5:94295` | RST-APP-STATE · Memory · Loading | Existing projection load — no fabricated zeros while loading | V12 Memory loading chrome | OperatingMomentHubView loading | Existing hub loading |
| 69 | `70:27495` | RST-SHEET · Search actions (hub) | Filters the real Quick Add hub tiles (no new API) | OperatingV12Hub search | OperatingV12HubScreen searchBar | Hub utility filter tests |
| 70 | `71:18690` | RST-QA-STATE · Saving… → toast | Draft-scoped Idempotency-Key on POST; Saved toast 4.2s View → Pulse | OperatingQaStates Saving | OperatingQaStates.saving + usesQaStates / usesQaSavedToast for restaurant; key rotates only after success | OperatingQaStatesTests + RestaurantCaptureTests idempotency |
| 71 | `71:19007` | RST-QA-STATE · Saved toast → hub | Hub toast after successful write; View opens Pulse | OperatingHubSavedToast 4.2s | OperatingHubSavedToast via usesQaSavedToast | OperatingQaStatesTests savedToastSeconds |
| 72 | `71:19341` | RST-QA-STATE · Discard changes? (overlay) | No write; discards unsaved draft | OperatingQaStates Discard | OperatingQaController discard overlay | OperatingQaStatesTests discard |
| 73 | `71:19350` | RST-QA-STATE · Permission denied (overlay) | 401/403 → Permission; nothing posted | OperatingQaStates Permission | OperatingQaStates.stateForFailure + overlay | OperatingQaStatesTests forbidden |
| 74 | `71:19358` | RST-QA-STATE · Loading (overlay) | In-flight GET (KOT Reprint) / still reaching the server; Wait keeps the sheet open | OperatingQaStates Loading | OperatingQaState.loading + RestaurantCaptureForm onLoadingStarted for KOT Reprint | OperatingQaStatesTests loading |
| 75 | `75:16862` | RST-SHEET · Menu browser | Reads real MENU_DISH / catalogue masters | Menu browser in POS / KOT lines | RestaurantCaptureForm menu masters picker | Existing masters / capture tests |
| 76 | `81:16793` | RST-QA-STATE · Validation error (overlay) | Client + server fieldErrors: serviceCharge, kotId, heldLines, counterpartyName, channelName, paymentState — shown inline and on the Validation overlay | OperatingQaOverlay fieldErrors | OperatingQaOverlay fieldErrors + RestaurantCaptureForm inline errors; failed restaurant writes rethrow / onSaveFailed (Consumer Services untouched) | RestaurantCaptureTests validation + fieldForServerMessage |
| 77 | `81:16801` | RST-QA-02 · Record Purchase · invalid · missing required | Validation blocks POST; nothing written | Purchase validation footer | RestaurantCaptureForm validation + OperatingQaOverlay | Validation tests |
| 78 | `116:21271` | RST-PICKER · Supplier · Spice Route | Real vendor masters | Supplier picker | RestaurantCaptureForm counterparty on Purchase / Payment | Capture tests |
| 79 | `116:21335` | RST-PICKER · Payee · Spice Route | Real payee / vendor | Payee picker | RestaurantCaptureForm payment payee | Capture tests |
| 80 | `116:21399` | RST-PICKER · Customer · Spice Route | Named customer required when a balance remains (PAY_LATER) | Customer picker | RestaurantCaptureForm counterparty + fieldCounterparty | Named-customer validation tests |
| 81 | `116:21462` | RST-PICKER · Staff · Spice Route | staffName on contract when assigned | Staff picker | RestaurantCaptureForm / STATUS assignee | Capture tests |
| 82 | `116:21525` | RST-PICKER · Category · Spice Route | expenseCategory on SPEND | Category picker | RestaurantCaptureForm expense | Capture tests |
| 83 | `116:21633` | RST-PICKER · Reason · Spice Route | Reason / note on real writes | Reason picker | RestaurantCaptureForm note | Capture tests |
| 84 | `116:21696` | RST-PICKER · Stock reason · Spice Route | stockReason / stockAction on STOCK | Stock reason picker | RestaurantCaptureForm STOCK | Stock tests |
| 85 | `116:21777` | RST-PICKER · Current qty · Spice Route | quantity on STOCK / KOT / itemized lines from real masters | Qty field | RestaurantCaptureForm quantity | Capture tests |
| 86 | `116:21858` | RST-PICKER · Preview qty · Spice Route | Preview of entered quantity — not a stock post by itself | Qty preview | RestaurantCaptureForm qty preview | Capture tests |
| 87 | `116:21939` | RST-PICKER · Decision · Spice Route | Decision / approval action on real ISSUE/APPROVAL writes | Decision picker | RestaurantCaptureForm approval | Capture tests |
| 88 | `118:27517` | RST-PICKER · Table / covers · Spice Route | tableName + covers JSON on SALE / ORDER / KOT Send (optional table map deferred) | Table / covers picker | RestaurantCaptureForm tableName / covers | POS In-dining validation tests |
| 89 | `118:27588` | RST-PICKER · Bill / print · Spice Route | Document preview for a posted bill / KOT — GET only | Bill / print picker | RestaurantCaptureForm / KOT reprint preview | isValidKotReprint tests |
| 90 | `118:27659` | RST-PICKER · Platform · Spice Route | Cloud / aggregator channel + platformOrderId | Platform picker | RestaurantCaptureForm Cloud lane | Cloud POS tests |
| 91 | `118:27730` | RST-PICKER · Order id · Spice Route | platformOrderId required on Cloud POS | Order id picker | RestaurantCaptureForm platformOrderId | Cloud validation tests |
| 92 | `118:27801` | RST-PICKER · Time · Spice Route | Service / ticket time on occurredAt | Time picker | RestaurantCaptureForm occurredAt | Capture tests |
| 93 | `118:27872` | RST-PICKER · Packaging · Spice Route | packaging JSON on Takeaway POS | Packaging picker | RestaurantCaptureForm packaging | Takeaway POS tests |
| 94 | `118:27943` | RST-PICKER · Phone · Spice Route | Optional party phone on a named customer / vendor master — not a stub | Phone field | Masters / counterparty extras | Existing masters tests |
| 95 | `120:22109` | RST-SHEET · View GST | Reads real GST position (P06 sources) when gstTracking=YES; hidden otherwise; never fabricates zeros | View GST sheet | RestaurantViewAllSheet P06 / GST visibility | P06 GST toggle tests |
| 96 | `120:22164` | RST-SHEET · Scan / attach | Optional evidenceUrl on a real write — no demo attachments | Scan / attach sheet | RestaurantCaptureForm / existing attach chrome | Capture tests |

## Skipped row labels (26)

These are Figma section annotations (text), not product UI. They are listed so the inventory stays complete; nothing is implemented against the label nodes themselves.

| # | Node | Label |
|---|---|---|
| 1 | `252:22285` | Row label · Main tabs — Pulse, Moments, Life, Memory, Hub |
| 2 | `252:22286` | Row label · Setup |
| 3 | `252:22287` | Row label · Masters — invite, vendors, menu, stations |
| 4 | `252:22288` | Row label · Master forms — new or edit vendor, add or edit station, create menu dish, create raw material |
| 5 | `252:22289` | Row label · Quick Add · POS — in-dining, cloud, takeaway |
| 6 | `252:22290` | Row label · Quick Add · KOT — send, fire, reprint |
| 7 | `252:22291` | Row label · Quick Add · Record Purchase — default, validation error |
| 8 | `252:22292` | Row label · Quick Add · Record Collection |
| 9 | `252:22293` | Row label · Quick Add · Record Payment |
| 10 | `252:22294` | Row label · Quick Add · Record Expense |
| 11 | `252:22295` | Row label · Quick Add · Stock Update |
| 12 | `252:22296` | Row label · Quick Add · Sales Order and Purchase Order |
| 13 | `252:22297` | Row label · Quick Add · Status / Assignment |
| 14 | `252:22298` | Row label · Quick Add · Budget / Target Revision |
| 15 | `252:22299` | Row label · Quick Add · Issue / Approval / Update |
| 16 | `252:22300` | Row label · Quick Add · Save, discard and other states |
| 17 | `252:22301` | Row label · View all · Pulse |
| 18 | `252:22302` | Row label · View all · Moments |
| 19 | `252:22303` | Row label · View all · Life |
| 20 | `252:22304` | Row label · View all · Memory |
| 21 | `252:22305` | Row label · Stories — create, composing, chapters 1–8, saved, share |
| 22 | `252:22306` | Row label · App states — Pulse, Moments, Life, Memory loading |
| 23 | `252:22307` | Row label · Utility sheets — View GST, scan or attach, search actions, menu browser, switch Moment |
| 24 | `252:22308` | Row label · Pickers · dates |
| 25 | `252:22309` | Row label · Pickers · people, category, reason, quantity and decision |
| 26 | `252:22310` | Row label · Pickers · values — table or covers, bill, platform, order id, time, packaging, phone |

## Binding Food rules

- Journey: **Order → prep → ready → fulfill → bill posted → collect**.
- Order / KOT / Status ≠ revenue; the posted **Sale (bill)** owns revenue once; Collection / Payment allocate only.
- Cloud / aggregator bills post revenue now; platform settlement is a later Collection; fees are not double-counted.
- A quick amount never moves stock. Recipe auto-consumption is excluded in v5.
- Spoilage and aggregator fees must not duplicate facts. Shared commercial core — do not fork `money()`.
- Optional table name + covers as JSON only (no table map / seat billing). Optional `serviceCharge` JSON if entered; otherwise show “—” / Unavailable. Split tender is deferred.
- Hub utilities stay KOT Send / Fire / Reprint + Purchase Order.
- P06 GST Position is included for Restaurant and hidden when `gstTracking !== 'YES'`. View-all loads `GET /widgets/:id/sources` only.
- Default catalogue / location kinds stay `PRODUCT` / `WAREHOUSE` outside restaurant chrome; Menu is `MENU_DISH`, Stations are `STATION` only under `RESTAURANT_FOOD`.
- Deferred: Consumer Services, table maps, recipe auto-consumption, cash-drawer / shift, KDS / printer hardware, aggregator commission policy, V030 / V103.
- Empty analytics = Unavailable, never a fabricated zero.

## Widget map (18 Spice Route widgets)

| Id | Title | Surface | Notes |
|---|---|---|---|
| P01 | Target & Budget | Pulse | Real sources; no fabricated target |
| P02 | Finance | Pulse | Posted sales / collections only |
| P03 | Payment Readiness | Pulse | Open AR / AP |
| P04 | Needs Attention | Pulse | Real attention rows |
| P05 | Activity | Pulse | Posted activity |
| P06 | GST Position | Pulse | Hidden when `gstTracking ≠ YES` |
| M01 | My Restaurant | Moments | Never Trading “Current Business” |
| M02 | People | Moments |  |
| M03 | Business Network | Moments | Never Trading “Buyers & Channels” |
| M04 | Open Commitments | Moments |  |
| L01 | Current Service | Life | Never “Kitchen & Floor Today” / Trading “Current Business” |
| L02 | Sales & Orders | Life | Never “Channels / Covers” / “Buyers & Channels” |
| L03 | Money Moving | Life |  |
| L04 | Operations / Stock | Life | Never Trading “People & Activity” on L4 |
| ME01 | Monthly Memory | Memory | Closed periods |
| ME02 | Money Memory | Memory |  |
| ME03 | People & Activity | Memory | Code `ME3`, never “Kitchen Fulfilment Memory” / “Fulfilment Memory” |
| ME04 | Patterns & Decisions | Memory | Never “People & Patterns” |

## Tokens / palette

Ember accent `#EA580C` on stone / canvas `#1C1917`. Wine hero `#881337`. iOS `OperatingSheetTheme.restaurant` / `OperatingV12Theme.restaurantFood()` / `RestaurantEmber`. Android `BusinessTokens.restaurant*` / `StoryFlavor.RESTAURANT`.

