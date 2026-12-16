---
title: Personal Activity is command-side authoritative; workers verify expected Activity outcomes before acknowledgement and do not write recent_activity.
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-7f3b842a
scope: repo
status: active
src: agent
touches:
  - backend/workers/projection-worker/src/index.ts
---

## Decided
Personal Activity persistence for newly posted supported commands is the command transaction. The projection worker verifies the expected Activity outcome, then acknowledges. It does not INSERT or UPDATE projection.recent_activity. Personal MILESTONE_RECORDED is written on the supported FUTURE_GOAL path. ACK-only consumer success is still not Activity correctness unless verification passed.

## Tried and ruled out
A competing worker Activity writer, historical Activity backfill during 03.2D, treating consumer_ack_bounded as projection correctness, inventing Activity for TRANSFER/SAVINGS_DEPOSIT, and enabling FUTURE_MILESTONE GOAL_CREATE so work milestones could post.

## Watch out
Historical 498 PENDING events whose commands never wrote Activity will fail verify-then-ACK. Do not fabricate Activity rows or drain the original backlog without separate approval. LIFE_RHYTHM and FUTURE_MILESTONE POST /milestones remain 403 under current capabilities.
