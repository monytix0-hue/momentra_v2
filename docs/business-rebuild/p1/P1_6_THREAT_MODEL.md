# P1.6 Threat Model

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Controls

| controlId | area | mitigation |
|---|---|---|
| THR-INJECT-01 | ai_upload | Sanitize + schema-bound prompts; no tool execution from uploads |
| THR-AGG-01 | analytics | Filter authorized rows before aggregation |
| THR-XCOMP-01 | multi_tenant | Deny cross-company IDs even when user belongs to both |

Architecture diagrams: **NOT_SUPPLIED**.
