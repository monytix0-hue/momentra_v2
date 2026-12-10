# Physical Correction Contract — DEC-INT-CORR-PHYS-01

## Command

`CorrectPhysicalMovement` — frozen canonical command; activate when handler + acceptance pass. Not an unrestricted stock editor.

## Execution (single transaction)

1. Revalidate original source, dependencies, authz, approval.  
2. Deterministic locks.  
3. Reverse eligible original effects (journals → FIFO → qty).  
4. Restore eligible quantity/cost.  
5. Record replacement; apply authorized accounting.  
6. Reconcile stock/FIFO/journal.  
7. Persist correction linkage, approval execution, idempotency, audit, events, outbox.  
8. Commit — or full rollback.

## Dependency classes

Safely reversible | Requires prior authorized correction | Blocks correction | N/A

Must cover: reservations, FIFO, transfers, returns, GRNI/IBR/price adj, WIP, journals, obligations, settlements, advances, tax/FX.

## FIFO

Restore exact original allocation identity/cost. No reorder. Block if later consumption makes restoration unsafe.
