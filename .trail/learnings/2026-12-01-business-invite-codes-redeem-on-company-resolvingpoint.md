---
title: Business invite codes redeem on company /c/ not group /j/
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
cost: { minutes: 76, tokens: 152434 }
id: l-0650d3c2
scope: repo
status: active
src: agent
touches:
  - backend/typescript/src/modules/business/company-invite-service.ts
  - apk/app/src/main/AndroidManifest.xml
  - apk/app/src/main/java/com/example/momentra/MainActivity.kt
  - apk/app/src/main/java/com/example/momentra/data/api/Dto.kt
  - apk/app/src/main/java/com/example/momentra/data/local/AppPreferences.kt
  - apk/app/src/main/java/com/example/momentra/ui/account/AccountHubSheet.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/AppShellScreen.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingQuickAddHost.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingSaveFlow.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientCaptureSheet.kt
---

## Decided
- Company invite mint, QR, share, and deeplink use `momentra.tech/c/{code}` and redeem via `/v1/company/invites`. Group `/j/` must never claim those codes.
- App shells must collect pending company join state and present a company confirm sheet that calls company redeem — setting state alone is not enough.
- Deleting a business moment offers Keep SKUs vs Delete SKUs. Delete SKUs archives only PRODUCT/SKU masters with `moment_id = that moment`. Company-shared masters (`moment_id` null) stay.
- Clients pass `archiveMomentSkus` on `POST /v1/moments/:id/delete`. Listing for the prompt uses `momentIdExact=true`.
After company invite redeem, shells must retry getBootstrap, applyBootstrapInventory, then selectCompany — because redeem only creates company_membership and onCompanyCreated forced Empty/First Moment while discarding bootstrap. Otherwise the app opens and membership exists but no business moment appears.

## Tried and ruled out
- Sharing company invites on `/j/` or letting `GroupJoinLink` take the last path segment of a `/c/` URL: clients hit `GET /v1/group/invites/{code}` and return RESOURCE_NOT_FOUND ("Invite not found").
- Archiving the whole company catalogue on moment delete: breaks multi-moment companies.

## Watch out
- Stale QRs minted before the `/c/` mint fix still look like group links; remint after deploy.
- QR scanners must prefer `CompanyJoinLink` and fall back to `PendingCompanyJoinInvite` / `JoinCompanyInviteStore` when no company callback is wired.
- Create SKU UI usually kinds as SKU, not PRODUCT — archive both.
- Old shared SKUs with null moment_id will not be removed by Delete SKUs; remint/retag if users expect wipe-all.
Do not consume the pending /c/ join code when the confirm sheet opens; only after successful Join. Otherwise dismiss burns the invite until the link is opened again.

## In the code
- `backend/typescript/src/modules/business/company-invite-service.ts` builds `/c/` invitePath and inviteUrl.
- Android: `CompanyJoinLink` + `CompanyJoinConfirmSheet` + `AppShellScreen` PendingCompanyJoinInvite; `GroupJoinLink` rejects `/c/`.
- iOS: `CompanyJoinConfirmSheet` on `pendingCompanyJoin`; `GroupJoinLink` rejects `/c/`.
- `backend/typescript/src/modules/moment/service.ts` deleteMoment opts.archiveMomentSkus
- `listOperatingMasters` momentIdExact in operating-masters.ts + router query
- Android ManageMomentSheets DeletePane; iOS ManageMomentDeleteSheet
