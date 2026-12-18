---
title: "NXT Personal completion resumed: S1/S2 and bill dup-pay closed; Personal not COMPLETE"
author: Resolvingpoint-dot
date: 2026-12-18
branch: business-v4-clean
cost: { minutes: 946, tokens: 9836384 }
id: l-5e1168ea
scope: repo
status: active
src: agent
touches:
  - Mobile apps/APK_NXT/app/build.gradle.kts
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/MainActivity.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/ApiClient.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/BootstrapModels.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/PersonalApi.kt
  - backend/api/src/modules/moment/service.ts
  - backend/api/src/modules/projection/service.ts
  - backend/api/tests/personal-s1-slice.test.ts
  - docs/implementation/nxt-personal-completion/ANDROID_FINAL_ACCEPTANCE_REPORT.md
  - docs/implementation/nxt-personal-completion/CARRY_FORWARD_DEFECT_REGISTER.md
---

## Decided
Resumed from NXT-03.2F review into nxt-personal-completion. Closed S1 409 (life-system uniqueness via life_system_setup + matching moment types) and S2 empty Life score=0 without weakening assertions. Closed sequential Pay bill duplicates by keeping confirmed idempotency until sheet close, disabling Save after success, on Android and iOS source. Device A059 verified one new BILL_PAYMENT (100) and no second payment after Saved. Built/installed debug APK SHA-256 ee74ea2da202cd89b2c49fc1118339fe4a47937a52a85d60d2a891d96984b1f4 with loopback API. Original backlog stayed 498|0|40489f42212fcb4e17f5809956b979aa. Overall Personal NOT COMPLETE; iOS device gates NOT_EXECUTED; do not start NXT-04. NXT-03.3 local checkpoint commits backend S1/S2 + Personal evidence docs; Android/iOS Personal dup-pay/MyMoney source already present on HEAD from prior baseline; do not push.
Committed the Group + Community foundation as a clean baseline (32a6b671). Trip and Wedding are accepted as complete per user — not re-proven on this branch — so Community V2.3 Slice 1 builds only the Community delta on proven shared pillars (V8.9 roles, Trip V3.9 form system, V135 group_record).

Slicing: one Community template end-to-end, backend-led, Android leads iOS per team learning (Dec 16). Slice 1 = Community workspace + setup + Quick Add via existing generic create path. Slice 2+ = dedicated record-entry sheets (Fund/Fee/Claim/Contribution/Split/RSVP/Poll/Committee/Update/Attendance) + backend ledger enforcement.
NXT-03.3 local checkpoint committed as 9812b552 (S1/S2 + evidence). Concurrent mark-paid hardened with FOR UPDATE + orphan expense void; tests/nxt-03.3-bill-concurrency.test.ts PASS. FUTURE_GOAL lifecycle backend PASS (amount/currency/date, milestone MILESTONE_RECORDED, edit/complete/archive, INFORMATIONAL_CHECKIN). Android/iOS source adds Target unit picker, currency chips, Complete/Archive, Pulse remaining prefers ACTIVE budget matching spend currency. Missing-schema approval package written; no migrations. Original backlog still 498|0|40489f… . Overall Personal NOT COMPLETE; do not push; do not start NXT-04.
Slice 1 for the Community vertical is scoped to **full Trip-level depth**, with the finished Trip vertical as the depth reference — NOT a thin single-template pilot. Concretely: all 8 Community type cards stay selectable in the 4-step setup, and every Community record kind (activities, rsvp, issues, initiatives, resources, reservations, shifts, committees, funds, fees, claims, help, feedback, linkedMoments, documents) is wired end-to-end via the generic group_record path. Backend is the anchor; Android leads, iOS mirrors.
NXT-03.4 concurrent mark-paid must claim the unpaid bill under FOR UPDATE before createPersonalLifeExpense. Lost claim throws VERSION_CONFLICT so runCommand rolls back — never create-then-void. Orphan void is not proof of atomic financial correctness.
Community V2.3 Slice 1 (backend anchor) needs zero new backend code or migration. Cause: the generic GROUP create path inserts group_moment_context from the moment type's category_code; COMMUNITY_COORDINATION is a valid group_family (V004 CHECK); and V135's group_record kind CHECK already lists all 15 Community kinds matching KINDS_BY_TYPE[COMMUNITY_COORDINATION]. Choice: defer V138 to Slice 2 money ledger rather than create it speculatively. Only app delta this session: explicit COMMUNITY_COORDINATION adapter branch (replacing bare catch-all) on both GroupVerticalCatalog.kt (APK_NXT) and GroupVerticalCatalog.swift (Momentra_next), both uncommitted pending execution approval.
APK_NXT / Momentra_next Business empty surfaces follow Implementation Pack `empty_states_v3` for copy and composition (Ambient Dark C + mint). Master V1.6 embedded Global V1.3 `bizEmpty*` is scenario-matrix coverage only — prefer pack wording where they diverge (e.g. pack “Big things start small.” over Master “Give your business a home.” / `NO COMPANY YET` chips). CTAs open pack-shaped Create company / Create Moment sheets; persistence stays honest fail-closed when Business APIs are absent. Do not ship sample company/moment data. Active Business hub remains out of scope.
NXT-B00 treats Momentra_Business_Implementation_Pack_Complete as binding Business product authority (32/32 SHA-256). Product model locks five moment types matching biz.moment-types. Production Business stays fail-closed. Personal checkpoint f59ed16b preserved; Personal not COMPLETE and feature work frozen. Deliverables live under docs/implementation/nxt-b00/. Native hosts are APK_NXT/Momentra_next only.
NXT-B01 ships Business company workspace foundation on APK_NXT and Momentra_next against reconciled /v1/biz OpenAPI (15 Biz inventory routes; openapi:validate PASS 115 paths). BusinessHost owns entry-state resolution, create/join/switch/overview/settings; empty pack UX stays via BusinessEmptyHost callbacks. Android compileDebugKotlin + BusinessEntryResolverTest 9/9 + assembleDebug PASS. iOS source parity done; no Xcode on this host. Live isolated Business journeys and A059 evidence NOT_EXECUTED. Production Business remains fail-closed; stop before NXT-B02.
NXT-B02 ships Create Moment (4 categories / 5 types with Marketing Client vs Own split), industry guided-setup stages from BusinessMomentCatalog, draft→validate→activate client bindings on APK_NXT and Momentra_next, and minimum activated Moment landing empties. Docs under docs/implementation/nxt-b02/. Stop before NXT-B03.
NXT-B03 exposes only P28-executable biz commands as Quick Adds. RecordSale and RecordExpense stay hidden (MISSING_COMMAND). Issue stock maps to DispatchGoods; Move goods to RequestStockTransfer. GET /v1/biz/companies/:id/accounts wraps listCompanyAccounts for pickers. Live acceptance remains BLOCKED without Docker disposable runtime.
RecordSale (JT_SALE_ACCRUAL) and RecordExpense (JT_EXPENSE) are minimum authoritative P28 handlers on existing obligation+journal — no new migration. Native Quick Adds mark both executable with V5 labels. Trading Pulse/Moments/Life/Memory live in APK_NXT and Momentra_next via TradingSurfaceHost; null projections show unavailable states (no client-invented numbers).
GET /v1/biz/companies/:companyId/trading-pulse aggregates posted journal lines and biz.obligation for a company, optionally a moment. Sales are SALES credits, expenses are EXPENSE debits, receivables are open obligation outstanding. GST is reported only when TAX_PAYABLE or TAX_RECOVERABLE lines exist.
RecordSale accrual journals set `source_document_id = obligation_id` (DEC-FIN-SETTLE-ELIG-01). Sale document remains on `obligation.source_document_id` and the SaleRecorded aggregate. Independent GST fields on RecordExpense/CollectMoney/PaySomeone/ReceiveGoods/DispatchGoods/ReturnGoods/AdjustStock are rejected at the gateway before `pick()` so `.strict()` cannot silently drop them.
CorrectOrReversePostedRecord on JOURNAL_ENTRY for sale/purchase accruals now voids linked OPEN unpaid obligations (journal.source_document_id / obligation.journal_entry_id). Actual cash refund remains SETTLEMENT reverse of CollectMoney/PaySomeone — ReturnGoods stays inventory-only and must not auto-create refunds. NXT-B04.3 Gate A PASS; Gate B PARTIAL (A059 lockscreen, iOS NOT_EXECUTED, targets/Change-a-plan/Share-update approval package only).
NXT-B05 Retail Store overall readiness is PARTIAL. Stop before NXT-B06 Manufacturing. No push. Trading Gate A remains PASS; Gate B/overall Trading remain PARTIAL (not COMPLETE).
Fixed five tsc errors introduced while wiring the Slice 2 money-ledger enforcement into backend/api/src/modules/collaboration/group-records.ts, then the run passed clean.

## Tried and ruled out
Treating Add-page Money text nodes as clickable — labels are clickable=false; tap the card illustration / subtitle region or Quick shortcut. Opening category picker via the first Choose when Account already shows NXT Bank.
Re-running the 11 failing group tests to "prove" Trip/Wedding green — ruled out as out of scope; failures are a stale disposable-test-DB topology issue (host 55432 is momentra-nxt032f-postgres, not momentra-test-postgres), not code regression.
Relying only on native Save disable for concurrent mark-paid — backend must serialize independently. Declaring goals device-complete from sheet open alone — Save/title typing remained flaky on A059 (binder buffer saturation); keep IMPLEMENTED_UNVERIFIED until clean device evidence.
- **Neighbourhood-only thin pilot (one template, create+setup+one record type):** dropped — user explicitly wanted the whole vertical at the same completeness bar as the finished Trip vertical, not a subset.
- **Pilot on a specific single Community template (Sports & fitness etc.):** dropped — same reason; Trip is the reference, not a Community template.
- **Android-only first, iOS later:** dropped in favor of doing the Android delta now and mirroring iOS in the same pass.
Relying on voidPersonalLifeExpense after a lost PAID update; asserting only POSTED count while VOIDED orphans remain.
- New V138 migration for Slice 1: ruled out — nothing is missing; V138 belongs to Slice 2 money ledger.
- Re-proving Trip/Wedding: ruled out — accepted complete baseline per user decision.
- Single-template thin pilot: ruled out — user scoped Slice 1 to full Trip-level depth (all 8 templates, every record kind), Trip as reference.
Replacing empty UI with WebView of the HTML pack; grafting old `apk`/`momentra` BusinessSetupShell ERP tree; keeping `UnavailablePanel` (“Business unavailable”) as the only Business shell content when runtime is inactive.
Inferring deployed routes from HTML/DOCX; grafting legacy apk Business ERP; enabling Business globally; inventing Restaurant/Services; inventing screen IDs; committing mass apk/ deletions with the B00 checkpoint.
Treating Syncthing *.sync-conflict-* Kotlin/Swift duplicates as buildable sources — quarantined under .sync-conflicts-quarantine/. Leaving KDoc with /v1/biz/* which terminated the block comment and broke BusinessApiService resolution.
Standing disposable Postgres/Redis via Docker on this host — docker.sock missing; API on :3010 with disposable overrides could not connect to 55432. Did not invent discard/archive APIs or OpenAPI contracts. Did not process protected outbox 498|0|40489f….
Exposing architecture-only RecordSale/RecordExpense as functioning Quick Adds — contradicts B03 §7 and P28 registry.
Running full `npm test` suite without targeting the B04 file (wrong Redis 56379 + suite noise). Declaring Trading COMPLETE from UI-only work.
Running full npm test suite without targeting the B04 file (wrong Redis 56379 + suite noise). Declaring Trading COMPLETE from UI-only work.
Reading a stored balance from biz.company_account. That table has no balance column. Cash position is the net of posted CASH/BANK journal lines when those accounts are enabled, with reasonCode COMPANY_ACCOUNT_BALANCE_NOT_STORED. Order delivered percentages stay insufficient_data when no order lines exist. Received and dispatched stock units are not synthesized.
Relying on Zod `.strict()` alone after `pick()` — unknown keys like `gstRate` were stripped and the expense posted as 200.
Treating ReturnGoods as financial refund; partial credit-without-void without a new command; combining Gate A and Gate B into one overall PASS.
Inventing AdjustStock/DispatchGoods orderLineId for Retail sale-linked SALE_ISSUE; labeling Retail COMPLETE while A059 visual, iOS runtime, full purchase/returns E2E, and approved handover command remain open.
None needed — each error was a direct compile issue with an obvious fix.

## Watch out
JAVA_HOME may be unset in bare shells; use /home/santosh/.local/jdk/jdk-17.0.13+11. Isolated API process must be restarted after backend fixes. Wireless ADB 192.168.29.36:38053. Title typing via keyevents often fails on Pay bill — amount chips are reliable.
Disposable test DB mismatch: ledger max V133 but schema drift on older provisioning; migrate:install reported V134-V136 "SKIP (ledger)" while tables were actually missing on the container serving host 55432. Re-provision the test DB before trusting group test greenness on any branch.

In the code: commit 32a6b671 excludes old apk/ + momentra/ copies, .trail, and docs/evidence backups (deliberately uncommitted).
Disposable DB already has V133/V134 so nxt-03.2f-native-planning before-hook fails without weakening assertions — use focused nxt-03.3-* tests. Restart isolated API after personal-bill changes. Make a plan family opens by tapping illustration bounds (content-desc Make a plan), not the text label. Target unit nested picker needs the clickable selector row, not the Sessions TextView.
Most of "full Trip-level depth" was ALREADY built in the committed Group foundation (commit 32a6b671): the 8 type cards, the 4-step community setup, the full 15-kind community adapter, and the broad Quick Add family set. The genuine app delta this slice was just making COMMUNITY_COORDINATION an explicit adapter branch instead of a bare catch-all — now done on both GroupVerticalCatalog.kt (APK_NXT) and GroupVerticalCatalog.swift (Momentra_next). The backend generic create path + V135 group_record already covers all Community kinds, so Slice 1 needs NO new migration.

In the code:
- spec: docs/superpowers/specs/2026-12-18-community-v23-design.md
- Android branch: Mobile apps/APK_NXT/.../ui/group/GroupVerticalCatalog.kt (explicit "COMMUNITY_COORDINATION" case before else)
- iOS mirror: Mobile apps/Momentra_next/Momentra_next/Group/GroupVerticalCatalog.swift (explicit case "COMMUNITY_COORDINATION")
- Backend kinds: backend/api/src/modules/collaboration/group-records.ts KINDS_BY_TYPE[COMMUNITY_COORDINATION] + frds/migrations/group/V135__group_records.sql constraint
Disposable tests use momentra-nxt032f-postgres:55432; original protected backlog is momentra-test-postgres / momentra_wp_p21_test (498|0|40489f…). Do not confuse the two. Sheet Save under keyboard needs imePadding / keyboard pad on the whole sheet including footer, not scroll body alone.
Test-DB topology lies: host 127.0.0.1:55432 is served by momentra-nxt032f-postgres; momentra-test-postgres has no published port. Both report group_record + packing_scope present via docker exec, yet the app pool reports them missing at test time — the 11 pre-existing Trip/Wedding failures are an environment issue, not a Community regression. Re-provision before trusting group-test greenness (l-5e1168ea watch-out).

- plan: docs/superpowers/plans/2026-12-18-community-v23-implementation.md
- backend generic insert: backend/api/src/modules/moment/service.ts:264
- backend kinds: backend/api/src/modules/collaboration/group-records.ts KINDS_BY_TYPE[COMMUNITY_COORDINATION]
- migration constraint: frds/migrations/group/V135__group_records.sql
- app branches: GroupVerticalCatalog.kt (APK_NXT), GroupVerticalCatalog.swift (Momentra_next) — edited, uncommitted
`BootstrapIdentity` has no company id — company presence is inferred from `businessMoments` (and local id only after a real create). No company-create API on NXT HEAD. iOS Mac compile stays `NOT_EXECUTED` on Linux. Do not declare Business COMPLETE.
Bundled OpenAPI currently exports 0 /v1/biz paths while runtime mounts ~33 — regenerate before B01 client binding. Architecture catalogs 133 commands vs 63 P28 executable. Outbox 498|0|40489f42212fcb4e17f5809956b979aa must stay untouched. Unified Obsidian #101012 vs AmbientDarkC #081426 is an open theme conflict (C-01).
Do not show no-company empty when foundation/list fails — BusinessEntryResolver maps auth/runtime/errors first. Company switch must bump generation and discard stale loads. Invite roles come from server mint, never client selection. Tax/ownership/regional settings remain gated until contracts bound. Protected outbox fingerprint must stay 498|0|40489f42212fcb4e17f5809956b979aa.
Reusable API starter: backend/api/scripts/nxt-b02-api-start.mjs forces PORT/DB/Redis/BIZ_V1_RUNTIME after dotenv override. GRADLE_USER_HOME=/tmp/nxt-b01-gradle-home for offline builds. iOS Mac compile still required for acceptance.
Docker sock missing on this agent host; do not claim live financial/inventory integrity. Own Business Campaign must not show CollectMoney/sale. Retail must not regain customer/supplier order Quick Adds.
Disposable identity: momentra_wp_p21_test @ 55432, marker momentra-local-disposable-wp-p21, Redis 56380. Company/setup-draft create returns 201. OpenAPI gateway is generic; zod schemas gate payloads. Story export remains B09. Stop before B05 Retail.
Non-members get 404 from assertActiveCompanyMember, not a forbidden payload. Members without PERM-FIN-READ get availability forbidden and null amounts. Sale journals that credit SUSPENSE instead of SALES are insufficient_data, not revenue. Tests must set MOMENTRA_REQUIRE_TEST_DB before importing the app, or config binds DATABASE_URL from .env.
NOT_RECORDED sales post to SUSPENSE; trading-pulse sales availability becomes `insufficient_data` until TAX_INCLUDED/TAX_EXTRA with taxAmount. Do not process protected outbox `498|0|40489f…` on native-rebuild-nr01r.
Do not start NXT-B05 until review accepts Gate A and explicitly defers Gate B gaps. Protected backlog must stay 498|0|40489f42212fcb4e17f5809956b979aa. P28 command count assertions are 65 after RecordSale/RecordExpense.
Physical handover stays GATED until an approved sale-linked stock-issue command exists. Disposable isolation is momentra_nxt032f_pgdata :55432 / Redis :56380; protected backlog 498|0|40489f42212fcb4e17f5809956b979aa must not be replayed. Deliverables live in docs/implementation/nxt-b05/.
Do not redeclare block-scoped `MONEY_KINDS` or `kindSchema` (already declared above). `decimal.js` `Decimal.times()` returns a number when chained with `.decimalPlaces(0)`? No — `.decimalPlaces(0)` takes no args; use `new Decimal(...times(100).toFixed(0))`. Table columns are snake_case (`group_record_id`), not camelCase (`groupRecordId`), in Row objects. Money schema must `.strip()` not `.strict()` because the router passes the whole create body (kind/title/status/payload) through it.
- backend/api/src/modules/collaboration/group-records.ts: removed duplicate MONEY_KINDS/kindSchema block; `new Decimal(payloadAmount.times(100).toFixed(0))`; guarded available-funds check with `currency &&`; `current.group_record_id` in reversal INSERT/UPDATE; `groupRecordMoneySchema` changed `.strict()` → `.strip()`.
- backend/api/src/api/v1/router.ts: removed `parseBody` from reverse route; pass `body: {}` to runCommand.
- npx tsc --noEmit: failed 3 times (dup declarations, Decimal API, row field names), then passed after all five fixes.
