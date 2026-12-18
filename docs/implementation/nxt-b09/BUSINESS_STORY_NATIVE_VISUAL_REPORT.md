# Business Story — Native Visual Report

## Tokens

| Token | Value | Use |
|---|---|---|
| Story canvas | `#100F20` | Full-screen Story viewer |
| Story surface | `#29203E` | Cards / panels |
| Story accent | `#FFCF71` | Heroes, progress, CTAs |
| Story muted | `#C5B8D8` | Supporting copy |
| Shell canvas | `#101012` | Unified Obsidian around Memory |
| Business accent | `#00DCA0` | Shell chrome only — Stories not recolored mint |

## Interactions implemented

- Full-screen viewer over Memory
- Previous / next
- Page progress bars
- Page indicator `n / 8`
- Close / system back → Memory
- View sources / Save / Share
- Safe area padding

## Not implemented (absent from approved design)

- Autoplay, music, unsolicited animation loops

## Visual acceptance

| Platform | Result |
|---|---|
| Android page gallery vs HTML | **NOT_EXECUTED** (no A059/emulator capture this session) |
| iOS simulator/device | **NOT_EXECUTED** (Linux host; `xcodebuild` unavailable) |
| Source parity Android ↔ iOS | **PASS** (matching catalogs/composers/hosts) |

Source parity is **not** runtime acceptance.
