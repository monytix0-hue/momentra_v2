# AMD-D12-001 — Approved Decisions (12/12)

**Status:** PRODUCT_OWNER_APPROVED / ENGINEERING_APPROVED  
**Authority date:** 2026-03-10 (session authorization)  
**Anchors:** freeze `c85b4cda…` · P2 `8ed19887…` / `business-v1-p2-10-complete` · proposals `6132d616…`

| ID | Title | Notes |
|---|---|---|
| PD-D12-01 | UOM required as quantity qualifier | Not an independent dimension |
| PD-D12-02 | LOW / MEDIUM / HIGH / CRITICAL, server-derived | No client downgrade; no AI scoring |
| PD-D12-03 | Canonical ROLE-TPL-* only | Never trust client role |
| PD-D12-04 | NULL policy dimension = unconstrained | Not auto-approve |
| PD-D12-05 | Quantity threshold `>=` only | No bands in v1 |
| PD-D12-06 | Any matching approval requirement wins | Permissive cannot suppress mandatory |
| PD-D12-07 | Exact currency; no automatic FX | Confirms prior D-12 |
| PD-D12-08 | Preserve invalidation and revalidation | Extend to new dims |
| PD-D12-09 | Independent approval; no exceptions | SEC-P16-05 absolute |
| PD-D12-10 | Command-specific activation gates | |
| ED-D12-01 | Alternative C via typed A columns | `conditions_json` disabled |
| P3.1-PARALLEL | Conditional parallel journal scaffolding | Fail-closed posting |

These twelve decisions **supersede** conflicting proposal recommendations (notably prior “most-specific wins” wording).
