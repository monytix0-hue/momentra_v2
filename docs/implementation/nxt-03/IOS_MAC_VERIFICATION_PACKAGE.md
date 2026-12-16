# IOS_MAC_VERIFICATION_PACKAGE

## NOT_EXECUTED on Linux
- Xcode build
- Simulator launch
- XCTest
- Authentication / navigation / screenshot / visual regression

This HTML-parity pass added catalogue chrome, Plus Jakarta, catalogue SVGs/illustrations, live mapping, five surfaces, sheets, settings overlays, and the story player in Swift sources. None of that was compiled on this Linux host.

## Repro on macOS
```bash
open "Mobile apps/Momentra_next/Momentra_next.xcodeproj"
# Scheme: Momentra_next · Simulator iPhone 16 (or equivalent) · 390×844 logical
# Walk production Personal: Pulse → Moments → Add → Life → Memory
# Confirm header cyan + opens Create a Moment; Profile SVG opens Global settings
# Confirm catalogue bottom nav; Add is the 44px cyan circle; no Personal QR
# Confirm gear beside H1 on Pulse, Moments, Life, Memory
# Open Expense, nested category, Mood, Sleep, Add account, MyMoney, Accounts,
# Activity, Activity details, Money inbox, Decision, Action center, Connections,
# Personal settings, Preferences, Privacy, New Moment, Wishlist, story player
# Confirm Week Activity chip uses occurredAt in [today-6, today]
# Confirm PREVIEW_FIXTURE only in DEBUG gallery; signed-in Personal never shows ₹6,000 / 45 / 7h 24m
# Capture screenshots; compare to docs/implementation/nxt-03/evidence/visual/html/
```

Do not claim iOS visual PASS until those steps run on macOS.
