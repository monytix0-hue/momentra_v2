# P1.6 Open Security Decisions

**P1.6A update:** SEC-P16-01..05 locked (Product owner explicitly approved P1.6A authorization (2026-12-09)). Emergency EG-* remain NEW_DECISION_REQUIRED fail-closed.

See `P1_6A_APPROVED_SECURITY_DECISIONS.md` and `registries/p16a/`.

### ENG-P14-01 — Allocation residual rounding
- **Status:** APPROVED_ACTIVE
- **Recommendation / disposition:** None
- **Superseded interim:** A — last eligible line (P1.4 interim)
- **Product approval required:** False

### ENG-P14-02 — UNKNOWN_COST release UX
- **Status:** APPROVED_ACTIVE
- **Recommendation / disposition:** None
- **Superseded interim:** A — warning-only release allowed (P1.4 interim)
- **Product approval required:** False

### REL-STAT-01 — India GST statutory release gate
- **Status:** POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN
- **Recommendation / disposition:** None
- **Product approval required:** False

### ENG-P14-03 — OpenAPI merge strategy
- **Status:** APPROVED — IMPLEMENTATION PENDING
- **Recommendation / disposition:** None
- **Product approval required:** False

### ENG-P14-04 — Shared momentra-outbox initially
- **Status:** APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED
- **Recommendation / disposition:** None
- **Product approval required:** False

### ENG-P15-01 — Allocation residual rounding refinement
- **Status:** CONSOLIDATED_ALIAS — LOCKED
- **Recommendation / disposition:** None
- **Superseded interim:** Standalone refinement proposal (P1.5)
- **Product approval required:** False

### ENG-P15-02 — UNKNOWN_COST acknowledgement refinement
- **Status:** CONSOLIDATED_ALIAS — LOCKED
- **Recommendation / disposition:** None
- **Superseded interim:** Standalone refinement proposal (P1.5)
- **Product approval required:** False

### ENG-P15-03 — Incomplete costing invariant
- **Status:** EXISTING_INVARIANT_REAFFIRMED — LOCKED
- **Recommendation / disposition:** None
- **Superseded interim:** PROPOSED_NOT_APPROVED framing (P1.5)
- **Product approval required:** False

### SEC-P16-01 — Owner/Admin restricted Moment bypass
- **Status:** APPROVED_ACTIVE
- **Recommendation / disposition:** B — Owner/Admin same-company restricted-Moment access-gate bypass with audit (narrow; locked P1.6A)
- **Superseded interim:** A — Deny unless granted (P1.6 draft interim)
- **Product approval required:** False

### SEC-P16-02 — Finance role company-wide profit visibility
- **Status:** APPROVED_ACTIVE
- **Recommendation / disposition:** A — Finance OPERATIONAL; scoped AR/AP + posting; no PERM-FIN-PROFIT-READ by default (locked P1.6A)
- **Product approval required:** False

### SEC-P16-03 — Postgres RLS for biz schema
- **Status:** APPROVED_IMPLEMENTATION_PENDING
- **Recommendation / disposition:** Application-layer authz first + DB tenant integrity; PostgreSQL RLS deferred (locked P1.6A)
- **Product approval required:** False

### SEC-P16-04 — Break-glass / impersonation
- **Status:** APPROVED_IMPLEMENTATION_PENDING
- **Recommendation / disposition:** B — Time-boxed audited break-glass; platform admin ≠ company financial; EG sub-scopes fail-closed (locked P1.6A)
- **Superseded interim:** A — Forbidden (P1.6 draft interim)
- **Product approval required:** False

### SEC-P16-05 — Self-approval defaults
- **Status:** APPROVED_ACTIVE
- **Recommendation / disposition:** Mandatory independent approval for all approval-required ops; no Owner/Admin/single-owner/break-glass self-approval (locked P1.6A)
- **Superseded interim:** A — Configurable single-owner exception (P1.6 draft interim)
- **Product approval required:** False

