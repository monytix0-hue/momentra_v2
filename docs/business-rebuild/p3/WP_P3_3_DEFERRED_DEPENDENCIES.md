# WP-P3.3 — Deferred Dependencies

| Dependency | Why deferred / blocked | Unblocks |
|---|---|---|
| Frozen journal template for `opening_ar` / `opening_ap` | p13 table-map omits journal tables; inventing lines forbidden | Architecture amendment + product sign-off |
| Collections / payments / allocations | Assigned to WP-P3.4 | WP-P3.4 |
| Operational sale/purchase/expense posting | Later finance / industry packs | P3.4+ / industry |
| Deterministic risk classifier rules | `NO_APPROVED_CLASSIFIER` | Product decision (LOW/MEDIUM/HIGH/CRITICAL mapping) |
| RecordOpeningStock / inventory | WP-P4 | WP-P4.x |
| Tax / FX settlement | WP-P3.5 / WP-P3.6 | those packages |
| Corrections / reversals | WP-P3.7 | WP-P3.7 |
| Production posting activation | Release gates OPEN / hold | Explicit release decision |

## Product decisions required

1. Exact debit/credit accounts and line set for opening AR/AP journal posting.
2. Whether opening commands require amount-threshold approval policies by default.
3. Risk classification rules (if any) for opening receivable/payable.
