# Dependency Graph Supplement (DEC-INV-P38-GATE-01)

**Does not edit** the original frozen dependency graph. This supplement defines conditional edges for AMD-INV-001 execution only.

## Gates

1. **Finance hardening entry** — authoritative risk facts + real approved execution + mandatory Finance acceptance for active paths.  
2. **Scoped Inventory infrastructure readiness** — WP-P4.1 master data + isolated WP-P4.2 quantity ledger without incomplete valued journals.  
3. **Command-specific integrated posting readiness** — each command activates only when its journal/FIFO/tax/FX/approval contracts pass.  
4. **Combined P3.8 / P4.9 integrity** — INV-GATE after authorized P4 packages.  
5. **Original full downstream industry prerequisites** — unchanged; P5–P11 not authorized.

## Affected edges (supplement scope)

| From | To | Original freeze | AMD-INV-001 effect |
|---|---|---|---|
| WP-P4.* | WP-P3.8 | Hard depend | Conditional: may enter infrastructure after Finance hardening; WP-P3.8 not marked complete; command posting still gated |
| RecordOpeningStock valued | WP-P4.3 + JT_OPENING_STOCK + INVENTORY mapping | — | Block valued path until atomic layer+journal ready |
| JT_COGS_FIFO paths | INVENTORY + FIFO | — | Block until catalog + layers verified |
| EXPENSE_CLEARING paths | Complete clearing lifecycle | — | Blocked |
| Industry WPs | Full P3.8 + P4.9 | Unchanged | Unchanged — not authorized here |

## Explicit non-authorization

Unverified valuation, unsupported posting, production activation, industry implementation, bypassing mandatory acceptance, treating P3.8 as complete.