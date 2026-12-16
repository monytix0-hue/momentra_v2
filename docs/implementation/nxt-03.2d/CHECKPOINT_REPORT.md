# CHECKPOINT_REPORT — NXT-03.2C → NXT-03.2D

**Previous accepted package:** NXT-03.2C PASS WITH GAPS  
**This checkpoint:** `7d2e1aebe567f9fb75a41a2a1188bfc3c150f33c`  
**Message:** `fix(workers): recover isolated outbox and projection worker runtime`  
**Branch:** `business-v4-clean`  
**Push:** not performed

NXT-03.2D starts only after this local checkpoint. NXT-03.2D source changes stay uncommitted until review.

## Staged contents

Verified against `docs/implementation/nxt-03.2c/BACKEND_WRITE_ALLOWLIST.md`.

| Path | Role |
|---|---|
| `backend/workers/shared/runtime.ts` | Fail-closed isolation, disposable DB identity, isolated Redis checks |
| `backend/workers/outbox-dispatcher/src/index.ts` | Isolated boot, dispatch, SIGTERM shutdown |
| `backend/workers/projection-worker/src/index.ts` | Isolated boot, ACK-only consume at checkpoint time |
| `backend/workers/notification-worker/src/index.ts` | Shared env load only |
| `backend/workers/analytics-worker/src/index.ts` | Shared env load only |
| `backend/workers/scheduler/src/index.ts` | Shared env load only |
| `backend/workers/memory-worker/src/index.ts` | Shared env load only |
| `backend/api/tests/nxt-03.2c-worker-runtime.test.ts` | Isolated worker acceptance tests |
| `docs/implementation/nxt-03.2c/**` | Reports and evidence, including force-added gitignored logs |

Staged file count: 73. Insertions 2958, deletions 150.

Checksums at checkpoint:

| File | SHA-256 |
|---|---|
| `backend/workers/shared/runtime.ts` | `e76f4451c57afdd51a1f359684b582777e9fee975ce2504ba79eb7a8b3ca7dcc` |
| `backend/workers/outbox-dispatcher/src/index.ts` | `9cef1f539deddb3c830bf83bce85ee48c5124f203de42965d7ea355cfb69f027` |
| `backend/workers/projection-worker/src/index.ts` | `963de79960e4f346b609f3481d26ec541d23446944b05ed4715e64a82d56e249` |
| `backend/api/tests/nxt-03.2c-worker-runtime.test.ts` | `e39e1087e53dc8ffc1663690691aa6b23663b919c7b7017033fe4a4ddf06f062` |
| V129 | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` |
| V130 | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` |

## Excluded from the checkpoint

- Dirty `frds/migrations/group/V133__planning_item_packing_fields.sql`
- V131 and V132
- `frds/migrations/README.md` and other unrelated dirty files
- Credentials, `.env`, local configuration
- Generated binaries
- Native apps
- NXT-03.2D documentation and Activity implementation

## Original backlog at checkpoint start

Database: original `momentra-test-postgres` / `momentra_wp_p21_test`  
Volume: `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`  
Identity: `momentra_test` / marker `momentra-local-disposable-wp-p21`

| Check | Value |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| Total | 498 |
| attempt_sum | 0 |
| id/status/attempt hash | `40489f42212fcb4e17f5809956b979aa` |

Hash method: `md5(string_agg(outbox_event_id::text || ':' || status || ':' || attempt_count::text, ',' ORDER BY outbox_event_id))`.

Evidence: `evidence/outbox/00_original_*`, `evidence/checkpoint/*`.

## Trail learning

Saved as instructed:

> Worker runtime recovery is independently verified; ACK-only projection completion does not establish Activity projection correctness.

Team Trail: [learning](https://team.trailhq.com/app/learning/?w=resolving-s-team&id=7aea7845-e1a9-452c-acd7-ffbc97c998a7&as=a07e172a-8921-4558-8d1f-170d972a8f7c)  
Repo note: `.trail/learnings/2026-12-16-worker-runtime-recovery-is-independently-verified-resolvingpoint.md` remains uncommitted with later NXT-03.2D work, because this checkpoint was limited to the 03.2C allowlist.

## Git state after commit

```
7d2e1aeb fix(workers): recover isolated outbox and projection worker runtime
```
