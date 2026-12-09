# P1.7A Open Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

| ID | Recommendation | Blocks freeze | Blocks impl | Blocks prod |
|---|---|---|---|---|
| DEC-P17A-OFFLINE-AUTHZ-TTL | Present product choice; default fail-closed reauth | True | False | True |
| DEC-P17A-EG-NOTIFY-GATING | Document tradeoff; do not invent approval | True | True | True |
| ENG-P17A-LOCAL-STORAGE-TECH | Engineering spike during P2 — not product approval | False | True | False |
