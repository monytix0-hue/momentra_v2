# Journal Template Delta — AMD-INT-001

| Template | Effect (non-tax) | Gate |
|----------|------------------|------|
| JT_GRNI_RECEIPT | Dr INVENTORY / Cr GRNI | DEC-INT-GRNI-01; known acquisition value |
| JT_GRNI_MATCH_INVOICE | Dr GRNI / Cr AP | DEC-INT-GRNI-01; source-line match |
| JT_IBR_RECOGNIZE | Dr INVENTORY_PENDING_RECEIPT / Cr AP | DEC-INT-IBR-01; recognition eligibility |
| JT_IBR_RECEIVE | Dr INVENTORY / Cr INVENTORY_PENDING_RECEIPT | DEC-INT-IBR-01 |
| JT_ACQ_DIRECT | Dr INVENTORY / Cr AP (or CASH/BANK) | Simultaneous eligible acquisition |
| JT_ACQ_PRICE_ADJ_HELD | Adjust INVENTORY valuation via source-linked cost-adjustment evidence | DEC-INT-PRICE-VAR-01 |
| JT_ACQ_PRICE_ADJ_ISSUED | Dr/Cr COGS or WIP or other **explicit** authorized destination | DEC-INT-PRICE-VAR-01 |
| JT_INV_LOSS | Dr INVENTORY_LOSS / Cr INVENTORY | DEC-INT-ADJ-ACCT-01 |
| JT_INV_GAIN | Dr INVENTORY / Cr INVENTORY_GAIN | DEC-INT-ADJ-ACCT-01 |
| JT_PRODUCTION_COST | Dr EXPENSE_CLEARING / Cr EXPENSE; Dr WIP / Cr EXPENSE_CLEARING (atomic; zero residual) | DEC-INT-EXP-CLEAR-01 |

## Already authorized (unchanged)

JT_OPENING_STOCK, JT_COGS_FIFO, opening cash/bank, advances, FX blocked difference, finance corrections.

## Tax lines

Only with explicit tax classification (D-01/D-25). Unknown ≠ zero. REL-STAT-01 OPEN — no inferred ITC/POS/advance GST.
