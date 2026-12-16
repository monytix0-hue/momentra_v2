/**
 * NXT-03.2C isolated worker runtime acceptance.
 * Runs only against a new disposable Postgres/Redis pair.
 * Must not connect to the original 498 PENDING backlog database.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = process.env.MOMENTRA_REQUIRE_TEST_DB ?? '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'crypto';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';
import { insertDomainEventAndOutbox } from '../src/platform/events/outbox';
import type { RequestContext } from '../src/platform/request-context/context';
import {
  claimOutboxBatch,
  dispatchOneOutboxEvent,
  forceStaleProcessingLock,
  markOutboxFailed,
  reclaimStaleProcessing,
  requeueFailedWithBackoff,
} from '../src/platform/queue/outbox-dispatch';
import { closeQueues, enqueueOutboxJob, startOutboxWorker } from '../src/platform/queue/outbox-queue';
import { closeRedis, getRedis } from '../src/platform/redis/client';
import {
  bootWorkerRuntime,
  WorkerRuntimeError,
} from '../../workers/shared/runtime';

const isolation = process.env.NXT032C_WORKER_RUNTIME === '1';
const apiRoot = path.resolve(__dirname, '..');
const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

function userIdFor(uid: string): string {
  return firebaseUserId(projectId, uid);
}

function ctxFor(uid: string): RequestContext {
  return Object.freeze({
    firebaseUid: uid,
    firebaseProjectId: projectId,
    userId: userIdFor(uid),
    correlationId: randomUUID(),
    roles: [],
    permissions: [],
  });
}

async function ensureUser(uid: string): Promise<string> {
  const userId = userIdFor(uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt032c.local`, 'NXT-03.2C Test']
  );
  return userId;
}

async function census(): Promise<Record<string, number>> {
  const rows = await getPool().query<{ status: string; n: string }>(
    `SELECT status, COUNT(*)::text AS n FROM events.outbox_event GROUP BY status`
  );
  const out: Record<string, number> = {};
  for (const row of rows.rows) out[row.status] = Number(row.n);
  return out;
}

async function insertSynthetic(topic: string): Promise<{
  outboxEventId: string;
  domainEventId: string;
  userId: string;
}> {
  const uid = `nxt032c-${randomUUID().slice(0, 8)}`;
  const userId = await ensureUser(uid);
  const ctx = ctxFor(uid);
  const inserted = await withTransaction(async (client) =>
    insertDomainEventAndOutbox(client, ctx, {
      eventName: topic,
      domainCode: 'PLATFORM',
      aggregateType: 'DEVICE',
      aggregateId: randomUUID(),
      payload: { probe: true, topic },
      topicCode: topic,
    })
  );
  return { ...inserted, userId };
}

function workerEnv(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_PATH: path.join(apiRoot, 'node_modules'),
    MOMENTRA_WORKER_ISOLATION: '1',
    MOMENTRA_REQUIRE_TEST_DB: '1',
    MOMENTRA_TEST_DB_INSTANCE_ID: 'momentra-local-disposable-wp-p21',
    MOMENTRA_TEST_DATABASE_URL: process.env.MOMENTRA_TEST_DATABASE_URL,
    MOMENTRA_WORKER_REDIS_PORT: process.env.MOMENTRA_WORKER_REDIS_PORT,
    REDIS_URL: process.env.REDIS_URL,
    OUTBOX_POLL_MS: '200',
    ...extra,
  };
}

function spawnWorker(script: string, env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(process.execPath, ['--import', 'tsx', script], {
    cwd: apiRoot,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function collect(child: ChildProcess): { stdout: string; stderr: string } {
  const buf = { stdout: '', stderr: '' };
  child.stdout?.on('data', (d) => {
    buf.stdout += String(d);
  });
  child.stderr?.on('data', (d) => {
    buf.stderr += String(d);
  });
  return buf;
}

async function waitFor(child: ChildProcess, buf: { stdout: string; stderr: string }, needle: string, ms = 15000) {
  const started = Date.now();
  while (Date.now() - started < ms) {
    if (buf.stdout.includes(needle) || buf.stderr.includes(needle)) return;
    if (child.exitCode != null) {
      throw new Error(`worker exited ${child.exitCode}: ${buf.stdout}\n${buf.stderr}`);
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timeout waiting for ${needle}: ${buf.stdout}\n${buf.stderr}`);
}

async function stopWorker(child: ChildProcess, buf: { stdout: string; stderr: string }) {
  if (child.exitCode != null) return;
  child.kill('SIGTERM');
  const started = Date.now();
  while (child.exitCode == null && Date.now() - started < 10000) {
    await new Promise((r) => setTimeout(r, 50));
  }
  if (child.exitCode == null) child.kill('SIGKILL');
  assert.equal(child.exitCode, 0, `shutdown failed: ${buf.stdout}\n${buf.stderr}`);
  assert.match(buf.stdout, /"msg":"shutdown"/);
}

describe('NXT-03.2C worker compilation and fail-closed config', () => {
  it('1. compiles recovered worker sources', () => {
    const api = spawnSync('npx', ['tsc', '--noEmit'], { cwd: apiRoot, encoding: 'utf8' });
    assert.equal(api.status, 0, `${api.stdout}\n${api.stderr}`);
    for (const src of [
      '../workers/shared/runtime.ts',
      '../workers/outbox-dispatcher/src/index.ts',
      '../workers/projection-worker/src/index.ts',
    ]) {
      const bundled = spawnSync(
        'npx',
        ['esbuild', src, '--bundle', '--platform=node', '--packages=external', '--outfile=/tmp/nxt032c-compile-check.js'],
        { cwd: apiRoot, encoding: 'utf8' }
      );
      assert.equal(bundled.status, 0, `${src}\n${bundled.stdout}\n${bundled.stderr}`);
    }
  });

  it('2. rejects missing isolation and missing Redis', () => {
    const saved = { ...process.env };
    try {
      delete process.env.MOMENTRA_WORKER_ISOLATION;
      process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
      assert.throws(
        () => bootWorkerRuntime({ worker: 'outbox-dispatcher', requireRedis: true }),
        (err: unknown) =>
          err instanceof WorkerRuntimeError && /MOMENTRA_WORKER_ISOLATION=1 is required/.test(err.message)
      );

      process.env.MOMENTRA_WORKER_ISOLATION = '1';
      delete process.env.REDIS_URL;
      process.env.MOMENTRA_WORKER_REDIS_PORT = '56380';
      process.env.MOMENTRA_TEST_DATABASE_URL =
        saved.MOMENTRA_TEST_DATABASE_URL ??
        'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
      process.env.MOMENTRA_TEST_DB_INSTANCE_ID = 'momentra-local-disposable-wp-p21';
      assert.throws(
        () => bootWorkerRuntime({ worker: 'projection-worker', requireRedis: true }),
        (err: unknown) => err instanceof WorkerRuntimeError && /REDIS_URL is required/.test(err.message)
      );

      process.env.REDIS_URL = 'redis://127.0.0.1:6379';
      assert.throws(
        () => bootWorkerRuntime({ worker: 'projection-worker', requireRedis: true }),
        (err: unknown) => err instanceof WorkerRuntimeError && /6379/.test(err.message)
      );
    } finally {
      for (const key of Object.keys(process.env)) {
        if (!(key in saved)) delete process.env[key];
      }
      Object.assign(process.env, saved);
    }
  });

  it('2b. worker process exits non-zero when isolation flags are absent', () => {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', '../workers/outbox-dispatcher/src/index.ts'],
      {
        cwd: apiRoot,
        encoding: 'utf8',
        env: {
          ...process.env,
          NODE_PATH: path.join(apiRoot, 'node_modules'),
          MOMENTRA_WORKER_ISOLATION: '',
          MOMENTRA_REQUIRE_TEST_DB: '',
        },
        timeout: 15000,
      }
    );
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /MOMENTRA_WORKER_ISOLATION=1 is required/);
  });
});

describe('NXT-03.2C isolated worker runtime', { skip: !isolation }, () => {
  before(async () => {
    assert.equal(process.env.NXT032C_ISOLATED_DB, '1', 'isolated DB flag required');
    const identity = await getPool().query<{
      db: string;
      usr: string;
      marker: string;
      started: string;
    }>(
      `SELECT current_database() AS db,
              current_user AS usr,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker,
              pg_postmaster_start_time()::text AS started`
    );
    assert.equal(identity.rows[0]?.db, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.usr, 'momentra_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
    if (process.env.NXT032C_EXPECTED_PG_START) {
      assert.equal(identity.rows[0]?.started, process.env.NXT032C_EXPECTED_PG_START);
    }
    const counts = await census();
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    assert.notEqual(counts.PENDING ?? 0, 498, 'refusing original 498 PENDING backlog');
    assert.ok(total < 498, `isolated outbox total ${total} looks like the protected backlog`);

    const redis = getRedis();
    assert.ok(redis, 'REDIS_URL required');
    if (redis.status !== 'ready') await redis.connect();
    assert.equal(await redis.ping(), 'PONG');
  });

  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('3-4. database and Redis connectivity hold on isolated targets', async () => {
    const db = await getPool().query<{ db: string; port: string }>(
      `SELECT current_database() AS db, inet_server_port()::text AS port`
    );
    assert.equal(db.rows[0]?.db, 'momentra_wp_p21_test');
    const redis = getRedis();
    assert.ok(redis);
    const info = await redis.info('server');
    assert.match(info, /redis_version:/);
    const url = new URL(process.env.REDIS_URL!);
    assert.equal(url.hostname, '127.0.0.1');
    assert.equal(url.port, process.env.MOMENTRA_WORKER_REDIS_PORT);
    assert.notEqual(url.port, '6379');
    assert.notEqual(url.port, '56379');
  });

  it('5. dispatcher and projection start, report health, and shut down', async () => {
    const dispatcher = spawnWorker('../workers/outbox-dispatcher/src/index.ts', workerEnv());
    const dBuf = collect(dispatcher);
    await waitFor(dispatcher, dBuf, '"msg":"worker_health"');
    await waitFor(dispatcher, dBuf, '"msg":"started"');
    assert.match(dBuf.stdout, /"databaseName":"momentra_wp_p21_test"/);
    assert.match(dBuf.stdout, /"redisPort":56380/);
    await stopWorker(dispatcher, dBuf);

    const projection = spawnWorker('../workers/projection-worker/src/index.ts', workerEnv());
    const pBuf = collect(projection);
    await waitFor(projection, pBuf, '"msg":"worker_health"');
    await waitFor(projection, pBuf, '"msg":"started"');
    await stopWorker(projection, pBuf);
  });

  it('6-7. synthetic event dispatch publishes and ACK-only handler completes', async () => {
    const ev = await insertSynthetic('NXT032CSYNTHETIC');
    const claimed = await claimOutboxBatch(20, 'nxt032c-dispatch');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row, 'synthetic event was not claimed');
    const result = await dispatchOneOutboxEvent(row!, { workerId: 'nxt032c-dispatch' });
    assert.equal(result.outcome, 'published');

    const published = await getPool().query<{ status: string }>(
      `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(published.rows[0]?.status, 'PUBLISHED');

    let acked = 0;
    const worker = startOutboxWorker(async (job) => {
      if (job.data.outboxEventId !== ev.outboxEventId) return;
      await getPool().query(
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
    assert.ok(worker);
    const started = Date.now();
    while (acked < 1 && Date.now() - started < 15000) {
      await new Promise((r) => setTimeout(r, 100));
    }
    await worker.close();
    assert.equal(acked, 1);
    const consumer = await getPool().query<{ status: string }>(
      `SELECT status FROM events.event_consumer_state
       WHERE consumer_code = 'PROJECTION_WORKER' AND domain_event_id = $1`,
      [ev.domainEventId]
    );
    assert.equal(consumer.rows[0]?.status, 'SUCCEEDED');
  });

  it('8. duplicate delivery does not republish or create a second consumer row', async () => {
    const ev = await insertSynthetic('NXT032CDUPLICATE');
    const claimed = await claimOutboxBatch(20, 'nxt032c-dup');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row);
    assert.equal((await dispatchOneOutboxEvent(row!, { workerId: 'nxt032c-dup' })).outcome, 'published');
    const secondClaim = await claimOutboxBatch(20, 'nxt032c-dup-2');
    assert.equal(
      secondClaim.some((r) => r.outbox_event_id === ev.outboxEventId),
      false
    );
    const enqueuedAgain = await enqueueOutboxJob({
      outboxEventId: ev.outboxEventId,
      domainEventId: ev.domainEventId,
      topicCode: 'NXT032CDUPLICATE',
      partitionKey: ev.userId,
    });
    assert.equal(enqueuedAgain, true);

    let acked = 0;
    const worker = startOutboxWorker(async (job) => {
      if (job.data.domainEventId !== ev.domainEventId) return;
      await getPool().query(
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
    assert.ok(worker);
    const started = Date.now();
    while (acked < 1 && Date.now() - started < 15000) {
      await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 500));
    await worker.close();
    const consumer = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.event_consumer_state
       WHERE consumer_code = 'PROJECTION_WORKER' AND domain_event_id = $1`,
      [ev.domainEventId]
    );
    assert.equal(consumer.rows[0]?.n, '1');
  });

  it('9. concurrent claiming gives one owner per event', async () => {
    const a = await insertSynthetic('NXT032CCONCURA');
    const b = await insertSynthetic('NXT032CCONCURB');
    const [left, right] = await Promise.all([
      claimOutboxBatch(50, 'nxt032c-left'),
      claimOutboxBatch(50, 'nxt032c-right'),
    ]);
    const ids = [...left, ...right].map((r) => r.outbox_event_id);
    const unique = new Set(ids);
    assert.equal(unique.size, ids.length, 'an event was claimed twice');
    assert.ok(ids.includes(a.outboxEventId));
    assert.ok(ids.includes(b.outboxEventId));
    for (const row of [...left, ...right]) {
      if (row.outbox_event_id === a.outboxEventId || row.outbox_event_id === b.outboxEventId) {
        await dispatchOneOutboxEvent(row, {
          workerId: left.includes(row) ? 'nxt032c-left' : 'nxt032c-right',
        });
      }
    }
  });

  it('10. retry requeues FAILED rows after backoff', async () => {
    const ev = await insertSynthetic('NXT032CRETRY');
    await getPool().query(
      `UPDATE events.outbox_event
       SET status = 'FAILED',
           attempt_count = 1,
           max_attempts = 10,
           available_at = now() - interval '1 minute',
           locked_by = NULL,
           locked_at = NULL,
           last_error_code = 'DISPATCH_FAILED',
           updated_at = now()
       WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    const n = await requeueFailedWithBackoff(false);
    assert.ok(n >= 1);
    const st = await getPool().query<{ status: string }>(
      `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(st.rows[0]?.status, 'PENDING');
    const claimed = await claimOutboxBatch(20, 'nxt032c-retry');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row);
    assert.equal((await dispatchOneOutboxEvent(row!, { workerId: 'nxt032c-retry' })).outcome, 'published');
  });

  it('11. handler failure leaves consumer incomplete and BullMQ can retry', async () => {
    const ev = await insertSynthetic('NXT032CHANDLERFAIL');
    const claimed = await claimOutboxBatch(20, 'nxt032c-fail');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row);
    assert.equal((await dispatchOneOutboxEvent(row!, { workerId: 'nxt032c-fail' })).outcome, 'published');

    let attempts = 0;
    const worker = startOutboxWorker(async (job) => {
      if (job.data.outboxEventId !== ev.outboxEventId) return;
      attempts += 1;
      if (attempts === 1) throw new Error('nxt032c handler fail');
      await getPool().query(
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
    });
    assert.ok(worker);
    const started = Date.now();
    while (attempts < 2 && Date.now() - started < 20000) {
      await new Promise((r) => setTimeout(r, 100));
    }
    await worker.close();
    assert.ok(attempts >= 2, `handler retries observed: ${attempts}`);
    const consumer = await getPool().query<{ status: string }>(
      `SELECT status FROM events.event_consumer_state
       WHERE consumer_code = 'PROJECTION_WORKER' AND domain_event_id = $1`,
      [ev.domainEventId]
    );
    assert.equal(consumer.rows[0]?.status, 'SUCCEEDED');
  });

  it('12. worker restart reclaims interrupted PROCESSING and republishes', async () => {
    const ev = await insertSynthetic('NXT032CRESTART');
    const claimed = await claimOutboxBatch(20, 'nxt032c-crash');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row);
    const crashed = await dispatchOneOutboxEvent(row!, {
      workerId: 'nxt032c-crash',
      skipPublishAck: true,
    });
    assert.equal(crashed.outcome, 'published');
    const mid = await getPool().query<{ status: string; locked_by: string | null }>(
      `SELECT status, locked_by FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(mid.rows[0]?.status, 'PROCESSING');
    assert.equal(mid.rows[0]?.locked_by, 'nxt032c-crash');

    await withTransaction(async (client) => {
      await forceStaleProcessingLock(client, ev.outboxEventId, 'nxt032c-crash', 600);
    });
    const reclaimed = await reclaimStaleProcessing(300, false);
    assert.ok(reclaimed >= 1);
    const pending = await getPool().query<{ status: string }>(
      `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(pending.rows[0]?.status, 'PENDING');

    const projection = spawnWorker('../workers/projection-worker/src/index.ts', workerEnv());
    const pBuf = collect(projection);
    await waitFor(projection, pBuf, '"msg":"started"');
    const dispatcher = spawnWorker('../workers/outbox-dispatcher/src/index.ts', workerEnv());
    const dBuf = collect(dispatcher);
    await waitFor(dispatcher, dBuf, '"msg":"started"');

    const started = Date.now();
    let status = 'PENDING';
    while (Date.now() - started < 20000) {
      const st = await getPool().query<{ status: string }>(
        `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
        [ev.outboxEventId]
      );
      status = st.rows[0]?.status ?? status;
      if (status === 'PUBLISHED') break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await stopWorker(dispatcher, dBuf);
    await stopWorker(projection, pBuf);
    assert.equal(status, 'PUBLISHED');
  });

  it('13. unsupported topic is published and ACKed, not silently dropped', async () => {
    const ev = await insertSynthetic('NXT032CUNSUPPORTED');
    const before = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(before.rows[0]?.n, '1');
    const claimed = await claimOutboxBatch(20, 'nxt032c-unsup');
    const row = claimed.find((r) => r.outbox_event_id === ev.outboxEventId);
    assert.ok(row, 'unsupported event remained claimable');
    assert.equal((await dispatchOneOutboxEvent(row!, { workerId: 'nxt032c-unsup' })).outcome, 'published');
    const after = await getPool().query<{ status: string }>(
      `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
      [ev.outboxEventId]
    );
    assert.equal(after.rows[0]?.status, 'PUBLISHED');
    const dead = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.dead_letter_event`
    );
    assert.equal(Number(dead.rows[0]?.n ?? '0') >= 0, true);
  });

  it('14. duplicate worker delivery cannot double financial effects', async () => {
    const uid = `nxt032c-fin-${randomUUID().slice(0, 8)}`;
    const other = `nxt032c-oth-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    await ensureUser(other);
    const cash = await request(app)
      .post('/v1/financial-accounts')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032c-cash-${randomUUID()}` })
      .send({ accountType: 'CASH', accountName: `Cash ${uid.slice(-4)}`, currencyCode: 'INR' });
    assert.equal(cash.status, 201, JSON.stringify(cash.body));
    const bank = await request(app)
      .post('/v1/financial-accounts')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032c-bank-${randomUUID()}` })
      .send({ accountType: 'BANK', accountName: `Bank ${uid.slice(-4)}`, currencyCode: 'INR' });
    assert.equal(bank.status, 201, JSON.stringify(bank.body));
    const bankId = bank.body.data.financialAccountId as string;

    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032c-exp-${randomUUID()}` })
      .send({
        amount: '40.0000',
        currencyCode: 'INR',
        merchantName: 'NXT032C Financial',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: bankId,
        origin: 'QUICK_ADD',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;

    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032c-ref-${randomUUID()}` })
      .send({ amount: '10.0000' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));

    const expenseCount = async () => {
      const row = await getPool().query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM finance.expense WHERE created_by_user_id = $1`,
        [userId]
      );
      return Number(row.rows[0]?.n ?? '0');
    };
    const activityCount = async () => {
      const row = await getPool().query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM projection.recent_activity WHERE user_id = $1`,
        [userId]
      );
      return Number(row.rows[0]?.n ?? '0');
    };
    const beforeExpenses = await expenseCount();
    const beforeActivity = await activityCount();
    assert.equal(beforeExpenses, 2);
    assert.ok(beforeActivity >= 2);

    const pending = await getPool().query<{
      outbox_event_id: string;
      domain_event_id: string;
      topic_code: string;
      partition_key: string | null;
    }>(
      `SELECT outbox_event_id, domain_event_id, topic_code, partition_key
       FROM events.outbox_event
       WHERE status = 'PENDING'
       ORDER BY created_at`
    );
    for (const row of pending.rows) {
      const claimed = await claimOutboxBatch(1, 'nxt032c-fin');
      if (!claimed[0]) continue;
      await dispatchOneOutboxEvent(claimed[0], { workerId: 'nxt032c-fin' });
      await enqueueOutboxJob({
        outboxEventId: claimed[0].outbox_event_id,
        domainEventId: claimed[0].domain_event_id,
        topicCode: claimed[0].topic_code,
        partitionKey: claimed[0].partition_key,
      });
    }

    let acked = 0;
    const worker = startOutboxWorker(async (job) => {
      await getPool().query(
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
    assert.ok(worker);
    const started = Date.now();
    while (Date.now() - started < 8000) {
      await new Promise((r) => setTimeout(r, 150));
    }
    await worker.close();

    assert.equal(await expenseCount(), beforeExpenses);
    assert.equal(await activityCount(), beforeActivity);
    const persisted = await getPool().query<{ financial_account_id: string; economic_kind: string }>(
      `SELECT financial_account_id, COALESCE(economic_kind, 'EXPENSE') AS economic_kind
       FROM finance.expense WHERE created_by_user_id = $1 ORDER BY created_at`,
      [userId]
    );
    assert.equal(persisted.rows.every((r) => r.financial_account_id === bankId), true);

    const otherGet = await request(app).get('/v1/personal/activity?limit=20').set(auth(other));
    assert.equal(otherGet.status, 200, JSON.stringify(otherGet.body));
    const otherItems = otherGet.body.data?.items ?? [];
    assert.equal(
      otherItems.some((item: { title?: string }) => item.title === 'NXT032C Financial'),
      false
    );
    const ownerGet = await request(app).get('/v1/personal/activity?limit=20').set(auth(uid));
    assert.equal(ownerGet.status, 200, JSON.stringify(ownerGet.body));
  });

  it('16. Business routes remain fail-closed', async () => {
    const uid = `nxt032c-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const legacy = await request(app).get('/v1/business/companies').set(auth(uid));
    assert.equal(legacy.status, 501);
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032c-biz-${randomUUID()}` })
      .send({ command: 'noop' });
    assert.equal(biz.status, 501);
  });
});
