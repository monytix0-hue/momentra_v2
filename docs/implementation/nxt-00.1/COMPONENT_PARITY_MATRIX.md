# NXT-00.1 — Component parity matrix

**Goal:** One Momentra component language on Android (Compose) and iOS (SwiftUI), matching prototypes — not Material/SwiftUI defaults that alter appearance.

**Hosts:** `Mobile apps/APK_NXT` · `Mobile apps/Momentra_next`  
**NR01 status:** Shell-minimal. **NR03:** optional verified ports only.

Legend: **GAP** = not in NR01 · **PARTIAL** · **REF** = exists in NR03 reference · **HTML** = defined in prototype

---

## Shell & navigation

| Component | HTML authority | Android NR01 | iOS NR01 | Parity target |
|-----------|----------------|--------------|----------|---------------|
| App canvas + dark shell | Master / Global | PARTIAL tokens | PARTIAL | Exact canvas `#081426` family |
| Momentra logo (image) | Master chrome | PARTIAL | PARTIAL | Approved asset, not text wordmark |
| Context switcher P/G/B | Master | PARTIAL | PARTIAL | Fills `#76D9FA` / `#BCA8FA` / `#00DCA0` + dark ink |
| Bottom nav 5 tabs | Master | PARTIAL | PARTIAL | Pulse/Moments/Add/Life/Memory icons per catalogue |
| Header actions (New/Alerts/Profile) | Master | PARTIAL/GAP | PARTIAL/GAP | No unauthorized QR/refer extras |
| No-QR chrome rule | Master | — | — | Preserve Master “no QR” where specified |

---

## Foundations

| Component | HTML | NR01 | NR03 REF | Action |
|-----------|------|------|----------|--------|
| Color tokens | Global/Business/Personal | PARTIAL | expanded | Expand from `DESIGN_TOKEN_EXTRACTION.md` |
| Type ramp + Jakarta/Inter | Business/Master | GAP | Type.kt REF | Bundle fonts; shared scale |
| Icon registry | Personal catalogue + Group/Business SVG | GAP | IconRegistry REF | Vector parity; no Material icon swap |
| Buttons (primary/secondary/ghost/destructive) | All | GAP | ButtonsExtra REF | Match radius/fill/label |
| Cards / tiles | All | GAP | Cards REF | Radius 12–20; hairline borders |
| Fields / pickers | Forms in prototypes | GAP | Fields/Pickers REF | |
| Charts | Master/Business | GAP | Charts REF | Stroke/fill from HTML |
| Toast / snackbar | Global | GAP | — | Global copy + colors |
| Empty / error / loading panels | Global V1.4 + vertical empties | GAP | AppStates REF | F05 IDs |

---

## Sheets & overlays

| Component | HTML | NR01 | Notes |
|-----------|------|------|-------|
| Bottom sheet host | Personal/Group/Business (Business **177** sheet hits) | GAP | Top radius ~24–32; scrim |
| Nested / stacked sheets | Quick Adds, Business quickadds | GAP | NR03 StackedSheets REF — verify vs HTML |
| Modal / confirm | Global discard/delete/logout | GAP | |
| Dropdown / menus | Vertical prototypes | GAP | Not system menus if look differs |

---

## Context feature chrome

| Area | Authority | NR01 | Production note |
|------|-----------|------|-----------------|
| Personal Pulse/Moments/Life/Memory | Personal V4.5 | GAP (unavailable shell) | Full fidelity when slice opens |
| Personal Quick Adds | V4.5 | GAP | No omitted Quick Adds |
| Group verticals | Group V9 + trip/wedding/living/pursuits | GAP | |
| Community roles | Community V2.3 | GAP | |
| Business hubs / QA / stories | Business V6 + industries | GAP | **Visual** via preview fixtures OK; **runtime fail-closed** |

---

## Forbidden substitutions

| Do not use as visual stand-in | Why |
|-------------------------------|-----|
| Material3 default colorScheme / shapes | Changes Momentra identity |
| Stock SwiftUI `List`/`Form` chrome unstyled | ERP-generic look |
| WebView of HTML prototypes | Explicitly forbidden |
| Emoji in place of catalogue icons | Breaks icon parity |
| Fabricated API data to “fill” charts | LIVE-DATA / fidelity contract |

---

## Shared naming (Android ↔ iOS)

Prefer paired names (examples): `MomentraCanvas`, `MomentraContextSwitcher`, `MomentraBottomNav`, `MomentraSheetHost`, `MomentraPrimaryButton`, `MomentraEmptyState`, `MomentraChart`. Port NR03 design-system files only after screenshot verify against HTML.
