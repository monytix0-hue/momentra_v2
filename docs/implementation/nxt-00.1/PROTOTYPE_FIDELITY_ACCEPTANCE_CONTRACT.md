# NXT-00.1 — Prototype fidelity acceptance contract

**Status:** Binding for all NXT native work after review.  
**Supersedes:** Any reading of HTML prototypes as “mere references.”  
**Does not start:** NXT-01 implementation (planning complete only).

---

## 1. Objective

Implement **every** approved Momentra prototype screen/state with **maximum achievable** visual, functional, and interaction fidelity on:

- Android: `Mobile apps/APK_NXT`  
- iOS: `Mobile apps/Momentra_next`  

Using Jetpack Compose and SwiftUI — **never** WebViews.

---

## 2. Authorities

Per `PROTOTYPE_SOURCE_MANIFEST.md` and `docs/implementation/nxt-00/DESIGN_AUTHORITY_MANIFEST.md`:

Master V1.7 · Global V1.4 · Personal V4.5 · Group V9.0 · Community V2.3 · Business V6 · approved verticals · handbooks · functional contracts.

Conflicts → manifest precedence. **No silent older designs. No unauthorized redesign.**

---

## 3. Design system

Native themes must be derived from prototype CSS/SVG/JS (`DESIGN_TOKEN_EXTRACTION.md`), not generic Material/SwiftUI appearance.

Shared components follow `COMPONENT_PARITY_MATRIX.md`.

---

## 4. Inventory

Start: 191 registry + Global 32 appStates.  
Expand: sheets, nested sheets, modals, setup steps, dropdowns, all listed state classes (`SCREEN_STATE_COVERAGE_MATRIX.md`).  
Every item needs a prototype source path. **No invented features. No missing Quick Adds. No omitted nested interactions.**

---

## 5. Visual regression

Follow `VISUAL_REGRESSION_STRATEGY.md` (HTML ref → native shots → compare → human review). Metrics support; they do not replace review.

---

## 6. Completion gates (all required)

| Gate | Rule |
|------|------|
| Android visual parity | PASS with evidence |
| iOS visual parity | PASS with evidence **or** remain **NOT_EXECUTED** (never fake PASS) |
| Android functional parity | PASS / documented N/A |
| iOS functional parity | PASS / NOT_EXECUTED / N/A |
| Interaction parity | PASS / NOT_EXECUTED |
| Backend integration | READY or FAIL_CLOSED or N/A — **no fabricated production responses** |
| Device verification | PASS / NOT_EXECUTED |

**COMPLETE** iff every required gate is satisfied. Placeholders ≠ complete.

Business: preview fixtures allowed for visual; **production functionality fail-closed** until backend readiness approved.

---

## 7. Restrictions

- No edits outside `NATIVE_WRITE_BOUNDARY.md` without approval  
- No NR03 wholesale copy  
- No identifier changes without approval  
- Preserve dirty-tree user changes (`BASELINE_PROTECTION_PLAN.md`)  
- LIVE-DATA-01: no fake financial fills; null Life ≠ 0  

---

## 8. NXT-00.1 fidelity planning checklist

| Deliverable | Done |
|-------------|------|
| `PROTOTYPE_SOURCE_MANIFEST.md` | ✓ |
| `DESIGN_TOKEN_EXTRACTION.md` | ✓ |
| `COMPONENT_PARITY_MATRIX.md` | ✓ |
| `SCREEN_STATE_COVERAGE_MATRIX.md` | ✓ (+ `_coverage_191_seed.md`) |
| `VISUAL_REGRESSION_STRATEGY.md` | ✓ |
| `PROTOTYPE_FIDELITY_ACCEPTANCE_CONTRACT.md` | ✓ |

Stabilization pack from earlier NXT-00.1 remains in force.

---

## 9. Stop line

**STOP FOR REVIEW before NXT-01.**  
Do not begin screen implementation until this contract and remaining 00.1 blockers (untracked `Mobile apps/`, JDK/iOS NOT_EXECUTED, V129–V132 plan) are acknowledged.
