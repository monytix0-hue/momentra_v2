# P1.5A Approved Engineering Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

## Verdict

`PASS — ENGINEERING DECISIONS LOCKED — READY FOR P1.6`

Product owner approval recorded in **P1.5A authorization (2026-04-09 session)**. All eight original IDs preserved; interim P1.4/P1.5 recommendations superseded where noted.

## Decision register

| ID | Topic | Status | Superseded interim |
|---|---|---|---|
| ENG-P14-01 | Allocation residual rounding | APPROVED_ACTIVE | A — last eligible line (P1.4 interim) |
| ENG-P14-02 | UNKNOWN_COST release UX | APPROVED_ACTIVE | A — warning-only release allowed (P1.4 i |
| REL-STAT-01 | India GST statutory release gate | POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN | — |
| ENG-P14-03 | OpenAPI merge strategy | APPROVED — IMPLEMENTATION PENDING | — |
| ENG-P14-04 | Shared momentra-outbox initially | APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED | — |
| ENG-P15-01 | Allocation residual rounding refinement | CONSOLIDATED_ALIAS — LOCKED | Standalone refinement proposal (P1.5) |
| ENG-P15-02 | UNKNOWN_COST acknowledgement refinement | CONSOLIDATED_ALIAS — LOCKED | Standalone refinement proposal (P1.5) |
| ENG-P15-03 | Incomplete costing invariant | EXISTING_INVARIANT_REAFFIRMED — LOCKED | PROPOSED_NOT_APPROVED framing (P1.5) |

## Disposition summary

| ID | Approved disposition |
|---|---|
| ENG-P14-01 | Deterministic **largest-remainder** (consolidates ENG-P15-01) |
| ENG-P14-02 | **Explicit UNKNOWN_COST acknowledgement** on eligible commands (consolidates ENG-P15-02) |
| ENG-P15-03 | **Reaffirmed** financial completeness invariant (missing ≠ zero) |
| REL-STAT-01 | **GST statutory release gate retained** |
| ENG-P14-03 | Merge OpenAPI **at implementation** — draft only until then |
| ENG-P14-04 | **Shared momentra-outbox** first — production hold retained |

Registry: `registries/p15a/approved-engineering-decisions.json`.
