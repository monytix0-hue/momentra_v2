# D-12 Approval Schema Alternatives

**Status: PROPOSED — NOT APPROVED. Design review only — do not implement.**

## Alternative A — Explicit typed policy columns

Add nullable typed columns on `biz.approval_threshold_rule`:

- `threshold_quantity NUMERIC`
- `quantity_uom_id UUID` (FK to company UOM master; required when quantity set)
- `role_template_id TEXT` (canonical ROLE-TPL-* or null = any)
- `location_id UUID` (FK to company location; null = any)
- `risk_class TEXT` (closed enum; null = any)

| Criterion | Assessment |
|---|---|
| Database integrity | Strong — CHECK/FK enforceable |
| Tenant-aware FKs | Required for location/UOM |
| Query performance | Good — indexes on (company, action, currency, …) |
| Validation | Straightforward in ConfigureApprovalPolicy |
| Migration complexity | Low — additive nullable columns |
| Extensibility | Weak for future predicates |

## Alternative B — Versioned structured conditions

Store `conditions_json JSONB` + `conditions_schema_version` with a strict allowlist of operators/fields.

| Criterion | Assessment |
|---|---|
| Schema validation | Must be fail-closed allowlist (no arbitrary scripting) |
| Operators | Only approved comparators (=, >=, IN, …) |
| Referential integrity | Weaker unless app-validated FKs |
| Query performance | Weaker without expression indexes |
| Auditability | Requires canonical serialization |
| Security | Higher risk if validation loosens |
| Migration | Single JSONB column; still needs version governance |

## Alternative C — Hybrid typed policy representation (recommended)

Typed columns for **stable identity/scope** dimensions (role, location, Moment already present, risk_class) + typed quantity+UOM columns; reserve a **strictly validated** `conditions_json` only if future predicates are approved later (empty/disabled at amendment v1).

| Criterion | Assessment |
|---|---|
| Integrity | Strong for D-12 required dims |
| Performance | Indexable typed predicates |
| Security | No open scripting surface at v1 |
| Migration | Additive; matches existing table style |
| Extensibility | Controlled — new dims still need amendment |

## Recommendation

**Alternative C (hybrid), implemented as Alternative A columns first** — smallest safe change that satisfies approved D-12 dimensions without inventing a policy DSL. Do not enable JSON condition evaluation until a separate approved contract exists.
