# Opening Balance Accounting Alternatives

## Alternative A — Direct EQUITY offset

Debit AR / Credit EQUITY (receivable); Debit EQUITY / Credit AP (payable).

| Dimension | Assessment |
|---|---|
| Accounting correctness | Standard cutover if EQUITY means opening equity |
| Balance sheet | Intact if both sides posted |
| UX | Simple |
| Partial setup | Multiple journals against EQUITY OK |
| Settlement | Requires journal-backed AR/AP first |
| Existing 9 accounts | Uses EQUITY; no new code |
| Risk | Must not use SALES/EXPENSE |

**Smallest safe model if product confirms EQUITY is the opening offset.** Needs AMD-FIN-001 + JT templates.

## Alternative B — Explicit opening clearing account

New `OPENING_CLEARING` (or similar) with reconciliation/finalization lifecycle.

| Dimension | Assessment |
|---|---|
| Correctness | Strong audit trail for incomplete cutover |
| Impact | **New account code** → schema/seed amendment |
| UX | Clearer “setup in progress” |
| Complexity | Higher (finalization command) |

Not smallest; only if product rejects EQUITY as offset.

## Alternative C — Staged accounting-incomplete obligations (current runtime)

Obligation rows exist; journals deferred; API marks `ACCOUNTING_INCOMPLETE`; `settlementEligible: false`.

| Dimension | Assessment |
|---|---|
| Correctness | Honest; no fabricated revenue/expense |
| Balance sheet | Obligation not yet in verified GL balances |
| UX | Allows capture before finalization |
| Settlement | Fail-closed until journalized |

**Recommended interim (already implemented).** Proceed to A (or B) only after product approval of offset account + templates.

## Recommendation

Keep **C** as operational truth until AMD-FIN-001 approved; prefer **A** as the smallest journal model (EQUITY offset) if product agrees; reject suspense-as-offset.
