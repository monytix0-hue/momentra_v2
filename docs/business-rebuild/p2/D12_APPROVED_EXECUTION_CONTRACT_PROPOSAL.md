# D-12 / Approved-Command Execution Contract Proposal

**Status: PROPOSED — NOT APPROVED. Design only — no domain engines.**

## Frozen intent

Approval success is **not** completed business posting. Approved→executed remains fail-closed where execution engines are unavailable. Preserve **SEC-P16-05** (no requester self-approval; no privileged exception; no approval bypass).

## Proposed shared execution boundary (pre-engine)

A shared `executeApprovedCommand` (name TBD) boundary may be scaffolded to enforce:

| Concern | Requirement |
|---|---|
| Immutable original command | Replay exact approved payload / fingerprint |
| Stable command identity | `target_command_id` + company/Moment scope |
| Payload fingerprint | Existing `payload_hash` |
| Original requester | `submitted_by_user_id` retained |
| Independent approver | `decided_by_user_id` ≠ submitter |
| Policy identity/version | Bound at submit; stale policy invalidates |
| Resource versions | Optimistic concurrency at execution time |
| Acknowledgement evidence | Cannot override integrity controls |
| Current authorization | Transaction-time AUTHZ-EVAL-01 |
| Current domain integrity | Engine-specific invariants |
| Platform idempotency | `platform.idempotency_record` (+ biz mirror) |
| Atomicity | Domain + idempotency + audit + event + outbox or none |
| Concurrent execution | Single winner; loser sees terminal/conflict |
| Retry / recovery | Idempotent replay of same key/fingerprint |
| Stale approval | APPROVED but policy/resource stale → reject, no post |

## What can precede domain engines

- Request/decision lifecycle (done in P2.8)
- Fingerprint, independence, policy binding checks (mostly done)
- Shared gateway hooks that **refuse** execution when handler missing (done / fail-closed)
- Durable audit of denied execution attempts

## What requires P3/P4 integration

- Actual journal / obligation / inventory mutations
- Domain resource-version checks beyond foundation masters
- Posting-specific acknowledgement and reversal linkage
- Tax/FX snapshots

## Explicit prohibitions

- No simulated successful posting
- No requester self-approval
- No Owner/Admin exception to SEC-P16-05
- No emergency / support impersonation path into execution
