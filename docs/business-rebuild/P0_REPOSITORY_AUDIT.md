# P0 Repository Audit — Business Backend Rebuild

**Phase:** P0 — Repository Audit and Safe Isolation  
**Exit gate:** **PASS**  
**Audit timestamp:** 2026-12-09T05:51:41Z  
**Inventory baseline (authoritative):** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Branch:** `business-v4-clean`  
**Proposed isolation state:** current working tree (staged Business deletions + shared-file edits) — **not approved, not committed by P0**

---

## 1. Objective and constraints

Prepare the Momentra backend for a clean Business domain rebuild against the Dec 9 2026 product baseline. **Do not** implement the new Business domain in P0.

**Non-negotiable (verified RETAIN):**

| Constraint | Evidence |
|---|---|
| Personal / Group functionality | Modules + tests retained; baseline recorded |
| Shared Express routing shell | `src/app.ts`, `api/v1/router.ts` (REVIEW Business routes only) |
| Firebase Auth + FCM | `platform/auth`, notification worker / dispatch |
| PostgreSQL / Redis / BullMQ | pool, redis client, queue modules, workers |
| `runCommand`, idempotency, audit, outbox | `platform/transaction`, `idempotency`, `events/outbox` |
| Shared worker runtimes + FastAPI AI | `backend/workers/*`, `backend/python/fastapi-ai` |
| Supabase Storage | media module plumbing |
| No rewrite of applied migrations | `frds/migrations/**` untouched |
| No DROP / V103 | Not executed; gated in `scripts/migrate.ts` |
| No shared-code deletion for "Business" in the name | REVIEW rows in manifest |

---

## 2. Product baseline (9 December 2026)

| Industry | Functional specification | HTML prototype | Repo availability |
|---|---|---|---|
| Trading & Distribution | V5.1 `Momentra_Trading_Distribution_V5_1_Integrated_Functional_Specification.docx` | V5.0 `momentra_trading_distribution_v5_0.html` | `PENDING_ASSET_IMPORT` |
| Manufacturing & Job Work | V8.1 `Momentra_Manufacturing_V8_1_Integrated_Functional_Specification.docx` | V8.1 `momentra_manufacturing_v8_1.html` | `PENDING_ASSET_IMPORT` |
| Retail Store | V6.0 `Momentra_Retail_Store_V6_0_Integrated_Functional_Specification.docx` | V2.3 `momentra_retail_v2_3.html` | `PENDING_ASSET_IMPORT` |
| Marketing & Campaigns | V6.0 `Momentra_Marketing_Campaigns_V6_0_Integrated_Functional_Specification.docx` | V1.0 `momentra_marketing_campaigns_v1_0.html` | `PENDING_ASSET_IMPORT` |

**New Business moment types (target):** Trading & Distribution, Manufacturing, Retail Store, Client Campaign, Own Business Campaign.

Older files under `reference/` and `docs/` are **historical only**.

### Asset import checklist (when copied into repo)

| Document | Relative path (TBD) | SHA-256 (pre-import fingerprint) | Approval date |
|---|---|---|---|
| Trading V5.1 docx | `PENDING_ASSET_IMPORT` | `edcb8fd0f5af6974c026d374c120397c07799bb119b1664b520fd4292b2d1067` | 2026-12-09 |
| Trading V5.0 html | `PENDING_ASSET_IMPORT` | `0bbd9ce791ebf26c1e1e228f184f1f09c739e51dc2194ed5da725e6d36d98b47` | 2026-12-09 |
| Manufacturing V8.1 docx | `PENDING_ASSET_IMPORT` | `7584c14db874d36f76d97e69d46406e278c0a5da3537ba50bc0d43a300c412f7` | 2026-12-09 |
| Manufacturing V8.1 html | `PENDING_ASSET_IMPORT` | `983de5bd7baf92f59a90fa6faff0ac036f7d7c6de5f00c7fa3707335181a80bf` | 2026-12-09 |
| Retail V6.0 docx | `PENDING_ASSET_IMPORT` | `ed614f69c4e23ffdd2cb27abd7b94e4b92d838153f37203dd3bb9fff5d496a56` | 2026-12-09 |
| Retail V2.3 html | `PENDING_ASSET_IMPORT` | `bde2b30dd963b8e1b7b15f2541d10f1be1c6ea034d2200031735d5d359249a3f` | 2026-12-09 |
| Marketing V6.0 docx | `PENDING_ASSET_IMPORT` | `29b68eb435477be92c908f4bd668815d5afcbe0c20535950c558e6cbd8244bb0` | 2026-12-09 |
| Marketing V1.0 html | `PENDING_ASSET_IMPORT` | `7278b17e6ec5778938b2b576e298117c0ef64304c79d7f3de36b259bde741701` | 2026-12-09 |

Fingerprints measured from local non-repo discovery paths during audit; **do not treat as in-repo paths**. After import, recompute SHA-256 on the committed relative path.

**P1 blocked** until specs/HTML are imported into the repository.

---

## 3. Method

1. Freeze HEAD SHA and leave WT untouched (no restore/discard/commit).
2. Inventory Business surface from `git ls-tree` / `git show HEAD:…`.
3. Diff HEAD ↔ WT (`90` deletes, `8` modifies under `backend/typescript/`).
4. Classify paths: RETAIN / REPLACE / ARCHIVE / REMOVE / REVIEW.
5. Inventory DB migrations, tables, FKs, V103 gate.
6. Record Personal/Group regression baseline via detached worktree at HEAD.
7. Publish six docs under `docs/business-rebuild/`. Stop — no P1.

---

## 4. HEAD Business surface summary

| Area | Count / note |
|---|---|
| `modules/business/` | **41** TypeScript files |
| `modules/finance/business-finance.ts` | 1 Business finance module |
| Business-oriented HTTP routes (sample prefixes) | **~63** registrations: `/business/*`, `/companies*`, `/company/invites*`, `/moments/:id/business-*`, `/moments/:id/khata/*` |
| Business/operating/company tests | **42** files |
| Story vertical composers | trading/retail/manufacturing/marketing/consumer/restaurant (+ v3 variants) |
| OpenAPI | Large `/business/*` + `/companies*` + `/company/invites*` surface in `openapi/momentra-v1.yaml` |
| Admin | `GET` business-setups via `api/admin/telemetry-router.ts` |
| Workers | No Business-only packages; handlers in platform notifications / outbox / analytics |

Reusable infrastructure for rebuild: operating_event ledger pattern, masters/price lists, GST/HSN helpers, company membership, projection hints, finance FKs, khata, V104 obligations/settlements/inventory — classify as **REPLACE** (rebuild against Dec 9), not shared Personal/Group.

---

## 5. Proposed isolation vs HEAD

| WT signal | Count (backend/typescript) | Meaning |
|---|---|---|
| `D` (staged/unstaged delete) | 90 | Proposed REMOVE of Business module, finance-bridge file, story composers, Business tests |
| `M` | 8 | REVIEW shared files mid-edit (`router`, bootstrap, governance, moment*, projection, zod-message) |
| `??` | boundary tests + graft | Proposed isolation guards |

**Verdict:** Proposed deletions of pure Business modules/tests are directionally consistent with REPLACE/REMOVE, but **unsafe to commit** until REVIEW shared files compile without dead imports. Database must remain preserved.

---

## 6. Deliverables index

| Document | Purpose |
|---|---|
| [P0_REPOSITORY_AUDIT.md](./P0_REPOSITORY_AUDIT.md) | This summary + exit gate |
| [P0_DEPENDENCY_MATRIX.md](./P0_DEPENDENCY_MATRIX.md) | Cross-domain edges |
| [P0_FILE_REMOVAL_MANIFEST.md](./P0_FILE_REMOVAL_MANIFEST.md) | Path-level classification + WT status |
| [P0_DATABASE_INVENTORY.md](./P0_DATABASE_INVENTORY.md) | Migrations, tables, FKs, V103, preservation |
| [P0_REGRESSION_BASELINE.md](./P0_REGRESSION_BASELINE.md) | Personal/Group tests + HEAD run |
| [P0_CLEANUP_AND_ROLLBACK_PLAN.md](./P0_CLEANUP_AND_ROLLBACK_PLAN.md) | Post-approval phases + rollback |

---

## 7. Mobile / web API compatibility risks

| Risk | Detail |
|---|---|
| Native apps | iOS `Shell/BusinessOperating/**`, Android `ui/shell/business/**` still expect operating/company/invite APIs |
| Bootstrap | Empty `business` / `companies` arrays break shells that assume membership after redeem |
| Invites | Company `momentra.tech/c/{code}` must stay distinct from Group `/j/` |
| OpenAPI / admin | Still document wiped endpoints if routes are stripped without doc update |
| Stories | Public `/story/:token` shared; vertical composers deletion affects Business story only if still routed |

Mobile code changes are **out of P0 cleanup scope**; listed for release coordination.

---

## 8. Pending jobs / outbox isolation (identify only)

| Item | Location | Controlled isolation |
|---|---|---|
| Outbox BUSINESS topics | `events.outbox_event` + `platform/queue/outbox-dispatch.ts` | Drain / consumer no-op — do not global truncate |
| Notification Business signals | `platform/notifications/signals/evaluate-business.ts`, allowlist | No-op evaluators; keep FCM runtime |
| Projection rebuild hints | `platform/projections/hints.ts` | Stop advertising dead codes after route wipe |
| Analytics BUSINESS | `modules/analytics/engine.ts` | Idle branch |
| Scheduler / memory | Shared workers | RETAIN; Business-specific ticks no-op |

---

## 9. Exit gate checklist

| Criterion | Result |
|---|---|
| Repository inventory complete (HEAD Business files, routes, tests, workers, OpenAPI, admin) | **Met** |
| Shared infrastructure boundaries verified RETAIN | **Met** |
| Dependency matrix with evidence | **Met** |
| File removal manifest with class + reason + WT status | **Met** |
| Database inventory + preservation (no V103) | **Met** |
| Personal/Group regression baseline recorded | **Met** (HEAD worktree; Group green; Personal fixture collisions documented) |
| Destructive cleanup **not** executed | **Met** |
| Working tree preserved (no auto restore/discard/commit) | **Met** |
| P1 / new Business implementation **not** started | **Met** |

### P0 result: **PASS**

Do not proceed to destructive cleanup or P1 until the removal manifest and database preservation strategy are reviewed and approved, and Dec 9 assets are imported (`PENDING_ASSET_IMPORT` cleared).
