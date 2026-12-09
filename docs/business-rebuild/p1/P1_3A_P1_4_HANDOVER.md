# P1.3A → P1.4 Handover

P1.4 (when authorized) implements services/handlers against locked contracts.

## Locked inputs

- P1.2 command contracts + P1.3A reconciliations
- `biz` schema registries (tables/columns/constraints/indexes)
- FIFO + allocation + FX reject + GST operational + transfer tax gate + consignment defer
- `runCommand` / idempotency / outbox / audit reuse

## Must not

- Register draft DDL into frds without migration authorization
- Claim statutory GST certification
- Implement commission settlement or realized FX gain/loss without new approvals
- Dual-write or auto-migrate legacy `business.*`
- Start from this doc without exit-gate review

## Open for P1.4 engineering (non-blocking)

See `P1_3A_DEFERRED_FEATURES_AND_RELEASE_GATES.md` questions ENG-P14-01, ENG-P14-02.
