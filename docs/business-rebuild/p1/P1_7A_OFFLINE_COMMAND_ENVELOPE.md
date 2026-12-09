# P1.7A Offline Command Envelope

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED

> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` markdown are preserved; this document is the closure namespace deliverable.

Extends canonical command contracts — no second posting API.

| Field | Required | Description |
|---|---|---|
| clientCommandId | True | Client-generated stable command ID |
| idempotencyKey | True |  |
| deviceInstallationId | True |  |
| commandSchemaVersion | True |  |
| companyId | True |  |
| momentId | True |  |
| localSequence | True |  |
| dependencyClientCommandIds | False |  |
| clientEntityIds | False |  |
| expectedSourceVersions | False |  |
| clientEffectiveAt | False |  |
| clientOccurredAt | False |  |
| timeZone | True |  |
| localCreatedAt | True |  |
| payload | True |  |
| payloadHash | True |  |
| offlineOrigin | True |  |
| cachedEvidenceVersions | False |  |
| acknowledgementEvidence | False |  |
