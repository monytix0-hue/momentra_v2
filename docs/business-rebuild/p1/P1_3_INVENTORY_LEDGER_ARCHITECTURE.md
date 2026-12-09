# P1.3 Inventory Ledger Architecture

## Authoritative movement

`inventory_movement` is append-only physical truth. Every movement carries company, moment, product, location, owner, custodian, lot, qty, UOM, conversion snapshot, source document/line, type, effective date, actor, correction lineage.

## Balances

`inventory_balance` updated in the same TX as movements. **Projections must not authorize consumption.**

## Distinctions

| Quantity | Meaning |
|---|---|
| on_hand | Physical at location |
| reserved | Soft-allocated |
| held | QC/quarantine |
| in_transit | Between locations |
| available | Sellable company-owned: on_hand − reserved − held |

Custody (`owner_kind != COMPANY`) excluded from company-owned available and valuation.

## D-09

Negative available blocked at balance update.
