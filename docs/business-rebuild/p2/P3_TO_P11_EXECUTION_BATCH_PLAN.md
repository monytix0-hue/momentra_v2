# P3→P11 Execution Batch Plan (proposed)

**Status: PROPOSED — NOT APPROVED.**  
Preserves frozen 64-package IDs and dependency edges. Does not modify the freeze graph. Does not remove acceptance requirements.

## Batching rules

- Only group packages with satisfied shared deps and no integrity inversion.
- Checkpoint evidence required between batches.
- Release gates remain OPEN/DISABLED until their contracts pass.
- Offline and Emergency tracks stay isolated until foundation gates allow.

## Proposed batches

### Batch F0 — complete (this checkpoint)

WP-P2.1 … WP-P2.10

### Batch F1 — Journal core (conditional entry)

1. WP-P3.1 Journal infrastructure  
2. WP-P3.2 Money accounts and opening balances  

*(D-12 amendment may run in parallel as AMD package; does not rewrite freeze.)*

### Batch F3 — Obligations

3. WP-P3.3 Receivables and payables  
4. WP-P3.4 Collections, payments and allocations  

### Batch F4 — Statutory / FX / corrections

5. WP-P3.5 Operational taxation *(REL-STAT-01)*  
6. WP-P3.6 Multi-currency and FX  
7. WP-P3.7 Corrections and reversals  
8. WP-P3.8 Finance integrity gate  

### Batch I1 — Inventory foundation

9. WP-P4.1 Products/units/locations extensions as assigned  
10. WP-P4.2 Movement ledger  
11. WP-P4.3 FIFO  
12. WP-P4.4 Reservations  

### Batch I2 — Flow documents

13. WP-P4.5 Orders/quotations  
14. WP-P4.6 Receipt/dispatch/delivery  
15. WP-P4.7 Transfers / Connected Moments  
16. WP-P4.8 Returns/corrections  
17. WP-P4.9 Inventory integrity gate  

### Batch IND — industry packs (after P3.8 + P4.9)

18. WP-P5-TRADING  
19. WP-P6-RETAIL  
20. WP-P7-MFG  
21. WP-P8-CAMPAIGN  

*(May parallelize only after shared finance/inventory gates; Retail/Own prohibitions preserved.)*

### Batch X — intelligence / notify

22. WP-P9-INTEL  
23. WP-P10-NOTIFY  

### Parallel tracks (do not merge into finance batches)

**Offline:** WP-OFF-STORAGE-SPIKE → WP-OFF-01…10 (WP-OFF-02/03 remain blocked pending spike)  
**Emergency:** WP-EG-01…10 (activation remains DISABLED)

### Batch R — release verification (after INTEL + OFF-10 + EG-10)

WP-P11.1 … WP-P11.10

## Explicit non-goals of this plan

- No removal of ATC or integrity requirements to “speed up” batches  
- No production worker activation via batching  
- No unconditional P3 start without entry review authorization  
