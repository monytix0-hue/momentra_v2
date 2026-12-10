# D-12 Amendment Impact Matrix

**Status: PROPOSED — NOT APPROVED.**

| Area | Impact if amendment approved |
|---|---|
| Requirements | Closes representation gap for REQ-P11A-D-12 / REQ-P11A-D12-THRESH |
| DB tables/columns | Additive columns on `biz.approval_threshold_rule` |
| Constraints/indexes | Tenant FKs for location/UOM; CHECKs for risk/qty sign; action indexes |
| Command schemas | ConfigureApprovalPolicy + submit matching fields |
| Validation rules | Qty precision, UOM compatibility, role template, location scope, risk enum |
| Authorization policies | Evaluation inputs expand; permission set unchanged |
| Approval states/transitions | None |
| API / OpenAPI | Document new optional fields; do not advertise unapproved dims as live until migrated |
| Audit events | Configure/submit payloads include dims |
| Domain events | PolicyUpdated / request events schema v bump if needed |
| Acceptance tests | New dimension ATC + negatives; do not mark PASS until executed |
| Migration stages | New additive V### after approval; V111 untouched |
| Work packages | New amendment WP before gated posting; WP-P3.1 scaffolding still eligible |
| Release gates | No automatic gate closure |

## Versioned supplement

If approved, record a supplement referencing freeze SHA `c85b4cda…` / tag `business-v1-architecture-freeze`. **Do not move or rewrite the freeze tag.**
