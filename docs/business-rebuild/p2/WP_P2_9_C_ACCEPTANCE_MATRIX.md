# WP-P2.9-C Canonical Acceptance Matrix

Assigned mandatory WP-P2.9 subset (8 acceptance IDs). Do not equate with 15 (or 21) executable tests.

| ID | Assigned | Executed | Result | Executable evidence |
|---|---|---|---|---|
| INT-ATC-008 | YES | YES | **PASS** | `biz-events-outbox.test.ts` rollback without durable publish |
| INT-ATC-009 | YES | YES | **PASS** | reclaim + crash-after-publish checkpoint (`skipPublishAck`) |
| INT-ATC-010 | YES | YES | **PASS** | durable dedupe + consumer crash B redelivery |
| INT-ATC-011 | YES | YES | **PASS** | ordering classifier + out-of-order processing |
| INT-ATC-012 | YES | YES | **PASS** | unsupported schema version → dead letter |
| INT-ATC-025 | YES | YES | **PASS** | legacy Business quarantine — no replay path |
| INT-ATC-026 | YES | YES | **PASS** | BUSINESS emit without biz-* queue requirement |
| INT-COV-EVENTS | YES | YES | **PASS** | 29 commands → ≥1 foundation producer |

| ID | Status |
|---|---|
| INT-COV-WORKERS | **DEFERRED** — subscriptions defined; production workers disabled |
| INT-ATC-013..024, 027..030 | **NOT EXECUTED** — projection/finance/media/Memory/Attention/AI future packages |

Summary: **8/8 mandatory PASS**; future consumer contracts not marked PASS.
