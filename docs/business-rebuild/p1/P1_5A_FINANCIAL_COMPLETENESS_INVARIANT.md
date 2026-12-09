# P1.5A Financial Completeness Invariant

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

**Decision:** ENG-P15-03 — REAFFIRMED_LOCKED

| Invariant | Rule | Artifacts |
|---|---|---|
| INV-MISSING-NOT-ZERO | Missing cost evidence yields INCOMPLETE/typed-null, never numeric zero | FIN-COGS, FIN-GROSS-PROFIT, INV-VALUATION-OWNED |
| INV-INCOMPLETE-COGS-NO-PROFIT | When COGS completeness is INCOMPLETE, gross profit and margin cannot b | FIN-GROSS-PROFIT, FIN-GROSS-MARGIN |
| INV-NO-UNBALANCED-JOURNAL | Journal templates must not post fabricated cost lines to force profit  | JT_COGS_FIFO, production allocation templates |
| INV-WIDGET-CONSISTENCY | Widget EMPTY/INCOMPLETE states must align with ledger completeness key |  |
