# Manufacturing MTO acceptance report

**Journey C — PASS** on disposable `55432` / Redis `56380`.

## Verified flow
1. Activate Moment with `MTO` (+ `STANDARD_PRODUCTION`, `SETUP_OPENING_BALANCES`).
2. Opening raw materials.
3. `CreateCustomerOrder` — commitment only; **no** automatic revenue.
4. Source-linked `RecordMaterialConsumption` + `RecordProductionOutput` against batch.
5. `RecordSale` for accepted commercial fulfilment (not invented from production completion).
6. Quantities remain within eligible source conditions under test fixture.

## Explicit non-effects
- Production completion does **not** auto-create invoices or settlements.
- Order remains a commitment until an authorized commercial command posts.
- Partial production supported via separate consume/output quantities (see Journey G).

## Native
MTO surfaces use unified Manufacturing hosts + shared Customer order / Sale Quick Adds. Device journeys **NOT_EXECUTED**.
