# P1.3A Registry Reconciliation

## Updated registries

| Registry | Change |
|---|---|
| `engineering-decision-registry.json` | New canonical 10-decision registry |
| `p13/engineering-decisions.json` | Six approvals locked |
| `p13/tables.json` / `columns.json` | +3 tables; FIFO/FX/tax/transfer columns |
| `p13/relationships.json` / `constraints.json` / `indexes.json` | Rebuilt + TX invariants |
| `p13/journal-posting-templates.json` | COGS ungated; FX/commission reject paths |
| `p13/command-table-map.json` | Allocation template tables |
| `p13/database-acceptance-contracts.json` | +20 explicit PROPOSED contracts |
| `error-registry.json` | +9 logical codes |
| `validation-registry.json` | +11 rules |
| `posting-effects.json` | FIFO/FX/transfer/allocation policies |
| `command-registry.json` | `engineeringDecisionIds` annotations |
| `acceptance-test-registry.json` | FX tests tagged ENG-P13-03 |
| `draft-ddl/biz_rebuild_design_only.sql` | Regenerated; still outside frds |

Stable command/entity/requirement/decision IDs preserved.
