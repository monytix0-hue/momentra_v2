# CHECKPOINT_REPORT

**Package:** NXT-03.2B.2  
**Previous accepted package:** NXT-03.2D.1 PASS WITH GAPS  
**Preserved previous HEAD:** `e16ab56c`  
**Checkpoint commit:** `cd444deea649ac70d24eadb9e65296eb3e0db115`  
**Message:** `docs(outbox): record isolated historical event recovery rehearsal`  
**Push:** not performed

## Selective commit

Committed NXT-03.2D.1 documentation, verified rehearsal evidence, and the extended Trail learning. Unrelated dirty native/worktree paths stayed unstaged. Untracked V133 stayed untracked.

## Learning

Title: Clone rehearsal classified 498 events; 8 historical Activity gaps fail verify-then-ACK.

The learning now distinguishes:

- 56 eligible events verified Activity, then ACK
- 434 unsupported events transport-ACKed without Activity verification
- 8 missing Activity events fail verify-then-ACK

## Original backlog at checkpoint

| Check | Result |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| Hash | `40489f42212fcb4e17f5809956b979aa` |

Original container `momentra-test-postgres` was later stopped for isolated 03.2B.2 work. Volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` was preserved. Original backlog was not processed.

## Carry-forward still deferred

- 434 unsupported event routing decisions
- 8 historical Activity gaps
- 314 GRANT/POLICY restore errors
- Analytics enqueue failure
- Notification worker verification
- Original drain remains unapproved
