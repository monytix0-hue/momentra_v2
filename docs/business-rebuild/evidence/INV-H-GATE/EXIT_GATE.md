# INV-H Exit Gate — SCOPED PASS (WP-P4.8 Returns / AdjustStock)

**Tag:** `business-v1-p4-8-returns-adjust-checkpoint`

## Delivered

- `ReturnGoods` — source-linked RETURN_IN / RETURN_OUT; over-return blocked; no commercial credit/refund posting
- `AdjustStock` — signed quantity ADJUSTMENT with explicit reason; FIFO consume on decrease; UNKNOWN_COST layer on increase (no fabricated zero cost)
- Financial write-off path blocked (`BLOCKED_NO_WRITEOFF_ACCOUNT_MAPPING` / DEC-INV-ADJUST-WRITEOFF-01)
- Executable commands: **60**
- Extension events: **20**
- Biz tables: **47** (no new table required)

## Deferred / blocked

- Financial AdjustStock write-off / shrinkage accounts
- CorrectPhysicalMovement full correction engine
- Commercial return credit/refund atomic contracts
- Customer inbound return commercial tax restoration matrices

## Regression

Business suite: **221 PASS / 0 FAIL**.
