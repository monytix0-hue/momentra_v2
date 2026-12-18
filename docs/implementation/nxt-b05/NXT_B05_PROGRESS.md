# NXT-B05 Progress — Retail Store V2.3 / V6.0

**No push.** Continues from B04.3 Gate A PASS (shared commercial foundation). Trading overall remains PARTIAL — not relabeled COMPLETE.

## Checkpoint

| Item | Status |
|---|---|
| B04.3 selective commit | Done — `11502ed7` `fix(business): verify commercial refunds concurrency and financial reconciliation` |
| Retail architecture lock | Done — counter-first; obsolete order/fulfilment/commitments blocked in Retail nav |
| Guided setup stages (Retail catalog) | Done — identity → model → categories → variants → locations → channels → payments → accounts → inventory → tax → opening → review |
| Android Fast Sell | Done — `RetailFastSellHost` / `RetailFastSellModel` → RecordSale |
| Android Retail Pulse / surfaces | Done — `RetailSurfaceHost` (Pulse/Moments/Life/Memory/Add) |
| Android Quick Sale | Done — preferred `QUICK_AMOUNT` from Retail tiles; Itemized uses `ITEMIZED` |
| iOS Fast Sell + surfaces | Done — Momentra_next parity hosts wired through `BusinessHost` |
| iOS Quick Sale preferred mode | Done — `preferredSalePurchaseMode` on `BusinessQuickAddHost` |
| Unit tests (Android) | Done — `RetailFastSellModelTest` 6/6 PASS |
| `compileDebugKotlin` | Done — BUILD SUCCESSFUL |
| iOS device / xcodebuild | NOT_EXECUTED (no macOS in this environment) |
| Stock receive / adjust / transfer + returns | Done — Moments/Pulse tiles → shared commands |
| Walk-in customer seed on Fast Sell open | Done — CreateCustomer if missing |
| Exit report / device visual fidelity | Pending (iOS/device NOT_EXECUTED) |

## Product decisions preserved

- Fast Sell is the primary counter path (browse → basket → checkout → next customer).
- Quick Sale is amount-only RecordSale — does not invent product lines.
- Itemized sale opens RecordSale with product lines mode.
- Customer orders, purchase orders, fulfilment, and commitments are absent from Retail navigation.
- Financial/inventory semantics reuse B04.3 shared commands (no independent Retail ledger).

## Key paths

- Android: `Mobile apps/APK_NXT/.../ui/business/Retail*.kt`, `BusinessHost.kt`, `BusinessQuickAddHost.kt`
- iOS: `Mobile apps/Momentra_next/.../Business/Retail*.swift`, `BusinessHost.swift`, `BusinessQuickAddHost.swift`
