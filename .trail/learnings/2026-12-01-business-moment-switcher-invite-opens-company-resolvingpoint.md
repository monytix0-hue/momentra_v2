---
title: Business moment switcher invite opens company Invite QR
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
id: l-8940fc91
scope: repo
status: active
src: agent
touches:
  - apk/.idea/deploymentTargetSelector.xml
  - apk/app/src/main/AndroidManifest.xml
  - apk/app/src/main/java/com/example/momentra/data/api/Dto.kt
  - apk/app/src/main/java/com/example/momentra/data/local/AppPreferences.kt
  - apk/app/src/main/java/com/example/momentra/ui/account/AccountHubSheet.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/AppShellScreen.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingQuickAddHost.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingSaveFlow.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientCaptureSheet.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientForm.kt
---

## Decided
Business MomentSwitcher shows the same invite control as Group because the row already supported onInvite and only Group was wired. Invite opens company BusinessInviteQr (POST v1/company/invites), not group invites; gear still opens Manage Moment.

## Watch out
BusinessInviteQr gates mint on viewerRole == OWNER_ADMIN. Shell sheets must resolve role from operating projection (or cache) before mint works; otherwise owners see Owner only.
