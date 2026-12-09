# P1.7 Implementation Dependency Graph

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Graph

Acyclic: **True**  
Cycles: **[]**  
Edges: **17**

| From | To | Type |
|---|---|---|
| WP-P2-FOUNDATION | WP-P3-FINANCE | depends_on |
| WP-P2-FOUNDATION | WP-P4-INVENTORY | depends_on |
| WP-P3-FINANCE | WP-P4-INVENTORY | depends_on |
| WP-P3-FINANCE | WP-P5-TRADING | depends_on |
| WP-P4-INVENTORY | WP-P5-TRADING | depends_on |
| WP-P3-FINANCE | WP-P6-RETAIL | depends_on |
| WP-P4-INVENTORY | WP-P6-RETAIL | depends_on |
| WP-P3-FINANCE | WP-P7-MFG | depends_on |
| WP-P4-INVENTORY | WP-P7-MFG | depends_on |
| WP-P3-FINANCE | WP-P8-CAMPAIGN | depends_on |
| WP-P5-TRADING | WP-P9-INTEL | depends_on |
| WP-P6-RETAIL | WP-P9-INTEL | depends_on |
| WP-P7-MFG | WP-P9-INTEL | depends_on |
| WP-P8-CAMPAIGN | WP-P9-INTEL | depends_on |
| WP-P9-INTEL | WP-P10-AI | depends_on |
| WP-P10-AI | WP-P11-RELEASE | depends_on |
| WP-P2-FOUNDATION | WP-P11-RELEASE | depends_on |

Security, audit, and required transactional outbox behavior ship with owning capabilities (P2 foundation), not deferred to P11.
