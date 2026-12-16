---
title: Clone rehearsal classified 498 events; 8 historical Activity gaps fail verify-then-ACK.
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-72a1d6c1
scope: repo
status: active
src: agent
touches:
  - docs/implementation/nxt-03.2d.1/EVENT_CLASSIFICATION_REPORT.md
  - docs/implementation/nxt-03.2d.1/BATCH_RECOVERY_REHEARSAL_REPORT.md
  - backend/workers/projection-worker/src/index.ts
---

## Decided
NXT-03.2D.1 rehearsed the protected 498-event outbox only on an isolated clone. Classification was 56 eligible, 8 missing authoritative Activity, 434 unsupported transport-only, 0 invalid, 0 already completed. The 56 eligible events verified Activity and then ACKed. The 434 unsupported events transport-ACKed without Activity verification and must not be counted as verified Activity outcomes. Missing Activity events were published by the dispatcher and refused by the worker. Finance and Activity hashes stayed unchanged. Original 498 PENDING hash 40489f42212fcb4e17f5809956b979aa remained untouched.

## Tried and ruled out
Processing the original backlog, fabricating historical Activity rows, manually marking consumer success, and treating transport ACK of unsupported topics as Personal Activity verification.

## Watch out
Original drain still needs separate approval. The 8 historical gaps need a separately approved Activity repair if recovery is to ACK those events. Clone pg_restore ignored 314 GRANT/POLICY errors for missing roles such as momentra_app; workers in this rehearsal used momentra_test. Dispatcher may continue polling past one batch until SIGTERM; interrupted PROCESSING claims are recovered by reclaimStaleProcessing after lock timeout. Analytics enqueue failed in isolation. Notification worker verification remains deferred.
