# P1.3 Reservation and Transfer Contract

## Retail deferred handover (D-03, D-04)

1. Immediate Fast Sell: commercial + eligible physical in one TX
2. Deferred: sale + reservation + `pending_handover` atomic; physical on-hand unchanged; available reduced
3. Later handover: consume reservation + post issue once
4. No automatic release of paid-sale reservations on generic timeout
5. Legacy recovery requires verified `legacy_source_map` lineage
6. Retail must not create new customer/PO orders

## Transfers (D-08)

- Same company only
- No artificial sale/purchase/profit
- Partial receipt supported
- Conservation across source, transit, destination
- Registration mismatch → fail closed (ENG-P13-05)

> **P1.3A:** ENG-P13-05 APPROVED — Block unsupported registration mismatches before dispatch; no artificial revenue.
