# Finance–Inventory Transaction Boundaries — AMD-INT-001

Reuse: `runCommand`, AUTHZ-EVAL-01, AMD-D12 evaluator, `executeApprovedCommand`, platform + business idempotency, shared journal, stock ledger, events, audit, momentra-outbox.

No parallel posting engines. No Redis-only financial/stock locks.

Integrated commands commit together: domain source, matching, movement, balance, reservation, FIFO, cost allocation, GRNI/IBR, journal, obligation, advance, correction, approval execution, idempotency, audit, event, outbox.

Deterministic lock order across company → membership/authz → approval → accounts/funding → obligations/advances → acquisition/match → stock/reservation/FIFO → transfer → cost allocation → correction.
