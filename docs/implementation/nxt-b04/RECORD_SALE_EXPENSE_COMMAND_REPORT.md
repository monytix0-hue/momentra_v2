# RECORD_SALE_EXPENSE_COMMAND_REPORT

**Package:** NXT-B04  
**Date:** 2026-12-18  
**Status:** RESOLVED (minimum authoritative handlers)

## Summary

`RecordSale` and `RecordExpense` were NXT-B03 `MISSING_COMMAND` items. Both are now implemented on existing `biz.obligation` + `biz.journal_entry` foundations — **no new schema / migration**.

| Command | Template | Effects | Inventory |
|---|---|---|---|
| RecordSale | `JT_SALE_ACCRUAL` | AR obligation OPEN; DR AR / CR SALES[+TAX] or SUSPENSE | **None** (dispatch separate) |
| RecordExpense | `JT_EXPENSE` | EXPENSE vs CASH\|BANK\|AP; optional payable | N/A |

## Handlers

- `backend/api/src/modules/biz/commercial-commands.ts` — `recordSaleCommand`, `recordExpenseCommand`
- Wired: `command-registry.ts` (`P_COMMERCIAL_COMMANDS` → P28), `schemas.ts` (`recordSaleSchema`, `recordExpenseSchema`), `command-executor.ts` cases, events `SaleRecorded` / `ExpenseRecorded`
- P28 count now **65** and includes both commands

## RecordSale contract verified

- Customer party + company/moment isolation
- Amount / currency (base-currency only)
- Tax treatment + authoritative `taxAmount` when TAX_INCLUDED / TAX_EXTRA (no client rate invention)
- Optional product / quantity / uom fields accepted
- Optional `amountReceivedNow` settles AR only (does not repost revenue)
- Idempotency via `Idempotency-Key`
- Own Business Campaign → **403** `OWN_CAMPAIGN_SALE_FORBIDDEN`
- Concurrent identical idempotency key → single obligation

## RecordExpense contract verified

- Amount / currency / description / category codes
- Authorized `companyAccountId` settlement **or** party payable path
- **No GST rate fields** in schema (`gstFieldsAccepted: false`)
- Idempotency + permission checks (`PERM-FIN-POST` path via commercial actor)

## Acceptance tests

File: `backend/api/tests/biz-nxt-b04-record-sale-expense.test.ts`

Disposable identity verified:

| Check | Result |
|---|---|
| DB | `momentra_wp_p21_test` @ `127.0.0.1:55432` |
| Marker | `momentra-local-disposable-wp-p21` |
| Redis | `127.0.0.1:56380` PONG |
| Production URL | Not used |

```
✔ RecordSale posts AR accrual without inventory and supports idempotent replay
✔ RecordExpense posts EXPENSE/CASH without GST fields and rejects Own Campaign sale
✔ concurrent RecordSale with same idempotency key yields one obligation
```

## Native exposure

- Android / iOS `BusinessCommandEligibility`: both `executable = true`
- Quick Add Save enabled only for executable actions
- V5 hub labels: Sell something / Add expense (commandType unchanged)

## Remaining gaps (not blocking handler resolution)

- Full itemized multi-line sale UI vs single amount payload (minimum handler accepts amount + optional product)
- Source-order linkage fields not yet on minimum schema (orders remain separate commands)
- AllocateProductionCost still deferred
