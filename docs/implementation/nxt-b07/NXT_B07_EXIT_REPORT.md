# NXT-B07 Exit Report — Marketing & Campaigns

**Base:** `08f88c1e` (`feat(business): implement unified manufacturing production and job work`) on `11363886`  
**No push.** Trading / Retail / Manufacturing Gate A PASS / overall PARTIAL. Stop before NXT-B08 shared Business modules.

## Isolation

| Resource | Value | Status |
|---|---|---|
| Volume | `momentra_nxt032f_pgdata` | PASS |
| PostgreSQL | `127.0.0.1:55432` (`momentra-nxt032f-postgres`) | PASS |
| Redis | `127.0.0.1:56380` (`momentra-nxt032f-redis-c`) | PASS |
| Protected backlog | `498\|0\|40489f42212fcb4e17f5809956b979aa` on `momentra-test-postgres` | PASS (read-only verified) |

## Work completed

1. Locked two distinct Moment types — `CLIENT_CAMPAIGN` and `OWN_BUSINESS_CAMPAIGN` — with separate guided setup stages (client/commercial vs brand; Own has no external client).
2. Server-side Own Business restrictions:
   - `RecordSale` → `OWN_CAMPAIGN_SALE_FORBIDDEN`
   - `CollectMoney` / COLLECTION → `OWN_CAMPAIGN_COLLECTION_FORBIDDEN` (vendor `PaySomeone` remains allowed)
   - Capability `MKT_CLIENT_INVOICE` rejected on Own
3. Gate A API journeys **7/7 PASS** (`tests/biz-nxt-b07-marketing-journeys.test.ts`) on disposable infra.
4. Native:
   - Android / iOS `MarketingSurfaceHost` (Pulse/Moments/Life/Memory/Add) with Client vs Own branching
   - Quick Add eligibility: Client = sale/collect/expense/pay; Own = expense/pay only
   - Shared financial sheets reused (no invented campaign-result commands)
5. Android unit `BusinessMomentCatalogTest` **4/4 PASS**; debug APK SHA-256 recorded.
6. Docs pack under `docs/implementation/nxt-b07/`; master registry row updated.

## Independent gates

### Gate A — Marketing operational and financial foundation

| Check | Verdict |
|---|---|
| Both Moment types activate | **PASS** |
| Campaign expenditure (`RecordExpense`) | **PASS** |
| Vendor settlement path (`PaySomeone` on Own) | **PASS** |
| Client invoice (`RecordSale`) + partial/final collection | **PASS** |
| Own Business rejects client commercial (API) | **PASS** |
| No automatic accounting from attributed “results” | **PASS** (RecordSale blocked; no RecordCampaignResult cmd) |
| Financial reconciliation fixture | **PASS** (see `MARKETING_RECONCILIATION.csv`) |
| Competing collections / no over-settle | **PASS** |
| Tenant / campaign isolation | **PASS** |

**Gate A: PASS**

### Gate B — Marketing product completion

| Check | Verdict |
|---|---|
| All original approved screens | **PARTIAL** (hosts + setup stages; full V1.0/V6.0 creative/calendar polish open) |
| Mandatory Quick Adds (10 Client / 8 Own logical) | **PARTIAL** (4+2 executable financial cores; creative/result/calendar cmds absent — approval package) |
| Required projections | **PARTIAL** (trading-pulse reuse; dedicated marketing projections limited) |
| Campaign planning / approvals | **PARTIAL** (setup approval-policy notes; dedicated creative approval cmds not invented) |
| Android functional / visual | **PARTIAL** / **NOT_EXECUTED** (unit + APK; A059 NOT_EXECUTED) |
| iOS functional / visual | **PARTIAL** / **NOT_EXECUTED** (source parity; xcodebuild NOT_EXECUTED) |

**Gate B: PARTIAL**

### Overall Marketing readiness

**PARTIAL** — Gate A foundation closed; Gate B product/visual completion outstanding. Do not label Marketing COMPLETE. Story rendering/export remain **B09**.

## Journeys coverage (API)

| Journey | Status |
|---|---|
| A Client setup | PASS |
| B Own setup + forbid MKT_CLIENT_INVOICE | PASS |
| C Campaign execution (creative/results) | PARTIAL (no RecordCampaignResult — see blockers) |
| D Campaign expense | PASS (in D+E) |
| E Client billing / collection | PASS (in D+E) |
| F Own restrictions | PASS |
| G Performance / results | PARTIAL (no invented metrics; observation cmd absent) |
| H Attribution (no auto sale/inventory) | PASS |
| I Approvals | PARTIAL (shared approval utilities; campaign-specific policies deferred) |
| J Correction | PARTIAL (idempotency / settlement eligibility exercised) |
| K Concurrency | PASS |
| L Surfaces | PARTIAL (native hosts; not device-proven) |
| M Security / tenant | PASS |
| N Reliability | PARTIAL (idempotency; full restart matrix NOT_EXECUTED) |

## Approval package (do not migrate without review)

Consolidate with outstanding B04.3 target/plan approvals:

1. **RecordCampaignResult** (or equivalent) — channel, period, metric, unit, observed value, evidence, correction history — without auto posting sales/inventory.
2. Creative / deliverable / content-calendar persistence commands if product requires beyond Activity notes.
3. Campaign budget revision + target definition schema if not covered by existing setupConfig notes (B04.3).

No unauthorized migrations executed in this pack.

## Regressions preserved

- Trading Gate A, Retail Gate A / atomic SALE_ISSUE, Manufacturing Gate A, Quick Sale no-stock, GST input restrictions, P28 OpenAPI path, production fail-closed.
- Protected backlog untouched; no production DB access; no push.

## Stop

Hold NXT-B08 shared Business modules until human review of this pack.
