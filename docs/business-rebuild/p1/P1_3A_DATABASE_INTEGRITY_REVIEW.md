# P1.3A Database Integrity Review

**Design-level only.** Result: PASS (0 failures).

## Tenant integrity
- [PASS] company_id on child tables
- [PASS] no FK to business.* from biz design
- [PASS] legacy business preserved policy documented

## Financial integrity
- [PASS] journal balance invariant transactional
- [PASS] FX reject path template present
- [PASS] tax_snapshot immutable flag
- [PASS] fx_snapshot immutable flag
- [PASS] no commission journal template with lines

## Inventory integrity
- [PASS] FIFO order index present
- [PASS] cost_layer UNKNOWN_COST supported
- [PASS] allocation template tables present
- [PASS] custody exclusion invariant

## Structural integrity
- [PASS] all write commands mapped
- [PASS] orphan entities
- [PASS] draft DDL table count matches registry
- [PASS] no DROP/TRUNCATE in draft DDL
- [PASS] draft DDL outside frds
- [PASS] V103 teardown not embodied in draft

## Cross-row invariants (NOT ordinary CHECK)

| ID | Rule | Enforcement |
|---|---|---|
| TX_INV_JOURNAL_BALANCE | sum(debit_base)=sum(credit_base) per journal_entry | app+trigger_preferred |
| TX_INV_ALLOCATION_WEIGHT_SUM | sum(weights)=1.0 for template lines / override | app_in_tx |
| TX_INV_FIFO_LAYER_CONSERVE | consumed+remaining=original; no over-consume under concurrency | FOR UPDATE + check |
| TX_INV_OBLIGATION_OUTSTANDING | outstanding = original - sum(allocations) +/- credits | locked update |
| TX_INV_AVAILABLE_QTY | available = on_hand - reserved - held >= 0 | locked balance update |
| TX_INV_FX_BASE_RECONCILE | reject settlement if base amounts diverge without approved FX treatment | app_in_tx before writes |
| TX_INV_TRANSFER_TAX_GATE | block dispatch when tax_treatment_status in BLOCKED_* | app_in_tx |
| TX_INV_NO_COMMISSION_POST | reject consignment/agency commercial posting paths | command validation |
| TX_INV_COST_ALLOC_CONSERVE | sum allocated = eligible pool after rounding residual | app_in_tx |
| TX_INV_CUSTODY_EXCLUDE_VALUATION | owner_kind!=COMPANY excluded from cost_layer/COGS | app_in_tx |

Do not claim these are enforced solely by PostgreSQL row CHECK constraints.

Machine-readable: `registries/p13/_p13a_integrity.json`.
