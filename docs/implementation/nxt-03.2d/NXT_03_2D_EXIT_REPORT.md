# NXT_03_2D_EXIT_REPORT

**Package:** NXT-03.2D Personal Activity Projection  
**Previous accepted package:** NXT-03.2C PASS WITH GAPS  
**Checkpoint:** `7d2e1aeb` `fix(workers): recover isolated outbox and projection worker runtime`  
**Push:** not performed  
**NXT-03.2D committed:** no  
**NXT-04:** not started  
**Verdict:** PASS WITH GAPS

Stop for review before backlog recovery or the next phase.

## Exit criteria

| Criterion | Result |
|---|---|
| Activity architecture established | PASS — `ACTIVITY_ARCHITECTURE_DECISION.md` |
| Earlier/later Activity source discrepancy explained | PASS — `ACTIVITY_SOURCE_DISCREPANCY_REPORT.md` |
| Supported operations produce correct Activity | PASS — isolated 03.2D suite 6/0 |
| API returns persisted records | PASS — owner GET returned newly generated `EXPENSE_RECORDED` |
| Duplicates do not duplicate Activity | PASS — unique `(user_id, source_event_id)` and suite retries |
| Financial effects remain idempotent | PASS — 03.2A 7/0; worker users 1 expense / 0 refunds |
| Corrections follow the Activity contract | PASS — same row, `correctionEventId`, GET still visible |
| Ownership isolation | PASS — other-user GET empty / no leaked expense |
| Worker protections preserved | PASS — isolated identity, Redis 56381, original DB unused by workers |
| Original 498 untouched | PASS — hash `40489f42212fcb4e17f5809956b979aa` before and after |
| Business fail-closed | PASS — 501 / 501 |
| No unauthorized schema change | PASS — no migration bytes changed except V133 restored untracked after isolated work |
| Native mapping vs GET contract | PASS — existing `recentActivityId` mapping; no native edit |

## Implemented files

- `backend/api/src/modules/work/service.ts` Personal `MILESTONE_RECORDED` write
- `backend/workers/projection-worker/src/index.ts` verify-then-ACK, no Activity write
- `backend/api/tests/nxt-03.2d-personal-activity.test.ts`
- `docs/implementation/nxt-03.2d/**`

Forbidden files unchanged versus checkpoint checksums: life-expense, financial-account, V129, V130, runtime, dispatcher.

## Isolated environment

Original `momentra-test-postgres` was stopped with volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` preserved. Isolated pair:

- Postgres `momentra-nxt032d-postgres` volume `momentra_nxt032d_pgdata` on `127.0.0.1:55432`
- Redis `momentra-nxt032d-redis` `127.0.0.1:56381`
- Marker `momentra-local-disposable-wp-p21`
- Approved chain V001–V130. Ledger 127. V133 held off disk during isolated install.

After evidence, isolated containers were stopped, original Postgres was restored and healthy, V133 was restored to disk with SHA-256 `076e2ff0dcae0f2bdcf9931b296625b479e0ff967b973823e19f8e33c78887b3`, local API was restarted on port 3000 in test-DB mode against the restored disposable database, and the original outbox remained 498 PENDING / 0 PROCESSING with the original hash.

## Acceptance tests

Executed:

1. Bank expense persists — PASS
2. Activity GET returns the persisted record — PASS
3. Command retry stays deduplicated — PASS
4. Owner isolation — PASS
5. Repeated / duplicate event delivery does not duplicate Activity — PASS
6. Duplicate delivery does not create a second expense — PASS
7. Bank association remains after worker processing — PASS
8. Expense correction keeps the original Activity row — PASS
9. Refund inserts `REFUND_RECORDED` — PASS
10. Void stores payload `VOIDED` — PASS
11. GET excludes voided Activity and keeps the corrected row — PASS
12. Worker verifies Activity then ACKs — PASS (`activity_projection_verified`)
13. Worker restart keeps one Activity row and one consumer success — PASS
14. Worker restart / duplicate delivery leaves finance unchanged — PASS
15. Income, recovery/workout, mood/reflection, attention, and Personal milestones — PASS on the supported `FUTURE_GOAL` work-milestone path; LIFE_RHYTHM and FUTURE_MILESTONE POST remain 403
16. Genuine empty state and existing pagination — PASS
17. Unsupported event remains published and invents no Activity — PASS
18. Original 498 backlog untouched — PASS
19. Business fail-closed — PASS

Additional executed:

- NXT-03.2A financial-account acceptance 7/0
- Personal/Group regression combined historical 44/2
- `npx tsc --noEmit` exit 0
- Native mapping review against GET DTO
- Original hash reconfirmed after API restart

Proposed, not executed:

- Original backlog recovery
- Historical Activity backfill
- Income correction/void HTTP as a separate 03.2D acceptance case
- Worker poison case for a missing required Activity row
- NXT-03.2C worker runtime suite on Redis 56381
- Android rebuild, because native source did not change
- iOS Mac device verification
- NXT-04

## Gaps

- LIFE_RHYTHM cannot create work milestones. FUTURE_MILESTONE still 403 because default-goal creation requires `GOAL_CREATE`. Supported Personal work-milestone path is `FUTURE_GOAL`.
- Isolated leftover PENDING after regression are isolated test writes, not the original 498.
- 03.2C worker runtime suite was not re-executed on the 03.2D Redis port.
- Carry-forward defects remain open. Assertions were not weakened.
- iOS Mac remains NOT_EXECUTED.
- Personal visual fidelity, bills/budgets completeness, S7 DELETE `/me` 500, migrator checksum gap, and dirty V133 remain carry-forward.

## Carry-forward

| ID | Defect |
|---|---|
| CF-01 | S7 `DELETE /me` 500; V033 `push_token` NOT NULL |
| CF-02 | Migrator skip-by-basename checksum gap |
| CF-03 | Dirty V133 remains outside the approved checkpoint |
| CF-04 | Historical S1 Life Operations 409 |
| CF-05 | Historical S2 Life score `null !== 0` |
| CF-06 | Bills/budgets completeness unverified |
| CF-07 | Personal visual fidelity |
| CF-08 | iOS Mac NOT_EXECUTED |

## Stop

NXT-03.2D is ready for review. Do not recover the original backlog. Do not start NXT-04. Do not commit unless separately asked. Do not push.
