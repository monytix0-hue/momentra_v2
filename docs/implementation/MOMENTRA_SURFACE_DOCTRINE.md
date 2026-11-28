# Momentra Surface Doctrine

## Overview

This document defines the visual contract for all Momentra surfaces across Personal, Group, and Business contexts. Each surface is rendered through four canonical views: **Pulse**, **Moments**, **Life**, and **Memory**, plus a **Quick Adds** capture surface.

## Surface Definitions

### Pulse
The operating summary — metrics, alerts, and progress. Shows the current state of the moment through widget cards, pulse metric groups, and hero statistics.

### Moments
The planning view — people, channels, resources, and commitments. Shows how the moment is structured and who/what is involved.

### Life
The operational view — live status, today's activity, open items. Shows what is happening right now.

### Memory
The historical view — records, patterns, and generated stories. Shows what has happened and what insights can be derived.

### Quick Adds
The capture surface — rapid entry of events, transactions, and updates. Always accessed via the floating action button or deep-link.

## Marketing Hub Surfaces

### Client Campaign (Brightline)
**Identity**: Indigo (`#6366F1`) → Violet (`#8B5CF6`)
**Canvas**: `#0F172A` (slate-900) with `#1E1B4B` (indigo-950) top wash
**Hero gradient**: `#6366F1` → `#8B5CF6` (topLeading → bottomTrailing)
**Tagline**: "Plan. Launch. Measure."

**Color tokens** (from `business.tokens.json`):
| Token | Hex | Use |
|-------|-----|-----|
| `marketingCanvas` | `#0F172A` | Page background (all tabs) |
| `marketingCanvasTop` | `#1E1B4B` | Gradient start |
| `marketingSurface` | `#1E1B4B` | Card background |
| `marketingInset` | `#120F30` | Metric/row inset |
| `marketingAccent` | `#6366F1` | Primary accent |
| `marketingAccentSoft` | `#8B5CF6` | Secondary accent |
| `marketingLabel` | `#E0E7FF` | Headings/values |
| `marketingHint` | `#A5B4FC` | Muted captions |

**Per-surface theming**: All five surfaces (Pulse/Moments/Life/Memory/Quick Adds) share one palette. Differentiation is via content, headers, and surface strips — not color.

### Own Business (Harbor & Loom)
**Identity**: Magenta (`#D946EF`) → Amber (`#F59E0B`)
**Canvas**: `#0F172A` with `#150618` (plum) deep wash
**Hero gradient**: `#D946EF` → `#F59E0B`
**Tagline**: "Plan. Launch. Measure."

**Color tokens**:
| Token | Hex | Use |
|-------|-----|-----|
| `marketingOwnCanvas` | `#0F172A` | Page background |
| `marketingOwnCanvasTop` | `#1E1B4B` | Gradient start (shared dark wash) |
| `marketingOwnCanvasDeep` | `#150618` | Deep plum |
| `marketingOwnSurface` | `#2A1030` | Card background |
| `marketingOwnInset` | `#18081C` | Metric/row inset |
| `marketingOwnAccent` | `#D946EF` | Primary accent |
| `marketingOwnAccentSoft` | `#F59E0B` | Secondary accent (amber) |
| `marketingOwnAccentSoftLink` | `#E879F9` | Soft magenta links |
| `marketingOwnLabel` | `#FAE8FF` | Headings |
| `marketingOwnHint` | `#F0ABFC` | Muted captions |

**Important**: `marketingOwnAccentSoft` is amber (`#F59E0B`), not magenta. This is intentional — the Own Business gradient flows from magenta to amber, and the "soft" accent serves as the hero end color and subtitle/badge color.

## Component Anatomy

### Hero Header (Pulse tab only)
- Title: 24sp bold, `palette.text`
- Owner/party subtitle: 12sp medium, `palette.accent` (soft)
- Chip row: FlowLayout of capsule chips
- Hero card: Linear gradient, 24dp radius, 20dp padding
  - Eyebrow: 11sp bold uppercase, `label` token
  - Tagline: 22sp bold, white
  - Stats: 12sp, `label` token

### Tab Headers (Moments/Life/Memory)
- Heading: 24sp bold, `label` token
- Subtitle: 12sp medium, `accentSoft`
- Chip row: variant chip + campaign name

### Widget Cards
- Card: `palette.card` bg, 20dp radius, 1dp `palette.border` stroke
- Header: AN-code badge (10sp) + title (16sp bold) + "View all ›" link
- Metrics: FlowLayout of inset pills, 12dp radius
- Detail: 12sp, `palette.muted`
- Rows: 12dp radius inset rows with badge

### Quick Adds Hub
- Header card: 20dp radius, `palette.card` bg, 16dp padding
  - Eyebrow: "QUICK ADDS · v5", 11sp bold, `accentSoft`
  - Title: "Quick Adds", 22sp bold, `palette.text`
  - Tagline: 14sp semibold, `palette.accent`
  - Meta: 12sp, `palette.muted`
  - Search: `inset` bg, 12dp radius, `palette.border` stroke
- Mode filter chips: Pill-shaped (999dp radius), 13sp
- Tile grid: 16dp radius cards, label + subtitle
- Empty state: Centered VStack with glyph, title, body
- Why card: `inset` bg at 0.55 alpha, `accentSoft` border at 0.35 alpha

## Design System Rules

1. **No hardcoded colors in hub code**. All colors must reference `BusinessTokens.Colors` tokens. Raw hex values are only permitted in token definitions.
2. **One palette per variant**. Client and Own each have one palette shared across all five surfaces. Per-tab color differentiation, if required by Figma, must be implemented via new tokens (following Trading's `tradingPulseCanvas` pattern).
3. **Copy parity**. Client and Own variants must use identical grammatical structures. "Budget used X%" (not "Budget use X%").
4. **Figma traceability**. All node IDs must be documented in frame maps (`docs/qa/MKT_FIGMA_FRAME_MAP.md`, `docs/qa/MKT_OWN_FIGMA_FRAME_MAP.md`).
5. **Accessibility identifiers**. Capture sheet headers must include `accessibilityIdentifier("figma-<nodeId>")` for runtime Figma linkage.

## Figma References

- **Client Campaign**: `MKT-PULSE-v12` (5:29386), `MKT-MOMENTS-v12` (5:29681), `MKT-LIFE-v12` (5:29935), `MKT-MEMORY-v12` (5:30195), `MKT-HUB-v5` (5:31464)
- **Own Business**: `MKT-OWN-PULSE-v12` (5:36840), `MKT-OWN-MOMENTS-v12` (5:37547), `MKT-OWN-LIFE-v12` (5:37801), `MKT-OWN-MEMORY-v12` (5:38061), `MKT-OWN-HUB` (5:37135)
- **Figma file**: `https://www.figma.com/design/rknfN9EikSCdqmqXogR29o/momentra`
- **Code Connect**: Parser `swift` (iOS only). Android Code Connect not yet configured.
