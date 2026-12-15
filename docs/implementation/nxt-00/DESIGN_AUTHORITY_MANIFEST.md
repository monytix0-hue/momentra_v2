# NXT-00 — Design authority manifest

**Rule:** Preserve approved versions. Do **not** resolve conflicts by inventing new designs. Final rendered prototype controls visual acceptance; HTML is **not** WebView production UI.

---

## Preserve (authoritative)

| Authority | Path | SHA-256 (verified 2026-12-15) |
|-----------|------|-------------------------------|
| **Master V1.7** | `momentra screens/complete/Momentra_Master_Unified_V1_7_Complete.html` | `8d2f6419d943c66b1c7427282c8ac96afb31719a61e57f6bf497906d53fef766` |
| **Master V1.7 functional contract** | `momentra screens/complete/Momentra_Master_V1_7_Complete_Functional_UI_UX_Backend_Contract.docx` | `7c6f8c362c5ae25ccab0a3ba6e9c10e0c9998b03c06d6eb04bf8e812af930cd0` |
| **Global V1.4** | `momentra screens/complete/Momentra_Global_App_States_V1_4_Complete.html` | `04f3f4862f685cf184ca358768d0dc680e0160c18bccb871a37c90dd8f889e8d` |
| **Personal V4.5** | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html` | `ca793f1372b8456488751b2bf891409b80ac1a4bfd29f16d493fd7e7797aa0a8` |
| **Personal icon catalogue** | `momentra screens/personal/Momentra_Personal_Icon_Catalogue.html` | `3700c053fa9577ead557483837da7b56e74d88210ede77749a694a7b0ce8d7d5` |
| **Group V9.0 / Community V2.3** | `momentra screens/group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html` | `cb864427f48db6914ee68f523e21bd37f8a2787aa9a7370c43e13cab1a06c809` |
| **Business V6** | `momentra screens/momentra business screens/momentra_business_unified_v6.html` | `d8e4e598439246b1cd181574bf1007591e0eb986e19b401f8397e3b8136471b8` |

Hashes match `docs/implementation/native-rebuild/nr00-nr01/00_SOURCE_AUTHORITY_HASH_MANIFEST.md`.

### Companion preserve (same vertical)

| Artifact | Path | Role |
|----------|------|------|
| Master interactive handbook | `momentra screens/complete/Momentra_Master_V1_7_Complete_Interactive_Handbook.html` | Reviewer handbook |
| Community contract DOCX | `momentra screens/group/commnunity/Momentra_Group_Community_V2_3_Visual_Functional_Implementation_Contract.docx` | Functional companion |
| Community handbook | `momentra screens/group/commnunity/Momentra_Group_Community_V2_3_Interactive_Visual_Handbook.html` | Reviewer |
| Business pack copy | `…/Momentra_Business_Implementation_Pack/…/momentra_business_unified_v6.html` | Duplicate of V6 — same family |

### Token / chrome precedence (from NR00)

- Master shell governs chrome  
- Personal V4.5 governs Personal content  
- Global primary `#FF9B32`; contexts Personal `#76D9FA` / Group `#BCA8FA` / Business `#00DCA0`  

---

## Superseded (do not use for NXT acceptance)

| Artifact | Path | Why superseded |
|----------|------|----------------|
| Master Unified V1.3 | `momentra screens/Momentra_Master_Unified_V1_3.html` | Replaced by V1.7 Complete |
| Master Unified V1.6 | `momentra screens/Momentra_Master_Unified_V1_6.html` | Replaced by V1.7 Complete |
| Master functional V1.0 DOCX | `momentra screens/Momentra_Master_V1_0_Functional_UI_UX_Backend_Contract.docx` | Replaced by V1.7 Complete DOCX |
| Global App States V1.0 | `momentra screens/Momentra_Global_App_States_V1_0.html` | Replaced by V1.4 Complete |
| Global App States V1.1 Orange | `momentra screens/Momentra_Global_App_States_V1_1_Orange.html` | Replaced by V1.4 Complete |

---

## Historical / secondary (not primary NXT authority)

| Set | Path | Notes |
|-----|------|-------|
| Group living/trip HTML | `reference/group/*.html` | Vertical samples; defer to Group V9.0 unified |
| Personal mock | `reference/personal/momentra_personal_mock.html` | Historical |
| Business baseline HTML (Dec 9) | `reference/business/baseline-2026-12-09/**` | Industry samples; Business V6 unified wins for shell |
| Older gap registers / xlsx | `docs/audit/MASTER_GAP_*`, contracts xlsx | Audit history; reconcile to V1.7 registry |

---

## Conflicts / gaps (unresolved — do not invent)

| Issue | Evidence | Disposition for NXT |
|-------|----------|---------------------|
| Path typo `commnunity/` | On-disk folder name | Keep path as-is; do not “fix” by renaming in NXT-00 |
| Duplicate Business V6 copies | Root business screens + Implementation Pack | Prefer path hashed above; treat pack copy as duplicate |
| Master DOCX vs live OpenAPI | Functional contract proposes backend; runtime may lag | Spec wins for *product intent*; API readiness tracked in backend matrix — no silent invention |
| PMA 93-surface vs Master 191 | Different scopes | 191 = Master locators; 93 = Personal acceptance subset — both kept |
| Dirty WT vs HEAD design cites | Large uncommitted churn | Cite HEAD + `momentra screens/` on disk; ignore WT deletions |
| P1.1 Business product decisions still open | Learning + `docs/business-rebuild/p1/` | Business screens stay fail-closed / deferred |

---

## 191-screen registry linkage

| Registry | Path | Status |
|----------|------|--------|
| Master V1.7 extract | `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` | **Verified** 191 unique IDs |
| Traceability gaps | `docs/audit/a01-a04/TRACEABILITY_GAP_MAP.csv` | Prior A02 |
| NXT matrix | `SCREEN_IMPLEMENTATION_REGISTRY.md` | Built from registry; no invented IDs |

---

## What NXT must not do

- Treat HTML as production UI (no WebView shell)  
- Promote superseded V1.3/V1.6/V1.0/V1.1 as acceptance  
- Invent screens missing from the 191 registry or approved vertical packs  
- Auto-approve open Business P1.1 product decisions to “complete” the matrix  
