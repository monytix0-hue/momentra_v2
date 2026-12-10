# GRNI_MATCHING_CONTRACT_PROPOSAL

**Status:** Design proposal — not approved.  
**Account:** GRNI — LIABILITY — credit normal.

## Lifecycle states

`OPEN` → `PARTIAL` → `MATCHED` → `CORRECTED` / `VOID`

## Journal templates

1. **JT_GRNI_RECEIPT** (receipt before invoice)  
   - Dr INVENTORY  
   - Cr GRNI  

2. **JT_GRNI_MATCH_INVOICE**  
   - Dr GRNI  
   - Cr AP  
   - Tax lines per statutory contract (recoverable / nonrecoverable / unknown fail-closed)

3. **Invoice-before-receipt (no new asset role preferred)**  
   - On invoice: Dr (optional prepayment/tax only as authorized) / Cr AP for goods portion held as quantity-incomplete AP **or** park goods credit in GRNI only after receipt.  
   - Recommended product option: **AP quantity-incomplete + receipt posts JT_GRNI_RECEIPT then immediate match** — avoids inventing an “unreceived inventory” asset.  
   - Alternative requiring new role rejected unless product invents and names it (out of scope; do not invent).

## Matching rules

- Match quantity ≤ min(unmatched receipt qty, unmatched invoice qty).  
- Price variance: explicit variance posting; never absorb into GRNI silently.  
- Tax: never invent recoverability.  
- Corrections: reverse match lines then rematch; block if settlement already applied without finance correction chain.

## Acceptance IDs impacted (illustrative)

P3.2 / P3.8 / P4.6 / P4.9 GRNI ATCs currently BLOCKED pending DEC-INT-GRNI-01.
