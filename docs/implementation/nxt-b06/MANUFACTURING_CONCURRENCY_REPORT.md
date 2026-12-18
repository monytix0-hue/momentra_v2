# Manufacturing concurrency report

**Suite:** `backend/api/tests/biz-nxt-b06-manufacturing-journeys.test.ts` — Journey G+I **PASS**.

## Scenarios

| Scenario | Result |
|---|---|
| Competing-key material consumption against limited stock | One command 200, peer 400 `Physical stock cannot become negative`; final on-hand non-negative |
| Repeated consume with same idempotency / batch line | No second stock effect (Journey A+B) |
| Partial production then further output | Independent legitimate records allowed; quantities additive only when authorized |
| Tenant isolation on production cmds | Foreign actor 404 company not found (Journey K) |

## Guarantees
- Inventory posting remains inside command transaction boundaries.
- No orphan financial rows invented by production cmds on failure path under test.
- Duplicate Activity from replay prevented by command idempotency keys.

## Not fully matrixed in this pack
Dedicated concurrent job-work inward/outward pair races and correction-vs-correction races — covered by shared inventory locking patterns; explicit multi-party stress left as follow-up (see blockers).
