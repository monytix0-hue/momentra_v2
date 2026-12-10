# INV-D Exit Gate — SCOPED PASS (WP-P4.4 Reservations)

**Tag:** `business-v1-p4-4-reservations-checkpoint`

## Delivered

- V125 `biz.stock_reservation` (ACTIVE / CONSUMED / RELEASED)
- `ReserveStock` / `ReleaseReservation` executable commands (**45** total)
- Availability-only: reserved↑ available↓; on-hand unchanged; no journal / COGS / revenue
- Over-reservation rejected; double release rejected; cross-company product rejected
- Risk classifier `amd-inv-001.risk.v1` LOW for eligible Reserve/Release facts
- Events: `StockReserved`, `ReservationReleased` (extension evidence **5**)

## Deferred

- Reservation consumption on CompleteHandover / DispatchGoods → WP-P4.6
- FastSellCheckout / Retail deferred handover activation → industry packs
- Concurrent reservation-vs-issue race fixtures expanded in later integrity gate

## Regression

Business suite: **208 PASS / 0 FAIL** (was 205; +3 reservation tests).  
Executable commands: **45**. Biz tables: **41**. Latest migration: **V125**. System accounts: **15**.
