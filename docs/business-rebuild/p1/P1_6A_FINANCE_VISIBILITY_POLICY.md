# P1.6A Finance Visibility Policy

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Finance template (SEC-P16-02)

| Field | Value |
|---|---|
| Role | ROLE-TPL-FINANCE |
| Financial visibility | OPERATIONAL |
| Default profit permission | False |

## Permission count

12 permissions in default map (no `PERM-FIN-PROFIT-READ`).

## Derived-information controls

- filter_before_aggregate
- widget_completeness_masks
- drilldown_field_allowlists
- export_column_restrictions
- ai_redaction
- memory_story_snapshots
- connected_moment_summaries

Canonical: `registries/p16a/finance-visibility-policy.json`.
