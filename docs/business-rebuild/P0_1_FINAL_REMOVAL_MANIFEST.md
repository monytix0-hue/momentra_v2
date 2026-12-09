# P0.1 Final Removal Manifest

**Review date:** 2026-12-09  
**Code baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Proposed isolation:** working tree on `business-v4-clean` (90 deletes / 8 modifies under `backend/typescript/`) — **not committed**

### Decision values

| Decision | Meaning |
|---|---|
| **APPROVE** | Business-only; eligible for deletion **after** HOLD prerequisites clear |
| **HOLD** | Blocked until listed prerequisites (compile, client, invite strategy) |
| **REJECT** | Must not delete — shared / Personal / Group / platform |

P0 classes (REPLACE/ARCHIVE/REMOVE) are retained as intent; P0.1 **Decision** is the cleanup gate.

---

## 1. Independent verification vs P0

| P0 claim | Verified |
|---|---|
| 41 files under `modules/business/` at HEAD | Yes (`git ls-tree` count 41) |
| Inbound imports from `api/v1/router.ts` only (static) among `src/` | **Partial** — router is primary static importer; **also** HEAD `projection/service.ts` imports `access-policy`; `governance/resolver.ts` dynamic-imports `access-policy`; `moment/service.ts` dynamic-imports `operating-service` |
| WT already deleted `modules/business/` | Yes (staged `D`) |
| WT router has no `modules/business` imports | Yes |
| WT moment/governance/projection still import deleted modules | **No matches** in current WT sources — stubs advanced, but cleanup commit still HOLD until typecheck/tests prove it |
| Personal/Group tests proposed for delete | **No** — correctly absent from REMOVE set |

**Conclusion:** P0 PASS ≠ safe to delete. Dead-import risk on HEAD is real; WT may have mitigated stubs but cleanup remains **HOLD** until an approved compile+Personal/Group gate.

---

## 2. REJECT — never delete in cleanup

| Path / area | Reason |
|---|---|
| `platform/transaction/run-command.ts`, `platform/events/outbox.ts`, `platform/idempotency/**`, `platform/auth/**`, `platform/database/**`, `platform/redis/**`, `platform/queue/**` | Shared infrastructure |
| `backend/workers/**` runtimes | Shared workers |
| `backend/python/fastapi-ai/**` | Shared AI plane |
| `frds/migrations/**` including `V103__drop_business_v4_teardown.sql` | Preserve history; **do not apply** V103 |
| `modules/personal/**`, `tests/personal-*.test.ts` | Personal |
| `modules/collaboration/**`, `tests/group-*.test.ts` | Group |
| `modules/finance/**` except `business-finance.ts` | Shared finance (FKs into business remain) |
| `app.ts`, `index.ts`, non-Business router shell | Express shell |
| `scripts/migrate.ts` | Migrator + V103 gate |

---

## 3. HOLD — prerequisites before any APPROVE deletion commit

| Item | Prerequisite |
|---|---|
| **Entire cleanup commit** | Typecheck + Personal/Group tests green on the isolation tree; REVIEW stubs complete |
| `modules/business/access-policy.ts` | HEAD callers: `governance/resolver.ts`, `projection/service.ts`, `membership.ts`. WT must keep inline stubs or equivalent — verify no remaining import |
| `modules/business/operating-service.ts` | HEAD caller: `moment/service.ts` (dynamic). Confirm WT no longer imports |
| `modules/business/company-invite-service.ts` | Client `/c/` + `/v1/company/invites` strategy; Group `/j/` must stay distinct |
| `tests/company-invite.test.ts`, `company-member-role.test.ts`, `moment-delete-archive-skus.test.ts` | Keep until invite/SKU product decisions |
| OpenAPI + admin `business-setups` | Update or intentionally document 410 — do not leave lying contracts without decision |
| Projection hints `business.*` | Stop advertising or keep no-op — product decision |

---

## 4. APPROVE (eligible after HOLD clear) — Business module

All paths relative to repo root. Ownership: Business-only. Inbound: router (HEAD) + Business tests. Outbound: Postgres `business.*`, shared platform.

| Path | P0 class | Decision | Notes |
|---|---|---|---|
| `backend/typescript/src/modules/business/access-policy.ts` | REMOVE | HOLD→APPROVE | After governance/projection stubs verified |
| `backend/typescript/src/modules/business/business-closure-reads.ts` | ARCHIVE | APPROVE | Legacy closure |
| `backend/typescript/src/modules/business/business-closure-writers.ts` | ARCHIVE | APPROVE | Legacy closure |
| `backend/typescript/src/modules/business/business-life-enrichment.ts` | REMOVE | APPROVE | |
| `backend/typescript/src/modules/business/business-memory-commands.ts` | REMOVE | APPROVE | |
| `backend/typescript/src/modules/business/business-projection.ts` | REPLACE | APPROVE | Rebuild later |
| `backend/typescript/src/modules/business/business-reads.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/catalog.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/company-invite-service.ts` | REPLACE | HOLD | Invite strategy |
| `backend/typescript/src/modules/business/finance-bridge.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/inventory-bridge.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/khata.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/ledger-backfill.ts` | ARCHIVE | APPROVE | |
| `backend/typescript/src/modules/business/ledger-corrections.ts` | ARCHIVE | APPROVE | |
| `backend/typescript/src/modules/business/ledger-projection.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/marketing-taxonomy.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/membership.ts` | REPLACE | HOLD→APPROVE | After access-policy resolution |
| `backend/typescript/src/modules/business/operating-*.ts` (all operating_* in module) | REPLACE/ARCHIVE | APPROVE* | `operating-service.ts` HOLD→APPROVE with moment stub |
| `backend/typescript/src/modules/business/operations-precision.ts` | ARCHIVE | APPROVE | |
| `backend/typescript/src/modules/business/service.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/setup-service.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/business/trading-facts.ts` | REPLACE | APPROVE | |
| `backend/typescript/src/modules/finance/business-finance.ts` | REMOVE | APPROVE | Business-only finance file |

\*Consumer/restaurant verticals not in Dec 9 five types → APPROVE delete of those operating_* helpers with the module.

---

## 5. APPROVE — story composers (Business vertical)

| Path | Decision |
|---|---|
| Staged-deleted `story/*-story*.ts` verticals (trading/retail/manufacturing/marketing/consumer/restaurant/service) | APPROVE |
| Remaining HEAD `trading-story.ts`, `marketing-story.ts`, `distribution-story.ts` if unused after route wipe | APPROVE after caller check |
| `story/service.ts`, `snapshot.ts`, `profiles.ts` | REJECT (shared entry) — REVIEW only |

---

## 6. APPROVE — Business/operating tests (staged deleted)

All 39 staged-deleted `business-*` / `operating-*` / `trading-facts-*` tests: **APPROVE** after HOLD compile gate.

Untracked `business-removal-boundary.test.ts` / `business-local-removal.test.ts`: **HOLD** (keep as isolation guards or fold into approved suite).

---

## 7. Shared components incorrectly in deletions?

| Check | Result |
|---|---|
| Personal/Group modules in delete set | **None** |
| Platform / workers / migrate in delete set | **None** |
| Shared finance core | **Not** deleted (only `business-finance.ts`) |
| Filename contains Business but shared | `emitLeanBusinessEvent`, V073 personal draft — **not** in delete set (correct) |

No REJECT corrections required beyond enforcing HOLD on shared callers.

---

## 8. Cleanup execution sequence (only after approval)

1. Clear HOLD: typecheck isolation tree; Personal/Group gate; invite strategy decision.  
2. Commit REVIEW stubs + route wipe + APPROVE file deletions together (or stubs first).  
3. Update OpenAPI/admin/hints.  
4. Do **not** run V103; do **not** DROP tables.  
5. Apply worker isolation plan (no-op Business signals).  
6. Re-run Personal/Group regression on clean or dedicated DB.

**P0.1 does not execute this sequence.**
