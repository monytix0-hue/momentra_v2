# P0 File Removal Manifest

**Audit date:** 2026-12-09T05:51:41Z  
**Inventory baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Proposed isolation:** working tree on `business-v4-clean` (staged/unstaged) — **not approved**  
**Rule:** Do not execute further deletions until this manifest and DB preservation strategy are reviewed.

### Status column

| Value | Meaning |
|---|---|
| `present` | Exists at HEAD; unchanged in WT |
| `staged_deleted` | Staged `D` vs HEAD (proposed remove already in index) |
| `modified` | Modified in WT vs HEAD |
| `untracked` | Exists only in WT |

### Class column

`RETAIN` | `REPLACE` | `ARCHIVE` | `REMOVE` | `REVIEW`

---

## A. Shared infrastructure — RETAIN (do not delete)

| Path | Status | Class | Reason / evidence |
|---|---|---|---|
| `backend/typescript/src/app.ts` | present | RETAIN | Express shell, `/v1`, `/admin/api`, health |
| `backend/typescript/src/index.ts` | present | RETAIN | Process entry |
| `backend/typescript/src/api/v1/router.ts` | modified | REVIEW | Shared router; Business routes proposed stripped — keep shell |
| `backend/typescript/src/platform/transaction/run-command.ts` | present | RETAIN | Shared commands |
| `backend/typescript/src/platform/events/outbox.ts` | present | RETAIN | Domain events + outbox |
| `backend/typescript/src/platform/idempotency/store.ts` | present | RETAIN | Idempotency |
| `backend/typescript/src/platform/auth/index.ts` | present | RETAIN | Firebase auth |
| `backend/typescript/src/platform/auth/uuid.ts` | present | RETAIN | Identity UUID |
| `backend/typescript/src/platform/database/pool.ts` | present | RETAIN | Postgres pool |
| `backend/typescript/src/platform/redis/client.ts` | present | RETAIN | Redis |
| `backend/typescript/src/platform/queue/outbox-queue.ts` | present | RETAIN | BullMQ |
| `backend/typescript/src/platform/queue/outbox-dispatch.ts` | present | RETAIN | Dispatcher (REVIEW Business map only) |
| `backend/typescript/src/platform/queue/notification-queue.ts` | present | RETAIN | Notifications queue |
| `backend/typescript/src/platform/queue/analytics-queue.ts` | present | RETAIN | Analytics queue |
| `backend/typescript/src/platform/errors/errors.ts` | present | RETAIN | AppError |
| `backend/typescript/src/platform/config.ts` | present | RETAIN | Config |
| `backend/workers/outbox-dispatcher/` | present | RETAIN | Worker runtime |
| `backend/workers/projection-worker/` | present | RETAIN | Worker runtime |
| `backend/workers/notification-worker/` | present | RETAIN | Worker runtime |
| `backend/workers/scheduler/` | present | RETAIN | Worker runtime |
| `backend/workers/analytics-worker/` | present | RETAIN | Worker runtime |
| `backend/workers/memory-worker/` | present | RETAIN | Worker runtime |
| `backend/python/fastapi-ai/` | present | RETAIN | AI plane |
| `frds/migrations/**` (all applied history) | present | RETAIN | Never rewrite; never auto-drop |
| `modules/personal/**` | present | RETAIN | Personal domain |
| `modules/collaboration/**` (Group) | present | RETAIN | Group domain; REVIEW company_membership joins |
| Firebase Auth / FCM integration paths | present | RETAIN | Auth + push |
| Supabase media plumbing (`modules/media/service.ts`) | present | REVIEW | Keep storage; REVIEW Business scope branches |

---

## B. `modules/business/` — HEAD inventory (41) — proposed REMOVE/REPLACE

All were present at HEAD; all are `staged_deleted` in WT. Pure Business module — **proposed REMOVE** after approval, content **REPLACE** in rebuild. Dependency: only Business routes/tests/scripts; no Personal/Group exclusive callers of these files as modules.

| Path | Status | Class | Reason |
|---|---|---|---|
| `backend/typescript/src/modules/business/access-policy.ts` | staged_deleted | REMOVE | Business authz policy only |
| `backend/typescript/src/modules/business/business-closure-reads.ts` | staged_deleted | ARCHIVE | Legacy closure reads; rebuild may not keep |
| `backend/typescript/src/modules/business/business-closure-writers.ts` | staged_deleted | ARCHIVE | Legacy closure writers |
| `backend/typescript/src/modules/business/business-life-enrichment.ts` | staged_deleted | REMOVE | Business Life enrichment |
| `backend/typescript/src/modules/business/business-memory-commands.ts` | staged_deleted | REMOVE | Business memory commands |
| `backend/typescript/src/modules/business/business-projection.ts` | staged_deleted | REPLACE | Business projections |
| `backend/typescript/src/modules/business/business-reads.ts` | staged_deleted | REPLACE | Business reads |
| `backend/typescript/src/modules/business/catalog.ts` | staged_deleted | REPLACE | Operating catalog |
| `backend/typescript/src/modules/business/company-invite-service.ts` | staged_deleted | REPLACE | Company `/c/` invites — rebuild must preserve `/c/` vs `/j/` |
| `backend/typescript/src/modules/business/finance-bridge.ts` | staged_deleted | REPLACE | Finance bridge |
| `backend/typescript/src/modules/business/inventory-bridge.ts` | staged_deleted | REPLACE | Inventory bridge |
| `backend/typescript/src/modules/business/khata.ts` | staged_deleted | REPLACE | Khata |
| `backend/typescript/src/modules/business/ledger-backfill.ts` | staged_deleted | ARCHIVE | Backfill utility |
| `backend/typescript/src/modules/business/ledger-corrections.ts` | staged_deleted | ARCHIVE | Corrections utility |
| `backend/typescript/src/modules/business/ledger-projection.ts` | staged_deleted | REPLACE | Ledger projection |
| `backend/typescript/src/modules/business/marketing-taxonomy.ts` | staged_deleted | REPLACE | Marketing taxonomy (Dec 9 V6.0) |
| `backend/typescript/src/modules/business/membership.ts` | staged_deleted | REPLACE | Company membership |
| `backend/typescript/src/modules/business/operating-board-metrics.ts` | staged_deleted | REPLACE | Board metrics |
| `backend/typescript/src/modules/business/operating-catalog.ts` | staged_deleted | REPLACE | Operating catalog |
| `backend/typescript/src/modules/business/operating-consumer-service-p1.ts` | staged_deleted | ARCHIVE | Consumer service vertical (not in Dec 9 five moment types) |
| `backend/typescript/src/modules/business/operating-einvoice.ts` | staged_deleted | REPLACE | E-invoice |
| `backend/typescript/src/modules/business/operating-gst-states.ts` | staged_deleted | REPLACE | GST states |
| `backend/typescript/src/modules/business/operating-gst.ts` | staged_deleted | REPLACE | GST |
| `backend/typescript/src/modules/business/operating-gstin.ts` | staged_deleted | REPLACE | GSTIN |
| `backend/typescript/src/modules/business/operating-gstr.ts` | staged_deleted | REPLACE | GSTR |
| `backend/typescript/src/modules/business/operating-hsn.ts` | staged_deleted | REPLACE | HSN (8-digit rule from learnings) |
| `backend/typescript/src/modules/business/operating-manufacturing-p1.ts` | staged_deleted | REPLACE | Manufacturing |
| `backend/typescript/src/modules/business/operating-manufacturing.ts` | staged_deleted | REPLACE | Manufacturing |
| `backend/typescript/src/modules/business/operating-marketing.ts` | staged_deleted | REPLACE | Marketing campaigns |
| `backend/typescript/src/modules/business/operating-masters.ts` | staged_deleted | REPLACE | Masters |
| `backend/typescript/src/modules/business/operating-retail-contract.ts` | staged_deleted | REPLACE | Retail |
| `backend/typescript/src/modules/business/operating-service.ts` | staged_deleted | REPLACE | Operating service core |
| `backend/typescript/src/modules/business/operating-trading-contract.ts` | staged_deleted | REPLACE | Trading & Distribution |
| `backend/typescript/src/modules/business/operating-trading-lov.ts` | staged_deleted | REPLACE | Trading LOV |
| `backend/typescript/src/modules/business/operating-widget-catalog.ts` | staged_deleted | REPLACE | Widgets |
| `backend/typescript/src/modules/business/operating-widget-engine.ts` | staged_deleted | REPLACE | Widget engine |
| `backend/typescript/src/modules/business/operating-widget-service.ts` | staged_deleted | REPLACE | Widget service |
| `backend/typescript/src/modules/business/operations-precision.ts` | staged_deleted | ARCHIVE | Legacy ops precision |
| `backend/typescript/src/modules/business/service.ts` | staged_deleted | REPLACE | Company/service entry |
| `backend/typescript/src/modules/business/setup-service.ts` | staged_deleted | REPLACE | Business setup |
| `backend/typescript/src/modules/business/trading-facts.ts` | staged_deleted | REPLACE | Trading facts |

**Also staged deleted:**

| Path | Status | Class | Reason |
|---|---|---|---|
| `backend/typescript/src/modules/finance/business-finance.ts` | staged_deleted | REMOVE | Business-only finance module file |

---

## C. Story composers

| Path | Status | Class | Reason |
|---|---|---|---|
| `backend/typescript/src/modules/story/trading-story-v3.ts` | staged_deleted | ARCHIVE | Vertical story; rebuild TBD |
| `backend/typescript/src/modules/story/retail-story.ts` | staged_deleted | ARCHIVE | Vertical story |
| `backend/typescript/src/modules/story/retail-story-v3.ts` | staged_deleted | ARCHIVE | Vertical story |
| `backend/typescript/src/modules/story/manufacturing-story.ts` | staged_deleted | ARCHIVE | Vertical story |
| `backend/typescript/src/modules/story/manufacturing-story-v3.ts` | staged_deleted | ARCHIVE | Vertical story |
| `backend/typescript/src/modules/story/marketing-story-v3.ts` | staged_deleted | ARCHIVE | Vertical story |
| `backend/typescript/src/modules/story/consumer-story-v3.ts` | staged_deleted | ARCHIVE | Not in Dec 9 five types |
| `backend/typescript/src/modules/story/restaurant-story-v3.ts` | staged_deleted | ARCHIVE | Not in Dec 9 five types |
| `backend/typescript/src/modules/story/service-story.ts` | staged_deleted | ARCHIVE | Consumer service story |
| `backend/typescript/src/modules/story/trading-story.ts` | present | ARCHIVE | Older trading story still at HEAD |
| `backend/typescript/src/modules/story/marketing-story.ts` | present | ARCHIVE | Older marketing story |
| `backend/typescript/src/modules/story/distribution-story.ts` | present | ARCHIVE | Distribution story |
| `backend/typescript/src/modules/story/service.ts` | present | REVIEW | Shared story entry |
| `backend/typescript/src/modules/story/snapshot.ts` | present | REVIEW | Reads `business.operating_event` |
| `backend/typescript/src/modules/story/profiles.ts` | present | REVIEW | Profile registry |

---

## D. Shared modules — REVIEW (do not REMOVE for filename)

| Path | Status | Class | Reason / evidence |
|---|---|---|---|
| `backend/typescript/src/modules/device/bootstrap.ts` | modified | REVIEW | Empties Business slots in WT; SQL/types remain |
| `backend/typescript/src/modules/governance/resolver.ts` | modified | REVIEW | BUSINESS hard-deny stub in WT |
| `backend/typescript/src/modules/moment/service.ts` | modified | REVIEW | Domain create/link/delete embeds Business SQL |
| `backend/typescript/src/modules/moment/setup-persistence.ts` | modified | REVIEW | `insertBusinessSetupRow` |
| `backend/typescript/src/modules/moment/setup-preferences.ts` | modified | REVIEW | Setup prefs |
| `backend/typescript/src/modules/projection/service.ts` | modified | REVIEW | BUSINESS projection branches |
| `backend/typescript/src/modules/moment/projection-routing.ts` | present | REVIEW | Maps BUSINESS → `business.moments` / `business.pulse` |
| `backend/typescript/src/platform/projections/hints.ts` | present | REVIEW | Advertises business hint codes |
| `backend/typescript/src/platform/notifications/signals/evaluate-business.ts` | present | REVIEW | Business signals |
| `backend/typescript/src/platform/notifications/allowlist.ts` | present | REVIEW | Business event names |
| `backend/typescript/src/platform/notifications/dispatch.ts` | present | REVIEW | Company recipients |
| `backend/typescript/src/modules/media/service.ts` | present | REVIEW | COMPANY scope |
| `backend/typescript/src/modules/memory/memory-attachments.ts` | present | REVIEW | BUSINESS reader |
| `backend/typescript/src/modules/finance/expense-attachments.ts` | present | REVIEW | `finance.business_expense_context` |
| `backend/typescript/src/modules/account/service.ts` | present | REVIEW | Erasure vs membership |
| `backend/typescript/src/modules/analytics/engine.ts` | present | REVIEW | BUSINESS context |
| `backend/typescript/src/modules/work/service.ts` | present | REVIEW | Business context |
| `backend/typescript/src/modules/collaboration/service.ts` | present | REVIEW | May join `company_membership` |
| `backend/typescript/src/api/admin/telemetry-router.ts` | present | REVIEW | `/business-setups` |
| `backend/typescript/openapi/momentra-v1.yaml` | present | REVIEW | Documents Business APIs |

---

## E. Tests — HEAD Business/operating (42) — proposed REMOVE

All except company/moment-delete survivors are `staged_deleted` in WT.

| Path | Status | Class |
|---|---|---|
| `backend/typescript/tests/business-company-life.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-gap1-activity.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-gap3-life.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-gap4-memory.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-marketing-v6-at.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-moment-without-company.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-ops-three-layer-join.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p0-authz-live.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p01-authz-hardening-live.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p03-authz-consistency-live.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p1-finance-inventory-live.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p2-ledger-integrity-live.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p3-marketing-at.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p3-widget-analytics.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-p4-openapi-widgets.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-s4-finance.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-setup-client-commercials.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-setup-draft.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-v4-cross-industry.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/business-v4-foundations.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-consumer-service-p0.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-consumer-service-p1.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-consumer-service-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-distribution-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-gstr.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-manufacturing-p0.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-manufacturing-p1.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-manufacturing.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-marketing-client-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-marketing-own-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-masters.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-moments.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-restaurant-food-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-retail-analytics.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-retail-store-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-trading-analytics.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-trading-projection.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/operating-trading-quickadds.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/trading-facts-m01-m18.test.ts` | staged_deleted | REMOVE |
| `backend/typescript/tests/company-invite.test.ts` | present | REVIEW | Keep until `/c/` invite rebuild; covers company invites |
| `backend/typescript/tests/company-member-role.test.ts` | present | REVIEW | Membership roles |
| `backend/typescript/tests/moment-delete-archive-skus.test.ts` | present | REVIEW | SKU archive on moment delete |
| `backend/typescript/tests/zod-message.test.ts` | modified | REVIEW | Shared zod; incidental WT edit |
| `backend/typescript/tests/business-removal-boundary.test.ts` | untracked | REVIEW | Proposed isolation guard test |
| `backend/typescript/tests/business-local-removal.test.ts` | untracked | REVIEW | Proposed isolation guard test |

### Personal / Group tests — RETAIN

| Path | Class |
|---|---|
| `backend/typescript/tests/personal-*.test.ts` (8 files) | RETAIN |
| `backend/typescript/tests/group-*.test.ts` (6 files) | RETAIN |

---

## F. Scripts — REVIEW / ARCHIVE

| Path | Class | Reason |
|---|---|---|
| `backend/typescript/scripts/business-v104-backfill.ts` | ARCHIVE | V104 backfill; never V103 |
| `backend/typescript/scripts/qa/seed-distribution-operating.ts` | ARCHIVE | QA seed |
| `backend/typescript/scripts/qa/seed-manufacturing-operating.ts` | ARCHIVE | QA seed |
| `backend/typescript/scripts/qa/seed-maestro-fixtures.ts` | REVIEW | Shared Maestro fixtures may include companies |
| `backend/typescript/scripts/qa/reset-maestro-fixtures.ts` | REVIEW | Archives QA companies |
| `backend/typescript/scripts/migrate.ts` | RETAIN | Migrator + V103 gate |

---

## G. Mobile / web (compatibility inventory only — not P0 deletion targets)

WT shows many Android/iOS Business shell modifications. **Out of scope for backend removal.** Documented as API compatibility risk in `P0_REPOSITORY_AUDIT.md`.

---

## H. Safety verdict on proposed WT deletions

| Question | Answer |
|---|---|
| Are staged Business module deletions Business-only? | **Yes** for `modules/business/*` and listed story/tests |
| Are they safe to commit without REVIEW file completion? | **No** — router/bootstrap/moment/governance still reference Business; dead imports break compile |
| Safe to DROP database? | **No** — see `P0_DATABASE_INVENTORY.md` |
| Approved for execution in P0? | **No** — wait for review |

---

## P0 status

Manifest **complete**. Destructive cleanup **not executed**.
