# NXT-00.1 — Prototype source manifest

**Contract:** Approved HTML/DOCX prototypes are the **binding** visual, functional, and interaction authority for native Compose/SwiftUI — not optional mood boards. Native must achieve maximum achievable fidelity. **No WebViews.**

**Package:** `/mnt/Coding/momentra screens.zip` (37 MB, **152** entries, dated 2026-12-13). On-disk extract: `momentra screens/` (**60** HTML, **26** DOCX). Filename `momentra screens(1).zip` was not found; treat this zip + extract as the supplied pack unless a differing `(1)` archive is provided.

Hashes for core authorities: `docs/implementation/nxt-00/DESIGN_AUTHORITY_MANIFEST.md`.

---

## Precedence (conflict resolution)

1. **Master V1.7 Complete** — shell chrome, cross-context navigation, master catalogue  
2. **Global V1.4 Complete** — app states, global feedback, brand orange/gold  
3. **Personal V4.5** — Personal content, Quick Adds, icon catalogue  
4. **Group V9.0 / Community V2.3** (+ vertical Group HTML/handbooks) — Group/Community content  
5. **Business V6** (+ industry prototypes / Implementation Pack) — Business visuals; **production runtime stays fail-closed**  
6. Vertical handbooks & functional DOCX — interaction/rules detail  
7. `design/tokens/*.json` / Figma pipeline — **supporting**; when they disagree with HTML, **HTML wins** for NXT fidelity  
8. Superseded root HTML (V1.3/V1.6/V1.0/V1.1) — **do not accept against**

Do **not** silently prefer older designs or invent a third language.

---

## Core authorities (preserve)

| Authority | Path |
|-----------|------|
| Master V1.7 | `momentra screens/complete/Momentra_Master_Unified_V1_7_Complete.html` |
| Master handbook | `…/Momentra_Master_V1_7_Complete_Interactive_Handbook.html` |
| Master functional DOCX | `…/Momentra_Master_V1_7_Complete_Functional_UI_UX_Backend_Contract.docx` |
| Global V1.4 | `…/Momentra_Global_App_States_V1_4_Complete.html` |
| Personal V4.5 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html` |
| Personal icons | `…/Momentra_Personal_Icon_Catalogue.html` |
| Group V9 / Community V2.3 | `momentra screens/group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html` |
| Community handbook + DOCX | same folder |
| Business V6 unified | `momentra screens/momentra business screens/momentra_business_unified_v6.html` |
| Business V6 contracts/handbooks | sibling DOCX under business screens + Implementation Pack |

---

## Approved vertical prototypes (must remain traceable)

### Group

| Vertical | Primary HTML | Contract / handbook |
|----------|--------------|---------------------|
| Trip | `group/trip/Momentra_Group_Unified_V3_9.html` | Trip architecture DOCX |
| Wedding | `group/wedding/Momentra_Group_Unified_V4_1.html` / V5.1 contracts | V5.1 DOCX |
| Shared Living | `group/shared living/…Unified_V7_2…` | V1.2 handbook + DOCX |
| Pursuits / Purchase & goals | `group/shared purchase &goals/…Unified_V8_6…` | V3.1 handbook + DOCX |
| Celebration / Team offsite | `group/celebration/…`, `group/team outing/…` | handbooks + DOCX |
| Roles | Group V8.9 roles DOCX | privileges contract |

### Business industries & shared modules

| Item | Path family |
|------|-------------|
| Trading / Distribution | `…/trading/momentra_trading_distribution_v5_0.html` + V5.1 spec |
| Retail | `…/retail/momentra_retail_v2_3.html` + Retail Store V6.0 spec |
| Manufacturing | `…/manufacturing/momentra_manufacturing_v8_1.html` + V8.1 spec |
| Marketing campaigns | `…/marketing/momentra_marketing_campaigns_v1_0.html` + setup/quickadds HTML + V6.0 spec |
| Empty / app states / theme / company / create moment / masters / transactions / stories / intelligence / reports / account | `business/momentra_*.html` + Implementation Pack mirrors |

Duplicates under `Momentra_Business_Implementation_Pack_Complete/` are the **same family** as Business V6 — prefer hashed unified V6 for shell; use pack paths for industry drill-downs.

---

## Superseded (reject for acceptance)

| Artifact | Why |
|----------|-----|
| Master V1.3 / V1.6 at `momentra screens/` root | Superseded by Complete V1.7 |
| Global V1.0 / V1.1 Orange | Superseded by V1.4 Complete |
| Master functional V1.0 DOCX | Superseded by V1.7 Complete DOCX |

---

## Native hosts (implementation only)

| Platform | Path |
|----------|------|
| Android | `Mobile apps/APK_NXT` |
| iOS | `Mobile apps/Momentra_next` |

Write boundary: `NATIVE_WRITE_BOUNDARY.md`. NR03 = reference components only.

---

## Known source gaps (do not invent)

| Gap | Disposition |
|-----|-------------|
| `momentra screens(1).zip` not on disk | Confirm identity with `momentra screens.zip` or supply `(1)` |
| Full nested-sheet enumeration beyond 191 + F05 | Expand in `SCREEN_STATE_COVERAGE_MATRIX.md` during NXT-01 extraction — no invented IDs |
| Business empty-states HTML historically flagged SOURCE_GAP in P1.7A | Use `momentra_business_empty_states_v3.html` + V6; do not invent |
| Figma personal tokens vs Master shell palette | HTML Master/Global win for cross-context chrome |

---

## Registry linkage

| Registry | Role |
|----------|------|
| `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` | Baseline 191 locators |
| F05 `01_GLOBAL_STATE_CATALOGUE_MAPPING.md` | 32 Global `appStates` |
| `SCREEN_STATE_COVERAGE_MATRIX.md` | Expanded coverage plan |
| R02 learning | IDs ≠ production route count |
