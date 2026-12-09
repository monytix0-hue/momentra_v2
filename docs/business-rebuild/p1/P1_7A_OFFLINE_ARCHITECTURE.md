# P1.7A Offline Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

## Shared offline command architecture

DEC-P17A-OFFLINE-V1 (Option C) authorizes a **durable offline command queue** on Android, iOS, and Web. Local storage is never authoritative for finance or inventory; synchronization uses the canonical `runCommand` processor.

### DERIVED TECHNICAL — not approved original designs

```mermaid
flowchart LR
  subgraph client [Client]
    UI[Surfaces]
    Cache[Encrypted cache]
    Queue[Durable queue]
  end
  subgraph sync [Sync engine]
    Deps[Dependency order]
    Retry[Backoff + reauth]
  end
  subgraph server [Server]
    RC[runCommand]
    AuthZ[Authorization]
    Appr[Approvals]
  end
  UI --> Queue
  Queue --> Deps --> Retry --> RC
  RC --> AuthZ --> Appr
```

Commands classified: 131 total — see eligibility registry.
