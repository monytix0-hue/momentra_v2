# NXT-B03 master data and Quick Add bind executable P28 only

## Decided
NXT-B03 exposes only P28-executable biz commands as Quick Adds. RecordSale and RecordExpense stay hidden (MISSING_COMMAND). Issue stock maps to DispatchGoods; Move goods to RequestStockTransfer. GET /v1/biz/companies/:id/accounts wraps listCompanyAccounts for pickers. Live acceptance remains BLOCKED without Docker disposable runtime.

## Tried and ruled out
Exposing architecture-only RecordSale/RecordExpense as functioning Quick Adds — contradicts B03 §7 and P28 registry.

## Watch out
Docker sock missing on this agent host; do not claim live financial/inventory integrity. Own Business Campaign must not show CollectMoney/sale. Retail must not regain customer/supplier order Quick Adds.
