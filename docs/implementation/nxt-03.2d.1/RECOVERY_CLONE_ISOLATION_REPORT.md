# RECOVERY_CLONE_ISOLATION_REPORT

**Package:** NXT-03.2D.1  
**Original backlog processed:** no  
**Production infrastructure:** not accessed

## Isolation topology

| Role | Identity |
|---|---|
| Original Postgres | `momentra-test-postgres`, volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`, stopped during clone work |
| Recovery clone Postgres | `momentra-nxt032d1-postgres`, volume `momentra_nxt032d1_pgdata`, `127.0.0.1:55432` |
| Isolated Redis | `momentra-nxt032d1-redis`, `127.0.0.1:56382` |
| Queue namespace | `momentra-outbox` |
| Worker Redis port env | `MOMENTRA_WORKER_REDIS_PORT=56382` |
| Database | `momentra_wp_p21_test` / user `momentra_test` |
| Disposable marker | `momentra-local-disposable-wp-p21` |
| Clone postmaster start | `2026-12-16 08:54:23.691992+00` |

Approved disposable hosts remain `127.0.0.1` / `localhost`. Redis 6379 and leftover 56379 were not used. Prior packages used 56380 and 56381; this rehearsal used a new isolated Redis on 56382.

## Verification

| Check | Result |
|---|---|
| Clone database identity | `momentra_wp_p21_test` / `momentra_test` |
| Disposable marker | `momentra-local-disposable-wp-p21` |
| Connection target | clone `127.0.0.1:55432` only |
| Redis isolation | `127.0.0.1:56382`, `PING` = `PONG`, DBSIZE 0 before workers |
| Queue namespace | `momentra-outbox` |
| Worker health | `databasePort` 55432, `redisPort` 56382, isolation true |
| Original container during rehearsal | exited; volume preserved |
| Original snapshot SHA-256 | `39eb9adb49e7bdb632d5abecbd1a547a06cab2c5f17306b37edc0ea4b9abed0a` unchanged after restore and after rehearsal |
| Clone outbox hash before rehearsal | `40489f42212fcb4e17f5809956b979aa` |
| Clone PENDING before rehearsal | 498 |
| API port 3000 during snapshot | free after pause |

Evidence: `evidence/env/03_*`, `evidence/env/04_clone_marker.txt`, `evidence/outbox/01_clone_*`, `evidence/outbox/02_clone_*`, `evidence/redis/00_*`, `evidence/runtime/00_worker_env_identity.txt`, `evidence/runtime/01_wave1_*_health.txt`.

Worker health logs, redacted of URLs:

```
databaseHost=127.0.0.1 databasePort=55432 databaseName=momentra_wp_p21_test databaseUser=momentra_test
redisHost=127.0.0.1 redisPort=56382 queue=momentra-outbox
```

`momentra_test` is superuser on the disposable clone and has SELECT/INSERT on outbox, consumer state, and Activity tables. Evidence: `evidence/sql/02_clone_worker_privileges.txt`.

## Restore completeness

`pg_restore --no-owner` ignored 314 errors. The failures are GRANT / POLICY statements for roles that do not exist on the fresh clone, including `momentra_app`. Data identity, 498 PENDING, outbox hash, expense counts, Activity census, and consumer-state emptiness matched the original snapshot. Workers in this rehearsal connect as `momentra_test`, not `momentra_app`.

Evidence: `evidence/snapshot/01_pg_restore.log`.

## Clone baseline before workers

- PENDING 498 / PROCESSING 0 / attempt_sum 0
- Consumer state empty
- Expenses 74, refunds 8, accounts 71, movements 4
- Account hash `05cfbf11efc36cc1e60423e0b528fba4`
- Expense hash `c84aea69189d16310c1ea2c680a25a78`
- Activity hash `99e8334cd06bb1e00053257a01833f84`
- Movement hash `b8d936d201f366ee3575fab62372413f`
- Account opening-balance hash `094dbcfa7dfe63580b7641c772aa5143`
- Duplicate `(user_id, source_event_id)` Activity pairs: 0
- Refunds missing original expense: 0
- Posted Personal non-refund expenses without account: 0

## After evidence capture

Isolated workers stopped. Isolated Redis stopped. Clone Postgres stopped after original restore so `127.0.0.1:55432` could return to the original container. Clone volume `momentra_nxt032d1_pgdata` was not deleted.

## Stop

Workers must not be started against the restored original database without a separate original-drain approval.
