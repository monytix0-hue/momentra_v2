# INV-D changed file inventory

## Migrations
- `frds/migrations/business/V125__biz_stock_reservation.sql`
- `frds/manifest/MIGRATION_ORDER.txt`

## Runtime
- `backend/typescript/src/modules/biz/reservation-commands.ts`
- `backend/typescript/src/modules/biz/command-registry.ts`
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/risk-classification.ts`
- `backend/typescript/src/modules/biz/events/registry.ts`

## Tests
- `backend/typescript/tests/biz-reservation.test.ts`
- Command/event count bumps across biz-* suites

## Evidence
- `docs/business-rebuild/evidence/INV-D-GATE/*`
