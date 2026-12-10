# SHARED_ENGINE_CLOSURE_BATCH_PLAN

**Rule:** Map to existing WP / acceptance IDs. No replacement canonical work packages. No impl in AMD-INT-001 review.

| Batch | Scope | Maps to | Depends on decisions | Exit criteria |
|-------|-------|---------|----------------------|---------------|
| **C1** | Existing approved contract implementation + acceptance | Residual P3.1–P3.7 / P4.1–P4.7 NOT_EXECUTED ATCs already authorized | None new | Mandatory IDs → PASS |
| **C2** | Acquisition accounting | P3.2, P4.6, P3.8, P4.9 GRNI ATCs | DEC-INT-GRNI-01, DEC-INT-IBR-01, DEC-INT-PRICE-VAR-01 | GRNI journals + match ATCs PASS; fail-closed tax |
| **C3** | Stock adjustment accounting | P4.8 AdjustStock write-off/gain ATCs | DEC-INT-ADJ-ACCT-01 | LOSS/GAIN postings; unexplained surplus blocked |
| **C4** | Restricted production-cost infrastructure | P4 shared WIP; JT_PRODUCTION_COST; D-05 | DEC-INT-EXP-CLEAR-01, DEC-INT-WIP-SPLIT-01 | Zero residual; conservation ATCs; **not** P7 workflows |
| **C5** | Physical movement corrections | CorrectPhysicalMovement ATCs; P4.2/P4.4/P4.7 deps | DEC-INT-CORR-PHYS-01 | Executable command + dependency blocks |
| **C6** | Combined settlement and advance | DEC-FIN-OVERPAY-01; P3.3/P3.8 | Decision already approved | Implementation + mandatory ATCs + correction contract |
| **C7** | Statutory dependency isolation | REL-STAT-01; Class C/D paths | External statutory review | Operational vs statutory split documented; gates unchanged |
| **C8** | Full P3.8 / P4.9 integrity verification | WP-P3.8, WP-P4.9, INV-GATE, F-P38 | C1–C7 as applicable | Integrity matrices green **or** explicit remaining BLOCKED with authority |

## Safety (all batches)

Preserve nine release gates. No V103. No remote DB/Redis. No production/emergency/offline/worker activation. No P5–P11. No Personal/Group drive-bys.
