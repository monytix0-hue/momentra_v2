# P1.7 Financial Invariant Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Locked invariants

| ID | Title | Engineering decisions | Acceptance refs |
|---|---|---|---|
| INV-FIN-001 | Journal lines balance per posting template | ENG-P15-03,ENG-P13-01 | INT-P15-ATC-039,INT-P15-ATC-040,ENG-P15-ATC-006 |
| INV-FIN-002 | Monetary allocation conservation (largest remainder) | ENG-P14-01,ENG-P15-01 | INT-P15-ATC-008,INT-P15-ATC-009,ENG-P15-ATC-008 |
| INV-FIN-003 | GST statutory claims gated (REL-STAT-01) | REL-STAT-01 | INT-P15-ATC-014,SEC-P16A-ATC-060 |

## Preserved rules

- Balanced journals; monetary precision; currency identity; FX/tax snapshots  
- Deterministic largest-remainder allocation; explicit cost weights  
- Unknown-cost acknowledgement; no fabricated zero cost; no unsupported profit  
- Cross-currency settlement restrictions; no artificial transfer revenue  
- No consignment financial settlement in V1; GST claims gated by REL-STAT-01  

Registry: `invariant-registry.json`.
