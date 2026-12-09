---
title: P0 Business rebuild audits HEAD not working-tree deletions
author: Resolvingpoint-dot
date: 2026-12-09
branch: business-v4-clean
cost: { minutes: 201, tokens: 2134119 }
id: l-f04c5a2e
scope: repo
status: active
src: agent
touches:
  - backend/typescript/src/modules/device/bootstrap.ts
  - backend/typescript/src/modules/governance/resolver.ts
  - backend/typescript/src/modules/moment/setup-preferences.ts
  - backend/typescript/src/modules/moment/setup-persistence.ts
  - backend/typescript/src/modules/moment/service.ts
  - backend/typescript/tests/business-removal-boundary.test.ts
  - backend/typescript/tests/zod-message.test.ts
  - frds/migrations/business/V103__drop_business_v4_teardown.sql
---

## Decided
- P0 Business rebuild inventory baseline is git HEAD with the Business module present, not the proposed tear-down working tree.
- Staged Business deletions are proposed isolation only until docs/business-rebuild/P0_FILE_REMOVAL_MANIFEST.md and docs/business-rebuild/P0_DATABASE_INVENTORY.md are approved.
- Dec 9 product specs/HTML are cited by exact name/version with PENDING_ASSET_IMPORT until copied into the repo; older reference/ docs are historical only.
- Do not run frds/migrations/business/V103__drop_business_v4_teardown.sql or drop business schema as part of P0/P1 cleanup on non-throwaway DBs; backend/typescript/scripts/migrate.ts gates V103 behind ALLOW_DESTRUCTIVE_V103=1.

## Tried and ruled out
- Treating a working tree where backend/typescript/src/modules/business/ is already deleted as the inventory source of truth.
- Waiting for asset import before writing the P0 audit docs under docs/business-rebuild/.

## Watch out
In the code: docs/business-rebuild/P0_REPOSITORY_AUDIT.md; backend/typescript/src/modules/business/; company invites via /v1/company/invites and momentra.tech/c/ must stay distinct from Group /j/; finance and projection FKs into business.* block casual DROP.
