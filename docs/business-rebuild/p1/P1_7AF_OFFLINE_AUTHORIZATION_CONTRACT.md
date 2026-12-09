# P1.7A-F Offline Authorization Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

## DEC-P17A-OFFLINE-AUTHZ-TTL (Option C)

Per-class **maxima** govern offline cache reads and queue submission. **Shortest class wins** when an operation spans multiple classes. Evidence is **server-issued** and is **not** an alternate authentication credential. TTL policy must **never** widen `ONLINE_REQUIRED` command eligibility to queueable.

### Evidence schema (derived)

| Field | Required |
|---|---|
| evidenceId | True |
| issuedAt | True |
| expiresAt | True |
| authorizationClasses | True |
| companyId | True |
| userId | True |
| deviceInstallationId | True |
| permissionSnapshotVersion | True |
| momentScope | False |
| serverSignature | True |
| maxTtlHoursByClass | True |

```mermaid
sequenceDiagram
  participant C as Client
  participant S as API
  C->>S: Refresh offline authz evidence
  S-->>C: Signed evidence + expiresAt
  C->>C: Cache reads bounded by class TTL
  C->>S: Sync queue commit
  S->>S: Revalidate evidence + eligibility
```
