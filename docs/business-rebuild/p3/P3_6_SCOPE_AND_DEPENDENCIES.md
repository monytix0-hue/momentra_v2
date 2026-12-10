# WP-P3.6 Scope and Dependencies

Frozen title: **Multi-currency and FX**.

| Area | Content |
|---|---|
| Commands | CaptureFxSnapshot (+ settlement/sale FX attachments) |
| Template | JT_FX_DIFFERENCE_BLOCKED (preserve — not a defect) |
| Invariant | D-10 exact currency; no automatic FX; no unapproved exchange differences |
| Dependencies | P3.1–P3.4 journals/settlements; company base currency |

Cross-currency settlement remains blocked. Same foreign currency with unresolved base FX differences remains blocked. Runtime P3.6 **not implemented** in this review.
