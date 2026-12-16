import {
  assertIsolatedRedisUrl,
  assertWorkerDatabaseIdentity,
  bootWorkerRuntime,
  logWorkerHealth,
  restoreIsolatedProcessEnv,
  snapshotIsolatedProcessEnv,
} from '../../shared/runtime';

const isolatedEnv = snapshotIsolatedProcessEnv();
const runtime = bootWorkerRuntime({ worker: 'projection-worker', requireRedis: true });

/**
 * Bounded projection consumer — records event_consumer_state only.
 * Full projection rebuild algorithms are deferred past S0.
 */
async function main(): Promise<void> {
  const { closePool, getPool, withTransaction } = await import('../../../api/src/platform/database/pool');
  restoreIsolatedProcessEnv(isolatedEnv);
  if (!process.env.REDIS_URL) {
    throw new Error('projection-worker: REDIS_URL missing after config load');
  }
  assertIsolatedRedisUrl(process.env.REDIS_URL);
  const { closeQueues, startOutboxWorker } = await import('../../../api/src/platform/queue/outbox-queue');

  await assertWorkerDatabaseIdentity(getPool());
  logWorkerHealth(runtime, { queue: 'momentra-outbox' });

  async function markConsumerProcessed(domainEventId: string, outboxEventId: string): Promise<void> {
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO events.event_consumer_state (
           consumer_code, domain_event_id, status, started_at, completed_at, attempt_count
         ) VALUES ('PROJECTION_WORKER', $1, 'SUCCEEDED', now(), now(), 1)
         ON CONFLICT (consumer_code, domain_event_id) DO UPDATE SET
           status = 'SUCCEEDED',
           completed_at = now(),
           attempt_count = events.event_consumer_state.attempt_count + 1,
           updated_at = now()`,
        [domainEventId]
      );
      console.log(
        JSON.stringify({
          level: 'info',
          worker: 'projection-worker',
          outboxEventId,
          domainEventId,
          msg: 'consumer_ack_bounded',
        })
      );
    });
  }

  console.log(JSON.stringify({ level: 'info', worker: 'projection-worker', msg: 'started' }));

  const worker = startOutboxWorker(async (job) => {
    const started = Date.now();
    await markConsumerProcessed(job.data.domainEventId, job.data.outboxEventId);
    console.log(
      JSON.stringify({
        level: 'info',
        worker: 'projection-worker',
        msg: 'job_done',
        durationMs: Date.now() - started,
        topic: job.data.topicCode,
      })
    );
  });

  if (!worker) {
    throw new Error('projection-worker: REDIS_URL is required for BullMQ startup');
  }

  worker.on('failed', (job, err) => {
    console.error(
      JSON.stringify({
        level: 'error',
        worker: 'projection-worker',
        jobId: job?.id,
        err: String(err),
      })
    );
  });

  const shutdown = async (signal: string) => {
    console.log(JSON.stringify({ level: 'info', worker: 'projection-worker', msg: 'shutdown', signal }));
    await worker.close();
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
