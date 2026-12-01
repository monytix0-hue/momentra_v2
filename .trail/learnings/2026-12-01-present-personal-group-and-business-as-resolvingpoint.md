---
title: Present Personal Group and Business as equal parts of Momentra
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
cost: { minutes: 290, tokens: 2707002 }
id: l-7919e70f
scope: repo
status: active
src: agent
touches:
  - apk/app/src/main/java/com/example/momentra/data/api/Dto.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingQuickAddHost.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/ClientMarketingSaveFlow.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientCaptureSheet.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientForm.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientQuickAddCopy.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingClientValidation.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/marketing/MarketingEventDraft.kt
---

## Decided
The user chose a mixed three-segment simulated buyer panel and repeatedly clarified that the website must explain Personal, Group, and Business equally. Use the existing official logo and app context colours, not a new GST-only identity. Real app screenshots are preferred for Meet your spaces when appropriate captures are available.

In the code: web/launch/src/App.tsx contains the context explorer; web/launch/src/index.css uses context colours. design/tokens/personal.tokens.json, design/tokens/business.tokens.json and apk/app/src/main/java/com/example/momentra/ui/theme/shell/MomentraShellTheme.kt are colour references. founder/customer.json records the panel profile.

## Tried and ruled out
A GST-first landing page with Personal and Group added as secondary features was rejected because it misrepresented the full app. Invented cream/orange styling and a placeholder M did not represent the existing brand.

## Watch out
Simulated buyer responses are not real customer validation. Do not infer that the user approved a business-only strategy from founder-pack recommendations. The current explorer is explicitly illustrative; setup artwork is not proof of a captured live screen. Real screenshots need review for private data before inclusion.
