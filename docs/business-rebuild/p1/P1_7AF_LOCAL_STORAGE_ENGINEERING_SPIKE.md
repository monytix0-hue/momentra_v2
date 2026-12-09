# P1.7A-F Local Storage Engineering Spike

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

## ENG-P17A-LOCAL-STORAGE-TECH

Status: **APPROVED_DEFERRED_ENGINEERING_SPIKE**. `blocksOfflinePersistenceImpl=True`; `blocksArchitectureFreeze=False`.

### Candidates (not selected)

- **android:** Room, existing client persistence if present
- **ios:** SQLite, GRDB, SwiftData, existing client persistence if present
- **web:** IndexedDB, Dexie, existing client persistence if present

### Acceptance criteria

- Document existing durable persistence on Android, iOS, and Web clients
- Compare Room/SQLite/GRDB/SwiftData/IndexedDB candidates against current code
- Produce encryption-at-rest gap analysis without selecting a library
- Define migration risk for queue schema versioning per platform
- Confirm spike gates WP-OFF-02 and WP-OFF-03 only
- Confirm P2 foundation packages have zero dependency on storage library choice
- Deliver recommendation options without product owner approval of a single stack
- Record blockers for offline persistence implementation packages only
