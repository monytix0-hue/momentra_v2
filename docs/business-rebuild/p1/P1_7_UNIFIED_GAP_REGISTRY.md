# P1.7 Unified Gap Registry

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Gaps (15)

| Gap ID | Classification | Severity | Summary |
|---|---|---|---|
| GAP-SRC-ARCH-DIAGRAMS | SOURCE_GAP | non_blocking | Architecture diagrams NOT_SUPPLIED in baseline import |
| GAP-SRC-EMPTY-STATES | SOURCE_GAP | non_blocking | Shared empty-states HTML NOT_SUPPLIED |
| GAP-SEC-P16A-EG-CONSENT | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-CONSENT requires product app |
| GAP-SEC-P16A-EG-DURATION | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-DURATION requires product ap |
| GAP-SEC-P16A-EG-FINCLASS | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-FINCLASS requires product ap |
| GAP-SEC-P16A-EG-WRITE | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-WRITE requires product appro |
| GAP-SEC-P16A-EG-EXPORT | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-EXPORT requires product appr |
| GAP-SEC-P16A-EG-NOTIFY | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-NOTIFY requires product appr |
| GAP-SEC-P16A-EG-REVIEW | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-REVIEW requires product appr |
| GAP-SEC-P16A-EG-RETENTION | PRODUCT_DECISION_REQUIRED | fail_closed | Emergency governance decision SEC-P16A-EG-RETENTION requires product a |
| GAP-REL-GST-STATUTORY | RELEASE_GATE | production | REL-STAT-01 GST statutory checklist unsigned — blocks production tax c |
| GAP-ENG-OUTBOX-HOLD | RELEASE_GATE | production | ENG-P14-04 shared outbox production activation HOLD retained |
| GAP-ENG-OPENAPI-MERGE | IMPLEMENTATION_PENDING | engineering | ENG-P14-03 OpenAPI merge into canonical momentra-v1.yaml not executed  |
| GAP-SEC-RLS | IMPLEMENTATION_PENDING | engineering | SEC-P16-03 PostgreSQL RLS evaluation deferred — app-layer authz canoni |
| GAP-SEC-EMERGENCY-RUNTIME | IMPLEMENTATION_PENDING | engineering | Emergency access runtime routes and break-glass middleware not registe |

EG decisions fail closed for emergency runtime; they do **not** block backend architecture verification. Ordinary implementation work is not reclassified as product decisions.
