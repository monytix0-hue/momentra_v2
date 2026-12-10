# Entity / Database Delta — AMD-INT-001

Additive migrations only. Next version after V127 (resolve actual catalog at implement time). No V103. No dual-write. No legacy backfill.

## Expected additive surfaces (design)

| Surface | Purpose |
|---------|---------|
| `biz.system_account` rows | GRNI, INVENTORY_PENDING_RECEIPT, INVENTORY_LOSS, INVENTORY_GAIN, EXPENSE_CLEARING |
| Acquisition match / allocation tables | Source-line GRNI/IBR match; remaining qty/value; uniqueness |
| Pending-receipt ledger | Recognized asset qty/value vs received |
| Price-adjustment evidence | Immutable source-linked differences + destination allocations |
| Expense allocation evidence | Original expense, allocated, remaining, WIP link |
| Physical correction linkage | Original ↔ reverse ↔ replacement movement IDs |
| Combined settlement metadata | Explicit excess-to-advance confirmation (if not already present) |

Exact DDL in C2–C6 migrations. Company-account enablement required before posting.
