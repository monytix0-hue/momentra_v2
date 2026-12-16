# CHECKPOINT_REPORT — NXT-03.2D → NXT-03.2D.1

**Previous accepted package:** NXT-03.2D PASS WITH GAPS  
**Prior HEAD preserved then checkpointed:** `7d2e1aeb`  
**This checkpoint:** `e16ab56cd1a63af25135cc20a0835117cb07a67e`  
**Message:** `fix(personal): verify authoritative Activity writes before worker acknowledgement`  
**Branch:** `business-v4-clean`  
**Push:** not performed  
**NXT-03.2D.1 committed:** no  
**NXT-04:** not started

Evidence: `evidence/checkpoint/00_head.txt`, `evidence/checkpoint/01_commit_stat.txt`.

## Staged contents

Selective local commit of NXT-03.2D implementation, acceptance tests, documentation, evidence, and Trail notes.

| Path | Role |
|---|---|
| `backend/workers/projection-worker/src/index.ts` | Verify-then-ACK. No `recent_activity` write |
| `backend/api/src/modules/work/service.ts` | Personal `MILESTONE_RECORDED` on supported `FUTURE_GOAL` path |
| `backend/api/tests/nxt-03.2d-personal-activity.test.ts` | Activity acceptance suite |
| `docs/implementation/nxt-03.2d/**` | Reports and evidence, including force-added gitignored logs |
| `.trail/learnings/2026-12-16-personal-activity-is-command-side-authoritative-resolvingpoint.md` | Required Trail learning `l-7f3b842a` |
| `.trail/learnings/2026-12-16-worker-runtime-recovery-is-independently-verified-resolvingpoint.md` | Prior 03.2C learning retained with the checkpoint |

Staged file count: 121. Insertions 3991, deletions 4.

Checksums at this checkpoint:

| File | SHA-256 |
|---|---|
| `backend/workers/projection-worker/src/index.ts` | `6210849a22688fe34b748d55c1ff6bda1a371ff250bb57d26aad642ff40d49ef` |
| `backend/api/src/modules/work/service.ts` | `0b0bf48b1a5c27d19cb645bfa4d5e8065a5e9d12eefc2226864fc0bff8d57df9` |
| `backend/api/tests/nxt-03.2d-personal-activity.test.ts` | `251ae06f651b27dd22da00755d91091c6ea9743a400ff0ea4b1650d21c319321` |
| `backend/workers/shared/runtime.ts` | `e76f4451c57afdd51a1f359684b582777e9fee975ce2504ba79eb7a8b3ca7dcc` |
| `backend/workers/outbox-dispatcher/src/index.ts` | `9cef1f539deddb3c830bf83bce85ee48c5124f203de42965d7ea355cfb69f027` |

## Trail learning saved

`Personal Activity is command-side authoritative; workers verify expected Activity outcomes before acknowledgement and do not write recent_activity.`

## Excluded from the checkpoint

Dirty V133 remains untracked: `frds/migrations/group/V133__planning_item_packing_fields.sql`.  
No dirty V131/V132 names were present at checkpoint review.  
Credentials, local configuration, generated binaries, native app dirty trees, and unrelated dirty paths were not staged.  
NXT-03.2D.1 rehearsal reports are uncommitted pending review.

## Architecture lock for this rehearsal

NXT-03.2D.1 did not change Activity architecture:

- Command-side authoritative Activity writes
- Worker verify-then-ACK
- No competing Activity writers
- No worker INSERT or UPDATE of `projection.recent_activity`
- `MILESTONE_RECORDED` on the supported `FUTURE_GOAL` path
- Financial account association correctness
- Refund association correctness
- Worker isolation protections
- Business fail-closed behavior

## Stop

Do not push. Do not process the original 498-event backlog. Do not start NXT-04.
