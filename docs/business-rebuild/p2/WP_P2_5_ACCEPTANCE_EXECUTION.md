# WP-P2.5 Acceptance Execution Matrix

Suite: `tests/biz-moment-lifecycle.test.ts` — **19 PASS / 0 FAIL** (includes WP-P2.5-C concurrency/REOPENED/V108 cases)

| Acceptance / scenario | Result |
|---|---|
| AT-CMD-CreateMomentSetupDraft authorized | PASS |
| Invalid Moment type rejection | PASS |
| Client actor spoof rejection | PASS |
| Unauthorized / cross-company creation | PASS |
| AT-CMD-UpdateMomentSetup save-and-resume | PASS |
| Stale version rejection | PASS |
| AT-CMD-ConfigureMomentCapabilities | PASS |
| Retail order capability unavailable | PASS |
| Own Campaign client billing unavailable | PASS |
| Unknown capability rejection | PASS |
| Capability resolution states | PASS |
| AT-CMD-ActivateMoment + idempotent retry | PASS |
| Incomplete setup rejection / draft preserved | PASS |
| AT-CMD-CloseMoment / ReopenMoment / invalid Archive from REOPENED | PASS |
| AT-CMD-UpdateAuthorizedMomentSettings | PASS |
| Restricted Moment masking | PASS |
| Company switching isolation | PASS |
| Concurrent activation | PASS |
| getCapabilities executable subset | PASS |
| Exactly five canonical types | PASS |

Future-package acceptance (finance/inventory/ops): **NOT_EXECUTED** (correctly deferred).

| REOPENED persistent / no Close-Archive from REOPENED / ARCHIVED terminal | PASS |
| Concurrent RevokeAccess vs ActivateMoment | PASS |
| available-actions no deferred advertising | PASS |
| V108 migration repeatability | PASS |
