# P1.5A Acceptance Contract Updates

All runtime contracts remain **PROPOSED** / **NOT_EXECUTED**. Static registry checks may be reported separately.

## Mandatory scenarios (50)

| ID | Title | Decisions | Status |
|---|---|---|---|
| ENG-P15A-ATC-001 | Exact conservation of allocated minor units | ENG-P14-01, ENG-P15-01 | PROPOSED |
| ENG-P15A-ATC-002 | Equal-remainder deterministic tie-breaking | ENG-P14-01, ENG-P15-01 | PROPOSED |
| ENG-P15A-ATC-003 | Input-order independence for allocation | ENG-P14-01, ENG-P15-01 | PROPOSED |
| ENG-P15A-ATC-004 | Zero-weight line behavior | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-005 | Invalid allocation weights rejected | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-006 | Single-output allocation | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-007 | Currency with zero decimal places | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-008 | Currency with three decimal places | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-009 | Allocation smaller than number of eligible outputs | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-010 | Exact reversal of persisted allocations | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-011 | Reusable versioned allocation template | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-012 | Idempotent allocation retry | ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-013 | Eligible operation without acknowledgement rejected | ENG-P14-02, ENG-P15-02 | PROPOSED |
| ENG-P15A-ATC-014 | Eligible operation with valid acknowledgement | ENG-P14-02, ENG-P15-02 | PROPOSED |
| ENG-P15A-ATC-015 | Invalid acknowledgement rejected | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-016 | Stale acknowledgement rejected or reevaluated | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-017 | Changed source version triggers reevaluation | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-018 | Negative-stock prevention cannot be bypassed | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-019 | Ownership validation cannot be bypassed | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-020 | Approval requirements cannot be bypassed | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-021 | Unbalanced posting cannot be authorized | ENG-P14-02, ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-022 | Unknown cost is not converted to zero | ENG-P14-02, ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-023 | Idempotent committed retry does not duplicate acknowledgement or posting | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-024 | Acknowledgement audit evidence is complete | ENG-P14-02 | PROPOSED |
| ENG-P15A-ATC-025 | Authorized cost completion invalidates affected projections | ENG-P14-02, ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-026 | Incomplete COGS suppresses complete gross profit | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-027 | Incomplete COGS suppresses complete gross margin | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-028 | Unknown inventory cost suppresses unsupported complete valuation | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-029 | Incomplete production allocation suppresses unsupported unit cost | ENG-P15-03, ENG-P14-01 | PROPOSED |
| ENG-P15A-ATC-030 | Missing FX suppresses unsupported base-currency metrics | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-031 | Widget and drilldown completeness agree | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-032 | Memory preserves historical completeness evidence | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-033 | Moment Story cannot invent missing profit | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-034 | AI insight cannot invent missing costs | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-035 | Company aggregation preserves completeness restrictions | ENG-P15-03 | PROPOSED |
| ENG-P15A-ATC-036 | Operational GST recording remains supported | REL-STAT-01 | PROPOSED |
| ENG-P15A-ATC-037 | Recorded input tax is not represented as verified ITC | REL-STAT-01 | PROPOSED |
| ENG-P15A-ATC-038 | Operational tax summaries do not claim statutory filing readiness | REL-STAT-01 | PROPOSED |
| ENG-P15A-ATC-039 | Unsupported registration mismatch is blocked | REL-STAT-01 | PROPOSED |
| ENG-P15A-ATC-040 | Statutory release gate remains open | REL-STAT-01 | PROPOSED |
| ENG-P15A-ATC-041 | Business OpenAPI draft remains valid | ENG-P14-03 | PROPOSED |
| ENG-P15A-ATC-042 | Active OpenAPI remains unchanged during P1.5A | ENG-P14-03 | PROPOSED |
| ENG-P15A-ATC-043 | Canonical merge is documented as implementation pending | ENG-P14-03 | PROPOSED |
| ENG-P15A-ATC-044 | Business events use biz.v1.* | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-045 | Shared dispatcher design preserves namespace routing | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-046 | Duplicate event processing remains idempotent | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-047 | Legacy Business events remain quarantined | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-048 | Personal and Group workload compatibility preserved by contract | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-049 | No dedicated Business queue is provisioned | ENG-P14-04 | PROPOSED |
| ENG-P15A-ATC-050 | Production backlog HOLD remains active | ENG-P14-04, REL-STAT-01 | PROPOSED |

Registry: `registries/p15a/decision-acceptance-map.json`
