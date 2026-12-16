---
title: Activity Week chip uses a rolling seven-day occurredAt window
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-86264fe4
scope: repo
status: active
replaces: l-afda0963
src: agent
---

## Decided
Activity date chip Week keeps occurredAt dates inside a rolling seven-day window that ends on the local evaluation date, inclusive. Month and Year stay calendar month and calendar year. Life and Memory Week chips stay the HTML period control and are not this Activity filter. This is an implementation convention consistent with the current Personal V4.5 / PMA C-07 Activity date chip, not an explicitly documented original requirement: DOCX chapter 26 and PMA C-07 name Week without ISO-week language. The implemented contract on Android and iOS is therefore the rolling window. Fixture evaluation date 2026-12-16 keeps Coffee, Calm, and Run inside Week because Run is dated 2026-12-10.

## Tried and ruled out
Binding Week to ISO or Monday-Sunday week, which the approved authorities do not specify. Treating the first Week assertion that omitted Run as a remaining product defect after the inclusive rolling window was applied.

## Watch out
In the code: PersonalActivityFilters.kt/.swift Week branch; PersonalScreenCatalogTest.kt PersonalActivityFiltersTest Week set {Coffee, Calm, Run}. Life and Memory Week period chips remain separate from this Activity filter.
