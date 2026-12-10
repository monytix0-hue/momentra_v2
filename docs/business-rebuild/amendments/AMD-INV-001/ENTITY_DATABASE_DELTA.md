# Database / Entity Delta

## Additive only

Next migration number resolved from live catalog at implementation (expected ≥ V123 after V122). No V103. No destructive changes. No dual-write. No automatic legacy backfill.

## Expected P4 entities (reconcile to freeze)

- inventory_movement (immutable history)  
- inventory_balance (transactional projection — single stock authority)  
- cost_layer / allocation  
- stock_reservation  
- order / quotation commitment tables as frozen  
- transfer / custody / ownership tag evidence as frozen  
- opening stock source records as frozen + AMD-INV-001 valuation status fields

## Required fields (movement)

company, moment, product/material, location, ownership, custodian, condition, canonical quantity, UOM, movement type, source, effective date, recorded date, actor, resource version, idempotency, reversal linkage, audit/event/outbox linkage.

## Locking

PostgreSQL transaction locks; deterministic order across company/account funding, approval, obligations, stock balances, reservations, FIFO layers, transfer resources. No Redis-only stock locks.

## Completeness vocabulary

Distinguish quantity-recorded, known-cost valuation, unknown-cost, journal-backed, accounting/tax/FX incomplete, blocked posting — use freeze vocabulary or versioned supplement IDs; no contradictory fields.