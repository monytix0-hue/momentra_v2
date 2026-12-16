# LOCAL_REDIS_ISOLATION_REPORT

**Package:** NXT-03.2C  
**Isolated Redis:** `momentra-nxt032c-redis` on `127.0.0.1:56380`  
**Queue namespace:** BullMQ prefix `bull:momentra-*` on that instance only

## Other Redis processes left unused

| Process | Bind | Used by recovered workers |
|---|---|---|
| `omniroute-redis` | container `6379/tcp`, not published as Momentra queue | no |
| leftover `momentra-nxt032-redis` | `127.0.0.1:56379` | no |
| leftover `momentra-wp-p29-redis` | exited | no |

Recovered workers refused `REDIS_URL` ports `6379` and `56379` because `MOMENTRA_WORKER_REDIS_PORT=56380`.

## Isolated Redis identity

Evidence: `evidence/redis/00_isolated_redis_container.txt`, `evidence/redis/00_isolated_redis_info.txt`, `evidence/redis/00_isolated_redis_ping.txt`

| Check | Result |
|---|---|
| Container | `momentra-nxt032c-redis` |
| Host publish | `127.0.0.1:56380` |
| Image | `redis:7-alpine` |
| Version | `7.4.12` |
| PING | `PONG` |

After isolated worker tests, keys were BullMQ `momentra-outbox` jobs plus `bull:momentra-notifications:meta` from dispatcher fan-out metadata. Evidence: `evidence/redis/01_isolated_queue_keys.txt`, `evidence/redis/01_isolated_keyspace.txt`

Notification worker itself was not started. Leftover Redis on 56379 stayed up and unused by recovered workers. Evidence: `evidence/redis/01_leftover_56379_still_up.txt`

## Worker connection targets

Health logs showed workers connecting to Redis `127.0.0.1:56380` and Postgres `127.0.0.1:55432` / `momentra_wp_p21_test`. The original backlog database was stopped during that window.

After evidence, isolated Redis was stopped. Volume/container remain for review. Original Postgres was restored to `127.0.0.1:55432`.
