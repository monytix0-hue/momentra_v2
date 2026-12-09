# WP-P2.1 Requirement / Invariant Conformance Matrix

Frozen WP registry entry is sparse (`id`, `title`, `dependsOn: []`). Scope taken from freeze handover title **Module and namespace isolation** plus authorized WP-P2.1 prompt boundaries. No frozen policy was altered.

| Concern | Contract reference | Evidence |
|---|---|---|
| Isolated Business module | WP-P2.1 / P1.8 P2 handover | `src/modules/biz/**` |
| Canonical `/v1/biz` | API architecture freeze | `v1Router.use('/biz', bizRouter)` |
| `/api/v1` compatibility | `app.ts` | Existing alias; no change required |
| Legacy `/v1/business/*` quarantine | P0-B isolation learning | `businessRetiredHttp` unchanged |
| Fail-closed incomplete ops | Security / offline freeze spirit | `bizUnimplementedHttp` 501 |
| Feature gate ≠ authorization | Security freeze | `bizFeatureGateSnapshot().isAuthorization === false` |
| No finance/inventory endpoints | WP-P2.1 non-goals | Router only `/foundation` + catch-all |
| No workers/schedulers | Event/worker freeze | Static worker scan in tests |
| No migrations / V103 | DB freeze | No frds changes; test asserts no biz_v1 SQL |
| Emergency disabled | EG freeze | Foundation fields forced false / 0 |
| Five Moment types metadata only | Functional freeze | `BIZ_CANONICAL_MOMENT_TYPES` |
| Personal/Group preserved | Regression baseline | Router mount assertions + quarantine tests |

## Applicable invariants

No financial/inventory posting invariants are enforceable in WP-P2.1 (no ledger). Foundation preserves fail-closed and tenant-isolation *boundaries* for later packages.

## WP-P2.1A verification additions

| Concern | Evidence |
|---|---|
| No remote Supabase for DB regression | `test-database-safety` + `MOMENTRA_REQUIRE_TEST_DB` |
| V103 not executed | ledger V103 count = 0 |
| Personal/Group no new regressions | baseline 47/50 vs current 47/50, identical 3 failures |
| Foundation route non-sensitive | no tenant/finance fields; emergency flags false |
