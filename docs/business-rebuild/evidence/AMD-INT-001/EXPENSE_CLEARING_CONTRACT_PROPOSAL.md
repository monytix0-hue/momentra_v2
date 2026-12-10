# EXPENSE_CLEARING_CONTRACT_PROPOSAL

**Status:** Design proposal — not approved.  
**Freeze source:** JT_PRODUCTION_COST; D-05 (P1_1 register) classification must be reconciled before provisioning.

## D-05 / JT_PRODUCTION_COST reconciliation

| Item | Requirement |
|------|-------------|
| Role name | EXPENSE_CLEARING (restricted) |
| Classification | LIABILITY or contra-expense clearing — **product must pick one consistent with D-05**; proposal default: **clearing liability** with credit normal when capitalizing from expense |
| Residual | **Zero** after completed allocation transaction |
| Not | General SUSPENSE; not free-form P&L plug |

## Restricted usage contract

Required inputs:

1. Eligible original expense (posted, allocatable).  
2. Explicit allocation amount ≤ remaining allocatable.  
3. Remaining allocatable amount tracked.  
4. WIP or inventory target with source linkage.  
5. Ownership / company scope checks.  
6. Output cost conservation: Σ allocated = Σ cleared (within rounding rule).

Prohibitions:

- Duplicate capitalization of same expense slice.  
- Duplicate expense recognition after capitalization.  
- Residual EXPENSE_CLEARING after successful allocation.  
- Industry production order workflows as prerequisite for **account role existence**.

## P4 vs P7 split

| Belongs in P4 (shared infrastructure) | Belongs in P7 (industry execution) |
|---------------------------------------|------------------------------------|
| Account role + JT_PRODUCTION_COST template | Production orders, BOMs, shop-floor |
| Allocation amount / remaining tracking | Industry WIP stages |
| Cost conservation assertions | Pack-specific acceptance |
| Correction/reversal primitives | Production correction UX |

**Entry rule:** Do **not** make P7 workflow implementation a prerequisite for entering P7 review; shared contracts + acceptance suffice for shared-engine closure batch C4.

## Decision needed

DEC-INT-EXP-CLEAR-01 — classify EXPENSE_CLEARING vs D-05 and approve zero-residual contract.
