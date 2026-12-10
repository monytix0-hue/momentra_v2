# Stock State Contract (DEC-INV-STOCK-STATE-01)

## Dimensions (do not collapse)

| Dimension | Values |
|---|---|
| Ownership | Company-owned; third-party custody (owner + custodian evidence) |
| Location | At eligible physical location; in transit |
| Condition | Usable; damaged; rejected |
| Allocation | Unreserved; reserved |

Reconcile exact identifiers with frozen schemas at implementation.

## Quantity semantics

- **Physical at location** — owned + custody physically present.  
- **Owned inventory** — excludes third-party custody.  
- **Available owned** — usable owned at location minus active eligible reservations.  
- **In-transit** — excluded from availability at source and destination until authorized receipt.  
- **Damaged / rejected** — excluded from normal sellable availability; not automatic financial impairment.

## Hard invariants

- Physical quantity ≥ 0  
- Available quantity ≥ 0  
- Reserved ≤ eligible reservable  
- Ownership / movement quantities reconcile  
- Incompatible UOM quantities cannot be summed  
- No approval override of integrity

## Opening / WIP

Unknown-cost incomplete valuation distinct from known-cost journal-backed. WIP/scrap/by-products retain source-linked production semantics. No invented unrestricted condition-transition commands.