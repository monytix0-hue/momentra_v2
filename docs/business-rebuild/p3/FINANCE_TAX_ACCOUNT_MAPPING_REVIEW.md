# Finance Tax Account Mapping Review

## Existing system accounts (V114)

CASH, BANK, AR, AP, SALES, COGS, EXPENSE, EQUITY, SUSPENSE.

## Tax mapping status

| Concept | Mapping | Notes |
|---|---|---|
| Output GST payable | **MISSING** | Do not use SALES |
| Input GST receivable / ITC asset | **MISSING** | Do not claim ITC; do not use EXPENSE |
| Non-recoverable tax | **MISSING** | May map to EXPENSE only with product authority |
| Tax-inclusive decomposition | Evidence/snapshot layer | Amounts distinct from GL codes |

## Recommendation (proposal only)

Introduce approved tax system accounts via AMD-FIN-002 (e.g. TAX_PAYABLE, TAX_RECEIVABLE) **or** explicitly map components under a governed taxonomy — product decision required. SUSPENSE must not hide tax.
