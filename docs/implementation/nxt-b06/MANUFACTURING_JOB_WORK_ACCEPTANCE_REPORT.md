# Manufacturing Job Work acceptance report

## Journey D — Outsourced processing — PASS
1. Company-owned materials on floor location.
2. `DispatchCustody` with ownership mode toward processor — **not** a commercial sale.
3. External custody quantities tracked; company ownership preserved per contract.
4. `ReceiveCustody` returns processed material with source lineage retained.
5. Processing charges / settlement use existing expense/payable paths when authorized (not invented as custody side-effect).

## Journey E — Customer-owned processing — PASS
1. `ReceiveCustody` / custody movement with `CUSTOMER_OWNED`.
2. Customer-owned balances remain `owner_kind` / party distinct from company stock.
3. Processing does **not** convert customer materials into company inventory.
4. Return / delivery via custody outward with `CUSTOMER_OWNED`.
5. Processing revenue only via authorized commercial commands (sale/expense settlement), never custody alone.

## Native
Custody Quick Adds expose ownership chips (`COMPANY_TO_PROCESSOR`, `CUSTOMER_OWNED`) on Android and iOS. Device evidence **NOT_EXECUTED**.
