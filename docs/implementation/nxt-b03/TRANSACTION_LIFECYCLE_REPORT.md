# TRANSACTION_LIFECYCLE_REPORT

**Authority:** `momentra_transaction_lifecycle_v1.html` + backend P28 commands  

## Client posture

Native clients do **not** invent lifecycle state machines. Documented labels in `BusinessCommandEligibility.supportedLifecycleStates` mirror approved vocabulary for UI copy only:

DRAFT · PENDING_VALIDATION · PENDING_APPROVAL · APPROVED · POSTED · PARTIALLY_SETTLED · SETTLED · CORRECTED · REVERSED · CANCELLED · REJECTED

Transitions, permissions, and eligibility remain server-authoritative via `POST /v1/biz/commands` and approval lifecycle commands.

## Save / retry

- Validate before submit (amount + eligibility).
- Disable Save while Saving; show Saved only after success envelope.
- Stable `Idempotency-Key` / `clientCommandId` retained across Retry.
- Draft fields preserved on recoverable failure.
- Unknown outcomes: do not mint a new command id until user confirms failure (retry reuses key).

## Posted records

Clients never PATCH posted financial rows. Corrections use `CorrectOrReversePostedRecord` when exposed in later industry packages — not silent overwrite.

## Live transition matrix

**BLOCKED** — disposable runtime unavailable.
