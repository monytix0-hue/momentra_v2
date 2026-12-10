# WP-P3.3 — Command Activation Matrix

Baseline before P3.3: **29** executable commands.  
After P3.3: **31** (`+ RecordOpeningReceivable`, `+ RecordOpeningPayable`).

| Command ID | Handler | Validation | Permission | Approval | Posting template | Domain deps | API | Status |
|---|---|---|---|---|---|---|---|---|
| RecordOpeningReceivable | `recordOpeningReceivableCommand` | `recordOpeningObligationSchema` | PERM-FIN-POST + SETUP_OPENING_BALANCES | AMD-D12 evaluator (fail-closed on missing evidence); risk UNAVAILABLE | DEFERRED_NO_FROZEN_TEMPLATE | obligation, company_account enable AR/EQUITY, active moment | `/v1/biz/commands` | EXECUTABLE |
| RecordOpeningPayable | `recordOpeningPayableCommand` | same | same | same | DEFERRED_NO_FROZEN_TEMPLATE | obligation, AP/EQUITY | `/v1/biz/commands` | EXECUTABLE |
| CollectMoney / RecordSale / purchase engines | — | — | — | — | — | P3.4+ | blocked | BLOCKED |
| RecordOpeningStock | — | — | — | — | — | P4 inventory | blocked | BLOCKED |

## Capability

`SETUP_OPENING_BALANCES` moved from deferred-only to implemented capability for TRADING_DISTRIBUTION / MANUFACTURING / RETAIL_STORE opening path (`P25_IMPLEMENTED_CAPABILITIES` length **4**).

## Retail / Own Campaign

Prohibitions preserved; opening commands reject inapplicable moment types (`MOMENT_TYPE_NOT_APPLICABLE`).
