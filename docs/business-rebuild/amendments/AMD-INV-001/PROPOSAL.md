# AMD-INV-001 — Proposal

**Amendment ID:** AMD-INV-001  
**Title:** Finance hardening, shared Inventory engine, and combined integrity verification  
**Authority:** Product-approved DEC-INV-* and DEC-FIN-OVERPAY-01 (combined settlement/advance)  
**Branch:** `business-v4-clean`  
**Prior:** AMD-FIN-002 / F-P38 scoped Finance checkpoint (`897b3f02`)

## Intent

1. Authorize Inventory account roles, opening-stock accounting, posting-map reconciliation, conditional P3.8 gate, stock-state dimensions, FIFO backdating, WIP/P7 boundary, and inventory risk classifier **design**.  
2. Authorize Finance hardening (authoritative risk facts + mandatory acceptance) before conditional P4 runtime.  
3. Authorize conditional WP-P4.1–WP-P4.9 implementation under explicit dependency supplement.  
4. Preserve freeze, AMD-D12-001, AMD-FIN-001, AMD-FIN-002 byte-for-byte.

## Non-goals

- P5–P11 industry runtime  
- Production activation, push, deploy  
- Silent frozen dependency-edge edits  
- Invented statutory rules / accounts / commands