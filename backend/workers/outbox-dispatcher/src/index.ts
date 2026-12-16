import { randomUUID } from 'crypto';
import {
  assertIsolatedRedisUrl,
  assertWorkerDatabaseIdentity,
  bootWorkerRuntime,
  logWorkerHealth,
  restoreIsolatedProcessEnv,
  snapshotIsolatedProcessEnv,
} from '../../shared/runtime';

const isolatedEnv = snapshotIsolatedProcessEnv();
const runtime = bootWorkerRuntime({ worker: 'outbox-dispatcher', requireRedis: true });

async function main(): Promise<void> {
  const { closePool, getPool } = await import('../../../api/src/platform/database/pool');
  restoreIsolatedProcessEnv(isolatedEnv);
  if (!process.env.REDIS_URL) {
    throw new Error('outbox-dispatcher: REDIS_URL missing after config load');
  }
  assertIsolatedRedisUrl(process.env.REDIS_URL);
  const {
    claimOutboxBatch,
    dispatchOneOutboxEvent,
    logOutboxStatusCounts,
    reclaimStaleProcessing,
    requeueFailedWithBackoff,
  } = await import('../../../api/src/platform/queue/outbox-dispatch');
  const { closeQueues } = await import('../../../api/src/platform/queue/outbox-queue');

  const POLL_MS = parseInt(process.env.OUTBOX_POLL_MS ?? '2000', 10);
  const BATCH_SIZE = parseInt(process.env.OUTBOX_BATCH_SIZE ?? '10', 10);
  const LOCK_TIMEOUT_SEC = parseInt(process.env.OUTBOX_LOCK_TIMEOUT_SEC ?? '300', 10);
  const WORKER_ID = process.env.OUTBOX_WORKER_ID ?? `outbox-${randomUUID().slice(0, 8)}`;

  const analyticsFailRef = { value: 0 };
  let loggedNoRedisSkip = false;
  let stopping = false;

  await assertWorkerDatabaseIdentity(getPool());
  logWorkerHealth(runtime, { workerId: WORKER_ID, queue: 'momentra-outbox' });

  async function dispatchBatch(): Promise<number> {
    const rows = await claimOutboxBatch(BATCH_SIZE, WORKER_ID);
    let published = 0;
    for (const row of rows) {
      const result = await dispatchOneOutboxEvent(row, {
        workerId: WORKER_ID,
        analyticsFailCountRef: analyticsFailRef,
      });
      if (result.outcome === 'published') {
        published += 1;
        if (result.analyticsFailed) {
          console.log(
            JSON.stringify({
              level: 'warn',
              worker: 'outbox-dispatcher',
              msg: 'analytics_enqueue_failed',
              eventId: row.outbox_event_id,
              analyticsEnqueueFailCount: analyticsFailRef.value,
            })
          );
        }
        console.log(
          JSON.stringify({
            level: 'info',
            worker: 'outbox-dispatcher',
            eventId: row.outbox_event_id,
            topic: row.topic_code,
            bullmq: true,
            analytics: result.analytics ?? false,
          })
        );
      } else if (result.outcome === 'pending_no_redis') {
        if (!loggedNoRedisSkip) {
          loggedNoRedisSkip = true;
          console.log(
            JSON.stringify({
              level: 'warn',
              worker: 'outbox-dispatcher',
              msg: 'outbox_enqueue_skipped_no_redis',
              hint: 'Left PENDING; will retry when REDIS_URL is available',
            })
          );
        }
      } else {
        console.error(
          JSON.stringify({
            level: 'error',
            worker: 'outbox-dispatcher',
            eventId: row.outbox_event_id,
            msg: 'dispatch_failed',
          })
        );
      }
    }
    return published;
  }

  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(JSON.stringify({ level: 'info', worker: 'outbox-dispatcher', msg: 'shutdown', signal }));
    await closeQueues();
    await closePool();
    process.exit(0);
  };
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  console.log(
    JSON.stringify({
      level: 'info',
      worker: 'outbox-dispatcher',
      msg: 'started',
      workerId: WORKER_ID,
      lockTimeoutSec: LOCK_TIMEOUT_SEC,
    })
  );
  let ticks = 0;
  while (!stopping) {
    try {
      await reclaimStaleProcessing(LOCK_TIMEOUT_SEC);
      await requeueFailedWithBackoff();
      const count = await dispatchBatch();
      ticks += 1;
      if (ticks % 30 === 0) {
        await logOutboxStatusCounts(analyticsFailRef.value);
      }
      if (count === 0) {
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
    } catch (e) {
      console.error(JSON.stringify({ level: 'error', worker: 'outbox-dispatcher', err: String(e) }));
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }
}

main().catch(async (e) => {
  console.error(e);
  try {
    const { closePool } = await import('../../../api/src/platform/database/pool');
    await closePool();
  } catch {
    // Pool may never have opened.
  }
  process.exit(1);
});
