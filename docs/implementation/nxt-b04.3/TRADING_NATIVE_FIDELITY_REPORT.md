# TRADING_NATIVE_FIDELITY_REPORT — NXT-B04.3

## Android (APK_NXT)

| Item | Status |
|---|---|
| Compile / unit tests | PASS (`:app:testDebugUnitTest` results present) |
| Assemble debug APK | PASS |
| SHA-256 | `6a472acb55b94a084858cc19daf4f7b01ce1c7cf3378bbad1f1250bcb6d07567` |
| A059 availability | AVAILABLE (`00158357G000049` / model A059) |
| APK install on A059 | PASS (streamed install Success) |
| Interactive journeys / screenshots vs HTML | NOT_EXECUTED — device lockscreen (`mDreamingLockscreen=true`); no unlock bypass |
| Emulator | Not used as A059 substitute for hardware acceptance |

## iOS (Momentra_next)

| Item | Status |
|---|---|
| SwiftUI source parity (Trading Quick Add / surfaces) | PRESENT on disk; request/response models aligned with B04.1/B04.2 |
| macOS build / simulator | NOT_EXECUTED (Linux host; no xcodebuild) |
| Device visual acceptance | NOT_EXECUTED |

## Screen mapping vs Trading V5.0 HTML (source review)

| Priority surface | Native implementation | Fidelity note |
|---|---|---|
| Itemized sale/purchase | `BusinessQuickAddHost` + `TradingQuickAddEngine` multi-line | Source COMPLETE; device visual NOT_EXECUTED |
| Category / subcategory browse | Master-data sheets + product pickers | Source PRESENT |
| Product variants | Partial — base product lines; variant matrix not full V5 HTML | PARTIAL |
| Multi-line transactions | Implemented | Source COMPLETE |
| Customer / supplier selection | Party pickers on Quick Add | Source COMPLETE |
| Orders & fulfilment | Orders widgets + CreateCustomer/SupplierOrder + Dispatch/Receive | Source COMPLETE |
| Collections / payments | CollectMoney / PaySomeone forms | Source COMPLETE |
| Returns / refunds | ReturnGoods form; financial refund = CorrectOrReverse (not auto) | Source PRESENT; refund UX may need explicit chrome |
| Inventory / locations | Master data + transfer/adjust/dispatch | Source COMPLETE |
| Pulse financial/ops widgets | `TradingPulseSurface` + live trading-pulse | Source COMPLETE; targets unavailable |
| Moments planning | Surface host + gated Change a plan / Share update | GATED for write |
| Life entity profiles | `TradingLifeSurface` | Source PRESENT |
| Memory historical | `TradingMemorySurface` | Source PRESENT; Story → B09 |

**Rule honored:** generic `TradingSurfaceHost` summary cards are hosts that open typed Quick Add / widget detail panels — not accepted as standalone replacements for detailed prototype forms where forms exist.
