# Manufacturing inventory ownership & custody report

## Authoritative balances
All quantity assertions read `biz.inventory_balance` by `company_id`, `product_id`, `location_id`, `owner_kind`, `owner_party_id`, `condition_code=USABLE`.

## Classifications exercised
| Class | How created | Guard |
|---|---|---|
| Company owned on-hand | Opening / receive / production output | Standard inventory postings |
| Company materials consumed | `RecordMaterialConsumption` | Negative stock rejected |
| Finished goods | `RecordProductionOutput` | UNKNOWN_COST layers; independent of raw qty |
| External / processor custody | `DispatchCustody` | Not a sale; ownership mode required |
| Customer-owned | Custody with `CUSTOMER_OWNED` | Must not merge into company owned |

## Prevented failures (Gate A)
- Duplicate material consumption against same competing key / idempotency.
- Unauthorized negative inventory on competing consume (one 400, one success).
- Cross-tenant production command (`Journey K` → company not found for foreign actor).
- Ownership contamination on customer-owned path (`Journey E`).

## Native rule
UI never computes balances from local transaction lists; Pulse stock label comes from server pulse payload availability.
