---
title: Itemized sale HSN/GST prefill from catalogue + lookup
author: Resolvingpoint-dot
date: 2026-12-01
branch: feat/business-v4-greenfield
cost: { minutes: 29, tokens: 284037 }
id: l-19d84037
scope: repo
status: active
src: agent
touches:
  - founder/investor-deck-v3/build.cjs
  - design/tokens/README.md
  - design/momentra-official-logo.png
---

## Decided
Itemized capture prefills HSN + GST from merged tableMasters + projection masters because projection-only masters often omit tax fields on EVENT duplicates. Manual HSN uses Create-SKU searchHsn typeahead so GST rate fills on pick the same way as catalogue create.

## Watch out
PRODUCT LOV/browser must call applyProductMasterPrefill after merge resolve; otherwise a pick before mergeProductLovCommercial finishes leaves empty HSN/GST.
