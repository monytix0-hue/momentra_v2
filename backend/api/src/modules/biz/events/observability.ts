/**
 * WP-P2.9 — Structured outbox/worker observability (redacted; no high-cardinality payloads).
 */
import { getPool } from '../../../platform/database/pool';
import { redisConfigured } from '../../../platform/redis/client';
import { bizWorkerActivationStatus } from './activation';

export interface BizOutboxObservabilitySnapshot {
  pendingCount: number;
  processingCount: number;
  publishedCount: number;
  failedCount: number;
  deadLetterCount: number;
  oldestPendingAgeSeconds: number | null;
  consumerSucceededCount: number;
  consumerFailedCount: number;
  consumerDeadLetterCount: number;
  redisConfigured: boolean;
  workerActivation: ReturnType<typeof bizWorkerActivationStatus>;
  observedAt: string;
}

export async function collectBizOutboxObservability(): Promise<BizOutboxObservabilitySnapshot> {
  const pool = getPool();
  const statuses = await pool.query<{ status: string; n: string }>(
    `SELECT status, COUNT(*)::text AS n FROM events.outbox_event GROUP BY status`
  );
  const byStatus: Record<string, number> = {};
  for (const row of statuses.rows) {
    byStatus[row.status] = Number.parseInt(row.n, 10);
  }

  const oldest = await pool.query<{ age_sec: string | null }>(
    `SELECT EXTRACT(EPOCH FROM (now() - MIN(created_at)))::text AS age_sec
     FROM events.outbox_event
     WHERE status IN ('PENDING', 'FAILED')`
  );
  const ageRaw = oldest.rows[0]?.age_sec;
  const oldestPendingAgeSeconds = ageRaw == null ? null : Math.floor(Number.parseFloat(ageRaw));

  const consumers = await pool.query<{ status: string; n: string }>(
    `SELECT status, COUNT(*)::text AS n
     FROM events.event_consumer_state
     WHERE consumer_code LIKE 'BIZ_%' OR consumer_code = 'PROJECTION_WORKER'
     GROUP BY status`
  );
  const cBy: Record<string, number> = {};
  for (const row of consumers.rows) {
    cBy[row.status] = Number.parseInt(row.n, 10);
  }

  const snap: BizOutboxObservabilitySnapshot = {
    pendingCount: byStatus.PENDING ?? 0,
    processingCount: byStatus.PROCESSING ?? 0,
    publishedCount: byStatus.PUBLISHED ?? 0,
    failedCount: byStatus.FAILED ?? 0,
    deadLetterCount: byStatus.DEAD_LETTER ?? 0,
    oldestPendingAgeSeconds,
    consumerSucceededCount: cBy.SUCCEEDED ?? 0,
    consumerFailedCount: cBy.FAILED ?? 0,
    consumerDeadLetterCount: cBy.DEAD_LETTER ?? 0,
    redisConfigured: redisConfigured(),
    workerActivation: bizWorkerActivationStatus(),
    observedAt: new Date().toISOString(),
  };

  console.log(
    JSON.stringify({
      level: 'info',
      msg: 'biz_outbox_observability',
      ...snap,
    })
  );
  return snap;
}
