# P1.7 Test Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Layers

| Level | Scope | Executed |
|---|---|---|
| static_architecture | registry integrity, OpenAPI draft, generators | static_only |
| unit | validation, monetary, FIFO, ownership, authz evaluation | 0 |
| database_integration | constraints, tenant, journal, stock, idempotency | 0 |
| api_integration | /v1/biz request/response/authz/idempotency | 0 |
| worker_integration | outbox, routing, dedupe, quarantine | 0 |
| e2e | industry journeys + company switching | 0 |
| client_contract | Android/iOS/Web parity | 0 |
| security | cross-company, escalation, EG, finance redaction | 0 |
| regression | Personal/Group/shared auth/outbox/legacy 501 | 0 |

Static architecture validation is the only executed class in P1.7. Unit/DB/API/worker/E2E/client/security/regression remain designed, not run.
