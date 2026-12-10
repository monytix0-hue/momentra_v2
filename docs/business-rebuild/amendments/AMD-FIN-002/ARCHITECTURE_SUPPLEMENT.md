# AMD-FIN-002 — Architecture Supplement

**Status:** Architecture approval (product-authorized). Runtime proceeds in F-P32…F-P38 batches.  
**Does not modify** freeze, AMD-D12-001, or AMD-FIN-001 byte-for-byte.

## Anchors

- Freeze: `c85b4cda437971cfebe43bf0b93b78fe56e97af2`
- Manifest raw SHA-256: `7ae0b8bd25bdd91df1bf31042b4fdeb6dfc5490e886b72cd60b206ef2f30fdf0`
- Manifest self-checksum: `fc5bc9b62c9df842235fc36633ab5479ddb62524ff23a498c86cc39fec62d5df`
- AMD-FIN-001: `6ce24faf…`
- P3.4 settlement foundation: `619f1513…`

## Scope summary

1. Opening cash/bank + verified-zero/unknown + multi-bank companyAccountId  
2. Recording-only funding (no external payment initiation; no overdraft)  
3. CUSTOMER_ADVANCE / SUPPLIER_ADVANCE + RecordCustomerAdvance / RecordSupplierAdvance / AllocateAdvance  
4. Multi-obligation explicit allocations + confirmed excess→advance  
5. TAX_PAYABLE / TAX_RECOVERABLE + SALES↔REVENUE alias + restricted SUSPENSE tax dimension  
6. Tax/POS/rounding **infrastructure** (statutory content STATUTORY_REVIEW_REQUIRED; REL-STAT-01 OPEN)  
7. FX CaptureFxSnapshot + D-10 / JT_FX_DIFFERENCE_BLOCKED preserved  
8. Corrections/reversals Finance-only; inventory corrections P4-blocked  
9. Risk matrix `amd-fin-002.risk.v1`

## Command registry delta (persistent +3)

- RecordOpeningCash  
- RecordOpeningBank  
- RecordSupplierAdvance  

Executable baseline 33 → **36** after runtime activation (plus RecordCustomerAdvance / AllocateAdvance already frozen but previously unregistered as executable).

**Note:** RecordCustomerAdvance and AllocateAdvance are freeze-persistent but were not in the 33 executable set; activating them increases executable count further (target reconcile in F-P34).

## Account catalog (13)

9 existing + CUSTOMER_ADVANCE + SUPPLIER_ADVANCE + TAX_PAYABLE + TAX_RECOVERABLE. No OVERDRAFT_LIABILITY.

## Release gates

All nine REL-* unchanged. Workers/schedulers disabled. No production posting activation.
