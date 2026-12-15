# NXT-01C — Prototype source manifest

Extends NXT-00 / NXT-00.1. HTML remains binding visual authority. **No WebView.**

## Verified authority hashes (reconfirmed)

| Authority | Path | SHA-256 |
|-----------|------|---------|
| Master V1.7 | `momentra screens/complete/Momentra_Master_Unified_V1_7_Complete.html` | `8d2f6419d943c66b1c7427282c8ac96afb31719a61e57f6bf497906d53fef766` |
| Master handbook | `…/Momentra_Master_V1_7_Complete_Interactive_Handbook.html` | `71608b78fcf79bb07ef65f2fae6fff7ec4761361516cb0959b205ce20402997d` |
| Global V1.4 | `…/Momentra_Global_App_States_V1_4_Complete.html` | (see NXT-00 DESIGN_AUTHORITY_MANIFEST) |
| Personal V4.5 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html` | (NXT-00) |
| Group V9 / Community V2.3 | `group/commnunity/…Roles.html` | (NXT-00) |
| Business V6 | `momentra business screens/momentra_business_unified_v6.html` | (NXT-00) |

Full table: `docs/implementation/nxt-00/DESIGN_AUTHORITY_MANIFEST.md`.

## Conflict resolution (explicit)

1. Master V1.7 Complete → shell / chrome  
2. Global V1.4 → app states / brand orange  
3. Personal V4.5 → Personal content  
4. Group V9.0 / Community V2.3 → Group/Community  
5. Business V6 → Business visuals; **runtime fail-closed**  
6. Vertical HTML/handbooks/DOCX → detail  
7. `design/tokens/*.json` — supporting; **HTML wins** on conflict  
8. Superseded V1.3/V1.6/V1.0/V1.1 — reject  

## Package

On-disk: `momentra screens/` (from `momentra screens.zip`). Filename `momentra screens(1).zip` not found separately — same pack used.
