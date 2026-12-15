# NXT-00.1 — Dirty tree inventory

**Date:** 2026-12-15  
**Branch / HEAD:** `business-v4-clean` @ `227f476945d3080304c19a3a41cdab30c8d6a429`  
**Porcelain lines:** **3671** (re-count; NXT-00 cited ≈3669)  
**Raw dump:** `_dirty_raw.txt` · **Classified TSV:** `_dirty_classified.tsv`  
**Actions taken:** inventory only — **no** stash / reset / clean / delete / checkout / commit.

---

## Status code summary

| XY | Count | Meaning (git porcelain) |
|----|------:|-------------------------|
| ` D` | 2425 | Deleted in work tree (index clean) |
| `A ` | 525 | Added to index |
| `RD` | 285 | Renamed in index, deleted in work tree |
| `MD` | 156 | Modified in index, deleted in work tree |
| `AD` | 155 | Added in index, deleted in work tree |
| ` M` | 38 | Modified in work tree |
| `D ` | 69 | Deleted in index |
| `M ` | 3 | Modified in index |
| `??` | 11 | Untracked |
| `AM` | 4 | Added in index, modified in work tree |

---

## Classification by kind

| Kind | Count | Notes |
|------|------:|-------|
| LEGACY_IOS | 1388 | Mostly `momentra/` deletions / renames |
| LEGACY_ANDROID | 1108 | Mostly `apk/` deletions / renames |
| BACKEND_OR_SCHEMA | 455 | Dominated by `backend/typescript` **deletes** (`D` ≈448) |
| DESIGN_OR_REFERENCE_ASSET | 436 | Includes `founder/`, screens HTML adds, reference |
| GENERATED_OR_BUILD | 133 | Build/generated under deleted trees |
| DOCUMENTATION | 81 | `docs/` adds/mods + untracked nxt packs |
| WEB_ADMIN_TOOLS | 30 | `web/`, `admin-dashboard/`, `tools/` |
| TOOLING_META | 18 | `.trail/`, `.github`, `.stignore` |
| NATIVE_NEXT_HOST | 12 | Root-level `Momentra_next/**` **AD** (index add, WT delete) |
| OTHER_OR_MIXED | 10 | Root odds (Dockerfile, compose, package.json, …) |

**Sensitive-config hits (7):** legacy deletions of `apk/app/google-services.json`, `apk/keystore/momentra-debug.jks`, `apk/local.properties.example`, `backend/typescript/.env.example`, `momentra/.../GoogleService-Info.plist`, plus related examples. Treat as **protect / do not recreate from memory**; live Next hosts keep their own client configs under `Mobile apps/`.

---

## Critical untracked trees (`??`)

| Path | Risk |
|------|------|
| **`Mobile apps/`** | **Entire Next + legacy mobile folder is untracked** (`git ls-files 'Mobile apps/'` = **0**). Includes `APK_NXT`, `Momentra_next`, `apk`, `momentra`. **Highest overwrite/loss risk** on clean/reset. |
| `backend/api/` | Untracked live API tree (while `backend/typescript` shows mass `D`) |
| `backend/intelligence-api/` | Untracked |
| `docs/implementation/nxt-00/` | NXT-00 audit (this series) |
| `docs/implementation/nxt-00.1/` | This pack |
| `docs/implementation/native-rebuild/` | NR evidence |
| `docs/implementation/f05/` | F05 pack |
| `docs/implementation/personal-master-acceptance/` | PMA docs |
| `.trail/learnings/2026-12-15-nr00-nr01-*.md` | Learnings |
| `.stignore.bak-20261215` | Backup |

---

## Native Next host entries (indexed vs disk)

| Location | Git state | On disk |
|----------|-----------|---------|
| `Mobile apps/APK_NXT` | Inside untracked `Mobile apps/` | **Present** — NR01 authority (18 `.kt`) |
| `Mobile apps/Momentra_next` | Inside untracked `Mobile apps/` | **Present** — NR01 authority (15 `.swift`) |
| Root `Momentra_next/**` (12 paths) | `AD` — staged add, **deleted from WT** | **Absent** at repo root (moved under `Mobile apps/`) |

Do **not** restore root `Momentra_next` over `Mobile apps/Momentra_next` without approval.

---

## Worktree dirty overlap

| Worktree | HEAD | Dirty lines | Overlap note |
|----------|------|------------:|--------------|
| main `/mnt/Coding/momentra` | `227f4769` | **3671** | Primary user WT — preserve |
| `native-rebuild-nr00` | `227f4769` | 1393 | Same base commit; separate dirt — NR03 reference hosts live here |
| `native-rebuild-nr01r` | `b0540b94` | 257 | Reconcile branch |
| `native-rebuild-on-pma01` | `8ad219eb` | 3 | Near-clean PMA host |
| `r01-personal-expense-e2e` | `18215f0c` | 119 | Audit WT |
| `p02-fc01-android-baseline` | `65749be5` | 0 | Clean detached |

**Merge/overwrite risk:** copying NR03 → main or `git clean` on main can destroy untracked `Mobile apps/` and `backend/api/`. Worktrees share object DB but **not** untracked files.

---

## Recorded commit / hashes (anchors)

| Object | Value |
|--------|-------|
| HEAD | `227f476945d3080304c19a3a41cdab30c8d6a429` |
| PMA tip (reference) | `692a7f7588f4288c4936527def53c3e10a0e391e` |
| `APK_NXT/app/build.gradle.kts` | `71939a2c3ea216acd19bbaa94fb63c42a78581d4aa6e67e685a0903fc854a892` |
| `APK_NXT/app/google-services.json` | `bf6a6bdbb6251a414149d34d2202726d3d29d4e64b58b61af6110dbd350de312` |
| `Momentra_nextApp.swift` | `d8e021b488953f99884f271ede3e4fabe8f6ad0c91e1d46acdc453a0253be5f9` |
| `Momentra_next.xcodeproj/project.pbxproj` | `20aaadf8b55899bc714d71b5555d966c86c2aff368cd88f3bbc24ca003ea8482` |
| `frds/manifest/MIGRATION_ORDER.txt` | `482bca2e3c72223015952100bea1c4f9da2601811589a1dd6d1dc9fd2849b137` |
| 191 registry CSV | `ff1b8d785ffce21cd4529b49c42aae626bed1fad893cfdf7f95a86d14c42382f` |
