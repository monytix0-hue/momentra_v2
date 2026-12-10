# WP-P2.9 Acceptance Execution Matrix

| ID | Title | Result |
|---|---|---|
| INT-ATC-008 | Transaction rollback without outbox publication | PASS |
| INT-ATC-009 | Dispatcher crash / reclaim after publish path | PASS (reclaim + publish verified) |
| INT-ATC-010 | Duplicate event delivery | PASS |
| INT-ATC-011 | Out-of-order aggregate events | PASS |
| INT-ATC-012 | Unsupported event schema version | PASS |
| INT-ATC-025 | Legacy Business event quarantine | PASS |
| INT-ATC-026 | Personal and Group event coexistence | PASS |
| INT-COV-EVENTS | Foundation 29 commands → ≥1 event | PASS |
| INT-COV-WORKERS | Every family has consumers | DEFERRED (defined subscriptions; production not enabled) |
| INT-ATC-013..024, 027..030 | Projection/finance/media/etc. | NOT EXECUTED (future packages) |

Executable tests: `biz-events-outbox.test.ts` (15) + `biz-events-outbox-checkpoint.test.ts` (6) = **21 PASS / 0 FAIL**.  
Do not confuse **8 acceptance IDs** with executable test counts. See `WP_P2_9_C_ACCEPTANCE_MATRIX.md`.
