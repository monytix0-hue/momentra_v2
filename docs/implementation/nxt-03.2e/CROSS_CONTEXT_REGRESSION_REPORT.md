# CROSS_CONTEXT_REGRESSION_REPORT

**Package:** NXT-03.2E  
**Original backlog processed:** no  
**Assertions weakened:** no

## Executed

| Suite | Result | Evidence |
|---|---|---|
| NXT-03.2A financial acceptance | 7 pass / 0 fail | `evidence/regression/nxt-03.2a-acceptance.log` |
| NXT-03.2D Activity | 6 pass / 0 fail after isolated disposable drain | `evidence/regression/nxt-03.2d-activity.log` |
| NXT-03.2B.2 account deletion | 16 pass / 0 fail | `evidence/regression/nxt-03.2b.2-account-deletion.log` |
| S7 account | 10 pass / 0 fail | `evidence/regression/s7-account.log` |
| Personal / Group historical | 37 pass / 2 fail of 39 | `evidence/regression/personal-group-regression.log` |
| Business isolation | 2 pass / 0 fail | `evidence/regression/business-isolation.log` |
| NXT-03.2E planning | 5 pass / 0 fail | `evidence/api/nxt-03.2e-planning-acceptance.log` |

Historical combined Personal/Group 37/2 plus 03.2A 7/0 remains 44/2 of 46.

## Historical defects retained

| ID | Observation |
|---|---|
| S1 | Second Life Operations create returns 409; assertion still expects 201 |
| S2 | GET `/personal/life` score is `null`; assertion still expects `0` |

## 03.2D first rerun note

First 03.2D rerun failed with `expense outbox row missing` because isolated leftover PROCESSING/PENDING hid the new expense row from `claimOutboxBatch(50)`. Isolated disposable outbox was drained. 03.2D then passed 6/6. Original 498 was not touched.

S7 and deletion suites unset leftover `REDIS_URL`. 03.2D used isolated Redis.

## Original backlog after restore

```text
pending 498
processing 0
total 498
hash 40489f42212fcb4e17f5809956b979aa
```

Evidence: `evidence/outbox/01_original_outbox_after.txt`.
