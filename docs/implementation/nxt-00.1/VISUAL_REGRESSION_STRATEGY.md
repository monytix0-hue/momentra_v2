# NXT-00.1 — Visual regression strategy

**Purpose:** Deterministic reference ↔ native screenshot fixtures for every registered screen/state. Metrics support review; they do **not** replace human visual acceptance against prototypes.

---

## Pipeline (per registry item)

1. **Render** approved HTML reference (pinned file + viewport + state seed).  
2. **Capture** reference screenshot (`ref/`).  
3. **Implement** Android Compose screen (NR01 host).  
4. **Implement** iOS SwiftUI screen (NR01 host).  
5. **Capture** native screenshots (`android/`, `ios/`) at matching viewport / density.  
6. **Compare** layout, typography, color, iconography, spacing (pixel + structural).  
7. **Correct** unintended diffs.  
8. **Verify** interactions (tap targets, sheet stack, transitions).  
9. **Verify** backend where available (no fabricated production payloads).  
10. **Record** evidence pack linked to registry ID.

---

## Fixture layout (proposed)

```text
docs/implementation/nxt-*/evidence/visual/
  {registry_id}/
    meta.json          # source HTML path, viewport, commit, fonts
    ref.png            # HTML reference
    android.png
    ios.png            # or NOT_EXECUTED marker file
    diff_android.png   # optional
    diff_ios.png
    ACCEPTANCE.md      # human notes + gate checkboxes
```

Store large binaries thoughtfully (LFS or evidence outside default clone if needed) — decision at first NXT-01 slice.

---

## Determinism controls

| Control | Requirement |
|---------|-------------|
| Viewport | Fixed phone frame (e.g. 390×844 logical) documented in `meta.json` |
| Theme | Dark Momentra canvas only unless prototype specifies otherwise |
| Locale / time | Fixed `en`, frozen clock for timestamps |
| Fonts | Bundled Jakarta/Inter (etc.) — same files on both platforms |
| Data | Deterministic fixtures / recorded JSON — **no live random**; empty states stay empty |
| Business | Preview fixtures only while runtime fail-closed |
| Animation | Capture at rest frame (or forced `reduced motion`) for pixel compare |

---

## Tooling (to stand up in NXT-01 — not built in 00.1)

| Step | Candidate |
|------|-----------|
| HTML render | Headless Chromium (Playwright/Puppeteer) against `file://` or local static server |
| Android shot | Compose preview / Paparazzi / device `adb exec-out screencap` |
| iOS shot | Xcode snapshot / simulator — **NOT_EXECUTED on Linux** |
| Diff | perceptual hash + SSIM; threshold as soft gate |
| Review | Human PASS required for COMPLETE |

---

## Platform notes

| Platform | Status in this environment |
|----------|----------------------------|
| Android screenshots | Blocked until JDK/build baseline green |
| iOS screenshots | **NOT_EXECUTED** on Linux CI/host — Mac required |
| HTML reference | Executable on Linux once browser tooling installed |

---

## Failure classes

| Diff type | Action |
|-----------|--------|
| Unintended visual drift | Fix native — do not change HTML |
| Approved platform constraint (safe area, dynamic type) | Document exception in ACCEPTANCE.md; still maximize fidelity |
| Missing icon/font asset | Block COMPLETE; import from prototype/SVG |
| Backend empty vs prototype filled demo | Prefer empty/LIVE-DATA rules; use labeled preview fixture if product allows |

---

## Relation to completion gates

Visual regression evidence feeds `android_visual` / `ios_visual` only. Interaction, backend, and device gates remain separate (`SCREEN_STATE_COVERAGE_MATRIX.md`).
