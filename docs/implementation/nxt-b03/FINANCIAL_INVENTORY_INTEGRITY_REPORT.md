# FINANCIAL_INVENTORY_INTEGRITY_REPORT

## Posting separation (preserved in Quick Add copy + eligibility)

| Concept | Native treatment |
|---|---|
| Order | CreateCustomerOrder / CreateSupplierOrder — commitment; GST fields allowed; no auto stock |
| Posted purchase | RecordPurchase — commercial/financial |
| Collection / Payment | CollectMoney / PaySomeone — settlement only; **no GST rate inputs** |
| Physical movement | ReceiveGoods / DispatchGoods / AdjustStock / RequestStockTransfer — stock only |
| Return | ReturnGoods — source-linked; no independent GST rates |
| Sale invoice | **MISSING_COMMAND** RecordSale — not exposed |

## Client non-authoritative rules

- No native accounting balance engine.
- No silent fallback account selection.
- Amount/currency submitted as payload; precision/rounding authoritative on server.
- Unit conversion corruption prevented by requiring server UoM ids (master form refuses blind conversion without from/to).

## Live integrity scenarios B–E

**BLOCKED** — see pending matrix. Static command mapping **PASS**.
