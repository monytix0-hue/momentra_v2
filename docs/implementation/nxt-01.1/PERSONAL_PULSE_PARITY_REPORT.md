# NXT-01.1C — Personal Pulse parity report

**Status:** PASS WITH GAPS (composition implemented; pixel-perfect illustration parity still open for iOS assets / Mac verify)

## HTML authority

`momentra screens/personal/Momentra_Personal_Unified_V4_5.html` — `pulse=` / `wrap37` body (also mirrored in Master V1.7 Personal workspace).

## Extracted composition (order preserved)

1. Header wordmark + `+` + profile  
2. Context switcher Personal / Group / Business (Personal selected fill `#76D9FA`, dark ink)  
3. Title `Life in motion.` + `Your day so far` + settings  
4. MONEY panel (`#19354B`, radius 16) — label, `₹6,000` fixture, hint, money illustration, CTA `Explore my money` (`#76D9FA`)  
5. Pair: MOVEMENT (`#173B39`, ring, 45 min / 75%) + RECOVERY (`#30264B`, moon, `7h 24m`)  
6. COMING UP (`#3A3023`, dinner fixture, date badge)  
7. Your journeys (+ progress bars)  
8. Today’s activity list  
9. Actions: All Moments / All activity / Ask Momentra  
10. Bottom nav Pulse/Moments/Add/Life/Memory  

## Native implementation

| Platform | File | Fixture rule |
|----------|------|--------------|
| Android | `…/ui/reference/PersonalPulseScreen.kt` | `PersonalPulseFixture` PREVIEW_FIXTURE |
| iOS | `…/Reference/PersonalPulseScreen.swift` | same seeds |

## Evidence

- HTML: `evidence/visual/html/04_personal_pulse_390x844.png`  
- Android device: `evidence/visual/android/03_personal_pulse.png` (+ scrolled)  

## Remaining gaps

- iOS uses SF/emoji placeholders for some illustrations (money/moon) until asset pack parity — Mac visual verify NOT_EXECUTED  
- Widget drilldowns invoke no-op callbacks (preview) — not live domain routes  
- V129–V132 money APIs still gated (fixtures only)
