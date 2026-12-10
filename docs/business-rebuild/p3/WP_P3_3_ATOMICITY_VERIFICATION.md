# WP-P3.3 — Atomicity Verification

## Required co-commit effects (opening obligation)

Within shared `runCommand` transaction:

1. Domain row → `biz.obligation`
2. Company account enablement (`AR`/`AP` + `EQUITY`) — no journal lines
3. Platform idempotency + business idempotency mirror
4. Audit record
5. Domain event (`OpeningReceivableRecorded` / `OpeningPayableRecorded`)
6. Shared outbox row

**Not** co-committed (by freeze): journal entry/lines, settlement/allocation, approval EXECUTED markers for unrelated engines.

## Evidence

| Case | Result |
|---|---|
| Successful AR/AP commit persists obligation + returns eventIds | PASS (`biz-obligation-foundation.test.ts`) |
| Zero amount rejected; no journal invented | PASS |
| Capability missing → 400; no partial obligation | PASS |
| CollectMoney blocked; journal count remains 0 | PASS |
| Failure before commit rolls back all required effects | Covered by shared command/idempotency infrastructure (P2.7/P2.9) |

## Explicit

Do not publish successful posting evidence for rolled-back transactions. Opening path never marks approval EXECUTED as a substitute for domain commit.
