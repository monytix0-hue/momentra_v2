---
title: P0-B Business isolation fails closed with 501 unavailable
author: Resolvingpoint-dot
date: 2026-12-09
branch: business-v4-clean
id: l-53418f21
scope: repo
status: active
src: agent
touches:
  - apk/.gitignore
  - apk/.idea/deploymentTargetSelector.xml
  - apk/app/src/main/java/com/example/momentra/data/api/Dto.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/distribution/DistributionActive.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/distribution/DistributionQuickAdds.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/distribution/DistributionSheetState.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/manufacturing/ManufacturingActive.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingQuickAddHost.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/mto/MadeToOrderActive.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/restaurant/RestaurantCapture.kt
---

## Decided
P0-B Controlled Business Isolation retires the obsolete Business application surface without dropping DB data or running V103. Inbound callers of access-policy and operating-service use fail-closed governance/projection stubs and moment write guards. HTTP mounts under /v1/business, /v1/companies, and /v1/company/invites return 501 BUSINESS_UNAVAILABLE. createMomentSchema rejects domainCode BUSINESS. Story snapshots refuse BUSINESS before business.* SQL. Shared workers stay; evaluateBusinessSignals returns []. Personal/Group regressions introduce no new failures (Group green; same three Personal baseline failures).

## Tried and ruled out
Permissive empty financial story stubs and preference echo merges — rejected as fabricated success. Creating companies in moment-story-access beforeAll — cancelled Group tests once companies returned 501; Group fixtures must stay isolated from Business setup.

## Watch out
In the code: backend/typescript/src/platform/business-isolation/unavailable.ts; docs/business-rebuild/P0_B_EXIT_GATE.md; scripts/migrate.ts V103 gate (ALLOW_DESTRUCTIVE_V103). OpenAPI/admin may still describe Business while runtime is 501. Do not commit APK noise with the backend cleanup. Do not start P1 until cleanup commit approved.
