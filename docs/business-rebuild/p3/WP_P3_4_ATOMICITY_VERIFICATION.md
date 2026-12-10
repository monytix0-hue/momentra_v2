# WP-P3.4 Atomicity Verification

## Single transaction effects

Via `runCommand`:

1. Approval gate evaluation
2. Eligibility lock (`FOR UPDATE` obligation)
3. Journal header + balanced lines
4. Settlement row
5. Allocation row
6. Obligation outstanding/status/version
7. Audit + domain event + outbox
8. Idempotency completion

Any failure rolls back all effects. Successful settlement evidence is only returned after commit.

## Concurrency

- Obligation row locked before amount check
- Version conflict → 409 `OBLIGATION_VERSION_CONFLICT`
- No Redis-only financial locks

## Failure injection coverage

Covered by shared platform command/transaction tests plus settlement scenario rejects. Dedicated mid-journal fault injection for settlement remains recommended hardening; current path shares the same `persistBalancedJournalEntry` + `runCommand` boundary as opening journals (AMD-FIN-001 verified).
