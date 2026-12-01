# Trading Quick Add Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement all ten Trading Quick Add corrections consistently in iOS, Android, and the TypeScript API without changing unrelated business verticals or double-posting money and stock.

**Architecture:** Keep the existing SwiftUI and Compose capture sheets, shared operating masters, command validation, and read projections. Use small mirrored policies for field visibility and source selection; the backend remains authoritative for source eligibility and remaining balances. Preserve existing implementations where they already meet the requirements instead of rebuilding them.

**Tech Stack:** Swift/SwiftUI, Kotlin/Jetpack Compose, TypeScript/Express, pg/Postgres, XCTest, JUnit, Node test runner.

**Spec:** The ten user requirements, normalized below in this document. No separate design approval or clarification round is required to write this plan; implementation has not started.

## Global Constraints

- Scope is Trading (`TRADING_WHOLESALE`). Shared changes must preserve Distribution, Retail, Marketing, and Manufacturing behavior.
- Keep iOS and Android shells in parity.
- Preserve all existing uncommitted work. Inspect the current diff before implementation; do not reset or replace whole capture files.
- No commits, pushes, deployments, or migration execution without a separate user request.
- No edits to secrets, generated design outputs, or generated API clients.
- Commands write facts; projections read them. Order commitments are not sales, purchases, receipts, payments, or stock movements.
- Use existing API enum values and decimal/money handling. Display labels may differ from wire values.
- No database migration is planned. If a durable field is genuinely missing, first prefer the existing contract/payload schema and serialization path; any migration must follow FRDS ordering rules.
- Do not automatically reclassify historical suppliers as buyers based on names.

## Interpretation decisions

These are implementation defaults, not additional user requirements:

1. “Seller” means Supplier; “buyer” means Customer/Buyer. Preserve existing wire kinds `SUPPLIER` and `BUYER` plus supported aliases.
2. “Remove Delivery from order” removes the Delivery mode/action chip, not the expected-delivery date of a commitment. The separate Delivery Quick Add remains.
3. Purchase uses supplier-facing language: **Supplier**, **Paid now**, **Fully received**, **Partially received**, **Receive later**, **Quantity received now**, **Receipt due date**. It follows sale's conditional structure without calling a supplier a customer.
4. The purchase payment-state typo is interpreted as **Part paid / Pay later**; receipt-state conditions are **Partially received / Receive later**.
5. Quick cost is amount-only and never receives stock. Receipt controls belong to Itemized only. Keep the existing backend rule requiring a named supplier for every purchase; do not weaken it for fully paid purchases.
6. Collection and Payment settle posted invoices/payables, not bare commitments. Selecting an order reference must resolve to its eligible posted sale/purchase documents; unbilled orders cannot be collected or paid through these flows.
7. Likewise, an order appearing as return/delivery context must resolve to an eligible posted sale/purchase before posting a financial reversal or physical movement. An unexecuted commitment is not returnable stock or a credit invoice.
8. Expense payees are custom names persisted by saved expense records and suggested only in Record Expense. They are not automatically created as buyers or suppliers. The payable itself still appears in Record Payment.
9. Removing visible Title inputs does not remove required API titles: derive a purchase title from its supplier/items and use the selected item name for stock, preserving existing item-key semantics.

## Verified starting points

- Android `PartyMasterSection.kt` and `OperatingMastersSheet.kt` already contain Suppliers/Buyers sections and section-driven creation kinds. iOS `TradingMastersSheetHost.swift` and `DistributionMasterExtras.swift` contain equivalent wiring. Item 1 therefore needs end-to-end verification and targeted fixes, not a second party model.
- Both platforms already have `TradingOrderSheetPolicy` and `TradingSaleSheetPolicy`. iOS order commitment is already below the item editor; the Delivery order chip is already excluded by policy.
- iOS sale has both an early Open orders link and a later Open orders field. Remove duplication rather than adding another control.
- Purchase layouts currently offer only two receipt states and omit the required remaining-payment due-date controls in the Trading branch.
- iOS stock currently has Title and a duplicate Stock quantity input. Its quantity hero precedes Item.
- Collection/Payment currently put amount before source. Android's non-Trading collection branch already demonstrates a balance summary that can be reused without changing that vertical's behavior.
- Client return eligibility accepts orders, but backend `validateReturn` currently accepts only SALE/PURCHASE. Do not leave a picker that offers a source the API will always reject.
- Backend purchase validation already requires supplier and unpaid-balance due date, supports `PART_RECEIVED`, and accepts purchase-order linkage. Shipment validation currently permits generic ORDER/SALE/PURCHASE parents without explicit direction validation.
- These observations come from source inspection, not device verification. No tests have been run for this plan.

## Normalized specification and acceptance criteria

| # | Flow | Required behavior on both apps |
|---|---|---|
| 1 | Support & Management → Suppliers & buyers | Separate Suppliers and Buyers sections, independent lists, role-specific New/Save actions; buyer saves as buyer and is available in customer-facing pickers. |
| 2 | Order → Customer / Supplier order | Item and unit price precede Commitment amount. Suggest quantity × unit price plus saved lines without overwriting a deliberate manual amount. No Delivery mode chip. |
| 3 | Sale → Quick amount / Itemized | Exactly one Open orders selector immediately below mode chips; above Item when itemized and above amount when quick. Only eligible customer/sales-side orders. |
| 4 | Customer / Supplier return | Returnable source above Item/amount. Customer direction offers sale-side sources only; supplier direction offers purchase-side sources only. Changing direction clears incompatible source and derived values. |
| 5 | Purchase | Itemized begins with Open purchase orders before Item. GST asks whether supplier is within/outside state. No Title input. Payment and receipt conditions follow the matrix below. Supplier enabled and required. |
| 6 | Record collection | Open invoices first, remaining balance next, editable Collection amount after it. Selecting a source proposes remaining amount, not original total. |
| 7 | Record payment | Open payables first, remaining balance next, editable Payment amount after it. Selecting a source proposes remaining amount. Retain expense payables as well as purchases. |
| 8 | Record expense → Quick / Detailed | Payee enabled/shown only for Part paid or Pay later. Free-text custom entry with previous expense-only suggestions; no buyer/supplier master suggestions. |
| 9 | Stock → Set current / Add / Reduce | Item → SKU helpers → UOM → Quantity → remaining fields. No Title input, no second Stock quantity control. Keep zero valid for Set current only. |
| 10 | Delivery → Outgoing / Incoming | Source immediately after direction chips, before quantity. Outgoing says Sale source and is sale-side only; Incoming says Purchase source and is purchase-side only. |

### Purchase state matrix

| Condition | Visible/enabled fields | Payload and validation |
|---|---|---|
| Paid | Supplier; no partial payment amount or payment due date | `paymentState=PAID`; do not submit stale partial-payment fields |
| Part paid | Supplier, Paid now, Payment due date | `PART_PAID`; 0 < paid now < total; due date required |
| Pay later | Supplier, Payment due date | `PAY_LATER`; paid now is zero; due date required |
| Itemized + Fully received | Receipt status; no partial quantity or receipt due date | `receiptState=RECEIVED`; receive full eligible quantity once |
| Itemized + Partially received | Quantity received now, Receipt due date | `PART_RECEIVED`; 0 < received < ordered; remainder stays pending |
| Itemized + Receive later | Receipt due date | `AWAITING`; receive zero now |
| Quick cost | No receipt status, received quantity, or receipt due date | Amount/payable only; no inventory movement |

Payment due date and receipt due date are separate values. Switching a state must exclude inactive values from submission even if a draft retains them for editing convenience. For multiple items, receipt quantities must be explicit per line in compatible units; do not silently spread a global quantity across unrelated products.

## File map

### Android — existing files to modify only as needed

Base: `apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/`

- `OperatingQuickSheet.kt`: capture ordering, conditional fields, source selection, draft-to-command construction.
- `OperatingMastersSheet.kt`, `PartyMasterSection.kt`, `TradingMasterCopy.kt`: party section visibility, create/edit role, labels.
- `OperatingLovOptionBuilders.kt`, `OperatingLovKindMatch.kt`, `OperatingLovCatalog.kt`, `SearchableOperatingLovSheet.kt`: source/party filtering and expense-only custom entry.
- `OperatingPartsBrowserSheet.kt`: open-orders browser eligibility; prevent the browser from bypassing picker filtering.
- `TradingOrderSheetPolicy.kt`, `TradingSaleSheetPolicy.kt`, `TradingReturnableSources.kt`: reuse and extend current policies.
- `DistributionCaptureValidation.kt`, `TradingCaptureValidation.kt`, `TradingQuickAddCopy.kt`: conditional validation and accurate summaries.

### iOS — existing files to modify only as needed

Base: `momentra/momentra/Shell/BusinessOperating/`

- `TradingCaptureLayouts.swift`: all Trading capture bodies, draft construction, submit and selection handling.
- `TradingMastersSheetHost.swift`, `DistributionMasterExtras.swift`: existing party sections and role-specific saves.
- `OperatingLovOptionBuilders.swift`, `OperatingLovCatalog.swift`, `SearchableOperatingLovSheet.swift`: picker eligibility/custom payees.
- `TradingOrderSheetPolicy.swift`, `TradingSaleSheetPolicy.swift`, `TradingReturnableSources.swift`: mirrored policies.
- `DistributionCaptureValidation.swift`: client validation, including Trading server-error mapping.
- `../BusinessActive/TradingQuickAddCopy.swift`: summaries, labels, empty states.

### Backend — existing files to modify only as needed

Base: `backend/typescript/src/modules/business/`

- `operating-trading-contract.ts`: authoritative purchase, settlement, return, and shipment validation.
- `operating-retail-contract.ts`: shared contract type/parser if receipt line/date serialization requires extension; preserve other verticals.
- `operating-masters.ts`: verify buyer/supplier round trip and avoid unnecessary schema changes.
- `business-projection.ts`, `trading-facts.ts`: authoritative remaining-source data and expense-only suggestions if current projection fields are insufficient.
- `operating-gst.ts`, `operating-gst-states.ts`: reuse calculation/state resolution; do not create a second GST implementation.

### Small new policy/test files

Create mirrored `TradingQuickAddPolicy.kt` / `TradingQuickAddPolicy.swift` in the Android/iOS bases above, and `TradingQuickAddPolicyTest.kt` / `TradingQuickAddPolicyTests.swift` in their existing test directories. Keep this helper limited to purchase visibility, settlement prefill, and inactive-field normalization; do not move entire screens into a new abstraction.

## Review Focus

1. Direction or entry-mode switches leave a previously valid source/quantity attached → clear incompatible derived state and reject forged direction mismatches (Tasks 3, 4, 7).
2. Another device settles/returns/receives the source after the picker loads → refresh on rejection and enforce latest remaining value on save (Tasks 3, 5, 7).
3. Partially received multi-item orders contain different UOMs → no aggregate quantity silently allocated across products (Task 4).
4. Paid → Part paid → Paid or Itemized → Quick retains hidden data → inactive values cannot post money/stock (Tasks 4, 6).
5. Shared picker or validator changes leak into Distribution/other verticals or across companies → scope queries, filters, and behavior explicitly (Tasks 1, 6, 8).

## Implementation tasks

Each task follows a red/green cycle: add the listed regression cases, run the focused tests and confirm the relevant failure, make the smallest change, then rerun. If existing code already passes a requirement, keep it and add/retain coverage rather than forcing a change.

### Task 1 — Verify and complete separate buyer/supplier sections (item 1)

**Files:** Android `OperatingMastersSheet.kt`, `PartyMasterSection.kt`, `OperatingLovKindMatch.kt`; iOS `TradingMastersSheetHost.swift`, `DistributionMasterExtras.swift`, `OperatingLovOptionBuilders.swift`; backend `operating-masters.ts` only if round-trip verification exposes a defect.

**Interfaces:** Preserve existing `PartyMasterSection.createKind` and master `kind` strings. Suppliers create `SUPPLIER`, Buyers create `BUYER`; preserve supported aliases when editing unless the user explicitly changes role.

- [ ] Add cases to Android `TradingMasterCopyTest.kt`, iOS `TradingMasterExtrasTests.swift`, and backend `operating-masters.test.ts`: create buyer → reload → buyer list only; create supplier → supplier list only; edit buyer preserves kind; identical display names do not merge IDs; company A masters do not appear in company B.
- [ ] Run the focused tests and record which cases fail versus already pass.
- [ ] Fix entry-point subtype gating, selected-section propagation, save serialization, and role-specific picker filtering only where failing. Do not infer a new historical role from the party name.
- [ ] Rerun tests; manually verify both sections from Support & Management, not just the reusable form.

### Task 2 — Finish order and sale layout parity (items 2–3)

**Files:** Both capture layouts, existing order/sale policies, Android `OperatingPartsBrowserSheet.kt`, both LOV option builders.

**Interfaces:** Preserve commitment-prefill methods and manual-override tracking. Sale source selection sets the existing parent event ID and uses sales-side order eligibility.

- [ ] Extend `TradingOrderSheetPolicyTest.kt` / `TradingOrderSheetPolicyTests.swift`: only Customer order/Supplier order chips; 2 × 125 proposes 250; adding a 50 line proposes 300; deliberate 275 override survives recalculation.
- [ ] Extend `TradingSaleSheetPolicyTest.kt` / `TradingSaleSheetPolicyTests.swift`: one Open orders entry, sales-side only, no duplicate below Item or near payment fields.
- [ ] Run these tests; verify existing behavior before altering it.
- [ ] Put Commitment amount after unit price/item editor on both order variants; keep Expected delivery date. Remove duplicate iOS Open orders control and ensure one top selector in both sale modes. Preserve optional direct sale without order.
- [ ] Rerun tests and inspect rendered field order in Quick amount and Itemized on both platforms; helper tests alone do not prove visual order.

### Task 3 — Make return sources direction-safe and saveable (item 4)

**Files:** Both capture layouts, `TradingReturnableSources` twins, both LOV builders; backend `operating-trading-contract.ts`, projection/facts files if needed.

**Interfaces:** `returnDirection` remains `CUSTOMER`/`SUPPLIER`; posted return parent remains SALE/PURCHASE. An order label may group/link eligible posted children but is not itself the reversal parent.

- [ ] Extend client returnable-source tests and backend `operating-trading-quickadds.test.ts`: Customer excludes purchases/supplier orders; Supplier excludes sales/customer orders; cancelled/rejected/exhausted sources excluded; unbilled order not selectable; fulfilled order resolves to the proper posted child; switching direction clears parent and source-derived amount/lines.
- [ ] Add tests for a fully paid sale that still has returnable value and for prior returns reducing eligibility. Returnability is not the unpaid invoice balance.
- [ ] Run tests; align picker and backend eligibility rather than weakening the backend to accept an unposted commitment.
- [ ] Keep Returnable source above item/amount; use authoritative remaining return quantity/value, not merely positive original activity amount. If absent, add optional remaining-return fields to the projection and handwritten DTOs, with older-client-safe defaults.
- [ ] Rerun tests, including stale-source rejection after another return and server enforcement for wrong-direction IDs.

### Task 4 — Complete purchase structure and conditional states (item 5)

**Files:** Both capture layouts, new mirrored `TradingQuickAddPolicy` helpers, both client validators, both LOV builders, quick-add copy, backend trading contract and contract parser as needed.

**Interfaces:** Reuse `entryMode`, `paymentState`, `receivedAmount`, payment due date, `receiptState`, `quantityReceived`, goods due date, `taxJurisdiction`, and `placeOfSupply`. Policy helpers expose `purchaseFields(itemized: Bool/Boolean, paymentState: String, receiptState: String)` returning flags `showPaidNow`, `showPaymentDue`, `showReceiptState`, `showReceivedQty`, `showReceiptDue`; wire enums, not localized labels, drive decisions.

- [ ] Add policy/serialization tests for every purchase-matrix row and every payment × receipt combination. Assert stale partial amount and goods data are omitted when inactive.
- [ ] Extend backend quick-add tests: 1,000 purchase / 300 paid → one linked payment and 700 payable; 10 units / 4 received → 4 stock, 6 pending; partial quantity zero/equal-to-total/greater-than-total rejected; receipt due required when receipt is pending; Quick cost adds no stock.
- [ ] Add mixed-unit multi-line receipt tests. Use existing per-line receipt representation if available; otherwise extend the contract/parser and handwritten DTOs with optional per-line received quantities before enabling multi-line partial receipt. No guessed cross-line allocation.
- [ ] Run focused client/backend tests.
- [ ] Add Open purchase orders above Item for Itemized, filtered to eligible purchase-side commitments; prefill only unexecuted lines. Remove visible Title and generate a valid API title. Keep Supplier enabled and required in all purchase states.
- [ ] Implement the matrix, separate payment and receipt dates, inline field errors, and normalized payloads. Update footer totals to show actual remaining payable and goods status.
- [ ] Show **Supplier location: Within state / Outside state** when GST capture applies; map to `INTRA`/`INTER`, prefill from known supplier/business states, and retain existing rate/include-GST controls. Do not fabricate an outside-state name when unknown; validate or collect actual state if the contract requires it.
- [ ] Add GST assertions: taxable 1,000 at 18% exclusive → 90 CGST + 90 SGST within state or 180 IGST outside state; GST disabled adds no new mandatory control. Rerun all Task 4 tests.

### Task 5 — Source-first collections and payments (items 6–7)

**Files:** Both capture layouts, both LOV builders, new quick-add policy twins; backend trading contract/projection tests.

**Interfaces:** Use the selected `paymentReadiness` row's current remaining `amount`, not original `total`. `settlementPrefill(sourceChanged: Bool/Boolean, current: String, previousSuggestion: String?, remaining: String) -> String` returns remaining when source changes or current is blank/still the previous suggestion, otherwise preserves the edited current amount.

- [ ] Add mirrored policy tests: original 1,000 / prior settlement 300 proposes 700; editing to 200 remains 200 during same-source refresh; switching to a different source with 450 remaining proposes 450; clearing source clears source-derived amount and party.
- [ ] Add backend tests for receivable/payable separation, purchase and expense payables, rejection of bare orders, and over-allocation against latest remaining balance.
- [ ] Run focused tests.
- [ ] Render Open invoices/Open payables first, then read-only remaining balance, then the editable Collection amount/Payment amount. Derive party from source; don't silently retain an unrelated previously selected party. Remove duplicate amount-entry controls for the same field.
- [ ] Ensure order references resolve to posted documents and do not treat commitment estimates as money owed. Refresh source data and display a field error after stale-balance rejection; never silently increase the entered payment.
- [ ] Rerun tests; verify 200 collection/payment against 700 leaves 500 without creating a new sale/purchase.

### Task 6 — Isolate custom expense payees (item 8)

**Files:** Both capture layouts, both LOV catalogs/builders/searchable sheets, client validators; backend expense validation/projection as necessary.

**Interfaces:** Add an expense-specific picker kind `EXPENSE_PAYEE` rather than globally redefining `PAYEE` used by other screens. Saved expense `counterpartyName` is the durable suggestion source. Suggestions use only authorized expense records in the current scope, trimmed and deduplicated case-insensitively.

- [ ] Add client picker tests: supplier/buyer master names absent; saved expense custom names present; new custom name accepted; blank name rejected when payable; other verticals' PAYEE behavior unchanged.
- [ ] Add tests for Paid → Part paid → Paid: payee visible only in unpaid states; hidden stale payee/due/partial values do not change the paid submission. Add cross-company isolation test.
- [ ] Run focused tests.
- [ ] Place custom Payee under Payment state for both Quick/Detailed, enabled for Part paid/Pay later only. Preserve a same-named supplier only if independently entered on an expense; do not use that master as the suggestion source.
- [ ] Use existing expense history projection if complete; otherwise expose scoped expense-payee suggestions from the backend read layer rather than relying on a truncated activity page or device-only storage. Do not add PAYEE to party master kinds just for this feature.
- [ ] Rerun tests and verify the saved expense payable remains selectable in Record Payment with its custom payee.

### Task 7 — Stock ordering and directional deliveries (items 9–10)

**Files:** Both capture layouts and LOV builders; backend `operating-trading-contract.ts`, `trading-facts.ts` / projection if remaining-quantity data is missing.

**Interfaces:** Stock still submits item identity through existing item/master fields and title where required. Delivery keeps existing direction wire values; its parent resolves to eligible posted SALE for outgoing or PURCHASE for incoming.

- [ ] Add client tests for one stock quantity control and item/UOM/quantity order; payload has selected item title without user title entry. Test Set current=0 accepted; Add/Reduce=0 rejected.
- [ ] Add backend/client delivery cases: outgoing cannot choose purchase; incoming cannot choose sale; cancelled/exhausted documents excluded; wrong-direction forged parent rejected; changing direction clears source/derived quantity; delivered/received amount cannot exceed current remaining.
- [ ] Run focused tests.
- [ ] Reorder stock fields, remove Title and Stock quantity duplicates, preserve location/reason/date. Do not replace stock title with a generic “Stock update” because it is used in item matching.
- [ ] Move Sale source/Purchase source immediately below delivery-direction chips and before quantity. Apply the same filtering to every picker/browser entry point and empty-state check.
- [ ] Enforce direction and remaining quantity in backend validation. Resolve order context to posted children; delivery changes stock only once and never posts sale/purchase/settlement money. Verify incoming delivery adds only the previously unreceived portion of a partially received purchase.
- [ ] Rerun tests, including stale remaining quantity after another delivery.

### Task 8 — Full parity and regression verification (all ten items)

**Files:** Existing test suites; new mirrored policy tests; no production changes except fixes identified by verification.

- [ ] From `backend/typescript`, run `npx tsc --noEmit` and `npx tsx --test tests/operating-trading-quickadds.test.ts tests/operating-trading-projection.test.ts tests/operating-masters.test.ts tests/trading-facts-m01-m18.test.ts`, then `npm test`.
- [ ] From `apk`, run `./gradlew :app:testDebugUnitTest` and `./gradlew :app:assembleDebug`. Record environment/build failures separately from test assertion failures.
- [ ] On macOS, inspect `xcodebuild -list -project momentra/momentra.xcodeproj`, then run the app's configured XCTest target/scheme on an available simulator. This Linux environment cannot verify an iOS app build; do not claim otherwise or assume the widget scheme runs app tests.
- [ ] On both apps, exercise each acceptance row from its actual Quick Add entry point; verify focus/scroll order, conditional fields, disabled save reasons, source switching, empty states, and persisted reload.
- [ ] Exercise one complete chain: supplier order → partial-received/part-paid purchase → remaining incoming delivery → remaining payment; and customer order → sale → outgoing delivery → partial collection → return. Check money/stock projections after each command for no double counting.
- [ ] Smoke-test Distribution and other consumers of shared picker/validation helpers. Review API authorization scope and stale-source enforcement.
- [ ] Compare the final diff with the initial working tree; preserve unrelated edits. Report tests passed, failures, and unverified device/platform steps. Do not commit or deploy.

## Suggested implementation sequence

1. Party-role verification and existing order/sale coverage (Tasks 1–2).
2. Return-source agreement and purchase contract/field parity (Tasks 3–4).
3. Source-first settlement and expense-only payees (Tasks 5–6).
4. Stock/delivery completion and end-to-end verification (Tasks 7–8).

Keep API and native changes for each behavior in the same reviewable task. The plan is complete when all ten acceptance rows have coverage and both platform checks are recorded, not merely when the chips have been rearranged.
