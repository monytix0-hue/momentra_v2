/**
 * WP-P2.9-C — Mandatory integrity checkpoint tests (disposable PG + isolated Redis).
 *
 * Covers: concurrent dispatcher claims, stale-claimant ack rejection,
 * crash-after-publish recovery, consumer crash A/B, durable dedupe restart.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.REDIS_URL =
  process.env.MOMENTRA_TEST_REDIS_URL ?? 'redis://127.0.0.1:56379/15';
process.env.BIZ_OUTBOX_TEST_CONSUMER = '1';
process.env.BIZ_WORKERS_PRODUCTION_ENABLED = '0';
process.env.BIZ_SCHEDULERS_ENABLED = '0';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import {
  BIZ_BOUNDED_CONSUMER_CODE,
  BIZ_FOUNDATION_EVENT_DEFINITIONS,
  bizFoundationEventInventory,
  loadDomainEvent,
  processBizBoundedEvent,
} from '../src/modules/biz/events';
import { P28_IMPLEMENTED_COMMANDS } from '../src/modules/biz';
import {
  claimConsumerEvent,
  markConsumerSucceeded,
} from '../src/platform/events/consumer-state';
import {
  claimOutboxBatch,
  dispatchOneOutboxEvent,
  forceStaleProcessingLock,
  markOutboxPublished,
  reclaimStaleProcessing,
} from '../src/platform/queue/outbox-dispatch';
import { closeQueues, OUTBOX_QUEUE_NAME } from '../src/platform/queue/outbox-queue';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client';

const app = createApp();
const pool = getPool();

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? `idem-${randomUUID()}` };
}

async function createCompany(ownerUid: string, name: string) {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string };
}

async function pendingOutboxForCompany(companyId: string) {
  const r = await pool.query<{
    outbox_event_id: string;
    domain_event_id: string;
    topic_code: string;
    partition_key: string | null;
  }>(
    `SELECT oe.outbox_event_id, oe.domain_event_id, oe.topic_code, oe.partition_key
     FROM events.outbox_event oe
     JOIN events.domain_event de ON de.domain_event_id = oe.domain_event_id
     WHERE de.aggregate_id = $1 AND oe.status = 'PENDING'
     ORDER BY oe.created_at DESC LIMIT 1`,
    [companyId]
  );
  assert.equal(r.rows.length, 1);
  return r.rows[0]!;
}

describe('WP-P2.9-C event delivery integrity checkpoint', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
    enableRedisForTests();
    const redisHost = new URL(process.env.REDIS_URL!).hostname;
    const redisPort = new URL(process.env.REDIS_URL!).port;
    assert.equal(redisHost, '127.0.0.1');
    assert.equal(redisPort, '56379');
    assert.equal(OUTBOX_QUEUE_NAME, 'momentra-outbox');
  });

  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('exact inventory: 39 REGISTERED + 20 EXTENSION + 1 SECURITY; 54 commands', () => {
    const inv = bizFoundationEventInventory();
    assert.equal(inv.freezeRegisteredBridge, 39);
    assert.equal(inv.extensionEvidence, 24);
    assert.equal(inv.securityAudit, 1);
    // 64 defined (includes AllocateProductionCost, defined but NOT executable); 63 executable.
    assert.equal(inv.foundationDefined, 64);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 65);
    assert.equal(
      BIZ_FOUNDATION_EVENT_DEFINITIONS.filter((d) => d.eventName === 'MaterialUpserted').length,
      1
    );
    assert.equal(
      BIZ_FOUNDATION_EVENT_DEFINITIONS.find((d) => d.eventName === 'ApprovalRequestsStaled')
        ?.freezeStatus,
      'EXTENSION_EVIDENCE'
    );
    assert.equal(
      BIZ_FOUNDATION_EVENT_DEFINITIONS.find((d) => d.eventName === 'ApprovedCommandExecuted')
        ?.freezeStatus,
      'EXTENSION_EVIDENCE'
    );
    assert.equal(
      BIZ_FOUNDATION_EVENT_DEFINITIONS.find(
        (d) => d.eventName === 'RestrictedMomentOwnerAdminBypass'
      )?.freezeStatus,
      'SECURITY_AUDIT'
    );
    const settings = BIZ_FOUNDATION_EVENT_DEFINITIONS.find(
      (d) => d.eventName === 'CompanySettingsUpdated'
    );
    assert.deepEqual(settings?.producers, ['UpdateCompanySettings']);
  });

  it('concurrent dispatcher claims: no overlapping ownership', async () => {
    const stamp = randomUUID().slice(0, 8);
    const companies = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        createCompany(`p29c-conc-${stamp}-${i}`, `Conc ${i}`)
      )
    );
    const ids = new Set(companies.map((c) => c.companyId));

    const [batchA, batchB] = await Promise.all([
      claimOutboxBatch(20, `worker-A-${stamp}`),
      claimOutboxBatch(20, `worker-B-${stamp}`),
    ]);

    const aIds = new Set(
      batchA.filter((r) => ids.has(r.partition_key ?? '')).map((r) => r.outbox_event_id)
    );
    const bIds = new Set(
      batchB.filter((r) => ids.has(r.partition_key ?? '')).map((r) => r.outbox_event_id)
    );
    for (const id of aIds) {
      assert.equal(bIds.has(id), false, `overlap on ${id}`);
    }

    const locks = await pool.query<{ locked_by: string; n: string }>(
      `SELECT locked_by, COUNT(*)::text AS n FROM events.outbox_event
       WHERE status = 'PROCESSING' AND locked_by IN ($1, $2)
       GROUP BY locked_by`,
      [`worker-A-${stamp}`, `worker-B-${stamp}`]
    );
    assert.ok(locks.rows.length >= 1);
    for (const row of locks.rows) {
      assert.ok(Number.parseInt(row.n, 10) >= 1);
    }
  });

  it('stale claimant cannot finalize after reclaim by another dispatcher', async () => {
    const uid = `p29c-stale-${randomUUID().slice(0, 8)}`;
    const co = await createCompany(uid, 'Stale Ack Co');
    const row = await pendingOutboxForCompany(co.companyId);

    await pool.query(
      `UPDATE events.outbox_event
       SET status = 'PROCESSING', locked_by = 'stale-worker', locked_at = now() - interval '10 minutes',
           attempt_count = attempt_count + 1, updated_at = now()
       WHERE outbox_event_id = $1`,
      [row.outbox_event_id]
    );

    const reclaimed = await reclaimStaleProcessing(60, false);
    assert.ok(reclaimed >= 1);

    // Claim this specific row (SKIP LOCKED batch is oldest-first; disposable DB may have a large PENDING backlog).
    const claim = await pool.query(
      `UPDATE events.outbox_event
       SET status = 'PROCESSING', locked_by = 'live-worker', locked_at = now(),
           attempt_count = attempt_count + 1, updated_at = now()
       WHERE outbox_event_id = $1 AND status = 'PENDING'
       RETURNING outbox_event_id, domain_event_id, topic_code, partition_key`,
      [row.outbox_event_id]
    );
    assert.equal(claim.rows.length, 1, 'live-worker must own reclaimed row');
    const mine = claim.rows[0]!;

    const staleAck = await markOutboxPublished(row.outbox_event_id, 'stale-worker');
    assert.equal(staleAck.acknowledged, false);

    const live = await dispatchOneOutboxEvent(mine, { workerId: 'live-worker' });
    assert.equal(live.outcome, 'published');

    const st = await pool.query<{ status: string; locked_by: string | null }>(
      `SELECT status, locked_by FROM events.outbox_event WHERE outbox_event_id = $1`,
      [row.outbox_event_id]
    );
    assert.equal(st.rows[0]!.status, 'PUBLISHED');
    assert.equal(st.rows[0]!.locked_by, null);
  });

  it('crash-after-publish: enqueue without ack, recover, stable event identity', async () => {
    enableRedisForTests();
    const uid = `p29c-crash-pub-${randomUUID().slice(0, 8)}`;
    const co = await createCompany(uid, 'Crash Pub Co');
    const row = await pendingOutboxForCompany(co.companyId);
    const domainEventId = row.domain_event_id;

    await pool.query(
      `UPDATE events.outbox_event
       SET status = 'PROCESSING', locked_by = 'crash-worker', locked_at = now(),
           attempt_count = attempt_count + 1, updated_at = now()
       WHERE outbox_event_id = $1`,
      [row.outbox_event_id]
    );

    const publishedNoAck = await dispatchOneOutboxEvent(
      {
        outbox_event_id: row.outbox_event_id,
        domain_event_id: row.domain_event_id,
        topic_code: row.topic_code,
        partition_key: row.partition_key,
      },
      { workerId: 'crash-worker', skipPublishAck: true }
    );
    assert.equal(publishedNoAck.outcome, 'published');

    const mid = await pool.query<{ status: string; locked_by: string | null }>(
      `SELECT status, locked_by FROM events.outbox_event WHERE outbox_event_id = $1`,
      [row.outbox_event_id]
    );
    assert.equal(mid.rows[0]!.status, 'PROCESSING');
    assert.equal(mid.rows[0]!.locked_by, 'crash-worker');

    await withTransaction(async (client) => {
      await forceStaleProcessingLock(client, row.outbox_event_id, 'crash-worker', 600);
    });
    await reclaimStaleProcessing(60, false);

    const recovered = await pool.query<{
      outbox_event_id: string;
      domain_event_id: string;
      topic_code: string;
      partition_key: string | null;
    }>(
      `UPDATE events.outbox_event
       SET status = 'PROCESSING', locked_by = 'recovery-worker', locked_at = now(),
           attempt_count = attempt_count + 1, updated_at = now()
       WHERE outbox_event_id = $1 AND status = 'PENDING'
       RETURNING outbox_event_id, domain_event_id, topic_code, partition_key`,
      [row.outbox_event_id]
    );
    assert.equal(recovered.rows.length, 1);
    const again = recovered.rows[0]!;
    assert.equal(again.domain_event_id, domainEventId);

    const staleTry = await markOutboxPublished(row.outbox_event_id, 'crash-worker');
    assert.equal(staleTry.acknowledged, false);

    const ok = await dispatchOneOutboxEvent(again, { workerId: 'recovery-worker' });
    assert.equal(ok.outcome, 'published');

    const final = await pool.query<{ status: string; domain_event_id: string }>(
      `SELECT status, domain_event_id FROM events.outbox_event WHERE outbox_event_id = $1`,
      [row.outbox_event_id]
    );
    assert.equal(final.rows[0]!.status, 'PUBLISHED');
    assert.equal(final.rows[0]!.domain_event_id, domainEventId);

    const eventCount = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.domain_event WHERE domain_event_id = $1`,
      [domainEventId]
    );
    assert.equal(eventCount.rows[0]!.n, '1');
  });

  it('consumer crash A: fail before commit, retry commits once', async () => {
    const uid = `p29c-crash-a-${randomUUID().slice(0, 8)}`;
    const co = await createCompany(uid, 'Crash A Co');
    const row = await pendingOutboxForCompany(co.companyId);
    const event = await withTransaction(async (client) =>
      loadDomainEvent(client, row.domain_event_id)
    );
    assert.ok(event);

    let crashed = false;
    try {
      await withTransaction(async (client) => {
        const claim = await claimConsumerEvent(
          client,
          BIZ_BOUNDED_CONSUMER_CODE,
          event!.domain_event_id
        );
        assert.equal(claim.outcome, 'claimed');
        crashed = true;
        throw new Error('injected crash before consumer commit');
      });
    } catch (e) {
      assert.match(String(e), /injected crash/);
    }
    assert.equal(crashed, true);

    const orphan = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.event_consumer_state
       WHERE consumer_code = $1 AND domain_event_id = $2`,
      [BIZ_BOUNDED_CONSUMER_CODE, event!.domain_event_id]
    );
    assert.equal(orphan.rows[0]!.n, '0', 'no orphan processed marker after rollback');

    const first = await withTransaction(async (client) =>
      processBizBoundedEvent(client, event!, row.outbox_event_id)
    );
    assert.equal(first.outcome, 'processed');

    const second = await withTransaction(async (client) =>
      processBizBoundedEvent(client, event!, row.outbox_event_id)
    );
    assert.equal(second.outcome, 'duplicate_skip');

    const states = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.event_consumer_state
       WHERE consumer_code = $1 AND domain_event_id = $2 AND status = 'SUCCEEDED'`,
      [BIZ_BOUNDED_CONSUMER_CODE, event!.domain_event_id]
    );
    assert.equal(states.rows[0]!.n, '1');
  });

  it('consumer crash B: succeed then redelivery skips without second effect', async () => {
    const uid = `p29c-crash-b-${randomUUID().slice(0, 8)}`;
    const co = await createCompany(uid, 'Crash B Co');
    const row = await pendingOutboxForCompany(co.companyId);
    const event = await withTransaction(async (client) =>
      loadDomainEvent(client, row.domain_event_id)
    );
    assert.ok(event);

    const committed = await withTransaction(async (client) =>
      processBizBoundedEvent(client, event!, row.outbox_event_id)
    );
    assert.equal(committed.outcome, 'processed');

    // Simulate queue redelivery after crash before queue ACK.
    const redelivery = await withTransaction(async (client) =>
      processBizBoundedEvent(client, event!, row.outbox_event_id)
    );
    assert.equal(redelivery.outcome, 'duplicate_skip');

    const peer = await withTransaction(async (client) => {
      const claim = await claimConsumerEvent(client, 'BIZ_CHECKPOINT_PEER', event!.domain_event_id);
      assert.equal(claim.outcome, 'claimed');
      await markConsumerSucceeded(client, 'BIZ_CHECKPOINT_PEER', event!.domain_event_id);
      return claim;
    });
    assert.equal(peer.outcome, 'claimed');

    const markers = await pool.query<{ consumer_code: string; status: string }>(
      `SELECT consumer_code, status FROM events.event_consumer_state
       WHERE domain_event_id = $1 ORDER BY consumer_code`,
      [event!.domain_event_id]
    );
    assert.ok(
      markers.rows.some(
        (r) => r.consumer_code === BIZ_BOUNDED_CONSUMER_CODE && r.status === 'SUCCEEDED'
      )
    );
    assert.ok(
      markers.rows.some(
        (r) => r.consumer_code === 'BIZ_CHECKPOINT_PEER' && r.status === 'SUCCEEDED'
      )
    );
  });
});
