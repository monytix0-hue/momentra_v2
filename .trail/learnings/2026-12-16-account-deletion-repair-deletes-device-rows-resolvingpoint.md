---
title: Account deletion repair deletes device rows instead of nulling V033 push_token
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-62394294
scope: repo
status: active
src: agent
touches:
  - backend/api/src/modules/account/service.ts
  - backend/api/src/api/v1/router.ts
  - backend/api/src/api/middleware/auth.ts
  - backend/api/tests/nxt-03.2b.2-account-deletion.test.ts
  - docs/implementation/nxt-03.2b.2/ACCOUNT_DELETION_CONTRACT.md
---

## Decided
NXT-03.2B.2 repaired historical S7 DELETE /v1/me HTTP 500 by deleting the authenticated user's platform.user_device rows. V033 keeps push_token TEXT NOT NULL, so writing NULL is not a valid repair. revokeDevice remains the live per-device sign-out path and still keeps the token. DELETE /v1/me now runs in one transaction, and authenticated access after status DELETED returns 401. Financial accounts, expenses, refunds, Activity, budgets, bills, and goals stay on the tombstone UUID. Shared Group records stay for other members. Isolated S7 returned 10/10 after the repair. The original 498 PENDING hash 40489f42212fcb4e17f5809956b979aa was restored unchanged.

## Tried and ruled out
Making push_token nullable, rewriting historical V033 SQL, placeholder tokens, suppressing the NOT NULL error, returning deletion success after a required write failed, and processing the original 498-event backlog.

## Watch out
S7 and deletion suites hang if leftover REDIS_URL points at a stopped isolated Redis. 03.2D needs isolated Redis and matching MOMENTRA_WORKER_REDIS_PORT. Node's test runner can hang after a passing 03.2D suite unless --test-force-exit is used. S1 409 and S2 null !== 0 remain historical defects.
