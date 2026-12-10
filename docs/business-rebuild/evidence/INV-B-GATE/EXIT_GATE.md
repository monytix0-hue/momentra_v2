# INV-B Exit Gate — SCOPED PASS

**Tag:** `business-v1-p4-1-p4-2-quantity-ledger-checkpoint`  
**HEAD after commit:** (see git)

## WP-P4.1

PASS via reuse of WP-P2.6 master data (product/material/UOM/location). No duplicate infrastructure. Cross-company product rejection covered in inventory ledger tests.

## WP-P4.2

Scoped PASS:

- V123 `biz.inventory_movement` + `biz.inventory_balance`
- 18 frozen movement types enforced
- Quantity-only / UNKNOWN_COST `RecordOpeningStock`
- Movement immutability + balance projection + non-negative stock

## Blocked (by design)

- Known-cost / JT_OPENING_STOCK valued opening → WP-P4.3
- Zero-value opening journal
- FIFO cost layers, reservations, orders, fulfilment commands

## Regression

Business suite: **204 PASS / 0 FAIL** (was 200; +4 inventory tests).  
Executable commands: **43**.  
Biz tables: **38**.  
Latest migration: **V123**.