# WP-P3.3 — Posting Contract

## Freeze evidence

p13 `command-table-map.json` for `RecordOpeningReceivable` / `RecordOpeningPayable`:

- Tables: `biz.obligation`, `audit.audit_record`, `events.domain_event`, `events.outbox_event`, `platform.idempotency_record`
- `postingEffects.financial`: `opening_ar` / `opening_ap`
- Inventory / tax / reservation: `none`
- **No** `biz.journal_entry` / `biz.journal_line` in the freeze table list

## Implemented behaviour

| Field | RecordOpeningReceivable | RecordOpeningPayable |
|---|---|---|
| Source record | `biz.obligation` (RECEIVABLE) | `biz.obligation` (PAYABLE) |
| Debit classification | Deferred (intended AR) | Deferred (intended EQUITY/expense side TBD) |
| Credit classification | Deferred | Deferred (intended AP) |
| Amount | Payload `amount` (nonzero money decimal) | same |
| Currency | Exact ISO-4217 via `assertIsoCurrencyCode` | same |
| Tax | none | none |
| Source linkage | obligation_id + command idempotency | same |
| Required journal lines | **0** — `journalPosting: DEFERRED_NO_FROZEN_TEMPLATE` | same |
| Obligation impact | Creates OPEN obligation | same |
| Correction/reversal | Not assigned (P3.7) | same |
| Audit/event | Required; events registered | same |

## Account readiness (not posting)

On commit, company accounts `AR`+`EQUITY` (receivable) or `AP`+`EQUITY` (payable) are enabled via `enableCompanyAccounts`. This does **not** create journal lines or opening balances.

## Product decision remaining

Authoritative debit/credit template for `opening_ar` / `opening_ap` is not frozen with journal tables. Do not invent JT_OPENING / suspense balancing. Activate journal posting only after an approved template amendment.
