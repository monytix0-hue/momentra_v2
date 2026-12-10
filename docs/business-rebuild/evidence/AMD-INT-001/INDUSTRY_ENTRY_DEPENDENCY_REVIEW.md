# INDUSTRY_ENTRY_DEPENDENCY_REVIEW

**Authority:** Preserve original P5–P8 dependency graph. No industry runtime authorized.

## Original graph (preserved)

P1–P2 foundation → P3 Finance → P4 Inventory → P5–P8 industry packs (purchase/sale/production variants) → P9+ later.

Conditional P4 entry under DEC-INV-P38-GATE-01 remains; does not rewrite industry prerequisites.

## Circular practical dependency check

| Loop candidate | Circular? | Resolution |
|----------------|-----------|------------|
| P4 shared WIP ↔ P7 production | **Practical risk** | Split: P4 hosts account+allocation primitives; P7 hosts workflows |
| Industry purchase/sale ↔ shared receipt/dispatch | No if shared fulfilment stays generic | Keep RecordGoodsReceipt/Dispatch shared; industry adds source docs only |
| Industry corrections ↔ CorrectPhysicalMovement | No | Shared correction command; industry supplies policy hooks later |

## Narrow amendment (only if product approves AMD-INT-001)

Clarify in architecture: **shared WIP/EXPENSE_CLEARING infrastructure is P4; production execution is P7**. This removes the false prerequisite that P7 must ship before shared cost-clearing contracts exist.

Do **not** authorize P5–P11 implementation in this review.
