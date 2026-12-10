# Acquisition Matching Lifecycle — DEC-INT-GRNI-01 / DEC-INT-IBR-01 / DEC-INT-PRICE-VAR-01

## Distinctions

Purchase commitment ≠ asset/liability. Invoice ≠ automatic asset. Receipt ≠ automatic AP.

## GRNI path (receipt before invoice)

1. Eligible owned receipt + known value → JT_GRNI_RECEIPT + movement + FIFO + GRNI open.  
2. Match invoice lines via **explicit source-line allocations** → JT_GRNI_MATCH_INVOICE.  
3. States: OPEN → PARTIAL → MATCHED → CORRECTED/VOID.

Support: full/partial; multi-receipt↔invoice; multi-invoice↔receipt; unmatched qty/value; returns; corrections.

Matching integrity: same company, supplier, product/material, UOM, currency, FX evidence, versions, ownership, remaining qty/amount. Deterministic DB locks. No silent oldest-first unless later explicitly authorized (default: **explicit lines only**).

Unknown cost: no GRNI value invention; no zero-value acquisition journal.

## IBR path (invoice before receipt)

1. Recognition eligibility (ownership/control + liability evidence) → JT_IBR_RECOGNIZE.  
2. No physical qty / FIFO / sellable stock on pending.  
3. Receipt → JT_IBR_RECEIVE (partial allowed) with remaining pending qty/value conservation.

If invoice lacks recognition evidence: preserve source; use only existing obligation/commitment contracts; block invented journals.

## Simultaneous

Prefer JT_ACQ_DIRECT when authorized — do not invent GRNI+IBR solely to clear.

## Price adjustment

Compute source-linked difference; allocate to held / issued / transferred / WIP / returned using exact lineage + largest-remainder + immutable tie-break. Preserve original acquisition evidence. Unresolved destination → block.
