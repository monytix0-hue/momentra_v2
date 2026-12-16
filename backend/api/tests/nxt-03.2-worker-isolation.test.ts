/**
 * Isolated worker verification against a cloned disposable database.
 * Must not run against the shared pending-event backlog database.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import {
  claimOutboxBatch,
  dispatchOneOutboxEvent,
} from '../src/platform/queue/outbox-dispatch';
import { closePool } from '../src/platform/database/pool';
import { closeQueues, startOutboxWorker } from '../src/platform/queue/outbox-queue';

const isolation = process.env.NXT032_WORKER_ISOLATION === '1';
const cloneUrl = process.env.NXT032_WORKER_DATABASE_URL?.trim() ?? '';

describe('NXT-03.2 worker isolation', { skip: !isolation }, () => {
  it('refuses the shared disposable backlog database', () => {
    assert.ok(cloneUrl, 'NXT032_WORKER_DATABASE_URL is required');
    assert.equal(cloneUrl.includes('/momentra_wp_p21_test'), false);
    assert.match(cloneUrl, /127\.0\.0\.1:55432|localhost:55432/);
  });

  it('dispatches a synthetic event and ACKs projection without duplicate consumer rows', async () => {
    assert.ok(process.env.REDIS_URL, 'REDIS_URL required for isolated worker test');
    const pool = new Pool({ connectionString: cloneUrl });
    try {
      const identity = await pool.query<{ db: string }>(`SELECT current_database() AS db`);
      assert.equal(identity.rows[0]?.db, 'momentra_nxt032_worker');

      const pendingShared = await pool.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM events.outbox_event WHERE status = 'PENDING' AND available_at > now() + interval '50 years'`
      );
      assert.ok(Number(pendingShared.rows[0]?.n) >= 0);

      const synthetic = await pool.query<{ outbox_event_id: string; domain_event_id: string }>(
        `SELECT outbox_event_id, domain_event_id
         FROM events.outbox_event
         WHERE topic_code = 'NXT032SYNTHETIC' AND status = 'PENDING'
         LIMIT 1`
      );
      assert.ok(synthetic.rows[0], 'synthetic PENDING event missing');

      const claimed = await claimOutboxBatch(10, 'nxt032-iso-worker');
      assert.equal(claimed.length, 1, JSON.stringify(claimed));
      assert.equal(claimed[0]?.topic_code, 'NXT032SYNTHETIC');
      const result = await dispatchOneOutboxEvent(claimed[0]!, { workerId: 'nxt032-iso-worker' });
      assert.equal(result.outcome, 'published');

      const published = await pool.query<{ status: string }>(
        `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
        [claimed[0]!.outbox_event_id]
      );
      assert.equal(published.rows[0]?.status, 'PUBLISHED');

      const retryClaim = await claimOutboxBatch(10, 'nxt032-iso-worker-retry');
      assert.equal(retryClaim.length, 0);

      let acked = 0;
      const worker = startOutboxWorker(async (job) => {
        await pool.query(
          `INSERT INTO events.event_consumer_state (
             consumer_code, domain_event_id, status, started_at, completed_at, attempt_count
           ) VALUES ('PROJECTION_WORKER', $1, 'SUCCEEDED', now(), now(), 1)
           ON CONFLICT (consumer_code, domain_event_id) DO UPDATE SET
             status = 'SUCCEEDED',
             completed_at = now(),
             attempt_count = events.event_consumer_state.attempt_count + 1,
             updated_at = now()`,
          [job.data.domainEventId]
        );
        acked += 1;
      });
      assert.ok(worker, 'projection worker requires Redis');
      const started = Date.now();
      while (acked < 1 && Date.now() - started < 15000) {
        await new Promise((r) => setTimeout(r, 200));
      }
      await worker.close();
      assert.ok(acked >= 1, 'projection worker did not ACK synthetic event');

      const consumer = await pool.query<{ n: string; attempts: string }>(
        `SELECT COUNT(*)::text AS n, MAX(attempt_count)::text AS attempts
         FROM events.event_consumer_state
         WHERE consumer_code = 'PROJECTION_WORKER' AND domain_event_id = $1`,
        [claimed[0]!.domain_event_id]
      );
      assert.equal(consumer.rows[0]?.n, '1');
    } finally {
      await pool.end();
      await closeQueues();
      await closePool();
    }
  });
});
