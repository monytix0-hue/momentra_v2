# WP-P2.8 Acceptance Execution

**Date:** 2026-12-10  
**Disposable DB:** `momentra_wp_p21_test` @ `127.0.0.1:55432` / instance `momentra-local-disposable-wp-p21`

## Harness
`backend/typescript/tests/biz-approval-foundation.test.ts`

| Case | Result |
|---|---|
| Foundation APPROVAL_READY + 29 executable + 5 lifecycle + 4 fail-closed | PASS |
| Deferred domain engines classify APPROVAL_BOUND_FAIL_CLOSED | PASS |
| ConfigureApprovalPolicy + list + CreateProduct gate THRESHOLD_MET / below threshold | PASS |
| Submit → self-approve denied → independent approve; reject; withdraw; queue/get | PASS |
| Policy change expires APPROVED requests | PASS |
| Audit (`audit.audit_record`) + domain event (`events.domain_event`) for ConfigureApprovalPolicy | PASS |
| No FX: USD amount does not match INR policy | PASS |

## Regression (focused Business suite)
106 tests / 0 fail — includes P2.1–P2.8 biz suites listed in `WP_P2_8_EXIT_GATE.md`.

## Typecheck
`npx tsc --noEmit` — PASS
