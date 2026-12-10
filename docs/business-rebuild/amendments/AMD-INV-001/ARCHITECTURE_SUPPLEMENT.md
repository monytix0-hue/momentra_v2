# AMD-INV-001 — Architecture Supplement

**Status:** Architecture approval for Finance hardening + conditional P4.  
**Does not modify** freeze, AMD-D12-001, AMD-FIN-001, or AMD-FIN-002 byte-for-byte.

## Anchors

- Freeze: `c85b4cda437971cfebe43bf0b93b78fe56e97af2`
- Original manifest raw SHA-256: `7ae0b8bd25bdd91df1bf31042b4fdeb6dfc5490e886b72cd60b206ef2f30fdf0`
- Original manifest self-checksum: `fc5bc9b62c9df842235fc36633ab5479ddb62524ff23a498c86cc39fec62d5df`
- AMD-FIN-002: `0645d0ba927d0ac2bc53c6430e0d582f18ed34cb`
- Finance integrity checkpoint: `897b3f02231dd549800fb61414c920fad634f4fc` / `business-v1-p3-8-finance-integrity-checkpoint`

## Scope

1. **Finance hardening** — authoritative risk facts for `amd-fin-002.risk.v1`; real approved-execution fixtures; mandatory acceptance reconciliation before P4 entry.  
2. **Account roles** — INVENTORY, WIP; EXPENSE_CLEARING gated on complete clearing lifecycle.  
3. **JT_OPENING_STOCK** — known-cost owned opening only.  
4. **Posting-map reconciliation** — commercial ≠ fulfilment ≠ valuation ≠ COGS.  
5. **Conditional P3.8 gate** — see DEPENDENCY_GRAPH_SUPPLEMENT.md (no silent freeze edge edits).  
6. **Stock state dimensions** — ownership / location / condition / allocation.  
7. **FIFO backdating** — no silent historical recalculation.  
8. **P4 shared vs P7 workflows** — infrastructure only.  
9. **`amd-inv-001.risk.v1`** — inventory classifiers with exact predicates.  
10. **Combined settlement/advance** — DEC-FIN-OVERPAY-01 atomic contract.

## Frozen P4 packages (unchanged IDs)

WP-P4.1 … WP-P4.9 as in freeze index.

## Execution batches (categories, not new WP IDs)

INV-A → FIN-H → INV-B … INV-I → INV-GATE

## Release gates

All nine REL-* preserved. Workers/schedulers disabled. No production posting. No push/deploy.