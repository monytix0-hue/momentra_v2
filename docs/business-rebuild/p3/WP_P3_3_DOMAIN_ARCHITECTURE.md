# WP-P3.3 — Domain Architecture

## Package

**Receivables and payables** — opening obligation ledger only (Batch F3 first half). No settlement.

## Domain model

- **Obligation** (`biz.obligation`): company-scoped receivable or payable with original/outstanding amounts, status (`OPEN|PARTIAL|SETTLED|VOID`), optional party, optional due date, moment linkage, optimistic `version`.
- Opening writes create `OPEN` obligations with `outstanding_amount = original_amount`.
- Amounts are decimal-safe `NUMERIC(19,4)` with ISO currency on the row.
- No invented suspense accounts; AR/AP company accounts are enabled for future posting readiness without fabricating balances.

## Command path

`runCommand` → `command-executor` → `recordOpeningReceivableCommand` / `recordOpeningPayableCommand` → `recordBizCommandSideEffects` (audit + domain event + outbox) inside the shared transaction / idempotency boundary.

## Explicit non-goals in this package

- Journal entry/line creation for opening (no freeze template with journal tables).
- Partial settlement, collection, payment, allocation (P3.4).
- Inventory quantity, FIFO, COGS (P4).
- Profit statements or verified-zero uninitialized balances.
