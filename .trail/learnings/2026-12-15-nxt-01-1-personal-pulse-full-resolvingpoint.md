---
title: NXT-01.1 Personal Pulse full composition Android verified
author: Resolvingpoint-dot
date: 2026-12-15
branch: business-v4-clean
id: l-d0e35f16
scope: repo
status: active
replaces: l-6291ef72
src: agent
touches:
  - ".github/dependabot.yml"
  - ".stignore"
  - CLAUDE.md
  - Dockerfile
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/reference/Nxt01ReferenceScreens.kt
  - Mobile apps/Momentra_next/Momentra_next/Reference/Nxt01ReferenceScreens.swift
  - admin-dashboard/README.md
  - apk/.gitignore
  - apk/.idea/.gitignore
  - apk/.idea/.name
---

## Decided
NXT-01.1 corrects Personal Pulse to the Personal V4.5 HTML pulse= composition (Money/Movement/Recovery/Coming Up/journeys/activity/chrome). Checkpoint commit 83b3d6fd selectively tracks Next hosts + nxt-00/00.1/01 without Firebase configs, keystores, or browser downloads; no push. HTML captures use Chrome/puppeteer with timeouts, not Firefox. Other reference screens remain honestly Partial except Business fail-closed. iOS Mac gates stay NOT_EXECUTED.

## Tried and ruled out
Treating DS validation chrome as complete Pulse; inventing widgets; claiming iOS visual PASS on Linux; staging google-services / GoogleService-Info / jks.

## Watch out
In the code: PersonalPulseScreen.kt/.swift; docs/implementation/nxt-01.1/; DEBUG-only SignIn entry; PREVIEW_FIXTURE banner required on Pulse.
