# P1.7 Concurrency and Failure Injection Plan

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Required scenarios (design)

- Duplicate command / idempotency key with changed payload  
- Concurrent stock consumption and reservations  
- Concurrent obligation allocation and approval races  
- Approval then source change or permission revocation  
- Rollback of journal / inventory / outbox partial failures  
- Event duplicate delivery, retry, projection failure, worker restart  
- Emergency grant expiration mid-access  

**Forbidden:** reporting success when required atomic persistence fails.
