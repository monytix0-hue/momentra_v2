# P1.3A Database Contract Change Log

Before/after counts:

| Metric | Before P1.3A | After P1.3A | Δ |
|---|---:|---:|---:|
| Tables | 73 | 76 | 3 |
| Columns | 830 | 875 | 45 |
| Relationships | 94 | 100 | 6 |
| Constraints | 174 | 256 | 82 |
| Indexes | 157 | 162 | 5 |
| Journal templates | 11 | 13 | 2 |
| DB acceptance | 185 | 205 | 20 |
| Remaining eng approvals | 6 | 0 | -6 |

## Change entries

Full machine-readable log: `registries/p13/_p13a_changelog.json` (15 entries).

### Tables added
- `biz.cost_allocation_template` — Versioned multi-output cost allocation weights bound to BOM/recipe (ENG-P13-02)
- `biz.cost_allocation_template_line` — Template weight lines; weights >=0 and sum to 1.0 per template version
- `biz.production_allocation_override` — Authorized batch-specific allocation override for a production run

### Notable contract flips
- `JT_COGS_FIFO`: gated → **APPROVED_ACTIVE** (UNKNOWN_COST suppresses COGS)
- Added reject templates: `JT_FX_DIFFERENCE_BLOCKED`, `JT_COMMISSION_BLOCKED`
- Transfer gains `tax_treatment_status` gate before dispatch
- Settlement gains FX reconciliation status; reject without partial obligation update
