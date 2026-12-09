# P1.1 Existing Infrastructure Mapping

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`refactor(business): isolate legacy domain for unified rebuild`)  
**Local tag:** `business-rebuild-p0-complete`  
**Scope:** Read-only map of retained platform for **new** Business design. Do **not** restore legacy Business modules.  
**P1 authorization (P0 exit):** preparation of P1 contracts only — no automatic implementation, no push/deploy/V103.

---

## Global P0 isolation constraints (still in force)

| Constraint | Behavior |
|---|---|
| HTTP Business surface | `/v1/business/*`, `/v1/companies/*`, `/v1/company/invites/*` → **501** `{ code: 'BUSINESS_UNAVAILABLE' }` |
| Moment create | `domainCode: BUSINESS` → Zod **400** `VALIDATION_FAILED`; create/activate/link/duplicate/setup → **501** via `throwBusinessUnavailable()` |
| Governance | Any BUSINESS moment → `{ allowed: false }` (fail closed) |
| Story / preferences / setup persistence | BUSINESS → 501; no fabricated financial success |
| Projection actions | BUSINESS scope → `{ actions: [] }` |
| Bootstrap | Empty Business/companies arrays; `'BUSINESS'` remains in type unions for decode |
| Derived notification signals | `evaluateBusinessSignals` returns `[]` |
| OpenAPI | Business-tagged paths `x-momentra-impl: UNAVAILABLE` + 501 |
| DB | Legacy `business.*` schema **preserved**; **never** run V103 unless `ALLOW_DESTRUCTIVE_V103=1` on throwaway DB |
| Admin | `GET /admin/api/.../business-setups` = historical telemetry only, not live ops |
| Policy | Prefer 501 for retired HTTP; 400 for create payloads still sending BUSINESS; never empty financial ledgers as success |

**Canonical adapter:** `backend/typescript/src/platform/business-isolation/unavailable.ts` (L9–L23).

**Deleted / must not reuse:** `backend/typescript/src/modules/business/` (absent at baseline). Historical OpenAPI inventory under `docs/business-rebuild/historical/` is traceability only.

---

## 1. Express API / routing

| | |
|---|---|
| **Purpose** | Single Express app: `/v1` (+ `/api/v1` alias), `/admin/api`, health, public story HTML, SSE. |
| **Key paths** | `backend/typescript/src/app.ts` L19–L107 (`createApp`), L109–L153 (`startServer`); `backend/typescript/src/api/v1/router.ts` (helpers L70–L124; Business mounts L66–L68); `backend/typescript/src/api/admin/router.ts`; middleware under `api/middleware/`. |
| **Reusable for NEW Business** | Mount pattern: helmet → CORS → JSON 8mb → correlation → request log → routers → `errorHandler`. Response envelopes: `commandEnvelope` / `projectionEnvelope`. `withDb`, `parseBody`, `stripNulls`, OCC `expectedVersion`. Dual mount `/v1` and `/api/v1`. Readiness gates **Postgres only** (not Redis/AI). |
| **Do NOT reuse from legacy** | Former live Business route handlers / companies / company-invite routers (deleted with `modules/business`). Do not re-enable mounts that bypass `businessRetiredHttp` until P1 contracts say so. |
| **P0 still in force** | `v1Router.use('/business'|' /companies'|'/company/invites', businessRetiredHttp)` stays until explicit rebuild cutover. |

---

## 2. TypeScript / Zod

| | |
|---|---|
| **Purpose** | Request validation at router + domain schemas; humanized Zod errors. |
| **Key paths** | `api/v1/router.ts` `parseBody` L95–L101; `platform/errors/zod-message.ts` `formatZodIssue` L14–L22; domain schemas e.g. `modules/moment/service.ts` `createMomentSchema` (~L57+). |
| **Reusable** | `safeParse` → `AppError(VALIDATION_FAILED, …, 400)`; strip nulls before Zod so optional fields stay absent; `.strict()` / unrecognized_keys messaging for clients. Keep `'BUSINESS'` in enums for decode stability while rejecting writes. |
| **Do NOT reuse** | Legacy Business Zod catalogs / operating capture schemas from deleted `modules/business`. |
| **P0** | `createMomentSchema` rejects `domainCode: BUSINESS` with 400 before service; service still throws 501 on BUSINESS branch. |

---

## 3. Firebase auth

| | |
|---|---|
| **Purpose** | Map Firebase bearer → `core.user` / `RequestContext`; admin uses separate API key. |
| **Key paths** | `api/middleware/auth.ts` — `optionalAuthMiddleware` L49–L76, `authMiddleware` L83–L111, `requireIdempotencyKey` L113–L125, `buildContext` L16–L36; `platform/auth/` (`index.ts`, `uuid.ts`); `api/middleware/admin-auth.ts` L8–L19 (`X-Admin-Key`). |
| **Reusable** | Bearer verify → identity resolve → `runWithRequestUser`; local `ALLOW_DEV_AUTH` + `X-Dev-Firebase-Uid`; idempotency header middleware for money/membership writes. |
| **Do NOT reuse** | Any Business-specific auth bypass from deleted company invite / membership services. |
| **P0** | Shared auth unchanged; Business ops denied downstream (governance / 501), not at Firebase layer. |

---

## 4. Postgres

| | |
|---|---|
| **Purpose** | System of record; pg pool + SQL (not Prisma). |
| **Key paths** | `platform/database/pool.ts` — `getPool` L7–L28, `withUserConnection` ~L130, `withTransaction` ~L167; migrations `frds/migrations/` + `frds/manifest/MIGRATION_ORDER.txt`; migrator `scripts/migrate.ts` (V103 gate ~L34–L45, L165+). |
| **Reusable** | Schemas: `core`, `personal`, `collaboration`, `finance`, `memory`, `projection`, `events`, `governance`, `work`, `media`/`platform.media_upload`, `analytics*`, `ai`, `audit`, `platform`, `security`, `shared`. RLS via `withUserConnection`. `SCHEMA_RELEASE` alignment. **Preserve** existing `business.*` tables for data; design NEW writes against a deliberate schema plan. |
| **Do NOT reuse** | Application SQL patterns from deleted Business services (operating_event family modules, khata services, company invite mint, etc.) without redesign. Do not treat ARCHITECTURE.md operating catalog as live API. |
| **P0** | No V103; `ALLOW_DESTRUCTIVE_V103` unset on shared/prod. Legacy data preserved. |

---

## 5. Transactional commands

| | |
|---|---|
| **Purpose** | All mutating writes: single DB transaction, audit, domain event, outbox. |
| **Key paths** | `platform/transaction/run-command.ts` `runCommand` L16–L43; `platform/events/outbox.ts` `insertDomainEventAndOutbox` L32–L73, `recordCommandSideEffects` L79–L150. |
| **Reusable** | `runCommand({ operationCode, idempotencyKey, body, execute, ctx })` → acquire idempotency → execute → complete/fail. Side effects CTE: domain_event + outbox + audit (+ optional recent_activity). Correlation id from context. |
| **Do NOT reuse** | Legacy Business `operationCode` / event names / aggregates without a new contract. |
| **P0** | New Business commands must not ship until contracts; adapters must not fake success. |

---

## 6. Idempotency

| | |
|---|---|
| **Purpose** | Exactly-once command results for keyed writes. |
| **Key paths** | `platform/idempotency/store.ts` `acquireIdempotency` L22–L110 (+ complete/fail); router `requireIdempotencyKey`; table `platform.idempotency_record`. |
| **Reusable** | Advisory lock + hash mismatch → conflict; replay on same hash; header `Idempotency-Key` required on finance/membership/moment lifecycle commands. |
| **Do NOT reuse** | Legacy Business operating-event idempotency helpers from deleted module (DB columns may remain). |
| **P0** | Isolation does not weaken idempotency for Personal/Group. |

---

## 7. Domain events / outbox

| | |
|---|---|
| **Purpose** | Reliable async fan-out after commit. |
| **Key paths** | `platform/events/outbox.ts`; `platform/queue/outbox-dispatch.ts` `dispatchOneOutboxEvent` L256–L304; worker `backend/workers/outbox-dispatcher/`; npm `worker:outbox`. Tables: `events.domain_event`, `events.outbox_event`. |
| **Reusable** | Same TX as command; dispatcher claims → BullMQ enqueue → mark PUBLISHED; optional analytics/notification enqueue; fail → FAILED / pending_no_redis. Topic ≈ uppercased event name; partition key = user. |
| **Do NOT reuse** | Business-specific event catalogs / consumers from deleted module. |
| **P0** | Retired APIs emit nothing new; historical rows may exist. |

---

## 8. Redis / BullMQ

| | |
|---|---|
| **Purpose** | Worker queues, rate limits, coordination. API fails open on rate-limit if Redis down. |
| **Key paths** | `platform/redis/`; `platform/queue/outbox-queue.ts`, `analytics-queue.ts`, `notification-queue.ts`; `platform/rate-limit/`. |
| **Reusable** | Queue helpers return null when `REDIS_URL` unset (workers idle / poll-only). Keep Redis optional for core command path. |
| **Do NOT reuse** | Any Business-only queue names/jobs from deleted code. |
| **P0** | Unchanged platform; no Business job publishers from retired HTTP. |

---

## 9. Projection / analytics workers

| | |
|---|---|
| **Purpose** | Rebuild read models; lean analytics rollups. |
| **Key paths** | `backend/workers/projection-worker/src/index.ts` `run` L37–L78; `backend/workers/analytics-worker/src/index.ts` `run` ~L45–L68; `modules/projection/service.ts` (BUSINESS actions L2103); `platform/projections/hints.ts` L1–L42; npm `worker:projection`, `worker:analytics`. |
| **Reusable** | Outbox → projection consumer processed marker; analytics BullMQ + sync refresh endpoints for Personal/Group lean KPIs. Envelope reads via projection service. |
| **Do NOT reuse** | Legacy Business projection publishers / operating Pulse builders from deleted `modules/business`. Do not actively publish `business.*` hints (decode-only / LEGACY_MAP). |
| **P0** | BUSINESS projection actions empty; obsolete Business hints removed from active publish; enum codes retained for client decode. |

---

## 10. Memory worker

| | |
|---|---|
| **Purpose** | Memory upkeep (currently light poll); memory CRUD lives in API modules. |
| **Key paths** | `backend/workers/memory-worker/src/index.ts` `loop` L10–L22; `modules/memory/` (e.g. `memory-attachments.ts` `assertMemoryAccess` L240–L255); npm `worker:memory`. Schema `memory.*`. |
| **Reusable** | Shared memory attachment + moment reader authz patterns for Personal/Group; same media upload attach model. |
| **Do NOT reuse** | Deleted Business trading-memory / operating memory projections. |
| **P0** | No new Business memory emits. |

---

## 11. Notification worker

| | |
|---|---|
| **Purpose** | FCM delivery from outbox + derived signals + backfill. |
| **Key paths** | `backend/workers/notification-worker/src/index.ts` `loop` L552–L589; `platform/queue/notification-queue.ts`; `platform/notifications/` (allowlist, dispatch, signals); `signals/evaluate-business.ts` L8 (returns `[]`); npm `worker:notification`. |
| **Reusable** | Signal evaluators, preference checks, lock-screen copy, decision audit; BullMQ priority mapping. |
| **Do NOT reuse** | Legacy Business signal producers / operating notification titles as live emitters. Allowlist Business titles may remain for **historical decode** only. |
| **P0** | `evaluateBusinessSignals` → `[]`; no new Business emits from retired APIs. |

---

## 12. Scheduler

| | |
|---|---|
| **Purpose** | Recurring schedules / reminders (DB poll loop). |
| **Key paths** | `backend/workers/scheduler/src/index.ts` `loop` L32–L50; npm `worker:scheduler`. |
| **Reusable** | Interval tick against Postgres; Personal/Group reminder patterns in `modules/notifications/reminders.ts`. |
| **Do NOT reuse** | Business-specific schedule jobs tied to deleted operating modules. |
| **P0** | Do not schedule Business domain work until rebuild. |

---

## 13. FastAPI AI

| | |
|---|---|
| **Purpose** | Optional compute plane (narrative/forecast); no CRUD, no unrestricted DB. |
| **Key paths** | `backend/python/fastapi-ai/main.py` `build_narrative` L112–L166; `platform/ai/fastapi-client.ts` `callNarrativeCompute` L88–L164; header `X-Momentra-Internal-Key` / `MOMENTRA_AI_INTERNAL_KEY`. |
| **Reusable** | Circuit breaker + timeout + null-on-failure; authorized facts only; contract version; readiness does **not** require AI. |
| **Do NOT reuse** | Any Business-only narrative templates that assumed legacy operating ledgers. |
| **P0** | No Business story/AI path that fabricates money; story snapshot throws on BUSINESS. |

---

## 14. Media / storage

| | |
|---|---|
| **Purpose** | Signed uploads to Supabase Storage; metadata in Postgres. |
| **Key paths** | `modules/media/service.ts` `createUploadIntent` L143–L204; expense/memory attachment helpers; bucket typically `momentra-media` / `MEDIA_BUCKET`. |
| **Reusable** | Intent → signed URL → complete → attach by `uploadId`; scope checks; content-type/size limits. |
| **Do NOT reuse** | Company logo / Business setup upload flows from deleted Business setup services (client shells may still call 501 APIs). |
| **P0** | Media platform retained; Business-scoped attach paths still subject to governance/moment access denial. |

---

## 15. Shared Moment lifecycle

| | |
|---|---|
| **Purpose** | Create / activate / archive / complete / reopen / delete moments across domains. |
| **Key paths** | `modules/moment/service.ts` — `createMoment` L178–L477, `activateMomentDraft` L479–L609, Business stubs ~L1130–L1183; `setup-persistence.ts`, `setup-preferences.ts`; router moment routes (~L386+). |
| **Reusable** | PERSONAL/GROUP create+activate with context tables + outbox; status machine DRAFT→ACTIVE; OCC version; idempotent activate. Shared `core.moment` model and four-surface doctrine. |
| **Do NOT reuse** | Business setup/activate/link-company/duplicate paths (all throw 501). Do not revive `business.business_system_setup` write paths from deleted module without new design. |
| **P0** | BUSINESS create schema 400; remaining BUSINESS branches 501; type unions keep BUSINESS for decode. |

---

## 16. Shared authz / governance

| | |
|---|---|
| **Purpose** | Capability checks; moment leadership; fail-closed policies. |
| **Key paths** | `modules/governance/resolver.ts` — `authorize` L80–L196 (BUSINESS early deny L108–L111), `assertGovernanceAllowed` L198–L207, leadership helpers L338–L432; `GOVERNANCE_FAIL_OPEN` config. |
| **Reusable** | PERSONAL owner + GROUP participant/organizer + observer denylist; capability catalog join; `assertGovernanceAllowed` → 403. Fail-closed when policies missing for sensitive actions. |
| **Do NOT reuse** | Legacy company membership / operating-role matrices from deleted Business code as live allow paths. `assertCompanyMember` may remain but must not authorize live Business ops under P0. |
| **P0** | BUSINESS moments always denied; shared authz must stay fail-closed (exit gate). |

---

## 17. OpenAPI generation

| | |
|---|---|
| **Purpose** | Contract source of truth for clients; inventory + validate. |
| **Key paths** | `scripts/build-openapi.ts` (`implStatus` includes `UNAVAILABLE`); `scripts/bundle-openapi.ts`, `openapi-validate.ts`; outputs `openapi/momentra-v1.yaml`, `momentra-v1.bundled.yaml`, `endpoint-inventory.json`, `schemas/` (`Error501`); npm `openapi:build|bundle|validate`. Docs: `docs/business-rebuild/P0_C_OPENAPI_RECONCILIATION.md`. |
| **Reusable** | Endpoint defs with kind command/read, idempotency/OCC flags; UNAVAILABLE → 501 responses; regenerate after contract changes. |
| **Do NOT reuse** | Pre-P0-C Business path inventory as “IMPLEMENTED” (`docs/business-rebuild/historical/*` is archive only). Do not mark Business paths IMPLEMENTED until rebuild. |
| **P0** | 44/44 Business inventory rows UNAVAILABLE; Personal/Group/media/auth IMPLEMENTED. Mobile codegen optional follow-up. |

---

## 18. Admin infrastructure

| | |
|---|---|
| **Purpose** | Operator telemetry / lean KPIs; not user JWT. |
| **Key paths** | `app.ts` admin CORS + mount L50–L51, L78; `api/admin/router.ts` + `telemetry-router.ts` (`/business-setups` ~L99–L108); `api/middleware/admin-auth.ts`; `admin-dashboard/` (`src/api.ts`, `src/main.ts` — Business setups labeled retired); env `ADMIN_API_KEY`, `ADMIN_CORS_ORIGINS`, `VITE_*` for local UI only. |
| **Reusable** | X-Admin-Key gate; separate CORS; lean analytics / telemetry panels for Personal/Group. |
| **Do NOT reuse** | Admin as a Business operations console; do not advertise live create/operate. |
| **P0** | business-setups = preserved telemetry + disclaimer; no fabricated rows. |

---

## Cross-cutting retained modules (no `modules/business`)

Present under `backend/typescript/src/modules/`:  
`account`, `ai`, `analytics`, `collaboration`, `device`, `finance`, `governance`, `media`, `memory`, `moment`, `notifications`, `personal`, `projection`, `story`, `telemetry`, `work`.

Platform kit: `ai`, `auth`, `business-isolation`, `database`, `errors`, `events`, `idempotency`, `notifications`, `observability`, `projections`, `queue`, `rate-limit`, `redis`, `request-context`, `transaction`.

Workers: `outbox-dispatcher`, `projection-worker`, `notification-worker`, `scheduler`, `memory-worker`, `analytics-worker`.

---

## Design guidance for NEW Business (P1.1 contracts)

1. Keep platform primitives: `runCommand` + idempotency + outbox + envelopes + governance assert + Zod parseBody.  
2. Plan new Business HTTP under new or remounted paths only after OpenAPI `UNAVAILABLE` → `IMPLEMENTED` cutover.  
3. Until cutover, retain fail-closed adapters; do not restore deleted `modules/business`.  
4. Preserve Postgres `business.*` data; never apply V103 on shared DBs.  
5. Treat ARCHITECTURE.md Business operating sections as **historical product doctrine**, not live runtime.  
6. P0 exit authorizes **contract prep only** — no implementation auto-start, no push/deploy.

---

## Source docs

- `docs/business-rebuild/P0_FINAL_EXIT_GATE.md`
- `docs/business-rebuild/P0_B_REMAINING_COMPATIBILITY_ADAPTERS.md`
- `docs/business-rebuild/P0_C_OPENAPI_RECONCILIATION.md`
- `docs/architecture/ARCHITECTURE.md` (skim; Business sections may lag isolation)


---

## Design artifact paths

| Artifact | Path |
|---|---|
| Moment types | `docs/business-rebuild/p1/registries/moment-types.json` |
| Capabilities | `docs/business-rebuild/p1/registries/capabilities.json` |
| Domain entities | `docs/business-rebuild/p1/registries/domain-entities.json` |
| Surfaces | `docs/business-rebuild/p1/registries/surface-registry.json` |
| Requirements | `docs/business-rebuild/p1/registries/requirement-registry.json` |
| Product decisions (P1.1A) | `docs/business-rebuild/p1/registries/product-decisions.json` |

These JSON files are **design registries**, not active runtime configuration.
