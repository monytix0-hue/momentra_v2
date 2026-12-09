# P1.3 Inventory Valuation Contract

## Status

**ENG-P13-01 not product/accounting approved.** Schema includes `cost_layer` + `cost_consumption` to support perpetual FIFO without silently finalizing policy.

## Recommended Phase 1

Perpetual FIFO; company-owned layers only; `UNKNOWN_COST` when cost missing — **never fabricate zero**.

## Compare

| Method | Pros | Cons |
|---|---|---|
| Perpetual FIFO | Traceable layers; good for corrections | Consume locking cost |
| Weighted average | Simpler layers | Masks layer identity; harder returns |

## COGS

`JT_COGS_FIFO` gated. Physical movement may post without COGS when cost unknown (warning), subject to product policy.

## Backdating

Recommended: restrict backdated movements that alter closed cost periods; otherwise deterministic recosting job — **policy approval required before enabling**.

> **P1.3A:** ENG-P13-01 PRODUCT_OWNER_APPROVED — Perpetual FIFO with explicit cost layers. Weighted-average/periodic deferred. Backdated auto-recosting restricted in Phase 1.
