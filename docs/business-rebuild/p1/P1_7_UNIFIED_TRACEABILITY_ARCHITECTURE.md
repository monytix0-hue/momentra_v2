# P1.7 Unified Traceability Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Graph scale

| Metric | Count |
|---|---:|
| Nodes | 1064 |
| Edges | 1098 |

## Edge types (observed)

| Edge type | Count |
|---|---|
| exposes_command | 17 |
| requires_capability | 199 |
| writes_table | 882 |

## Typed relationships (contract)

requirement → capability → surface → command/query → validation/state/table/journal/inventory/event → projection → metric/widget → permission/audit/acceptance/work-package.

Canonical IDs are reused from prior phase registries; P1.7 does not invent duplicate contract IDs.

Registries: `traceability-node-registry.json`, `traceability-edge-registry.json`.
