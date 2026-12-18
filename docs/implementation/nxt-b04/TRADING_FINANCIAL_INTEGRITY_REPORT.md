# TRADING_FINANCIAL_INTEGRITY_REPORT

**Date:** 2026-12-18  
**Scope:** RecordSale / RecordExpense isolated acceptance on disposable DB

## Invariants verified (isolated API)

| Invariant | Result |
|---|---|
| Sale posts once per idempotency key | PASS |
| Concurrent same key → one AR obligation | PASS |
| Sale does not post inventory | PASS (`postsInventory: false`) |
| AR outstanding equals gross | PASS (numeric) |
| Single journal for sale accrual source | PASS |
| Expense posts without GST fields | PASS |
| Own Campaign RecordSale denied | PASS (403) |
| Decimal precision preserved (server) | PASS (4dp storage; client compares numerically) |

## Not yet live-verified in journeys

- Partial collection / remaining balance across CollectMoney
- Purchase / AP / payment pairing
- Concurrent settlement over-allocation protection beyond sale idempotency
- Multi-currency (blocked by design when ≠ base)

## Production

No production writes. Fail-closed unchanged.
