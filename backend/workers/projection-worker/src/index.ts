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
 * Bounded projection consumer.
 * Command transactions own Personal Activity persistence.
 * This worker verifies the required Activity outcome, then records consumer completion.
 * It does not insert or update projection.recent_activity.
 * Full projection rebuild algorithms remain deferred past S0.
 */
const CREATE_ACTIVITY_TOPICS = new Set([
  'PERSONALEXPENSECREATED',
  'INCOMERECORDED',
  'LIFEOBSERVATIONRECORDED',
  'ATTENTIONCAPTURED',
  'LIFEOPSADJUSTED',
  'LIFESTYLEACTIVITYRECORDED',
  'RELATIONSHIPACTIVITYRECORDED',
  'FUTUREITEMRECORDED',
  'MILESTONECREATED',
]);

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

  async function verifyRequiredActivity(
    client: import('pg').PoolClient,
    domainEventId: string,
    topicCode: string
  ): Promise<'verified' | 'transport_only'> {
    const event = await client.query<{
      event_name: string;
      domain_code: string;
      actor_user_id: string;
      payload: Record<string, unknown> | null;
    }>(
      `SELECT event_name, domain_code, actor_user_id, payload
       FROM events.domain_event
       WHERE domain_event_id = $1`,
      [domainEventId]
    );
    const row = event.rows[0];
    if (!row) {
      throw new Error(`activity_projection_incomplete: domain event ${domainEventId} missing`);
    }
    const topic = (topicCode || row.event_name).toUpperCase();
    const payload = row.payload ?? {};

    if (topic === 'MILESTONECREATED' && row.domain_code !== 'PERSONAL') {
      return 'transport_only';
    }

    if (CREATE_ACTIVITY_TOPICS.has(topic)) {
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1 AND source_event_id = $2`,
        [row.actor_user_id, domainEventId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: ${topic} missing recent_activity for ${domainEventId}`);
      }
      return 'verified';
    }

    if (topic === 'PERSONALEXPENSECONTEXTCHANGED') {
      const expenseId = String(payload.expenseId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1
           AND activity_payload->>'expenseId' = $2
           AND activity_payload->>'correctionEventId' = $3`,
        [row.actor_user_id, expenseId, domainEventId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: expense correction Activity missing for ${expenseId}`);
      }
      return 'verified';
    }

    if (topic === 'PERSONALEXPENSEMOODSET') {
      const expenseId = String(payload.expenseId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1 AND activity_payload->>'expenseId' = $2`,
        [row.actor_user_id, expenseId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: expense mood Activity missing for ${expenseId}`);
      }
      return 'verified';
    }

    if (topic === 'PERSONALEXPENSEVOIDED') {
      const expenseId = String(payload.expenseId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1
           AND activity_payload->>'expenseId' = $2
           AND COALESCE(activity_payload->>'status', 'POSTED') = 'VOIDED'`,
        [row.actor_user_id, expenseId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: voided expense Activity missing for ${expenseId}`);
      }
      return 'verified';
    }

    if (topic === 'INCOMEUPDATED') {
      const incomeId = String(payload.incomeId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1 AND activity_payload->>'incomeId' = $2`,
        [row.actor_user_id, incomeId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: income Activity missing for ${incomeId}`);
      }
      return 'verified';
    }

    if (topic === 'INCOMEVOIDED') {
      const incomeId = String(payload.incomeId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1
           AND activity_payload->>'incomeId' = $2
           AND COALESCE(activity_payload->>'status', 'POSTED') = 'VOIDED'`,
        [row.actor_user_id, incomeId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: voided income Activity missing for ${incomeId}`);
      }
      return 'verified';
    }

    if (topic === 'LIFESTYLEACTIVITYVOIDED' || topic === 'RELATIONSHIPACTIVITYVOIDED') {
      const activityId = String(payload.activityId ?? '');
      const found = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM projection.recent_activity
         WHERE user_id = $1
           AND activity_payload->>'activityId' = $2
           AND COALESCE(activity_payload->>'status', 'POSTED') = 'VOIDED'`,
        [row.actor_user_id, activityId]
      );
      if (Number(found.rows[0]?.n ?? '0') < 1) {
        throw new Error(`activity_projection_incomplete: voided activity missing for ${activityId}`);
      }
      return 'verified';
    }

    return 'transport_only';
  }

  async function markConsumerProcessed(
    domainEventId: string,
    outboxEventId: string,
    topicCode: string
  ): Promise<void> {
    await withTransaction(async (client) => {
      const outcome = await verifyRequiredActivity(client, domainEventId, topicCode);
      if (outcome === 'verified') {
        console.log(
          JSON.stringify({
            level: 'info',
            worker: 'projection-worker',
            outboxEventId,
            domainEventId,
            topic: topicCode,
            msg: 'activity_projection_verified',
          })
        );
      }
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
          activityVerified: outcome === 'verified',
        })
      );
    });
  }

  console.log(JSON.stringify({ level: 'info', worker: 'projection-worker', msg: 'started' }));

  const worker = startOutboxWorker(async (job) => {
    const started = Date.now();
    await markConsumerProcessed(job.data.domainEventId, job.data.outboxEventId, job.data.topicCode);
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
