# WP-P3.7 Scope and Dependencies

Frozen title: **Corrections and reversals**.

| Area | Content |
|---|---|
| Commands | CorrectOrReversePostedRecord (+ domain-specific correct* where mapped) |
| Properties | Append-only; immutable originals; reverse allocations/tax/FX snapshots; restore obligations |
| Dependencies | Posted journals, settlements, advances, tax snapshots |

Do not delete committed journals/settlements. Settlement reversal unavailable until this package. Runtime **not implemented** here.
