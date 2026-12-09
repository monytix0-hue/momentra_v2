# P1.8 Canonical Registry Index

**Architecture version:** `momentra-business-v1-architecture`  
**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.8 design-only architecture freeze — `runtimeTestsExecuted=0`.  
**Design snapshot:** uncommitted working tree on branch `business-v4-clean`.  
**Exit posture:** PASS — ARCHITECTURE FROZEN — P2 IMPLEMENTATION READY

> Canonical machine-readable contracts: `registries/p18-freeze/`. Historical phase registries preserved under `registries/p17*`, `p16a`, `p15a`, etc.

## Authoritative families

| Family | Layer | Path |
|---|---|---|
| requirements | product | registries/requirement-registry.json |
| capabilities | product | registries/capabilities.json |
| surfaces | product | registries/surface-registry.json |
| commands | command | registries/command-registry.json |
| offline_eligibility | offline | registries/p17a-closure/offline-command-eligibility.json |
| offline_authz | offline | registries/p17af/command-authorization-class-map.json |
| api_routes | api | registries/p14/api-route-registry.json |
| events | events | registries/p14/event-registry.json |
| jobs | events | registries/p14/job-schemas.json |
| invariants | verification | registries/p17af/invariant-reconciliation.json |
| acceptance | verification | registries/p17af/unified-acceptance-inventory.json |
| work_packages | implementation | registries/p17af/work-package-reconciliation.json |
| release_gates | release | registries/p17af/release-gate-reconciliation.json |
| approved_decisions_closure | governance | registries/p17af/approved-final-decisions.json |
| traceability | traceability | registries/p17/traceability-node-registry.json |
| sources | product | registries/p17/source-registry.json |

Checksum rules: UTF-8 JSON, sorted keys, indent 2, trailing newline — `registries/p18-freeze/architecture-manifest.json` lists SHA-256 for indexed registries.
