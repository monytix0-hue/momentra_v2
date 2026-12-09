# P0 Cleanup and Rollback Plan

**Status:** Plan only — **do not execute** until removal manifest + DB preservation strategy are approved.  
**Baseline SHA:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Branch:** `business-v4-clean`

---

## 1. Current state (as of P0 audit)

| Layer | State |
|---|---|
| HEAD | Full Business module (41 files), Business routes, Business tests |
| Working tree | Proposed isolation: 90 staged/unstaged deletes under `backend/typescript/`, 8 modified shared files, untracked boundary tests |
| Database | Untouched by P0; schema preserved |
| Commits | No cleanup commit created by P0 |

---

## 2. Preconditions before any cleanup commit

1. Human review of `P0_FILE_REMOVAL_MANIFEST.md` and `P0_DATABASE_INVENTORY.md`.
2. Explicit written approval to apply proposed REMOVEs (or a subset).
3. Confirm REVIEW files compile without dead imports to deleted modules.
4. Personal/Group regression re-run on a suitable DB (see `P0_REGRESSION_BASELINE.md`).
5. Client owners acknowledge Business API downtime / empty bootstrap slots.
6. **Never** set `ALLOW_DESTRUCTIVE_V103=1` as part of this cleanup.

---

## 3. Phased cleanup (post-approval only)

### Phase A — Application isolation (code)

1. Complete REVIEW stubs in:
   - `modules/moment/service.ts`, `setup-persistence.ts`, `setup-preferences.ts`
   - `modules/device/bootstrap.ts`
   - `modules/governance/resolver.ts`
   - `modules/projection/service.ts`
   - story `snapshot.ts` / `service.ts`
   - notification allowlist / evaluate-business no-ops
   - projection hints (stop advertising dead `business.*` codes if routes gone)
2. Remove Business routes from `api/v1/router.ts` (or keep returning 410/501 deliberately — decide in review).
3. Delete or archive files classed REMOVE/ARCHIVE per manifest (prefer `git rm` of already staged paths after REVIEW compiles).
4. Update OpenAPI + admin `business-setups` to match reality.
5. Keep company `/c/` vs group `/j/` split if invites remain; if company invites removed temporarily, document client impact.

### Phase B — Workers / outbox (runtime)

1. Inventory pending `events.outbox_event` rows with BUSINESS topics (read-only SQL).
2. Allow dispatcher to drain; consumers mark processed / no-op.
3. Do **not** `TRUNCATE` outbox or domain_event globally.
4. Confirm Redis BullMQ queues idle for obsolete Business jobs.

### Phase C — Database (explicit separate approval)

| Action | Allowed? |
|---|---|
| Leave `business.*` tables in place | **Default yes** |
| Additive `V106+` for rebuild | Yes, when designed |
| Run `V103__drop_business_v4_teardown.sql` | **Only** throwaway DB + `ALLOW_DESTRUCTIVE_V103=1` |
| Rewrite historical migrations | **Never** |
| Drop finance/projection FKs casually | **Never** without migration plan |

---

## 4. Rollback instructions

### A. Abort proposed WT isolation (restore HEAD Business tree)

Does **not** require a cleanup commit. From repo root, restore paths from baseline SHA **only when intentionally discarding proposed isolation**:

```bash
# Restore entire Business module + staged deletes to HEAD
git checkout 250f8d072d362b1d11cb3b1c419bd42db47d067a -- \
  backend/typescript/src/modules/business/ \
  backend/typescript/src/modules/finance/business-finance.ts \
  backend/typescript/src/modules/story/ \
  backend/typescript/tests/

# Optionally restore modified shared files to HEAD
git checkout 250f8d072d362b1d11cb3b1c419bd42db47d067a -- \
  backend/typescript/src/api/v1/router.ts \
  backend/typescript/src/modules/device/bootstrap.ts \
  backend/typescript/src/modules/governance/resolver.ts \
  backend/typescript/src/modules/moment/service.ts \
  backend/typescript/src/modules/moment/setup-persistence.ts \
  backend/typescript/src/modules/moment/setup-preferences.ts \
  backend/typescript/src/modules/projection/service.ts
```

**Warning:** This discards proposed isolation edits. P0 did not run this. Only run with explicit intent.

### B. After a cleanup commit was made

```bash
git revert <cleanup-commit-sha>
# or
git checkout 250f8d072d362b1d11cb3b1c419bd42db47d067a -- <paths>
```

### C. Database rollback

- If **no** V103 and no DROP: nothing to roll back.
- If V103 was wrongly applied on throwaway: recreate DB from migrations **without** enabling V103, or restore snapshot.
- Production: restore from backup only — do not "undo" V103 in place.

### D. Outbox / Redis

- Re-queue is unnecessary if events remain PUBLISHED/processed.
- Flushing Redis is not required for Business isolation rollback.

---

## 5. Mobile / OpenAPI compatibility during isolation

| Risk | Mitigation |
|---|---|
| Apps still call `/v1/business/*` | Return stable 404/410/501; coordinate app release |
| Bootstrap empty `business`/`companies` | Shell must tolerate empty inventory |
| OpenAPI stale | Regenerate/update after approved route wipe |
| Invite QR `/c/` | Do not route through Group `/j/` |

---

## 6. P0 execution record

| Action | Done in P0? |
|---|---|
| Inventory + classify | Yes (docs) |
| Commit staged deletions | **No** |
| Restore HEAD over WT | **No** |
| Run V103 | **No** |
| Truncate outbox | **No** |

Cleanup remains **blocked** pending approval.
