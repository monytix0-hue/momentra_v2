# P0.1 Cleanup Readiness Review

**Date:** 2026-12-09  
**Authoritative code baseline:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**P0-A status reviewed:** PASS (inventory) — **does not** by itself authorize deletion  
**Working tree:** Preserved (no restore/discard/commit/extra deletes)

---

## 1. Review of P0 deliverables vs git reality

| P0 doc | Verification |
|---|---|
| `P0_REPOSITORY_AUDIT.md` | Baseline SHA matches `git rev-parse HEAD`. Product baseline was `PENDING_ASSET_IMPORT`; P0.1 imported assets under `reference/business/baseline-2026-12-09/`. |
| `P0_FILE_REMOVAL_MANIFEST.md` | 41 Business module files confirmed. Incomplete on HEAD inbound deps: `access-policy` / `operating-service` called from governance, projection, moment — elevated to HOLD in P0.1. |
| `P0_DEPENDENCY_MATRIX.md` | Edges confirmed; company `/c/` vs group `/j/` remains critical. |
| `P0_DATABASE_INVENTORY.md` | Migrations/tables/FKs confirmed; V103 inspected line-by-line in P0.1. |
| `P0_REGRESSION_BASELINE.md` | 47/52 reproduced; 5 failures independently classified as pre-existing (see regression verification). |
| `P0_CLEANUP_AND_ROLLBACK_PLAN.md` | Still valid; execution blocked pending approval + HOLD clear. |

WT vs HEAD backend/typescript: **90 D**, **8 M**, **3 ??** — proposed isolation only.

---

## 2. Removal readiness

See `P0_1_FINAL_REMOVAL_MANIFEST.md`.

- Business-only module/tests/stories: **APPROVE** after prerequisites.  
- Shared platform/Personal/Group: **REJECT**.  
- `access-policy`, `operating-service`, company invites, cleanup commit as a whole: **HOLD**.

No shared component was found incorrectly listed for deletion; the risk is **committing deletes before REVIEW stubs/typecheck**.

---

## 3. Regression readiness

See `P0_1_REGRESSION_VERIFICATION.md`.

- Group: green on HEAD.  
- Personal 5 failures: pre-existing (vitest runner ×2; S2 null score; three-layer drift assertion; S1 short-UID + polluted DB).  
- Not caused by Business module presence/absence.  
- 52/52 not achieved without separate DB hygiene / test-runner chore (out of P0.1 destructive scope).

---

## 4. Database readiness

See `P0_1_DATABASE_PRESERVATION_PLAN.md`.

- Legacy tables preserved.  
- V103 effects documented; **must not run**.  
- Backups checklist referenced; no production DDL.

---

## 5. Worker readiness

See `P0_1_LEGACY_WORKER_ISOLATION_PLAN.md`.

- Drain/no-op strategy; no truncation.

---

## 6. Reference assets

Imported to `reference/business/baseline-2026-12-09/` with `BASELINE_MANIFEST.md` (SHA-256, versions). Architecture diagrams: **NOT_SUPPLIED**.

---

## 7. Unresolved blockers (cleanup)

1. HOLD: prove isolation tree typechecks with Business modules removed and REVIEW stubs complete.  
2. HOLD: company invite `/c/` product decision while service deleted.  
3. HOLD: OpenAPI/admin/hints consistency plan.  
4. GAP: Personal 52/52 requires clean DB + vitest/test alignment (documented pre-existing).  
5. Client compatibility: native apps still call Business APIs.

---

## 8. Proposed cleanup execution sequence (post-approval only)

1. Human approval of this gate + final manifest.  
2. Clear HOLD prerequisites (typecheck, invite decision, doc updates).  
3. Single cleanup commit: REVIEW stubs + APPROVE deletions + route/OpenAPI updates.  
4. Apply worker no-ops if not already in stubs.  
5. Re-run Personal/Group tests (prefer clean DB).  
6. **Never** V103 / DROP / truncate outbox.

Rollback: `git checkout 250f8d072d362b1d11cb3b1c419bd42db47d067a -- <paths>` per `P0_CLEANUP_AND_ROLLBACK_PLAN.md`.

---

## 9. Exit status

Recorded in `P0_1_APPROVAL_GATE.md`.
