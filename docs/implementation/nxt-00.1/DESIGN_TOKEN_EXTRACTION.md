# NXT-00.1 — Design token extraction (from prototypes)

**Method:** Parse CSS custom properties, hex frequencies, radii, and font stacks from approved HTML (see `_token_extract.json`).  
**Rule:** Extracted prototype tokens govern native theme. Do **not** substitute Material 3 / default SwiftUI system chrome where it changes approved appearance.  
**NR01 today:** minimal `MomentraTokens` — insufficient for fidelity; expand in NXT-01+ from this extract.

---

## Cross-context shell (Master + Global + Business chrome)

| Token | Value | Sources |
|-------|-------|---------|
| Canvas / business canvas | `#081426` | Business V6 `--business-canvas`; NR01 `Canvas`; Personal hex |
| Shell bg | `#0b1525` / `#070e19` | Global `--bg` / `--canvas` |
| Panel / sheet | `#10243A` / `#111e30` | Business `--panel`; Global `--panel`; NR01 `Sheet` |
| Card | `#19354B` / `#17283c` | Business `--card`; Global `--card`; NR01 `Card` |
| Line / border | `#2b4055` … `#304D64` | Master/Group/Business |
| Text | `#f4f7fc` / `#f0f5fc` / `#F1F5F9` | Master/Global/NR01 |
| Muted | `#b6c6d8` / `#a7bbcf` / `#94A3B8` | Align to prototype per surface |
| **Global primary (orange)** | `#FF9B32` / `#ED801E` / gold `#F5A623` | Business `--brand-orange`; Global brand; NR01 `GlobalPrimary` |
| Brand ink on accent | `#291B0D` / `#081426` | Global `--brand-ink`; NR01 ink |
| **Personal context** | `#76D9FA` | All authorities + NR01 |
| **Group context** | `#BCA8FA` | All + NR01 |
| **Business context / action** | `#00DCA0` / mint `#79E9BC` / `#36E5A7` | Business V6 |

Master header accent sample: `--master-header-accent: #76d9fa` (Personal-leaning master chrome in extract).

---

## Semantic accents (prototype)

| Role | Typical hex | Notes |
|------|-------------|-------|
| Mint / success | `#8DE6C0` / `#A6EDCE` / `#79E9BC` | High frequency in Master/Global/Business |
| Peach / warm | `#ffcc9e` / `#FFC3AD` | Group/Personal |
| Violet / lavender | `#C8B5FF` / `#D4C5FF` | Group tiles |
| Amber / warning | `#ffcf91` / `#FFCF71` | Global/Business |
| Error | `#ffb0b5` / `#ff9cae` | Global/Business |
| Cyan info | `#76D9FA` | Align with Personal |

---

## Typography (extracted)

| Authority | Declared stacks |
|-----------|-----------------|
| Master / Group | `system-ui, -apple-system, BlinkMacSystemFont, sans-serif`; display hints `Georgia, serif` (rare) |
| Business V6 | **`Plus Jakarta Sans`**, `Inter`, Arial/system fallbacks — **primary Business type** |
| Personal HTML | Few explicit `font-family` hits in extract — inherit Master shell; match V4.5 rendered type in screenshots |
| Global | Relies on inherited / inline styles |

**Native requirement:** Ship **Plus Jakarta Sans** (and any Master-specified face verified in handbook) as app fonts — do not silently use Roboto/SF-only if prototypes specify Jakarta/Inter. Bundle licensed files under Next hosts when approved (assets currently scarce under `design/`).

---

## Radius / elevation / spacing

| Pattern | Extracted frequencies |
|---------|----------------------|
| Radii | **12px, 14px, 16px, 20px** dominant; sheets often **24–32px** top (`26px 26px 0 0`, `24px 24px 0 0` in Personal); pills `50%` / 999 |
| Business `--radius` | `20px` |
| Elevation | Prefer prototype shadow CSS over Material elevation defaults — capture per-component in NXT-01 screenshot pass |
| Spacing | Derive from layout measurements in visual regression (4/8pt grid appearance in prototypes) — full scale table TBD from handbook |

---

## Motion

| Source | Signal |
|--------|--------|
| Master / Group / Business | Transition/animation / `@keyframes` present (Business sheet-heavy: **177** sheet-related hits) |
| Native | Replicate duration/easing from prototype CSS; honor `prefers-reduced-motion` |
| Forbidden | Generic Material motion that changes interaction feel |

---

## Conflict: Figma `design/tokens/personal.tokens.json` vs HTML shell

| Axis | Figma personal.tokens | HTML Master/Global/Business shell |
|------|----------------------|-----------------------------------|
| bg.primary | `#14121B` | `#081426` / `#0b1525` |
| brand accent | purple `#6C4EF2` / `#C9BFFF` | context cyan/violet/mint + **orange** global CTA |

**Disposition for NXT fidelity:** Cross-context chrome and Global CTAs follow **HTML Master/Global/Business**. Personal-only interiors may use Personal V4.5 rendered colors; if Figma tokens disagree with V4.5 HTML, **Personal HTML wins**. Pipeline tokens may be updated later to match HTML — not the reverse.

---

## NR01 gap

```text
MomentraTokens today: Canvas, Sheet, Card, Text, Muted, InkOnAccent,
Personal, Group, Business, GlobalPrimary
```

Missing vs extract: mint/peach/error/warning scales, sheet radii, type ramp, gradients, chart strokes, icon well fills, story canvas (`#100f20`), Business action variants.

**NXT-01 work:** Expand shared token objects Android+iOS from this document + per-screen measurement — still no Material theme substitution.

---

## Extraction artifacts

| File | Role |
|------|------|
| `_token_extract.json` | Machine extract from five core HTML files |
| This doc | Human contract for native theme authors |
