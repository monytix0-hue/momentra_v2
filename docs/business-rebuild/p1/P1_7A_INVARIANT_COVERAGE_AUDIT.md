# P1.7A Invariant Coverage Audit

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Are the six P1.7 invariants complete?

**No.** Classification: `HIGH_LEVEL_FAMILIES_NOT_COMPLETE_REGISTRY`.

P1.7 `invariant-registry.json` holds **6** high-level families. Additional invariants live in P1.5A financial-completeness (4), P1.3 posting/transaction contracts, P1.1A/P1.6A decisions, and security policies.

## Checklist

| Invariant | Canonical refs | P1.7 six coverage |
|---|---|---|
| Company tenant isolation | SEC-P16-03 / tenant-isolation-policy | PARTIALLY_IN_P17_INVARIANT_REGISTRY |
| Restricted Moment access | SEC-P16-01 | COVERED_OUTSIDE_P17_SIX |
| Owner/Admin bypass audit | RestrictedMomentOwnerAdminBypass audit event + SEC-P16A-ATC | COVERED_OUTSIDE_P17_SIX |
| Finance redaction | SEC-P16-02 / finance-visibility-policy | COVERED_OUTSIDE_P17_SIX |
| Independent approval | INV-SEC-001 / SEC-P16-05 | COVERED |
| Emergency-access restrictions | SEC-P16-04 + EG-* fail-closed | COVERED_FAIL_CLOSED |
| Financial journal balance | INV-FIN-001 | COVERED |
| Transaction atomicity | P1.3 transaction boundaries 130 | COVERED_OUTSIDE_P17_SIX |
| Idempotency | command contracts / P1.4 | COVERED_OUTSIDE_P17_SIX |
| Negative-stock prevention | INV-INV-001 | COVERED |
| Inventory conservation | inventory movement types + journeys | COVERED_OUTSIDE_P17_SIX |
| FIFO lineage | ENG-P13-01 / JT_COGS_FIFO | COVERED_OUTSIDE_P17_SIX |
| Explicit ownership | D-02 / INV_OWNERSHIP_TAGS | COVERED_OUTSIDE_P17_SIX |
| Custody separation | MFG_JOB_CUSTODY / D-02 | COVERED_OUTSIDE_P17_SIX |
| Unknown-cost acknowledgement | INV-INV-002 / ENG-P14-02 | COVERED |
| Incomplete profit suppression | INV-INCOMPLETE-COGS-NO-PROFIT (p15a) | COVERED_OUTSIDE_P17_SIX |
| Largest-remainder allocation | INV-FIN-002 | COVERED |
| Multi-output cost allocation | ENG-P13-02 tables + INV-FIN-002 | COVERED_OUTSIDE_P17_SIX |
| Tax snapshot immutability | D-01 / D-25 / ENG tax | COVERED_OUTSIDE_P17_SIX |
| FX snapshot immutability | D-10 / FX_MANUAL_SNAPSHOT | COVERED_OUTSIDE_P17_SIX |
| Unsupported settlement rejection | JT_FX_DIFFERENCE_BLOCKED | COVERED_OUTSIDE_P17_SIX |
| No artificial transfer revenue | D-08 / D-09 | COVERED_OUTSIDE_P17_SIX |
| Independent order and fulfilment progress | D-15 / METRICS_INDEPENDENT_FULFIL | COVERED_OUTSIDE_P17_SIX |
| Retail order prohibition | D-03 / REQ-SRC-RTL-NOORD | COVERED_OUTSIDE_P17_SIX |
| Own Campaign client billing prohibition | D-06 | COVERED_OUTSIDE_P17_SIX |
| Campaign attribution separation | D-15 marketing metrics rules | COVERED_OUTSIDE_P17_SIX |
| Legacy schema preservation | P0 / migration QA / no V103 | COVERED_OUTSIDE_P17_SIX |
| Transactional outbox integrity | ENG-P14-04 HOLD + outbox design | COVERED_OUTSIDE_P17_SIX |
| Projection deduplication | P1.4/P1.5 projection contracts | COVERED_OUTSIDE_P17_SIX |
| Source-level financial visibility | drilldown-permission-map + SEC-P16-02 | COVERED_OUTSIDE_P17_SIX |

The six P1.7 invariants are exemplar families for finance/inventory/security, not the complete invariant set. Broader invariants exist across decisions, p13/p15a/p16 registries. Expand invariant-registry before P1.8 freeze if freeze requires invariant-complete claim.

Machine-readable: `registries/p17a/invariant-coverage-audit.json`.
