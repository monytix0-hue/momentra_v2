# WP-P2.7 Concurrency Verification

- Stale UpdateProduct expectedSourceVersion → 409 VERSION_CONFLICT
- Concurrent identical CreateProduct (independent connections) → one product, one audit, one domain_event
- Concurrent conflicting payload → IDEMPOTENCY_CONFLICT after first success
- Same idempotency key across tenants with different body → conflict (no cross-disclose)
- Prior WP-P2.6 concurrent SKU uniqueness retained
- Membership locking strategy unchanged (company-commands)
- No global company-serializing application locks introduced
- Relies on PostgreSQL advisory locks in `acquireIdempotency`, not process-local locking
