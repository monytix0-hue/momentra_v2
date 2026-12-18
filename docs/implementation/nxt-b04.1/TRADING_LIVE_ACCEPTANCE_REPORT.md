# TRADING_LIVE_ACCEPTANCE_REPORT

**Package:** NXT-B04.1  
**Runtime:** disposable `momentra-nxt032f-postgres` @ `127.0.0.1:55432` / Redis `56380`  
**Marker:** `momentra-local-disposable-wp-p21`  
**Protected original:** `498 | 0 | 40489f42212fcb4e17f5809956b979aa` on `native-rebuild-nr01r` — **unchanged** (read-only verified)

## Journey matrix

| Journey | Status | Evidence |
|---|---|---|
| A — Workspace & setup | **PASS** | `tests/biz-nxt-b04-1-live-journeys.test.ts` |
| B — Customer lifecycle (sale → partial collect → final collect) | **PASS** (API) | Same; CollectMoney after RecordSale fixed via journal `source_document_id=obligation_id` |
| C — Supplier lifecycle | **NOT_EXECUTED** | |
| D — Expenses | **PASS** | Expense 75 + independent GST → 400 |
| E — Inventory | **NOT_EXECUTED** | |
| F — Returns | **NOT_EXECUTED** | |
| G — Concurrency | **PARTIAL** | Same-idempotency RecordSale → one obligation (`biz-nxt-b04-record-sale-expense`) |
| H — Distribution capabilities | **NOT_EXECUTED** | |
| I — Authorization | **PARTIAL** | Cross-company sale 403/404; trading-pulse stranger 404 |
| J — Integration Pulse/Moments/Life/Memory | **PARTIAL** | Pulse sales/expenses/receivables live after A/B/D |
| K — Reliability | **NOT_EXECUTED** | |

## Automated suite (this session)

```
tests/biz-nxt-b04-record-sale-expense.test.ts
tests/biz-nxt-b04-trading-projections.test.ts
tests/biz-nxt-b04-1-live-journeys.test.ts
→ 6/6 PASS
```

OpenAPI validate: **PASS** (116 paths).

## Native

| Gate | Status |
|---|---|
| Android `compileDebugKotlin` (APK_NXT) | **PASS** |
| Android assembleDebug / A059 device | **NOT_EXECUTED** |
| iOS macOS / simulator | **NOT_EXECUTED** (Linux host) |

## Critical fix closed in B04.1

RecordSale accrual journals previously set `source_document_id = saleDocumentId`, which failed DEC-FIN-SETTLE-ELIG-01 (`source_document_id` must equal `obligation_id`). Subsequent `CollectMoney` returned `SETTLEMENT_INVALID_JOURNAL_EVIDENCE`. Fixed in `commercial-commands.ts`.
