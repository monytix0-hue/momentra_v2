# Manufacturing production lifecycle report

## Model
One **MANUFACTURING** Moment. Stock production uses `STANDARD_PRODUCTION` capability. Plans/intents do **not** auto-consume or auto-create finished stock.

## Authoritative operations

| Step | Command | Inventory effect | Financial effect |
|---|---|---|---|
| Opening / receipt | `RecordOpeningStock` / `ReceiveGoods` / purchase modes | +raw on location | per purchase contract |
| Actual consumption | `RecordMaterialConsumption` | −raw (owned usable) | FIFO / UNKNOWN_COST ack |
| Accepted output | `RecordProductionOutput` | +finished (UNKNOWN_COST layers) | no invented revenue |
| Waste / scrap | `AdjustStock` reason `SCRAP` | −qty | optional write-off flags only when authorized |
| Cost allocation | `AllocateProductionCost` | none | expense → WIP clearing when source journal posted |

## Transitions verified (Journey A+B)
1. Opening raw 100 (+ purchase/receive path when available).
2. Consume 40 against `productionBatchId` → raw −40.
3. Output 15 FG → finished = 15.
4. Duplicate consume (same idempotency / batch line) does **not** reduce raw again.
5. Scrap −5 when AdjustStock accepts → raw −45 from pre-consume baseline.

## Invariants
- No automatic posting from a “plan” entity.
- Consumption and output are separate commands.
- Output does not invent standard cost or gross margin.
- GST fields rejected on production commands.
