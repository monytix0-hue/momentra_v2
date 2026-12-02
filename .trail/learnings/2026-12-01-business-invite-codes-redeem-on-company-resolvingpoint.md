---
title: Business invite codes redeem on company /c/ not group /j/
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
cost: { minutes: 265, tokens: 613694 }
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
Marketing QA-01 uses seven lifecycle stages (Plan→Review) and twelve channel families as presentation roll-ups. Operational action (Creative/Publish/Booking/…) stays independent for evidence/booking gates. Server derives channelFamily; clients mirror marketing-taxonomy.ts. Own Pulse Edit wired like Client (MKT-08). Legacy chips map without rewriting posted money.
Company invite mint accepts optional `title` (Business moment name) in `title_snapshot`; redeem of a new member fans out `projection.recent_activity` with `BUSINESS`/`COMPANY`/`BUSINESS_MEMBER_JOINED` to other ACTIVE members, returns `notifyUserIds`, and puts `targetUserIds` + `actorDisplayName` + `viaInvite` on `CompanyMemberAdded` so the notification worker notifies hosts. Business activity/pulse queries also include COMPANY-scoped rows. CompanyJoinConfirm uses TradingInvitePalette teal; BusinessInviteQr shows Members via listCompanyMembers and remints with moment title on `/c/`.
In AppShellScreen, host BusinessShellInviteSheet outside the `selectedContext == GROUP` sheet block. MomentSwitcher sets businessInviteSheetOpen in BUSINESS context, so nesting the sheet under the Group-only if made the invite button a no-op on Android.
OWNER/ADMIN can PATCH `operating_role` (+ derived `membership_type`) on ACTIVE non-OWNER company memberships from Business invite Members chips. Route: `PATCH /v1/companies/:companyId/members/:membershipId`. FINANCE/APPROVER → ADMIN, else MEMBER — same mapping as invite mint.
When creating operating masters (Suppliers & buyers / Principals) on a shared business moment, clients must POST to the **moment's** `projection.companyId`, never the invitee's home/shell company. Server rejects `momentId` that does not belong to the path `companyId` (`assertMomentBelongsToCompany` in operating-masters).
Invitee SKU, godown (WAREHOUSE), channel, and LOV create/update/archive writes must use the moment projection companyId, for the same reason as Principals: shell companyId is the invitee's home firm and orphans masters away from peers. LOV create for PRODUCT/SKU/WAREHOUSE/LOCATION also calls createOperatingMaster (table) because EVENT-only UPDATE left listOperatingMasters empty for other members.
On Customer/Supplier Order (and other itemized carts), picking a different PRODUCT must commit the pending editor row into savedLines first. Android Product "+" means commit-then-open-LOV, not reopen-only — otherwise the natural "product → + → next product" path overwrites the first SKU and only one line survives.

## Tried and ruled out
- Sharing company invites on `/j/` or letting `GroupJoinLink` take the last path segment of a `/c/` URL: clients hit `GET /v1/group/invites/{code}` and return RESOURCE_NOT_FOUND ("Invite not found").
- Archiving the whole company catalogue on moment delete: breaks multi-moment companies.
Merging Client and Own flows; replacing the 17 widgets; treating family as a second cost/result dimension.
Writing both COMPANY and MOMENT recent_activity rows for the same `source_event_id` — unique `(user_id, source_event_id)` makes the second insert a no-op; prefer COMPANY scope + projection query widen instead.
Leaving the company invite host inside the Group finance/invite sheet cluster — unreachable when context is BUSINESS.
Leaving role as static text on the invite Members list; clients already had Group participant role chips as the UX model.
Relying on shell `companyId` alone — Sandeep on Kaveri wrote 6 SUPPLIER/BUYER rows under Deccan Enterprises while tagging Kaveri's moment_id; Santosh (Gate QA) never saw them in projection.
Relying on EVENT-derived companyMasters alone for SKU/godown LOV creates — itemized LOVs that load via listOperatingMasters still miss those rows for peers.
Relying on the quiet "+ Add line" text alone — users tap the accent Product "+" expecting another cart line and lose the prior SKU.

## Watch out
- Stale QRs minted before the `/c/` mint fix still look like group links; remint after deploy.
- QR scanners must prefer `CompanyJoinLink` and fall back to `PendingCompanyJoinInvite` / `JoinCompanyInviteStore` when no company callback is wired.
- Create SKU UI usually kinds as SKU, not PRODUCT — archive both.
- Old shared SKUs with null moment_id will not be removed by Delete SKUs; remint/retag if users expect wipe-all.
Do not consume the pending /c/ join code when the confirm sheet opens; only after successful Join. Otherwise dismiss burns the invite until the link is opened again.
Campaign-scope activities must not carry a channel. Suggestion selection only prefills name/action — Save creates the ACTIVITY. Do not silent-reclassify historical spend/results.
Stale `/j/` QRs still redeem as Group. `CompanyMemberPayload.operatingRole` is optional for older servers. Remint after deploy for teal join preview with moment title.
iOS GroupInvitePeopleSheet still has no selectedContext == .group guard; Android group sheets remain Group-gated. Keep Business invite hosts sibling to (not inside) Group-only composition.
After promoting someone to FINANCE/APPROVER they become ADMIN and can themselves change roles. OWNER row stays label-only; use ownership transfer for that.
Android: OperatingChromeSheets + OperatingMastersSheet prefer `model.companyId`. iOS: TradingMastersSheetHost `resolvedCompanyId` prefers projection. Repair orphaned rows by updating `operating_master.company_id` to the moment's company from `business_moment_context`.
OperatingMastersSheet archive/update must prefer model.companyId; price-list form must receive context.copy(companyId = resolvedCompanyId). Repair mismatched operating_master.company_id to the moment's business_moment_context.company_id.
Same-product re-picks must not double-commit (compare master id, else name). Keep HSN/GST on the document after clear; only clear itemName/qty/unitPrice/productMasterId.

## In the code
- `backend/typescript/src/modules/business/company-invite-service.ts` builds `/c/` invitePath and inviteUrl.
- Android: `CompanyJoinLink` + `CompanyJoinConfirmSheet` + `AppShellScreen` PendingCompanyJoinInvite; `GroupJoinLink` rejects `/c/`.
- iOS: `CompanyJoinConfirmSheet` on `pendingCompanyJoin`; `GroupJoinLink` rejects `/c/`.
- `backend/typescript/src/modules/moment/service.ts` deleteMoment opts.archiveMomentSkus
- `listOperatingMasters` momentIdExact in operating-masters.ts + router query
- Android ManageMomentSheets DeletePane; iOS ManageMomentDeleteSheet
