# NXT-01A — Baseline protection report

**Status:** PASS  
**Hosts:** `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next`  
**No git stage/commit/push** (approval still required for tracking).

## Backups (verified recoverable)

| Checkpoint | Path | Role |
|------------|------|------|
| Pre-modification | `evidence/backups/nxt01-hosts-20261215T150559Z` (+ `.tar.gz`, 1585 members) | Original untracked baseline |
| Post-approval refresh | `evidence/backups/nxt01-hosts-20261215T152116Z` (+ `.tar.gz`) | Current Next hosts after NXT-01 edits |
| Pointer | `evidence/backups/LATEST.txt` | Lists both `BK_PATH` and `PRE_MOD` |

Recoverability: extract `gradlew` from archive → **RECOVER_OK**; sha inventories present (`APK_NXT.sha256`, `Momentra_next.sha256`).

## Identifiers unchanged

| Platform | ID |
|----------|-----|
| Android | `com.example.momentra` |
| iOS | `resolvingpoint.momentra` |

## Unrelated dirty tree

Left untouched (no clean/reset/stash). Selective plan: `SELECTIVE_GIT_TRACKING_PLAN.md`.
