# PHYSICAL_MOVEMENT_CORRECTION_PROPOSAL

**Command:** CorrectPhysicalMovement (frozen; **not** in executable 60)  
**Status:** Design recovery — not runtime authority.

## Frozen contract recovery

- Correct physical stock movements via **source-linked** CORRECTION movement.  
- Reverse original economic effects (qty, FIFO layers, linked journals) then post replacement.  
- No silent historical recalculation of unrelated layers.  
- Atomic rollback on any dependency failure.

## Coverage matrix

| Concern | Rule |
|---------|------|
| Receipt correction | Reverse GRNI/INVENTORY (when authorized); rematch invoices |
| Issue correction | Reverse COGS/FIFO allocations; restore layers |
| Reservation dependencies | Block if open reservation consumes corrected qty; release or re-reserve explicitly |
| FIFO allocations | Reverse exact layer consumptions; no global restack |
| Transfer dependencies | Block if in-transit/receive incomplete; correct both legs or none |
| Return dependencies | Block if return already settled against movement |
| Journal dependencies | Reverse linked journals in same txn; finance correction chain if settled |
| Ownership / condition / tax / FX | Carry original evidence; changes require explicit fields + authority |
| Unknown-cost evidence | Fail-closed without evidence |
| Concurrent correction | Optimistic lock / version; second correction fail-closed |
| Duplicate reversal | Idempotency key on correction of same source |
| Approval execution | High-impact corrections require approval before execute |
| Atomic rollback | Single DB transaction |

## Permitted ordering

1. Block if downstream irreversible settlement without finance correction.  
2. Freeze reservations conflicting with reverse qty.  
3. Reverse journals → reverse FIFO → reverse qty movement.  
4. Post replacement movement → FIFO → journals.  
5. Rematch GRNI/AP if acquisition-linked.  

Unsafe cases: settled without correction chain; open industry fulfilment without cancel; negative stock after reverse.

## Acceptance

All CorrectPhysicalMovement ATCs remain NOT_EXECUTED until C5 after DEC-INT-CORR-PHYS-01.
