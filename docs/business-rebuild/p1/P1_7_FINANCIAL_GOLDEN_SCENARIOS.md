# P1.7 Financial Golden Scenarios

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Deterministic golden cases

Execution status: **NOT_EXECUTED**

| Scenario ID | Domain | Title |
|---|---|---|
| GLD-FIN-FULL-PAY | financial | Sale with full payment |
| GLD-FIN-PARTIAL-PAY | financial | Sale with partial payment / outstanding AR |
| GLD-FIN-PO-PARTIAL-RECEIPT | financial | Purchase with partial receipt + supplier obligation |
| GLD-FIN-SUPPLIER-PARTIAL-PAY | financial | Partial supplier payment |
| GLD-FIN-CUSTOMER-REFUND | financial | Customer refund |
| GLD-FIN-SUPPLIER-RETURN | financial | Supplier return |
| GLD-FIN-SPLIT-PAY | financial | Split payment |
| GLD-FIN-TAX-INCL | financial | Tax-inclusive amount |
| GLD-FIN-TAX-EXCL | financial | Tax-exclusive amount |
| GLD-FIN-TAX-UNKNOWN | financial | Unknown tax classification |
| GLD-FIN-FX-MANUAL | financial | Manual FX snapshot |
| GLD-FIN-FX-CROSS-BLOCK | financial | Unsupported cross-currency settlement |
| GLD-INV-FIFO | inventory | FIFO cost selection |
| GLD-FIN-MULTI-OUT-ALLOC | financial | Multi-output largest-remainder allocation |
| GLD-FIN-REVERSAL | financial | Exact reversal |
| GLD-FIN-UNKNOWN-COST | financial | Unknown-cost transaction incompleteness |
| GLD-FIN-GP-INCOMPLETE | financial | Incomplete gross profit |
| GLD-INV-TRANSFER-NO-REV | inventory | Connected Moment transfer without revenue |
| GLD-SEC-INDEP-APPROVAL | security | Independent approval cannot self-satisfy |
| GLD-INV-NO-OVERSELL | inventory | Concurrent oversell prevention |

Expected journals/balances/stock/completeness must use approved posting contracts only — no invented accounting treatments.
