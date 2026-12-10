# AMD-D12-001-C / WP-P3.1-C — Checkpoint File Inventory

Combined checkpoint (inseparable runtime module). Tags annotate dual scope.

## Migrations
- frds/migrations/business/V112__biz_approval_d12_policy_dimensions.sql
- frds/migrations/business/V113__biz_journal_foundation.sql
- frds/manifest/MIGRATION_ORDER.txt

## Runtime (biz)
- approval-policy.ts, approval-commands.ts, schemas.ts, command-executor.ts
- approved-execution.ts, risk-classification.ts, command-activation.ts
- journal-foundation.ts
- module.ts, router.ts, events/registry.ts, master-commands.ts (UOM export)

## Tests
- biz-d12-approval-amendment.test.ts
- biz-journal-foundation.test.ts
- inventory assert updates (events/approval-checkpoint/foundation-integration/…)

## Evidence
- docs/business-rebuild/amendments/AMD-D12-001/**
- docs/business-rebuild/p3/WP_P3_1_*
