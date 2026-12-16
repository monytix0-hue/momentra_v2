# CARRY_FORWARD_DEFECT_REGISTER

**Package:** NXT-03.2B.2  
**Original backlog processed:** no  
**Historical Activity repair executed:** no

## Deferred from NXT-03.2D.1

| Item | Status |
|---|---|
| Original 498 PENDING / 0 PROCESSING / hash `40489f42212fcb4e17f5809956b979aa` | Preserved. Drain still unapproved. |
| 434 unsupported event routing decisions | Carry forward. Transport ACK is not Activity verification. |
| 8 historical Activity gaps | Carry forward. Verify-then-ACK still fails until a separately approved Activity repair. |
| 314 GRANT/POLICY restore errors | Carry forward from clone restore. |
| Analytics enqueue failure | Carry forward. |
| Notification worker verification | Carry forward. |

## Historical Personal defects retained

| ID | Suite | Observation | Assertion |
|---|---|---|---|
| S1 | `personal-s1-slice.test.ts` | Second Life Operations create returns 409 | Still expects 201 |
| S2 | `personal-s2-slice.test.ts` | GET `/personal/life` score is `null` | Still expects `0` |

These two fails were not repaired in 03.2B.2.

## Account deletion items still outside this repair

| Item | Status |
|---|---|
| Backend Firebase Admin identity deletion | Not part of the API. Clients delete the Firebase user after API success. |
| Extra reauthentication challenge | Not required by Global V1.4 / Master V1.7 / live hubs. |
| Nullable `push_token` | Not introduced. No migration. |
| iOS Mac deletion UI run | `NOT_EXECUTED` |
| Original drain / NXT-03.2E / NXT-04 | Not started |

## Isolated-test operational notes

- S7 / deletion suites must unset leftover `REDIS_URL` or the process can hang on reconnect.
- 03.2D requires isolated Redis and matching `MOMENTRA_WORKER_REDIS_PORT`.
- Node test runner can hang after a passing 03.2D suite unless `--test-force-exit` is used.
