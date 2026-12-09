# P1.3 Approval and Draft Persistence

## Approvals (D-12)

- `approval_threshold_rule` configurable — no hardcoded INR fixtures
- `approval_request` stores immutable `payload_hash` + `payload_json`
- Submit ≠ post; approve revalidates stock/finance/source eligibility
- Stale hash → conflict; no bypass of insufficient stock

## Drafts

- `draft` owned by user; save/resume/discard
- Never creates journal or inventory rows
- Expiration/retention: design default soft-expire; purge policy deferred to ops
