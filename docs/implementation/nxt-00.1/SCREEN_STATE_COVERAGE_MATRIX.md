# NXT-00.1 — Screen & state coverage matrix

**Contract:** Every approved screen, sheet, nested sheet, modal, setup step, dropdown, and interactive/empty/loading/error/confirm/success/role/story/widget state must be registered with a **traceable prototype source** before it can be marked COMPLETE.

**Baseline:** 191 Master locators (`docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv`) — **R02:** locators ≠ production route count.  
**Seed gate table:** `_coverage_191_seed.md` (191 rows, all gates `NOT_STARTED` / `NOT_EXECUTED`, `complete=NO`).

---

## Gate columns (per registered item)

| Gate | Values |
|------|--------|
| android_visual | NOT_STARTED / IN_PROGRESS / PASS / FAIL |
| ios_visual | NOT_STARTED / IN_PROGRESS / PASS / FAIL / **NOT_EXECUTED** |
| android_func | NOT_STARTED / IN_PROGRESS / PASS / FAIL / DEFERRED |
| ios_func | NOT_STARTED / … / **NOT_EXECUTED** |
| interaction | NOT_STARTED / PASS / FAIL / NOT_EXECUTED |
| backend | N/A / PENDING_V129+ / READY / FAIL_CLOSED / FAIL |
| device | NOT_EXECUTED / PASS / FAIL |
| **complete** | **YES only if all required gates pass** — never if any required gate missing |

Business: visual may use **isolated deterministic preview fixtures**; production backend gate = **FAIL_CLOSED** until approved.

---

## Layer A — Master 191 (seeded)

| Metric | Count |
|--------|------:|
| Registered screenIds | 191 |
| Rough empty_state | 37 |
| error_state | 9 |
| loading_state | 3 |
| confirmation / success | 3 / 4 |
| sheet_or_quickadd (keyword) | 13 |
| All COMPLETE | **0** |

Full rows: `_coverage_191_seed.md`.

---

## Layer B — Global appStates (F05 / Global V1.4)

Source: `docs/implementation/f05/01_GLOBAL_STATE_CATALOGUE_MAPPING.md` ← `Momentra_Global_App_States_V1_4_Complete.html` (`const appStates`, **32** rows).

| ID | Prototype source | complete |
|----|------------------|----------|
| splash, loadPersonal, loadGroup, loadBusiness, refresh, saving, upload, offline, queued, sync, syncConflict, partial, noResults, noNotifications, notifications, permission, readOnly, restricted, notFound, archived, completed, networkError, serverError, maintenance, updateAvailable, updateRequired, saveFailed, validation, discard, delete, deviceLock, logout | Global V1.4 | **NO** (gates open) |

These are **additional** registry entries when not already 1:1 with a 191 `screenId`.

---

## Layer C — Expansion backlog (must enumerate before COMPLETE claims)

Items **not** fully listed as unique IDs yet — extract from HTML/JS during NXT-01 fidelity passes; **do not invent**.

| Class | Prototype sources | Status |
|-------|-------------------|--------|
| Bottom sheets / Quick Adds (Personal) | Personal V4.5 (~75 sheet/QA string hits) | **PENDING_ENUM** |
| Nested / stacked sheets | Personal + Business quickadds v6.6 | **PENDING_ENUM** |
| Business sheets / modals | Business V6 (177 sheet-related hits) | **PENDING_ENUM**; runtime FAIL_CLOSED |
| Group vertical sheets (trip/wedding/living/pursuits/celebration) | Vertical HTML + handbooks | **PENDING_ENUM** |
| Setup step wizards | Business create moment, marketing setup, Group create flows | **PENDING_ENUM** |
| Dropdowns / pickers | Forms across verticals | **PENDING_ENUM** |
| Role-specific states | Community V2.3 + Group roles DOCX | **PENDING_ENUM** |
| Story & widget drilldowns | Business stories HTML; Personal widget contracts | **PENDING_ENUM** |
| Industry-specific hubs | Trading/Retail/Mfg/Marketing prototypes | **PENDING_ENUM** |

**Registry growth rule:** New ID = `{authority}:{stableId}` or Master `screenId` when present + `source_path` + `kind` + screenshot fixture id.

---

## Context rollup (191 seed)

| Context | Approx rows | Visual authority |
|---------|------------:|------------------|
| Global (auth/onboarding/settings/app states/feedback) | ~67 | Master + Global V1.4 |
| Personal | ~18+ | Personal V4.5 |
| Group (+ community/invites/records) | ~90 | Group V9 / Community V2.3 / verticals |
| Business catalogue | ~15 | Business V6 |
| Reviewer master-index | 1 | Not a production route |

---

## Completion ban list

- Placeholder screens marked COMPLETE  
- Visual-only without required interaction/backend gates (unless gate = N/A documented)  
- iOS PASS without device/simulator evidence → must stay **NOT_EXECUTED**  
- Business COMPLETE with live mutating API while runtime inactive  
- Any item without prototype `source_path`  

---

## Next extraction work (NXT-01 prep, not started)

1. Scripted crawl of each authority HTML for sheet/modal/state IDs.  
2. Merge into a single `SCREEN_STATE_REGISTRY.csv` (191 + F05 + Layer C).  
3. Assign fixture IDs for visual regression (`VISUAL_REGRESSION_STRATEGY.md`).  
