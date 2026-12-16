# WORKER_DEPENDENCY_CLOSURE

**Package:** NXT-03.2C  
**Minimum recovered closure for isolated outbox + projection runtime**

## Closure

```
outbox-dispatcher
  -> api/src/platform/database/pool.ts
  -> api/src/platform/queue/outbox-dispatch.ts
       -> api/src/platform/database/pool.ts
       -> api/src/platform/queue/outbox-queue.ts
       -> api/src/platform/queue/analytics-queue.ts
       -> api/src/platform/queue/notification-queue.ts
       -> api/src/platform/notifications/allowlist.ts
       -> api/src/platform/redis/client.ts
  -> api/src/platform/config.ts
  -> api/src/platform/database/test-database-safety.ts

projection-worker
  -> api/src/platform/database/pool.ts
  -> api/src/platform/queue/outbox-queue.ts
       -> bullmq
       -> REDIS_URL
```

Shared packages: `pg`, `bullmq`, `ioredis`, `dotenv`, `tsx`.

## Source identity

| Module | Live path | Verified source | SHA-256 |
|---|---|---|---|
| pool | `backend/api/src/platform/database/pool.ts` | HEAD `backend/typescript/src/platform/database/pool.ts` | `f4ac6153c943090b4ad47537739ad7c61ff0776a761bb980d01fdcc1f0b7d280` |
| outbox-dispatch | `backend/api/src/platform/queue/outbox-dispatch.ts` | HEAD typescript twin | `5ae01c0a922f0442e25d2453b2ccc0a412f0b2c08b47787707d5fc4746b06cdc` |
| outbox-queue | `backend/api/src/platform/queue/outbox-queue.ts` | HEAD typescript twin | `70cdd35b4e28ab6846f70aecd0d6e6a06cd25f0bf203a4f290ad522051802f99` |
| redis client | `backend/api/src/platform/redis/client.ts` | HEAD typescript twin | `a6c7c16eeba43aad0f096670d9f633b5413567cc88b222df491c200d36ffaeba` |

These live files already exist. Recovery does not restore `backend/typescript/src`.

## Out of this closure

- Notification / scheduler / analytics / memory workers
- Activity projector implementation
- `backend/intelligence-api`
- PMA application services
- Business runtime enablement
- Original 498 PENDING database

## Runtime closure added by this package

Fail-closed worker startup must prove:

- disposable database identity
- isolated local Redis
- required `REDIS_URL`
- refusal to load production `.env` while test-database mode is required

That validation is worker runtime recovery. It does not replace the verified outbox/projection architecture.
