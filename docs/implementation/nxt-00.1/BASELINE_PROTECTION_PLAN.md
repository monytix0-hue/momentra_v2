# NXT-00.1 — Baseline protection plan

**Goal:** Preserve all existing user changes; keep original implementation paths; allow NXT work only inside the write boundary.

**Forbidden without explicit approval:** `git stash`, `git reset`, `git clean`, delete, checkout-over, force-push, commit.

---

## Authority baseline

| Layer | Authority |
|-------|-----------|
| Git commit inventory | HEAD `227f4769` on `business-v4-clean` |
| Working-tree user changes | Current dirty + untracked state (3671 porcelain) — **preserve** |
| Native implementation hosts | **NR01** on disk: `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next` |
| NR03 | Reference only under `.worktrees/native-rebuild-nr00` — **do not copy wholesale** |
| Backend runtime | Retained existing API (`backend/api` on disk); Business fail-closed |
| Design | Approved HTML under `momentra screens/` |

---

## Safe strategy (no destructive commands)

1. **Freeze mental model:** Treat untracked `Mobile apps/` and `backend/api/` as first-class user assets even though git does not track them yet.  
2. **Do not `git clean -fd` / `git reset --hard`:** Either would erase Next hosts and API.  
3. **Do not checkout worktree files onto main** without a path allowlist review.  
4. **Future commits (when approved):** Prefer additive commits that *add* `Mobile apps/APK_NXT` + `Mobile apps/Momentra_next` + docs — never “restore” root `Momentra_next` AD paths over the moved hosts.  
5. **NXT coding:** Only under write allowlist (`NATIVE_WRITE_BOUNDARY.md`).  
6. **Personal backend integration:** Propose-only until approved (`V129_V132_INTEGRATION_PLAN.md`) — apply on disposable DB / separate worktree first.  
7. **NR03 reuse:** Cherry-pick *components* after classification — never `cp -a` NR03 tree onto main.  
8. **Worktrees:** Leave nr00/nr01r/pma01/r01/p02 intact as references; do not merge their dirt into main blindly.

---

## Overwrite / merge conflict map

| Conflict | Risk | Mitigation |
|----------|------|------------|
| Untracked `Mobile apps/` vs git clean | **Critical loss** | Never clean; optional approved `git add` later |
| Root `Momentra_next` `AD` vs `Mobile apps/Momentra_next` | Path collision if recreated | Leave AD; keep Mobile apps path |
| `backend/typescript` mass `D` vs untracked `backend/api` | Dual trees | Do not resurrect typescript over api without approval |
| NR03 `applicationId` / bundle `.next` vs NR01 ids | Firebase mismatch | Document only (`APPLICATION_IDENTITY_AUDIT.md`); no id change |
| PMA `692a7f75` vs dirty main | 19 commits + WT dirt | Integrate via dedicated worktree / PR — not in-place on dirty main |
| Worktree nr00 dirt (1393) | Parallel edits | Keep isolated |

---

## Preservation checklist (operators)

- [ ] No stash/reset/clean without written approval  
- [ ] No identifier changes without approval  
- [ ] No NR03 directory copy  
- [ ] No production migrations  
- [ ] Backup recommendation (manual): archive `Mobile apps/APK_NXT` + `Mobile apps/Momentra_next` + `backend/api` tarball before any future git surgery — **not executed in NXT-00.1**  

---

## Recommended future (approval-gated) first commit shape

When the user approves a commit (not now):

1. Add only: `Mobile apps/APK_NXT/**`, `Mobile apps/Momentra_next/**`, `docs/implementation/nxt-00/**`, `docs/implementation/nxt-00.1/**`  
2. Exclude: keystores, `.env`, `local.properties`, admin SDK JSON, build outputs  
3. Leave legacy `apk/` / `momentra/` WT deletions unresolved until a dedicated cleanup ticket  

This plan **does not** perform that commit.
