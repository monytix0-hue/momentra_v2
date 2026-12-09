# P1.2 → P1.3 Database Requirements

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
Do not finalize physical table names or run migrations in P1.2. Preserve legacy `business.*`; no V103.

## Required guarantees

1. Entity relationships (company, Moment, parties, catalogue, documents, lines, movements, reservations, allocations, ownership).
2. Unique constraints including idempotency `(operation_code, idempotency_key)`.
3. Source-line relationships with independent ordered/invoiced/moved quantities (D-15).
4. Monetary `numeric` precision; quantity precision per UOM.
5. Immutable FX and tax snapshots; config must not rewrite history (D-10/D-25).
6. Reservation integrity under concurrency (D-04/D-09).
7. Ownership/custody separation (D-02/D-06).
8. Allocation limits via locked updates/constraints.
9. Single-TX command boundary including outbox insert.
10. Optimistic version columns.
11. Concurrency locking for available stock and remainings.
12. Immutable audit + correction lineage.
13. Event/outbox atomicity with domain writes.
14. Tenant isolation consistent with `withUserConnection`.
15. Legacy data preservation; no destructive drops.

Do not assume ENG-P13-01…04 policies as implemented.
