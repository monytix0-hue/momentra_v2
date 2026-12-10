# FIFO Ordering and Backdating (DEC-INV-FIFO-BACKDATE-01)

## Preserve

- Committed FIFO allocations  
- Effective date ≠ recorded date  
- Immutable source identity  
- Allocation identity  
- Correction linkage  
- Original FX evidence

## Consumption ordering

Perpetual FIFO on eligible unconsumed owned layers. Deterministic ordering keys and stable tie-breakers must be taken from freeze contracts at implementation; if freeze lacks sufficient ordering authority, document gap and keep path UNAVAILABLE / blocked.

## Backdated receipts

Allowed only where authorized posting contract remains valid **and** would not:

- Change already committed FIFO allocations  
- Violate historical quantity invariants  
- Silently reorder consumption or rewrite layers / COGS / margin

Otherwise: block normal posting; use authorized unresolved/correction path if available.

## Unknown cost

No fabricated zero. UNKNOWN_COST_ACK_REQUIRED for affected issue/consumption. Mixed known/unknown: only exact approved partial-cost contract; else block financial posting.