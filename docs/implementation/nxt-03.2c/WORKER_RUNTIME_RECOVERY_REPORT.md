# WORKER_RUNTIME_RECOVERY_REPORT

**Package:** NXT-03.2C  
**Checkpoint:** `eb0fc76f`  
**Worker runtime verdict:** PASS for isolated recovery  
**Activity projection verdict:** incomplete, reported separately  
**Worker source commit:** uncommitted pending review

## Recovery source

Live `backend/api` platform modules were already byte-identical to HEAD `backend/typescript` for pool, outbox dispatch, outbox queue, and Redis client. No `backend/typescript` tree was restored. No replacement outbox architecture was invented.

Recovered runtime files:

| File | Role | SHA-256 |
|---|---|---|
| `backend/workers/shared/runtime.ts` | fail-closed isolation, Redis port checks, health identity | `e76f4451c57afdd51a1f359684b582777e9fee975ce2504ba79eb7a8b3ca7dcc` |
| `backend/workers/outbox-dispatcher/src/index.ts` | isolated boot, dispatch loop, SIGTERM shutdown | `9cef1f539deddb3c830bf83bce85ee48c5124f203de42965d7ea355cfb69f027` |
| `backend/workers/projection-worker/src/index.ts` | isolated boot, ACK-only consume, BullMQ close on shutdown | `963de79960e4f346b609f3481d26ec541d23446944b05ed4715e64a82d56e249` |

Notification, analytics, scheduler, and memory workers now call shared `loadWorkerEnv()` so a mistaken isolated start cannot silently load production `.env`. Those workers were not started.

## Fail-closed startup

Workers require:

- `MOMENTRA_WORKER_ISOLATION=1`
- `MOMENTRA_REQUIRE_TEST_DB=1`
- approved disposable database URL and instance marker
- `REDIS_URL` on `127.0.0.1` with port `MOMENTRA_WORKER_REDIS_PORT`

Missing isolation exits 1 with `MOMENTRA_WORKER_ISOLATION=1 is required; refusing silent production defaults`. Evidence: `evidence/runtime/03_missing_isolation.log`

Missing Redis exits 1 with `projection-worker: REDIS_URL is required`. Evidence: `evidence/runtime/04_missing_redis.log`

Redis `6379` and leftover `56379` are refused. Evidence: `evidence/runtime/05_refuse_redis_6379.log`, `evidence/runtime/05b_refuse_redis_56379.log`

`backend/api/src/platform/config.ts` still dotenv-loads `backend/.env`. Isolated workers snapshot isolation env before that import and restore it afterwards so Redis and test-database targets cannot be rewritten. Health logs after startup still showed `databasePort: 55432` and `redisPort: 56380`.

Workers have no local `node_modules`. Runtime package resolution used `NODE_PATH=backend/api/node_modules`, the verified package location already used by `npm run worker:*`.

## Compilation and imports

- `backend/api` `npx tsc --noEmit` passed. Evidence: `evidence/runtime/01_api_tsc.txt`
- Recovered worker sources bundled with esbuild `--packages=external`. Evidence: `evidence/runtime/01_worker_compile.txt`
- Import smoke is the successful worker start against live `backend/api` modules.

## Startup, health, shutdown, restart

Dispatcher and projection started against the isolated pair, logged `worker_health`, then exited 0 on SIGTERM with `"msg":"shutdown"`.

Evidence:

- `evidence/runtime/06_dispatcher_startup_shutdown.log`
- `evidence/runtime/07_projection_startup_shutdown.log`
- `evidence/runtime/08_dispatcher_restart.log`
- `evidence/runtime/09_projection_restart.log`

Health identity from the first dispatcher start:

```
databaseHost 127.0.0.1
databasePort 55432
databaseName momentra_wp_p21_test
databaseUser momentra_test
redisHost 127.0.0.1
redisPort 56380
queue momentra-outbox
```

## Connectivity

Isolated Postgres identity and Redis PONG are recorded in `evidence/env/03_isolated_identity.txt` and `evidence/redis/00_isolated_redis_ping.txt`. Acceptance tests 3–4 passed.

## Not started

Notification, scheduler, analytics, and memory workers stayed stopped. Notification recovery can send FCM for queued events.

## Production

Production databases and production Redis were not used. Ordinary `DATABASE_URL` in `backend/.env` was not the worker target.
