# P1.6 AI Security Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Rules

- AI receives **authorized snapshots only** — never raw unauthorized rows.
- Narrative cannot invent metrics or amounts.
- Uploads treated as untrusted input (**THR-INJECT-01**).
- AI unavailability falls back to deterministic widgets/metrics.

## Insight permissions

| insightId | requiredPermissionIds |
|---|---|
| AI-PERF-EXPLAIN | PERM-AI-INSIGHT,PERM-ANALYTICS-READ,PERM-MOMENT-READ |
| AI-TARGET-EXPLAIN | PERM-AI-INSIGHT,PERM-ANALYTICS-READ,PERM-MOMENT-READ |
| AI-ATTN-SUMMARY | PERM-AI-INSIGHT,PERM-ANALYTICS-READ,PERM-MOMENT-READ |
| AI-STORY | PERM-AI-INSIGHT,PERM-ANALYTICS-READ,PERM-MOMENT-READ |
| AI-CAMP-EXPLAIN | PERM-AI-INSIGHT,PERM-ANALYTICS-READ,PERM-MOMENT-READ |
