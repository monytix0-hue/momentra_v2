# NXT-00 — Native Rebuild Baseline Report

**Date:** 2026-12-15  
**Repo:** `/mnt/Coding/momentra` (origin `momentra_v2`)  
**Scope:** Audit only — no screen implementation, no legacy native edits, no backend/schema changes, no production migrations, no commit/push.  
**Exclusive native targets:** `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next`  
**Not used as implementation root:** `/mnt/Coding/momentra_v3`

---

## Verdict

| Gate | Result |
|------|--------|
| **NXT-00 overall** | **PASS WITH GAPS** |
| Proceed to NXT-01 screen implementation | **STOP FOR REVIEW** — resolve blockers in `RISKS_AND_BLOCKERS.md` first |

Audit deliverables are complete with file-backed evidence. Gaps are structural (dirty tree, host drift, migrations ahead of baseline), not missing design authorities.

---

## Inventory baseline (evidence)

| Fact | Evidence |
|------|----------|
| Current branch / HEAD | `business-v4-clean` @ `227f476945d3080304c19a3a41cdab30c8d6a429` |
| Working tree | **Dirty** — `git status --porcelain` ≈ **3669** entries (legacy `momentra/` + `apk/` churn dominates) |
| Worktrees | `native-rebuild-nr00` @ `227f4769`; `native-rebuild-nr01r` @ `b0540b94`; `native-rebuild-on-pma01` @ `8ad219eb`; `r01-personal-expense-e2e` @ `18215f0c`; `p02-fc01-android-baseline` @ `65749be5` (detached) |
| PMA tip ahead of baseline | `692a7f75` is **19 commits** ahead of `227f4769` (Personal/foundation + V129–V132) |
| Android Next (main disk) | 18 `.kt`; `applicationId` `com.example.momentra`; `versionName` `0.1.0-nr01` |
| Android Next (NR worktree) | 48 `.kt`; `applicationId` `resolvingpoint.momentra.next`; `versionName` `0.3.0-nr03` |
| iOS Next (main disk) | 15 `.swift`; bundle `resolvingpoint.momentra`; Firebase + GoogleSignIn SPM |
| iOS Next (NR worktree) | 27 `.swift` |
| Design authorities | All six preserved packs **present** under `momentra screens/` — hashes match NR00 manifest |
| 191-screen registry | `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` — **191 unique** `screenId`s verified |
| FRDS on HEAD | `MIGRATION_ORDER.txt` through **V128**; **V129–V132 absent** on this tip |
| FRDS on PMA01 tip | V129–V132 present in `.worktrees/native-rebuild-on-pma01` / `r01-personal-expense-e2e` |

**Rule:** Do not treat the dirty working tree as inventory. Prefer git HEAD + explicit Next-host paths + worktree authority for advanced Next code.

---

## Phase summary

| Phase | Outcome |
|-------|---------|
| A — Repository audit | Complete — see `REPOSITORY_AUDIT.md` |
| B — Design authority | Preserve list verified; superseded HTML called out — see `DESIGN_AUTHORITY_MANIFEST.md` |
| C — Native architecture | Proposed for shared Android/iOS — see `NATIVE_ARCHITECTURE_PLAN.md` |
| D — Implementation readiness | 191-row matrix — see `SCREEN_IMPLEMENTATION_REGISTRY.md` |

---

## Deliverable index

| File | Purpose |
|------|---------|
| `REPOSITORY_AUDIT.md` | Git, hosts, configs, assets, prior NR packs |
| `DESIGN_AUTHORITY_MANIFEST.md` | Preserve / conflict / superseded design artifacts |
| `BACKEND_READINESS_MATRIX.md` | Auth, routes, gates, migrations |
| `NATIVE_ARCHITECTURE_PLAN.md` | Shared Android/iOS architecture proposal |
| `SCREEN_IMPLEMENTATION_REGISTRY.md` | Screen-by-screen matrix (191) |
| `IMPLEMENTATION_ROADMAP.md` | Suggested NXT-01+ sequencing (not started) |
| `RISKS_AND_BLOCKERS.md` | Blockers before NXT-01 |
| `NXT_00_EXIT_REPORT.md` | Exit criteria + review stop |

Related prior packs (not replaced): `docs/implementation/native-rebuild/nr00-nr01/`, `docs/audit/a01-a04/`, `docs/implementation/personal-master-acceptance/`, `docs/implementation/f05/`.

---

## Explicit non-actions (held)

- No deletion of existing files  
- No edits to legacy `Mobile apps/apk` or `Mobile apps/momentra`  
- No backend or FRDS schema changes  
- No migrations against production/remote DBs  
- No screen implementation  
- No product-decision changes  
- No commit or push  

---

## Recommended next step (after review)

1. Choose Next-host authority: main NR01 shell vs NR worktree NR03 (48/27 files).  
2. Isolate work on a clean worktree based on `692a7f75` (or rebase Next hosts onto PMA01) so V129–V132 and Personal APIs align.  
3. Only then open NXT-01 for the first approved screen slice.
