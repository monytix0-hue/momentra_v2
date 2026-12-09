# P1.3 Obligation and Allocation Contract

## Model

- `obligation` holds `original_amount` and transactionally maintained `outstanding_amount`
- `settlement` + immutable `settlement_allocation`
- `advance` + allocate into obligations

## Rules

- Full / partial / deferred settlement supported
- Concurrent over-allocation prevented by `SELECT … FOR UPDATE` on obligation + check `allocated <= outstanding`
- Incurred cost ≠ payment; recognized revenue ≠ collection
- Credits/refunds adjust obligations with lineage
- Opening AR/AP create obligations without inventing stock

## Drift detection

Periodic reconcile: `original - sum(allocations) + credit_adjustments = outstanding`. Mismatch → ops alert; rebuild outstanding from allocations if needed.
