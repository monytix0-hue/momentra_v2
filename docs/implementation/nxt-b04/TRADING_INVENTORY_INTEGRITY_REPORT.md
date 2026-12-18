# TRADING_INVENTORY_INTEGRITY_REPORT

**Date:** 2026-12-18  
**Status:** PARTIAL — command mapping present; live Journey E **NOT_EXECUTED**

## Design separation (enforced)

| Commercial command | Inventory effect |
|---|---|
| RecordSale | **None** — dispatch is separate |
| RecordPurchase | Acquisition modes (GRNI / direct) — prior P28 |
| CollectMoney / PaySomeone / RecordExpense | **None** |

Physical commands remain: ReceiveGoods, DispatchGoods, AdjustStock, RequestStockTransfer (+ follow-ons), ReturnGoods.

## Live verification

| Journey E step | Status |
|---|---|
| Receive | NOT_EXECUTED |
| Transfer | NOT_EXECUTED |
| Adjust | NOT_EXECUTED |
| Dispatch | NOT_EXECUTED |
| Ownership / custody / consignment distinctions | UI gated where capabilities exist; live NOT_EXECUTED |

Do not treat third-party custody as owned inventory — capability/ownership rules unchanged; no new ownership engine invented.
