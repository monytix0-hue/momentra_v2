# P1.5A Decision Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

## Lineage

| ID | Alias of | Source | Status |
|---|---|---|---|
| ENG-P14-01 | — | P1.3A | APPROVED_ACTIVE |
| ENG-P14-02 | — | P1.3A | APPROVED_ACTIVE |
| REL-STAT-01 | — | ENG-P13-04 | POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN |
| ENG-P14-03 | — | P1.5A | APPROVED — IMPLEMENTATION PENDING |
| ENG-P14-04 | — | P1.5A | APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED |
| ENG-P15-01 | ENG-P14-01 | P1.5A | CONSOLIDATED_ALIAS — LOCKED |
| ENG-P15-02 | ENG-P14-02 | P1.5A | CONSOLIDATED_ALIAS — LOCKED |
| ENG-P15-03 | — | P1.5A | EXISTING_INVARIANT_REAFFIRMED — LOCKED |

## Alias map

| Alias | Canonical | Relationship |
|---|---|---|
| ENG-P15-01 | ENG-P14-01 | consolidates |
| ENG-P15-02 | ENG-P14-02 | consolidates |
| ENG-P15-03 | ENG-P15-03 | reaffirm_invariant |
