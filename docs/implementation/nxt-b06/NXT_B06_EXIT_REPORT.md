# NXT-B06 Exit Report — Manufacturing & Job Work V8.1

**Base:** `11363886` (`fix(business): post Retail sale-linked stock issue atomically`) on `7bf29d9e`  
**No push.** Trading Gate A PASS / overall PARTIAL. Retail Gate A PASS / overall PARTIAL. Stop before NXT-B07 Marketing.

## Isolation

| Resource | Value | Status |
|---|---|---|
| Volume | `momentra_nxt032f_pgdata` | PASS |
| PostgreSQL | `127.0.0.1:55432` (`momentra-nxt032f-postgres`) | PASS |
| Redis | `127.0.0.1:56380` (`momentra-nxt032f-redis-c`) | PASS |
| Protected backlog | `498\|0\|40489f42212fcb4e17f5809956b979aa` on `momentra-test-postgres` / `native-rebuild-nr01r_…` | PASS (read-only verified) |

## Work completed

1. Activated manufacturing production commands on verified inventory services:
   - `RecordMaterialConsumption`, `RecordProductionOutput`, `DispatchCustody`, `ReceiveCustody`
   - `AllocateProductionCost` included in `P28_IMPLEMENTED_COMMANDS` (70 commands)
2. Unified Manufacturing Moment (no separate Standard Production / MTO navigation).
3. Capabilities: `STANDARD_PRODUCTION`, `MTO`, `GIVE_JOB_WORK`, `TAKE_JOB_WORK`, `SETUP_OPENING_BALANCES`.
4. Gate A API journeys **7/7 PASS** on disposable infra (`tests/biz-nxt-b06-manufacturing-journeys.test.ts`).
5. Native:
   - Android `ManufacturingSurfaceHost` + production/custody/cost Quick Add forms + payloads
   - iOS `ManufacturingSurfaceHost` + matching eligibility, forms, and `buildCommandPayload`
6. Android unit `BusinessMomentCatalogTest` **4/4 PASS**; debug APK SHA-256 recorded.
7. Docs pack under `docs/implementation/nxt-b06/`; master registry row updated.

## Independent gates

### Gate A — Manufacturing commercial and operational foundation

| Check | Verdict |
|---|---|
| Stock production (consume + output + scrap) | **PASS** |
| Made-to-Order source-linked production + sale | **PASS** |
| Outsourced job-work custody (no auto-sale) | **PASS** |
| Customer-owned processing (no ownership contamination) | **PASS** |
| Material / output integrity + no duplicate consume | **PASS** |
| Inventory ownership / custody | **PASS** |
| Authorized costing (`AllocateProductionCost` wired; UNKNOWN_COST layers on output) | **PASS** (no invented WIP/overhead) |
| Concurrency / atomicity (competing consume) | **PASS** |
| Deterministic recon fixture | **PASS** (see `MANUFACTURING_RECONCILIATION.csv`) |
| Tenant isolation | **PASS** |

**Gate A: PASS**

### Gate B — Manufacturing product completion

| Check | Verdict |
|---|---|
| Approved screens / Pulse–Memory | **PARTIAL** (hosts wired; full V8.1 widget polish open) |
| Mandatory Quick Adds | **PARTIAL** (production/custody/cost + shared commercial; Change plan / Share / Review remain non-command UX) |
| Required projections | **PARTIAL** (Pulse reuses trading pulse facts; dedicated mfg projections limited) |
| Android functional / visual | **PARTIAL** / **NOT_EXECUTED** (unit + APK; A059 device journeys NOT_EXECUTED) |
| iOS functional / visual | **PARTIAL** / **NOT_EXECUTED** (source parity; xcodebuild / simulator NOT_EXECUTED) |

**Gate B: PARTIAL**

### Overall Manufacturing readiness

**PARTIAL** — Gate A foundation closed; Gate B platform/visual acceptance outstanding. Do not label Manufacturing COMPLETE. Story rendering/export remain **B09**.

## Journeys coverage (API)

| Journey | Status |
|---|---|
| A Setup | PASS (in A+B) |
| B Stock production | PASS |
| C MTO | PASS |
| D Outsourced job work | PASS |
| E Customer-owned | PASS |
| F Waste/scrap | PASS (AdjustStock SCRAP in A+B) |
| G Partial production | PASS (with I) |
| H Correction | PARTIAL (idempotent dup rejected; dedicated reverse suite deferred) |
| I Concurrency | PASS |
| J Surfaces/projections | PARTIAL (native hosts; not device-proven) |
| K Security / tenant | PASS |
| L Reliability | PARTIAL (idempotency exercised; full restart matrix NOT_EXECUTED) |

## Regressions preserved

- Trading Gate A, Retail Gate A / atomic SALE_ISSUE, Quick Sale no-stock, GST input restrictions, P28 OpenAPI path, Personal/Group not in scope of this pack, production fail-closed.
- No unauthorized migrations; no production DB access; no push.

## Stop

Hold NXT-B07 Marketing until human review of this pack.
