# INV-C Exit Gate — SCOPED PASS (WP-P4.3 FIFO + opening valuation)

**Tag:** `business-v1-p4-3-fifo-opening-valuation-checkpoint`  
**Scope:** WP-P4.3 infrastructure + eligible known-cost opening; not full WP-P4.3 complete.

## Delivered

- V124 `biz.cost_layer` + `biz.cost_consumption`
- System accounts **INVENTORY** + **WIP** (catalog **15**; **EXPENSE_CLEARING** not seeded)
- `RecordOpeningStock` KNOWN → atomic movement + FIFO layer + `JT_OPENING_STOCK` (Dr INVENTORY / Cr EQUITY)
- `RecordOpeningStock` UNKNOWN → quantity + `UNKNOWN_COST` layer; no journal / no fabricated cost
- Zero-value opening remains **BLOCKED**
- `consumeFifoLayers` perpetual FIFO primitive (ordering: `received_at`, `fifo_seq`, `cost_layer_id`)
- `UNKNOWN_COST_ACK_REQUIRED` on unknown consumption; mixed known/unknown financial consume **BLOCKED**

## Still blocked / deferred (accurate — not PASS as complete P4.3)

- JT_COGS_FIFO issue/dispatch integration → WP-P4.6
- EXPENSE_CLEARING provisioning/posting
- Backdated receipt conflict correction paths
- Reservation / order / transfer / return command surfaces
- Combined overpay settlement (DEC-FIN-OVERPAY-01) if still incomplete from Finance

## Regression

Business suite: **205 PASS / 0 FAIL** (was 204; +1 FIFO consume case; catalog assertions 13→15).  
Executable commands: **43**.  
Biz tables: **40**.  
System accounts: **15**.  
Latest migration: **V124**.
