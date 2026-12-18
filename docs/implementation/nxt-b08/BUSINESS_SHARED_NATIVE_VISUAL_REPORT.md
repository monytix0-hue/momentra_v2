# Business Shared Modules — Native Visual Report (NXT-B08)

## Unified Obsidian tokens (preserved in hosts)

| Token | Hex |
|---|---|
| Canvas | `#101012` |
| Navigation chrome | `#19191C` |
| Context switcher | `#25252B` |
| Neutral controls | `#242428` |
| Elevated surfaces | `#2C2C30` |
| Business accent | `#00DCA0` |
| Primary text | `#F5F5F7` |
| Secondary text | `#A8ABB3` |
| Brand accent | `#FF9B32` |

## Entry points

- Android: `BusinessSharedModulesHost.kt` via BusinessHost SharedModules overlay (company workspace action — **not** a new permanent bottom tab).
- iOS: `BusinessSharedModulesHost.swift` via BusinessHost `sharedModules` overlay / overview button.

Tabs: Action Center · Connected · Search · Intel · Reports/Docs (honest Unavailable where blocked).

## Device verification

| Platform | Compile | Unit | Device journeys | HTML vs screenshot |
|---|---|---|---|---|
| Android (A059) | PASS assembleDebug | PARTIAL | **NOT_EXECUTED** | **NOT_EXECUTED** |
| iOS / macOS | Source complete | — | **NOT_EXECUTED** | **NOT_EXECUTED** |

APK SHA-256: see `evidence/ANDROID_APK_SHA256.txt`.

Source parity ≠ runtime acceptance. No device lock bypass.
