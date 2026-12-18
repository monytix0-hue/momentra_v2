# TRADING_PULSE_LIFE_MEMORY_REPORT

**Date:** 2026-12-18

## Native hosts

| Surface | Android | iOS |
|---|---|---|
| Router | `TradingSurfaceHost.kt` | `TradingSurfaceHost.swift` |
| Pulse | `TradingPulseSurface.kt` | `TradingPulseSurface.swift` |
| Moments | `TradingMomentsSurface.kt` | `TradingMomentsSurface.swift` |
| Life | `TradingLifeSurface.kt` | `TradingLifeSurface.swift` |
| Memory | `TradingMemorySurface.kt` | `TradingMemorySurface.swift` |
| Model | `TradingProjectionModel.kt` | `TradingProjectionModel.swift` |

`BusinessMomentLanding` dispatches `TRADING_DISTRIBUTION` by `ShellDestination`.

## Data policy

- Live reads wired: capabilities, channels, obligations, approval-queue (role-gated), parties, products, categories, locations
- Null projection slots → explicit unavailable / insufficient-data (no invented revenue, cash, stock valuation)
- Distribution / GST widgets capability-gated
- Memory Story: `TradingStoryEntryContract` (`pageCount=8`, `available=false`) — full export **B09**

## Device visual verification

NOT_EXECUTED (screenshots pending A059 / iOS simulator).
