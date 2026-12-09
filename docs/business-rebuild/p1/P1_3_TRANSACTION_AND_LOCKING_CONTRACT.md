# P1.3 Transaction and Locking Contract

## Boundary

Every write command: single `runCommand` → `withTransaction` including domain writes, balance updates, idempotency completion, domain event, outbox, audit.

## Isolation

Default **READ COMMITTED** with explicit `SELECT … FOR UPDATE` on contended balances/obligations/layers. Evaluate REPEATABLE READ only for multi-row conservation checks if needed; document deadlocks.

## Lock order

1. Company/moment  
2. `inventory_balance` / `obligation` by id ascending  
3. `cost_layer` by `(received_at, id)`  
4. Journal/documents  
5. Outbox/audit  

## Redis

**Not** authoritative for money/stock. Idempotency authoritative in Postgres `platform.idempotency_record`.

See `registries/p13/transaction-boundaries.json` (130 command boundaries).
