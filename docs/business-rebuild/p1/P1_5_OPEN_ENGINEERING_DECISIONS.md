# P1.5 Open Engineering Decisions

**P1.5A update:** six dispositions locked (P1.5A authorization (2026-12-09)). Historical IDs preserved; interim policies superseded.

### ENG-P14-01 — Allocation residual rounding
- **Status:** APPROVED_ACTIVE
- **Classification:** ENGINEERING
- **Question:** Last-line vs largest-remainder for ENG-P13-02 residual pennies?
- **Options:** A: Last eligible line (superseded interim); B: Largest-remainder (APPROVED)
- **Approved disposition / recommendation:** Deterministic largest-remainder in minor currency units with stable line-id tie-break; reverse persisted amounts via negation.
- **Superseded interim:** Interim last-line residual allocation (ENG-P14-01 option A pre-P1.5A)
- **Product approval required:** False

### ENG-P14-02 — UNKNOWN_COST release UX
- **Status:** APPROVED_ACTIVE
- **Classification:** ENGINEERING_UX
- **Question:** Hard acknowledge vs warning-only on UNKNOWN_COST release?
- **Options:** A: Warning-only (superseded interim); B: Explicit acknowledge (APPROVED)
- **Approved disposition / recommendation:** Explicit UNKNOWN_COST acknowledgement on eligible command families; subject to posting integrity (COGS/profit remain suppressed).
- **Superseded interim:** Interim warning-only UNKNOWN_COST release (ENG-P14-02 option A pre-P1.5A)
- **Product approval required:** False

### REL-STAT-01 — India GST statutory release gate
- **Status:** POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN
- **Classification:** STATUTORY_RELEASE_GATE
- **Question:** Statutory reviewer checklist before production GST claims?
- **Options:** Keep operational snapshots only until review (APPROVED)
- **Approved disposition / recommendation:** Retain GST statutory release gate; operational snapshots only until signed checklist.
- **Product approval required:** False

### ENG-P14-03 — OpenAPI merge strategy
- **Status:** APPROVED — IMPLEMENTATION PENDING
- **Classification:** ENGINEERING
- **Question:** Merge /v1/biz into momentra-v1.yaml at implementation?
- **Options:** A: Merge with biz tags (APPROVED at impl); B: Sidecar indefinitely
- **Approved disposition / recommendation:** Merge /v1/biz into backend/typescript/openapi/momentra-v1.yaml at implementation; draft remains docs/business-rebuild/p1/registries/p14/openapi.biz.v1.draft.json until then.
- **Product approval required:** False

### ENG-P14-04 — Shared momentra-outbox initially
- **Status:** APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED
- **Classification:** ENGINEERING
- **Question:** Shared momentra-outbox first vs provision optional queues day one?
- **Options:** A: Shared first (APPROVED); B: Provision optional queues immediately
- **Approved disposition / recommendation:** Use shared momentra-outbox (backend/typescript/src/platform/queue/outbox-queue.ts, platform/events/outbox.ts, backend/workers/outbox-dispatcher); optional biz-* queues remain unprovisioned.
- **Product approval required:** False

### ENG-P15-01 — Allocation residual rounding refinement
- **Status:** CONSOLIDATED_ALIAS — LOCKED
- **Classification:** ENGINEERING_ALIAS
- **Question:** Prefer deterministic largest-remainder vs ENG-P14-01 last-line?
- **Options:** Consolidated into ENG-P14-01
- **Approved disposition / recommendation:** Consolidated into ENG-P14-01 largest-remainder policy.
- **Superseded interim:** Proposed largest-remainder refinement standing alone; now consolidated
- **Product approval required:** False

### ENG-P15-02 — UNKNOWN_COST acknowledgement refinement
- **Status:** CONSOLIDATED_ALIAS — LOCKED
- **Classification:** ENGINEERING_ALIAS
- **Question:** Explicit acknowledge flag for eligible unknown-cost physical ops?
- **Options:** Consolidated into ENG-P14-02
- **Approved disposition / recommendation:** Consolidated into ENG-P14-02 explicit acknowledgement policy.
- **Superseded interim:** Proposed explicit-ack refinement standing alone; now consolidated
- **Product approval required:** False

### ENG-P15-03 — Incomplete costing invariant
- **Status:** EXISTING_INVARIANT_REAFFIRMED — LOCKED
- **Classification:** ENGINEERING_INVARIANT
- **Question:** Block fabricated profit / unbalanced journal when costing incomplete?
- **Options:** A: Suppress profit metrics (REAFFIRMED); B: Estimate with disclosure (rejected)
- **Approved disposition / recommendation:** Reaffirm existing completeness invariant: missing ≠ zero; incomplete COGS ≠ complete profit; no unbalanced journal from fabricated cost.
- **Product approval required:** False

