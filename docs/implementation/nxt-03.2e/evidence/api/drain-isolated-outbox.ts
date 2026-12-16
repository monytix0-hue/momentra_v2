/**
 * Drain only the isolated disposable outbox so 03.2D can claim its own expense row.
 * Does not connect to the original protected database.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';

import { closePool, getPool } from '../../../../../backend/api/src/platform/database/pool';
import { claimOutboxBatch, dispatchOneOutboxEvent, reclaimStaleProcessing } from '../../../../../backend/api/src/platform/queue/outbox-dispatch';
import { closeQueues } from '../../../../../backend/api/src/platform/queue/outbox-queue';
import { closeRedis } from '../../../../../backend/api/src/platform/redis/client';

async function counts() {
  const row = await getPool().query<{ pending: string; processing: string; published: string }>(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'PENDING')::text AS pending,
       COUNT(*) FILTER (WHERE status = 'PROCESSING')::text AS processing,
       COUNT(*) FILTER (WHERE status = 'PUBLISHED')::text AS published
     FROM events.outbox_event`
  );
  return row.rows[0]!;
}

async function main() {
  const identity = await getPool().query<{ current_database: string; current_user: string }>(
    `SELECT current_database(), current_user`
  );
  if (identity.rows[0]?.current_database !== 'momentra_wp_p21_test' || identity.rows[0]?.current_user !== 'momentra_test') {
    throw new Error('Refusing drain: not the isolated disposable database');
  }

  console.log('before', await counts());
  await getPool().query(
    `UPDATE events.outbox_event
     SET status = 'PENDING', locked_by = NULL, locked_at = NULL, available_at = now(), updated_at = now()
     WHERE status = 'PROCESSING'`
  );
  await reclaimStaleProcessing(0, false);

  let dispatched = 0;
  for (let i = 0; i < 200; i++) {
    const claimed = await claimOutboxBatch(50, 'nxt032e-isolated-drain');
    if (claimed.length === 0) break;
    for (const row of claimed) {
      await dispatchOneOutboxEvent(row, { workerId: 'nxt032e-isolated-drain' });
      dispatched += 1;
    }
  }

  console.log('dispatched', dispatched);
  console.log('after', await counts());
  await closeQueues().catch(() => undefined);
  await closeRedis().catch(() => undefined);
  await closePool();
}

main().catch(async (err) => {
  console.error(err);
  await closeQueues().catch(() => undefined);
  await closeRedis().catch(() => undefined);
  await closePool().catch(() => undefined);
  process.exit(1);
});
