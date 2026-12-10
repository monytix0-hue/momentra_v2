# Finance–Inventory Transaction Boundaries

## Shared infrastructure (reuse, do not fork)

runCommand; AUTHZ-EVAL-01; AMD-D12 approval evaluator; executeApprovedCommand; platform.idempotency_record; Business idempotency mirror; shared journal; canonical events; audit; momentra-outbox.

## Atomic integrated commit set

When applicable: domain source; inventory movement; inventory balance; reservation; FIFO layer; cost allocation; financial journal; obligation effect; approval execution state; idempotency; audit; event; outbox.

## Fail closed

- No financial success with failed stock mutation  
- No stock success with failed required journal  
- No EXECUTED approval state before successful commit  
- Failure injection after any listed step → full rollback; retry succeeds exactly once  

## Lock order

Deterministic across funding accounts → approval requests → source obligations → stock balances → reservations → FIFO layers → transfer resources. Reconcile with existing Finance lock order; no contradictory acquisition. PostgreSQL only for stock locks.