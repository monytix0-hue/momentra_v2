# P1.4 Open Engineering Decisions

### ENG-P14-01 — Allocation residual rounding
- Classification: ENGINEERING
- Question: Last-line vs largest-remainder for ENG-P13-02 residual pennies?
- Options: A: Last eligible line (recommended) || B: Largest-remainder
- Recommendation: A — lock in implementation tests
- Product approval required: False

### ENG-P14-02 — UNKNOWN_COST release UX
- Classification: ENGINEERING_UX
- Question: Hard acknowledge vs warning-only on UNKNOWN_COST release?
- Options: A: Warning in response; release allowed (recommended) || B: Explicit acknowledge flag
- Recommendation: A — COGS/profit suppressed
- Product approval required: False

### REL-STAT-01 — India GST statutory release gate
- Classification: STATUTORY_RELEASE_GATE
- Question: Statutory reviewer checklist before production GST claims?
- Options: Keep operational snapshots only until review
- Recommendation: Block production tax claims until signed checklist
- Product approval required: False

### ENG-P14-03 — OpenAPI merge strategy
- Classification: ENGINEERING
- Question: Merge /v1/biz into momentra-v1.yaml at implementation?
- Options: A: Merge with biz tags (recommended at impl) || B: Sidecar indefinitely
- Recommendation: A at implementation; P1.4 draft stays outside runtime
- Product approval required: False

### ENG-P14-04 — Optional biz-* queues
- Classification: ENGINEERING
- Question: Shared momentra-outbox first vs provision optional queues day one?
- Options: A: Shared first (recommended) || B: Provision optional queues immediately
- Recommendation: A
- Product approval required: False

Approval-required count: **0**.
