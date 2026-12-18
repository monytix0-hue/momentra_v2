# BUSINESS_NATIVE_IMPLEMENTATION_ROADMAP

**Phase:** NXT-B00 → gate before NXT-B01  
**Hosts:** `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next`  
**Backend:** reuse `backend/api/src/modules/biz` — do not redesign

## Personal freeze

| Item | Status |
|---|---|
| Checkpoint | `f59ed16b` (ancestor of current HEAD) |
| Personal COMPLETE? | **No** |
| Further Personal feature work | **Frozen** until Business B00 review / explicit unfreeze |
| Group | Preserved; NXT-04 not in scope |

### Personal carry-forward (do not lose)

From `docs/implementation/nxt-personal-completion/`:

- B1–B8 device/visual journeys incomplete  
- iOS compile/simulator/device/visual: **NOT_EXECUTED**  
- Concurrent mark-paid on device: **NOT_EXECUTED** (code claim-before-expense exists)  
- Pulse first-budget ordering; Goals edit/archive UX; offline/timeout session  
- Schema: Budget category/subcategory; Bill recurrence/reminders (**MISSING_SCHEMA** — no unauthorized migrations)  
- Dirty V133/V134 on disk: do not integrate without approval  
- Original outbox `498|0|40489f42212fcb4e17f5809956b979aa` preserved  

Uncommitted Personal/NXT diffs exist in the working tree alongside Business empty work — selective checkpoint recommended for Business empty only; do **not** commit mass `apk/` deletions.

## Pack phases → NXT track

| Pack phase | NXT track | Entry criteria | Exit sketch |
|---|---|---|---|
| 1 Foundation | B01 | B00 exit | Theme Obsidian fidelity; account reuse; Business app states native |
| 2 Workspace | B02 | B01 | Company create/membership/switch; Create Moment; empty states wired to `/v1/biz` |
| 3 Shared components | B03 | B02 | Masters + transaction sheets + pickers |
| 4 Trading | B04 | B03 + OpenAPI bind | Full Trading baseline |
| 5 Retail | B05 | B04 | Counter-first; obsolete orders blocked |
| 6 Manufacturing | B06 | B04/B05 shared core | Unified mfg + job work; no AllocateProductionCost until deps |
| 7 Marketing | B07 | B03 | Client vs Own independently; Own forbid client AR |
| 8 Shared intelligence | B08 | Prior verticals partial OK | Action Center/Search/Reports/Intelligence with real APIs |
| 9 Business Stories | B09 | Memory contracts | **PARTIAL** — shared native Story + 5 page defs; Save blocked (schema package); fixture/device/iOS/PDF pending; stop before B10 |
| 10 Restaurant/Services | B10 | **Separate authorities** | Blocked until authorities confirmed |
| 11 Acceptance | B11 | All prior | Android + iOS + backend + security + visual |

## Already started (pre-B01)

- Native Business empty host (pack empty_states_v3) on APK_NXT + Momentra_next  
- Bootstrap `businessMoments`  
- Fail-closed Create company / Create Moment sheets (no fake persistence)  

## Hard stops before coding B01 screens against APIs

1. Regenerate/export OpenAPI that includes actual `/v1/biz` surface  
2. Isolated Business-enabled acceptance env plan approved (`BUSINESS_ACTIVATION_SAFETY_PACKAGE.md`)  
3. No production runtime enable  
4. No unauthorized schema changes  
5. Stop for review after B00 (this package)  
