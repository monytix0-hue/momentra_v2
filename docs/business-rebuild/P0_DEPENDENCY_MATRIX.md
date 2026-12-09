# P0 Dependency Matrix

**Audit date:** 2026-12-09T05:51:41Z  
**Inventory baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Proposed isolation state:** current working tree on `business-v4-clean` (not approved)

Edges are Business ↔ other domains. Classification guidance: RETAIN shared infrastructure; REVIEW shared callers; REPLACE/REMOVE Business-only leaves after approval.

---

## Legend

| Class | Meaning |
|---|---|
| RETAIN | Must survive rebuild unchanged |
| REVIEW | Shared file with Business SQL/branches — edit carefully |
| REPLACE | Business domain logic to rebuild against Dec 9 specs |
| ARCHIVE | Business-only artifact keep out of active tree after clients stop |
| REMOVE | Business-only candidate deletion (pending approval) |

---

## Matrix

| From (Business / coupled) | To | Coupling | Evidence | Class |
|---|---|---|---|---|
| `modules/business/*` (41 files) | `api/v1/router.ts` | Router imports + ~63 Business route registrations | HEAD `router.ts` L398–L5357 paths `/business/*`, `/companies*`, `/company/invites*` | REPLACE → REMOVE (module); REVIEW (router shell) |
| `modules/business/company-invite-service.ts` | Clients + `web/invite` | Mint/redeem `/v1/company/invites`; deeplink `momentra.tech/c/{code}` | Learning: `/c/` must not collide with Group `/j/` | REPLACE (service); RETAIN invite site split |
| `modules/collaboration/invite-service.ts` | Group joins | `/j/` codes | Distinct from company invites | RETAIN |
| `modules/moment/service.ts` | `business.business_moment_context`, setup, company link, SKU archive | `createMoment` / `linkBusinessMomentCompany` / delete | HEAD `moment/service.ts` Business SQL | REVIEW |
| `modules/moment/setup-persistence.ts` | `business.business_system_setup` | `insertBusinessSetupRow` | HEAD setup-persistence | REVIEW |
| `modules/moment/setup-preferences.ts` | Business family prefs | Shared setup preferences | WT modified | REVIEW |
| `modules/device/bootstrap.ts` | Shell inventory | `MeBootstrap.business` + `companies`; SQL to `business.*` | HEAD bootstrap types + queries | REVIEW |
| `modules/governance/resolver.ts` | Authz | Company membership + BUSINESS authorize | HEAD resolver; WT hard-deny stub | REVIEW |
| `modules/finance/*` + `business/finance-bridge.ts` | Ledger / expenses | `finance.*` FKs → `business.company`; expense attachments check company membership | `V007__finance.sql`; `expense-attachments.ts` | REVIEW (finance core); REPLACE (bridge) |
| `modules/finance/business-finance.ts` | Business finance APIs | Staged deleted in WT | HEAD present | REPLACE / REMOVE |
| `modules/projection/service.ts` | Surfaces | BUSINESS available-actions / projection codes | `moment/projection-routing.ts` → `business.moments` / `business.pulse` | REVIEW |
| `platform/projections/hints.ts` | Clients | Publishes `business.*` hint codes | hints.ts L13–39 | REVIEW |
| `modules/story/*` vertical composers | Operating events | Snapshot reads `business.operating_event` | HEAD story/*; WT staged delete of 9 composers | ARCHIVE / REPLACE |
| `modules/story/service.ts` + `snapshot.ts` | All story entry | Shared story pipeline | Still present | REVIEW |
| `modules/media/service.ts` | Uploads | COMPANY / BUSINESS moment scope via membership | media service domain switch | REVIEW |
| `modules/memory/memory-attachments.ts` | Attachments | BUSINESS reader via company membership | memory-attachments | REVIEW |
| `modules/account/service.ts` | Erasure | Leaves `business.company_membership` | account service | REVIEW |
| `modules/analytics/engine.ts` + lean-events | Telemetry | `BUSINESS` context burn/runway | analytics engine; lean-analytics-router | REVIEW |
| `modules/work/service.ts` | Assignments | Business context lookup; FKs in `work` schema | work service + V006 | REVIEW |
| `modules/notifications/*` | Inbox / prefs | Company join threads | inbox, reminders | REVIEW |
| `platform/notifications/signals/evaluate-business.ts` | Derived signals | Business evaluators | HEAD signals/ | REPLACE (stub OK) |
| `platform/notifications/allowlist.ts` + `dispatch.ts` | FCM | Business event names, company recipients | allowlist / dispatch | REVIEW |
| `platform/queue/outbox-dispatch.ts` | Workers | `mapAnalyticsContext` includes BUSINESS | outbox-dispatch | RETAIN (dispatcher); REVIEW mapping |
| `platform/events/outbox.ts` | Commands | Domain event + outbox insert | Shared for all domains | RETAIN |
| `platform/transaction/run-command.ts` | Writes | Idempotent commands | Shared | RETAIN |
| `platform/auth/*` | All routes | Firebase bearer | Shared | RETAIN |
| `platform/redis/*` + BullMQ queues | Workers | Rate limit, queues | Shared | RETAIN |
| `platform/database/pool.ts` | All SQL | Pool | Shared | RETAIN |
| Workers (`outbox-dispatcher`, `projection-worker`, `notification-worker`, `scheduler`, `analytics-worker`, `memory-worker`) | Redis + Postgres | No Business-only packages; consume shared queues | `backend/workers/*` | RETAIN runtimes |
| `fastapi-ai` | Internal AI | `MOMENTRA_AI_INTERNAL_KEY` | Compose / AI module | RETAIN |
| Supabase Storage | Media bytes | `momentra-media` bucket via API | media module | RETAIN |
| Admin `GET /admin/api/.../business-setups` | Telemetry | `telemetry/admin-service.getBusinessSetupReport` | `api/admin/telemetry-router.ts` | REVIEW / REPLACE report |
| OpenAPI `momentra-v1.yaml` | Clients | Documents `/business/*`, `/companies*`, `/company/invites*` | openapi YAML | REVIEW (stale after isolation) |
| iOS / Android Business shells | API | Call operating / company / invite endpoints | `momentra/.../BusinessOperating`, `apk/.../ui/shell/business` | Compatibility risk — out of P0 cleanup scope |
| Group collaboration access | `business.company_membership` | Joins for moment access in some paths | collaboration service | REVIEW |
| Personal modules | — | No required dependency on Business operating ledger | `modules/personal/*` | RETAIN |

---

## Critical shared-boundary notes

1. **Company `/c/` vs Group `/j/`** — company invite redeem stays on `/v1/company/invites`; Group invite service must never claim those codes.
2. **Filename contains "Business"** — does **not** imply REMOVE. Examples: `emitLeanBusinessEvent` used across domains; `V073__personal_business_moment_draft.sql` is Personal draft; finance FKs named with business are schema coupling, not dead code.
3. **Proposed WT deletions** already removed `modules/business/*` from the index while leaving REVIEW files half-stubbed — Personal/Group CI risk until REVIEW edits are complete and approved.

---

## Worker / outbox isolation (controlled, not executed)

| Concern | Path | Action when approved |
|---|---|---|
| Outbox BUSINESS topics | `events.outbox_event` + dispatcher | Allow drain; mark consumers processed; do not global truncate |
| Notification allowlist | `platform/notifications/allowlist.ts` | Keep FCM infra; no-op Business-only signals |
| Projection hints | `hints.ts` | Stop advertising dead codes once routes gone |
| Analytics BUSINESS context | `modules/analytics/engine.ts` | Idle branch OK |

---

## P0 status

Dependency matrix **complete**. No edges deleted in this phase.
