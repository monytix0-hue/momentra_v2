# P1.7 Implementation Work Packages

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Packages (design-only — do not implement)

| ID | Phase | Title | Depends on |
|---|---|---|---|
| WP-P2-FOUNDATION | P2 | Business foundation, company governance, security and shared command infrastructure |  |
| WP-P3-FINANCE | P3 | Shared finance, obligations, taxation, FX and financial corrections | WP-P2-FOUNDATION |
| WP-P4-INVENTORY | P4 | Shared inventory, FIFO, reservations, orders, fulfilment and transfers | WP-P2-FOUNDATION,WP-P3-FINANCE |
| WP-P5-TRADING | P5 | Trading and Distribution industry pack | WP-P3-FINANCE,WP-P4-INVENTORY |
| WP-P6-RETAIL | P6 | Retail Store industry pack (no new Retail order creation) | WP-P3-FINANCE,WP-P4-INVENTORY |
| WP-P7-MFG | P7 | Manufacturing and MTO/job-work industry pack | WP-P3-FINANCE,WP-P4-INVENTORY |
| WP-P8-CAMPAIGN | P8 | Marketing and Campaigns (Client + Own Business) | WP-P3-FINANCE |
| WP-P9-INTEL | P9 | Analytics, widgets, projections and Memory | WP-P5-TRADING,WP-P6-RETAIL,WP-P7-MFG,WP-P8-CAMPAIGN |
| WP-P10-AI | P10 | AI, Stories, attention and notifications | WP-P9-INTEL |
| WP-P11-RELEASE | P11 | Cross-platform integration, verification and release readiness | WP-P10-AI,WP-P2-FOUNDATION |

Note: Security/audit/outbox ship with owning capabilities, not deferred to P11
