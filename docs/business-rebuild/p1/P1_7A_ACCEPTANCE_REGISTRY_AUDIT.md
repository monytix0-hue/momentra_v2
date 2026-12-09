# P1.7A Acceptance Registry Audit

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Count meanings

| Metric | Value | Meaning |
|---|---:|---|
| Source acceptance contracts | 652 | Count of acceptance rows ingested from P1.2–P1.6A registries (652). |
| Canonical acceptance contracts | 648 | Deduped unified scenarios by normalized title (648). |
| Consolidated acceptance aliases | 652 | 1:1 alias rows mapping every source ID → unified ID (652), including primary source_of links — NOT only duplicate merges. |
| Genuine duplicate consolidations | 4 | Title-normalized merges with sourceCount>1 |

## Four duplicate consolidations

### `UNI-ATC-0133` — Retail deferred handover reservation

Phases: P1.2, P1.5

- `AT-P12-03` (P1.2, source_of)
- `INT-P15-ATC-018` (P1.5, duplicate_scenario)

### `UNI-ATC-0415` — Production backlog HOLD remains active

Phases: P1.5A, P1.6A

- `ENG-P15A-ATC-050` (P1.5A, source_of)
- `SEC-P16A-ATC-061` (P1.6A, duplicate_scenario)

### `UNI-ATC-0417` — Cross-company source reference

Phases: P1.4, P1.6

- `INT-ATC-002` (P1.4, source_of)
- `SEC-P16-ATC-006` (P1.6, duplicate_scenario)

### `UNI-ATC-0440` — Legacy Business event quarantine

Phases: P1.4, P1.6

- `INT-ATC-025` (P1.4, source_of)
- `SEC-P16-ATC-050` (P1.6, duplicate_scenario)

## Zero design gaps vs incomplete requirements

Design acceptance coverage gaps=0 means every ingested ATC ID is present in the unified alias map. It does NOT mean every requirement has linked acceptance or is COVERED. 20 CONTRACT_GAP + 5 PARTIAL requirements lack requirement→contract linkage; their underlying capabilities/ATCs often exist independently.

Mandatory P1.6 contracts still traceable in unified aliases: **True**.

Runtime execution: **NOT_EXECUTED**.

Machine-readable: `registries/p17a/acceptance-registry-audit.json`.
