# P1.2 Posting Effect Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/posting-effects.json`

## Layers

Commercial commitment · Commercial invoice · Incurred expense · Cash settlement · AR/AP allocation · Tax snapshot · Physical stock · Reservation · Custody · Production output · Cost allocation · Observational result · Audit-only

## Rules

- Commands with no financial/inventory/tax effect must declare `none` explicitly.
- Approval submission posts nothing.
- Orchestration (`FastSellCheckout`) may compose invoice + tender + issue/reserve in one `runCommand` TX; each effect still has one posting path.
- Prevent duplicate revenue, cost, cash, tax, stock, production counts.
- Own Campaign results are observational only; client invoice/collection forbidden.

Per-command rows cover all 131 commands in `posting-effects.json`.
