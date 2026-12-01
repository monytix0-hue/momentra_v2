---
title: Business invite codes redeem on company /c/ not group /j/
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
cost: { minutes: 21, tokens: 40450 }
id: l-0650d3c2
scope: repo
status: active
src: agent
touches:
  - backend/typescript/src/modules/business/company-invite-service.ts
---

## Decided
- Company invite mint, QR, share, and deeplink use `momentra.tech/c/{code}` and redeem via `/v1/company/invites`. Group `/j/` must never claim those codes.
- App shells must collect pending company join state and present a company confirm sheet that calls company redeem — setting state alone is not enough.

## Tried and ruled out
- Sharing company invites on `/j/` or letting `GroupJoinLink` take the last path segment of a `/c/` URL: clients hit `GET /v1/group/invites/{code}` and return RESOURCE_NOT_FOUND ("Invite not found").

## Watch out
- Stale QRs minted before the `/c/` mint fix still look like group links; remint after deploy.
- QR scanners must prefer `CompanyJoinLink` and fall back to `PendingCompanyJoinInvite` / `JoinCompanyInviteStore` when no company callback is wired.

## In the code
- `backend/typescript/src/modules/business/company-invite-service.ts` builds `/c/` invitePath and inviteUrl.
- Android: `CompanyJoinLink` + `CompanyJoinConfirmSheet` + `AppShellScreen` PendingCompanyJoinInvite; `GroupJoinLink` rejects `/c/`.
- iOS: `CompanyJoinConfirmSheet` on `pendingCompanyJoin`; `GroupJoinLink` rejects `/c/`.
