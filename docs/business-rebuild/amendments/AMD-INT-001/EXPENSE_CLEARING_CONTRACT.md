# Restricted Expense Clearing — DEC-INT-EXP-CLEAR-01

## Classification

| Field | Value |
|-------|-------|
| Code | EXPENSE_CLEARING |
| Class | ASSET |
| Normal balance | DEBIT |
| Residual after completed allocation | **Zero** |
| Permitted template | JT_PRODUCTION_COST (+ correction of same) |

## Lifecycle (atomic)

1. Eligible posted expense exists; remaining allocatable ≥ allocation.  
2. Dr EXPENSE_CLEARING / Cr EXPENSE (allocation amount).  
3. Dr WIP / Cr EXPENSE_CLEARING (same amount).  
4. Persist immutable allocation evidence; commit; clearing residual = 0.

## Integrity

Prevent duplicate capitalization, concurrent over-allocation, cross-company, wrong ownership, currency mismatch, ineligible overhead auto-capitalize. Deterministic decimal-safe math.

## P4 vs P7

Shared allocation primitives = P4 (DEC-INT-WIP-SPLIT-01). Production workflows = P7 — not implemented here.
