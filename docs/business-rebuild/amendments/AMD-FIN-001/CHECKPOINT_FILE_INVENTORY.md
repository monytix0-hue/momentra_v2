# Checkpoint File Inventory

## Migrations
- frds/migrations/business/V116__biz_opening_accounting_amd_fin_001.sql
- frds/manifest/MIGRATION_ORDER.txt

## Runtime
- accounting-cutover.ts, obligation-commands.ts, obligation-queries.ts
- risk-classification.ts, company-commands.ts, membership-authz.ts
- schemas.ts, command-executor.ts, module.ts

## Tests
- biz-opening-accounting.test.ts
- biz-obligation-foundation.test.ts (updated)
- foundation/module-isolation allowlist updates

## Evidence
- docs/business-rebuild/amendments/AMD-FIN-001/**
- docs/business-rebuild/p3/WP_P3_*_FINAL_CLOSURE_REVIEW.md
- docs/business-rebuild/p3/OPENING_ACCOUNTING_RECONCILIATION.md
