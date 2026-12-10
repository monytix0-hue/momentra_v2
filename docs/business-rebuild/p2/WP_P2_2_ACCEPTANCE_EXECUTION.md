# WP-P2.2 Acceptance Execution Matrix

Frozen ATC inventory remains design-time. Runtime evidence below.

## Mandatory WP-P2.2 (executed)

| ID | Result | Evidence |
|---|---|---|
| DB-ATC-001 | PASS | `biz-database-foundation.test.ts` |
| DB-ATC-003 | PASS | NUMERIC(19,4) threshold_amount |
| DB-ATC-020 / DB-ATC-LEG-001 | PASS | legacy business.* + V103=0 |
| WP-P2.2-SCHEMA | PASS | 7 tables / columns / FKs / indexes |
| WP-P2.2-NULLZERO | PASS | threshold_amount NULL preserved |
| WP-P2.2-UNIQUE | PASS | membership unique + status check |
| WP-P2.2-TX | PASS | rollback leaves no rows |
| WP-P2.2-PRIV | PASS | PUBLIC USAGE false |
| WP-P2.2-LEDGER | PASS | V106/V107 applied; idempotent re-run |
| WP-P2.2-REPEAT | PASS | reset + remigrate |

**Executed mandatory: 8 automated tests + static/ledger/repeatability — all PASS.**  
**Failed: 0. Blocked: 0.**

## Deferred (future packages — NOT_EXECUTED)

DB-ATC-002, 004–019, 021+ (finance/inventory/orders/outbox/…)
