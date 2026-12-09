# P1.7A Required Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Rules

- Do **not** reopen already approved product/engineering/security decisions.
- EG-* remain fail-closed until explicit product approval.
- Emergency access must **not** be activated.

## Pending emergency governance (from P1.6A)

- `SEC-P16A-EG-CONSENT` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-DURATION` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-FINCLASS` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-WRITE` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-EXPORT` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-NOTIFY` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-REVIEW` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`
- `SEC-P16A-EG-RETENTION` — status `NEW_DECISION_REQUIRED` — activation `fail_closed`

## New product decision identified by this diagnostic

### `DEC-P17A-OFFLINE-V1` — V1 offline / connectivity failure behavior

Requirements: REQ-SHARED-STATE-OFFLINE

- **Option A:** Online-only V1: show connectivity error; block writes — _Simplest; matches many mobile backends_
- **Option B:** Allow cached read-only Pulse/Moments offline; block commands — _Better UX; needs cache contract_
- **Option C:** Full offline command queue — _Out of scope for V1; high complexity_

**Recommendation:** B for read surfaces if feasible; otherwise A. Do not do C in V1.

**Impact:** Client parity + error UX; not backend ledger

## Recommended engineering decisions (not product reopenings)

- `ENG-P17A-DRAFT-LIFECYCLE` — Draft persistence and recovery contract — Engineering bridge unless product wants industry-specific draft UX
- `ENG-P17A-EXPAND-INVARIANT-REGISTRY` — Expand P1.7 invariant-registry beyond 6 families before architecture freeze claim — Trace existing decisions/ATC — do not invent new product rules
- `ENG-P17A-REQUIREMENT-LINKAGE-PASS` — Traceability linkage pass for 20 CONTRACT_GAP + 5 PARTIAL requirements — Mostly registry links; not new product behavior

## Release gates preserved

- `REL-STAT-01`
- `REL-PROD-HOLD-01`
- `ENG-P14-04`
- `REL-BIZ-ROUTES-01`
- `emergency-access activation restrictions`


## Distinguishing policy vs evidence

Approved policy ≠ verified runtime evidence. All security/runtime acceptance remains **NOT_EXECUTED**.

Machine-readable: `registries/p17a/required-decisions.json`.
