/**
 * NXT-03.2D Personal Activity correctness.
 * Isolated disposable Postgres/Redis only. Does not touch the original 498 PENDING backlog.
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
import { spawn, type ChildProcess } from 'node:child_process';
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
  dispatchOneOutboxEvent,
  type OutboxClaimedRow,
} from '../src/platform/queue/outbox-dispatch';
import { closeQueues, enqueueOutboxJob, startOutboxWorker } from '../src/platform/queue/outbox-queue';
import { closeRedis, getRedis } from '../src/platform/redis/client';

const isolation = process.env.NXT032D_ACTIVITY === '1';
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
    [userId, `${uid}@nxt032d.local`, 'NXT-03.2D Test']
  );
  return userId;
}

async function createAccount(uid: string, accountName: string, accountType: 'BANK' | 'CASH' = 'BANK') {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-acct-${randomUUID()}` })
    .send({ accountType, accountName, currencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function createPersonalMoment(uid: string, momentTypeCode: string): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `nxt032d-moment-${randomUUID()}`)
    .send({
      domainCode: 'PERSONAL',
      momentTypeCode,
      title: `NXT032D ${uid.slice(0, 8)} ${momentTypeCode}`,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

async function createLifeOpsMoment(uid: string): Promise<string> {
  return createPersonalMoment(uid, 'LIFE_RHYTHM');
}

async function outboxForDomainEvent(domainEventId: string): Promise<OutboxClaimedRow | undefined> {
  const found = await getPool().query<OutboxClaimedRow>(
    `SELECT outbox_event_id, domain_event_id, topic_code, partition_key
     FROM events.outbox_event
     WHERE domain_event_id = $1
     ORDER BY created_at ASC
     LIMIT 1`,
    [domainEventId]
  );
  return found.rows[0];
}

async function claimOutboxById(outboxEventId: string, workerId: string): Promise<OutboxClaimedRow | undefined> {
  const claimed = await getPool().query<OutboxClaimedRow>(
    `UPDATE events.outbox_event
     SET status = 'PROCESSING',
         locked_by = $2,
         locked_at = now(),
         attempt_count = attempt_count + 1,
         updated_at = now()
     WHERE outbox_event_id = $1
       AND status IN ('PENDING', 'FAILED')
     RETURNING outbox_event_id, domain_event_id, topic_code, partition_key`,
    [outboxEventId, workerId]
  );
  return claimed.rows[0];
}

async function activityRows(userId: string, expenseId?: string) {
  if (expenseId) {
    return getPool().query<{
      recent_activity_id: string;
      activity_code: string;
      source_event_id: string;
      occurred_at: Date;
      payload: Record<string, unknown>;
    }>(
      `SELECT recent_activity_id, activity_code, source_event_id, occurred_at, activity_payload AS payload
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'expenseId' = $2
       ORDER BY created_at`,
      [userId, expenseId]
    );
  }
  return getPool().query<{
    recent_activity_id: string;
    activity_code: string;
    source_event_id: string;
    occurred_at: Date;
    payload: Record<string, unknown>;
  }>(
    `SELECT recent_activity_id, activity_code, source_event_id, occurred_at, activity_payload AS payload
     FROM projection.recent_activity
     WHERE user_id = $1
     ORDER BY occurred_at DESC, recent_activity_id DESC`,
    [userId]
  );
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

async function waitFor(child: ChildProcess, buf: { stdout: string; stderr: string }, needle: string, ms = 20000) {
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
}

function workerEnv(): NodeJS.ProcessEnv {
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
  };
}

describe('NXT-03.2D Personal Activity', { skip: !isolation }, () => {
  before(async () => {
    assert.equal(process.env.NXT032D_ISOLATED_DB, '1', 'isolated DB flag required');
    const identity = await getPool().query<{ db: string; usr: string; marker: string; started: string }>(
      `SELECT current_database() AS db,
              current_user AS usr,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker,
              pg_postmaster_start_time()::text AS started`
    );
    assert.equal(identity.rows[0]?.db, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.usr, 'momentra_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
    if (process.env.NXT032D_EXPECTED_PG_START) {
      assert.equal(identity.rows[0]?.started, process.env.NXT032D_EXPECTED_PG_START);
    }
    const pending = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.outbox_event WHERE status = 'PENDING'`
    );
    assert.notEqual(Number(pending.rows[0]?.n ?? '0'), 498, 'refusing original 498 PENDING backlog');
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

  it('1-7. Bank expense persists, Activity GET returns it, retries stay deduplicated', async () => {
    const uid = `nxt032d-exp-${randomUUID().slice(0, 8)}`;
    const other = `nxt032d-oth-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    await ensureUser(other);
    const bankId = await createAccount(uid, `Bank ${uid.slice(-4)}`, 'BANK');
    const key = `nxt032d-exp-${randomUUID()}`;
    const body = {
      amount: '125.5000',
      currencyCode: 'INR',
      merchantName: 'NXT032D Bank Expense',
      lifeAreaCode: 'P1',
      lifeSubcategoryCode: 'P1.1',
      financialAccountId: bankId,
      origin: 'QUICK_ADD',
      effectiveAt: '2026-12-16T04:00:00.000Z',
    };

    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;

    const expense = await getPool().query<{ financial_account_id: string; amount: string; status: string }>(
      `SELECT financial_account_id, amount::text AS amount, status
       FROM finance.expense WHERE expense_id = $1 AND created_by_user_id = $2`,
      [expenseId, userId]
    );
    assert.equal(expense.rows[0]?.financial_account_id, bankId);
    assert.equal(expense.rows[0]?.status, 'POSTED');

    const rows = await activityRows(userId, expenseId);
    assert.equal(rows.rowCount, 1);
    assert.equal(rows.rows[0]?.activity_code, 'EXPENSE_RECORDED');
    assert.equal(rows.rows[0]?.payload.financialAccountId, bankId);
    assert.equal(rows.rows[0]?.payload.currencyCode, 'INR');
    assert.equal(rows.rows[0]?.payload.categoryCode, 'P1');
    assert.equal(rows.rows[0]?.payload.subcategoryCode, 'P1.1');
    assert.equal(rows.rows[0]?.payload.status, 'POSTED');
    assert.ok(rows.rows[0]?.source_event_id);

    const get = await request(app).get('/v1/personal/activity?limit=20').set(auth(uid));
    assert.equal(get.status, 200, JSON.stringify(get.body));
    const item = (get.body.data.items as Array<{
      recentActivityId?: string;
      activityCode?: string;
      occurredAt?: string;
      activityPayload?: { expenseId?: string; financialAccountId?: string };
    }>).find((row) => row.activityPayload?.expenseId === expenseId);
    assert.ok(item, JSON.stringify(get.body));
    assert.equal(item?.recentActivityId, rows.rows[0]?.recent_activity_id);
    assert.equal(item?.activityCode, 'EXPENSE_RECORDED');
    assert.equal(item?.activityPayload?.financialAccountId, bankId);
    assert.ok(item?.occurredAt);

    const retry = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(retry.status, 201, JSON.stringify(retry.body));
    assert.equal(retry.body.data.expenseId, expenseId);

    const expenseCount = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense WHERE created_by_user_id = $1`,
      [userId]
    );
    assert.equal(expenseCount.rows[0]?.n, '1');
    const afterRetry = await activityRows(userId, expenseId);
    assert.equal(afterRetry.rowCount, 1);

    const domainEventId = rows.rows[0]!.source_event_id;
    const found = await outboxForDomainEvent(domainEventId);
    assert.ok(found, 'expense outbox row missing');
    const mine = await claimOutboxById(found!.outbox_event_id, 'nxt032d-dup');
    assert.ok(mine, 'expense outbox row could not be claimed by id');
    await dispatchOneOutboxEvent(mine!, { workerId: 'nxt032d-dup' });
    await enqueueOutboxJob({
      outboxEventId: mine!.outbox_event_id,
      domainEventId,
      topicCode: mine!.topic_code,
      partitionKey: mine!.partition_key,
    });
    await enqueueOutboxJob({
      outboxEventId: mine!.outbox_event_id,
      domainEventId,
      topicCode: mine!.topic_code,
      partitionKey: mine!.partition_key,
    });

    let acked = 0;
    const worker = startOutboxWorker(async (job) => {
      const found = await getPool().query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM projection.recent_activity
         WHERE user_id = $1 AND source_event_id = $2`,
        [userId, job.data.domainEventId]
      );
      if (job.data.topicCode === 'PERSONALEXPENSECREATED') {
        assert.equal(found.rows[0]?.n, '1');
      }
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
    while (acked < 1 && Date.now() - started < 8000) {
      await new Promise((r) => setTimeout(r, 100));
    }
    await worker.close();
    assert.ok(acked >= 1);

    const afterDup = await activityRows(userId, expenseId);
    assert.equal(afterDup.rowCount, 1);
    const stillOneExpense = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense WHERE created_by_user_id = $1`,
      [userId]
    );
    assert.equal(stillOneExpense.rows[0]?.n, '1');

    const otherGet = await request(app).get('/v1/personal/activity?limit=20').set(auth(other));
    assert.equal(otherGet.status, 200, JSON.stringify(otherGet.body));
    const leaked = (otherGet.body.data.items as Array<{ activityPayload?: { expenseId?: string } }>).some(
      (row) => row.activityPayload?.expenseId === expenseId
    );
    assert.equal(leaked, false);
  });

  it('8-11. correction, refund, and void follow the approved Activity contract', async () => {
    const uid = `nxt032d-cor-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const bankId = await createAccount(uid, `Bank ${uid.slice(-4)}`, 'BANK');
    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-cor-exp-${randomUUID()}` })
      .send({
        amount: '90.0000',
        currencyCode: 'INR',
        merchantName: 'NXT032D Original',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: bankId,
        origin: 'QUICK_ADD',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;
    const original = await activityRows(userId, expenseId);
    const originalId = original.rows[0]!.recent_activity_id;
    const originalSource = original.rows[0]!.source_event_id;

    const patched = await request(app)
      .patch(`/v1/personal/expenses/${expenseId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-patch-${randomUUID()}` })
      .send({
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.2',
        merchantName: 'NXT032D Corrected',
      });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    const afterPatch = await activityRows(userId, expenseId);
    assert.equal(afterPatch.rowCount, 1);
    assert.equal(afterPatch.rows[0]?.recent_activity_id, originalId);
    assert.equal(afterPatch.rows[0]?.source_event_id, originalSource);
    assert.equal(afterPatch.rows[0]?.payload.subcategoryCode, 'P1.2');
    assert.ok(afterPatch.rows[0]?.payload.correctionEventId);

    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-refund-${randomUUID()}` })
      .send({ amount: '15.0000' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));
    const refundId = refund.body.data.expenseId as string;
    const refundRows = await activityRows(userId, refundId);
    assert.equal(refundRows.rowCount, 1);
    assert.equal(refundRows.rows[0]?.activity_code, 'REFUND_RECORDED');
    assert.equal(refundRows.rows[0]?.payload.financialAccountId, bankId);
    assert.equal(refundRows.rows[0]?.payload.reversedExpenseId, expenseId);

    const voidCreated = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-void-src-${randomUUID()}` })
      .send({
        amount: '40.0000',
        currencyCode: 'INR',
        merchantName: 'NXT032D Void Target',
        lifeAreaCode: 'P2',
        lifeSubcategoryCode: 'P2.1',
        financialAccountId: bankId,
        origin: 'QUICK_ADD',
      });
    assert.equal(voidCreated.status, 201, JSON.stringify(voidCreated.body));
    const voidExpenseId = voidCreated.body.data.expenseId as string;
    const voided = await request(app)
      .post(`/v1/personal/expenses/${voidExpenseId}/void`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-void-${randomUUID()}` })
      .send({});
    assert.equal(voided.status, 200, JSON.stringify(voided.body));
    const storedVoid = await activityRows(userId, voidExpenseId);
    assert.equal(storedVoid.rowCount, 1);
    assert.equal(storedVoid.rows[0]?.payload.status, 'VOIDED');
    const get = await request(app).get('/v1/personal/activity?limit=50').set(auth(uid));
    const visibleVoid = (get.body.data.items as Array<{ activityPayload?: { expenseId?: string } }>).some(
      (row) => row.activityPayload?.expenseId === voidExpenseId
    );
    assert.equal(visibleVoid, false);
    const visibleCorrected = (get.body.data.items as Array<{
      recentActivityId?: string;
      title?: string;
      activityPayload?: { expenseId?: string };
    }>).find((row) => row.activityPayload?.expenseId === expenseId);
    assert.equal(visibleCorrected?.recentActivityId, originalId);
    assert.equal(visibleCorrected?.title, 'NXT032D Corrected');
  });

  it('supports income, movement observation, attention, recovery, mood, and Personal milestones', async () => {
    const uid = `nxt032d-ops-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const momentId = await createLifeOpsMoment(uid);
    const bankId = await createAccount(uid, `Ops ${uid.slice(-4)}`, 'BANK');

    const income = await request(app)
      .post(`/v1/moments/${momentId}/income`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-inc-${randomUUID()}` })
      .send({
        amount: '200.0000',
        currencyCode: 'INR',
        description: 'NXT032D Income',
        financialAccountId: bankId,
      });
    assert.equal(income.status, 201, JSON.stringify(income.body));
    const incomeId = income.body.data.incomeId as string;
    const incomeActivity = await getPool().query<{ activity_code: string; payload: Record<string, unknown> }>(
      `SELECT activity_code, activity_payload AS payload
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'incomeId' = $2`,
      [userId, incomeId]
    );
    assert.equal(incomeActivity.rowCount, 1);
    assert.equal(incomeActivity.rows[0]?.activity_code, 'INCOME_RECORDED');

    const workout = await request(app)
      .post(`/v1/moments/${momentId}/observations`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-move-${randomUUID()}` })
      .send({
        observationType: 'RECOVERY',
        activityTypeCode: 'EXERCISE',
        numericValue: 30,
        note: 'NXT032D Workout',
      });
    assert.equal(workout.status, 201, JSON.stringify(workout.body));

    const recovery = await request(app)
      .post(`/v1/moments/${momentId}/observations`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-rec-${randomUUID()}` })
      .send({
        observationType: 'RECOVERY',
        activityTypeCode: 'SLEEP',
        numericValue: 7,
        note: 'NXT032D Recovery',
      });
    assert.equal(recovery.status, 201, JSON.stringify(recovery.body));

    const mood = await request(app)
      .post(`/v1/moments/${momentId}/observations`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-mood-${randomUUID()}` })
      .send({
        observationType: 'MOOD',
        feelingStateCode: 'CALM',
        textValue: 'NXT032D Reflection',
      });
    assert.equal(mood.status, 201, JSON.stringify(mood.body));

    const attention = await request(app)
      .post(`/v1/moments/${momentId}/attention-captures`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-att-${randomUUID()}` })
      .send({
        categoryCode: 'WORK',
        intensityCode: 'MODERATE',
        timeBlockCode: 'MORNING',
        energyRemaining: 3,
        note: 'NXT032D Attention',
      });
    assert.equal(attention.status, 201, JSON.stringify(attention.body));

    const gatedMilestone = await request(app)
      .post(`/v1/moments/${momentId}/milestones`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-ms-gated-${randomUUID()}` })
      .send({ title: 'NXT032D Gated Milestone' });
    assert.equal(gatedMilestone.status, 403, JSON.stringify(gatedMilestone.body));

    const gatedUid = `nxt032d-msg-${randomUUID().slice(0, 8)}`;
    await ensureUser(gatedUid);
    const futureGated = await createPersonalMoment(gatedUid, 'FUTURE_MILESTONE');
    const futureGatedMilestone = await request(app)
      .post(`/v1/moments/${futureGated}/milestones`)
      .set({ ...auth(gatedUid), 'Idempotency-Key': `nxt032d-ms-future-gated-${randomUUID()}` })
      .send({ title: 'NXT032D Future Type Milestone' });
    assert.equal(futureGatedMilestone.status, 403, JSON.stringify(futureGatedMilestone.body));

    const futureMomentId = await createPersonalMoment(uid, 'FUTURE_GOAL');
    const milestone = await request(app)
      .post(`/v1/moments/${futureMomentId}/milestones`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-ms-${randomUUID()}` })
      .send({ title: 'NXT032D Milestone' });
    assert.equal(milestone.status, 201, JSON.stringify(milestone.body));
    const milestoneId = milestone.body.data.milestoneId as string;
    const milestoneActivity = await getPool().query<{ activity_code: string; source_event_id: string }>(
      `SELECT activity_code, source_event_id
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'milestoneId' = $2`,
      [userId, milestoneId]
    );
    assert.equal(milestoneActivity.rowCount, 1);
    assert.equal(milestoneActivity.rows[0]?.activity_code, 'MILESTONE_RECORDED');

    const futureItem = await request(app)
      .post(`/v1/moments/${futureMomentId}/future-items`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-fi-${randomUUID()}` })
      .send({ kind: 'MILESTONE', title: 'NXT032D Future Milestone' });
    assert.equal(futureItem.status, 201, JSON.stringify(futureItem.body));
    const futureItemId = futureItem.body.data.itemId as string;
    const futureActivity = await getPool().query<{ activity_code: string }>(
      `SELECT activity_code
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'itemId' = $2`,
      [userId, futureItemId]
    );
    assert.equal(futureActivity.rowCount, 1);
    assert.equal(futureActivity.rows[0]?.activity_code, 'MILESTONE_RECORDED');

    const movement = await request(app)
      .post(`/v1/moments/${momentId}/movements`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-tr-${randomUUID()}` })
      .send({
        movementType: 'TRANSFER',
        amount: '10.0000',
        currencyCode: 'INR',
        accountId: bankId,
        description: 'NXT032D Transfer',
      });
    assert.equal(movement.status, 201, JSON.stringify(movement.body));
    const movementId = movement.body.data.movementId as string;
    const movementActivity = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'movementId' = $2`,
      [userId, movementId]
    );
    assert.equal(movementActivity.rows[0]?.n, '0');

    const codes = await getPool().query<{ activity_code: string }>(
      `SELECT activity_code FROM projection.recent_activity WHERE user_id = $1`,
      [userId]
    );
    const set = new Set(codes.rows.map((row) => row.activity_code));
    assert.ok(set.has('INCOME_RECORDED'));
    assert.ok(set.has('RECOVERY_RECORDED'));
    assert.ok(set.has('MOOD_RECORDED'));
    assert.ok(set.has('ATTENTION_CAPTURED'));
    assert.ok(set.has('MILESTONE_RECORDED'));
  });

  it('12-14. worker restart verifies Activity and duplicate delivery does not change finance', async () => {
    const uid = `nxt032d-wrk-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const bankId = await createAccount(uid, `Wrk ${uid.slice(-4)}`, 'BANK');
    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-wrk-exp-${randomUUID()}` })
      .send({
        amount: '55.0000',
        currencyCode: 'INR',
        merchantName: 'NXT032D Worker',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: bankId,
        origin: 'QUICK_ADD',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;
    const beforeActivity = await activityRows(userId, expenseId);
    assert.equal(beforeActivity.rowCount, 1);

    const dispatcher = spawnWorker('../workers/outbox-dispatcher/src/index.ts', workerEnv());
    const dBuf = collect(dispatcher);
    await waitFor(dispatcher, dBuf, '"msg":"started"');
    const projection = spawnWorker('../workers/projection-worker/src/index.ts', workerEnv());
    const pBuf = collect(projection);
    await waitFor(projection, pBuf, '"msg":"started"');
    await waitFor(projection, pBuf, '"msg":"activity_projection_verified"', 25000);

    projection.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 400));
    const restarted = spawnWorker('../workers/projection-worker/src/index.ts', workerEnv());
    const rBuf = collect(restarted);
    await waitFor(restarted, rBuf, '"msg":"started"');
    await new Promise((r) => setTimeout(r, 1500));

    await stopWorker(dispatcher, dBuf);
    await stopWorker(restarted, rBuf);

    const after = await activityRows(userId, expenseId);
    assert.equal(after.rowCount, 1);
    const expenses = await getPool().query<{ n: string; account: string }>(
      `SELECT COUNT(*)::text AS n, MIN(financial_account_id::text) AS account
       FROM finance.expense WHERE created_by_user_id = $1`,
      [userId]
    );
    assert.equal(expenses.rows[0]?.n, '1');
    assert.equal(expenses.rows[0]?.account, bankId);

    const consumer = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM events.event_consumer_state
       WHERE consumer_code = 'PROJECTION_WORKER' AND domain_event_id = $1 AND status = 'SUCCEEDED'`,
      [beforeActivity.rows[0]!.source_event_id]
    );
    assert.equal(consumer.rows[0]?.n, '1');
  });

  it('16-17. Activity filters, empty state, pagination, and unsupported events', async () => {
    const uid = `nxt032d-flt-${randomUUID().slice(0, 8)}`;
    const emptyUid = `nxt032d-emp-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    await ensureUser(emptyUid);
    const momentId = await createLifeOpsMoment(uid);
    const bankId = await createAccount(uid, `Flt ${uid.slice(-4)}`, 'BANK');

    const empty = await request(app).get('/v1/personal/activity?limit=20').set(auth(emptyUid));
    assert.equal(empty.status, 200, JSON.stringify(empty.body));
    assert.deepEqual(empty.body.data.items, []);
    assert.equal(empty.body.data.nextCursor ?? empty.body.nextCursor ?? null, null);

    for (const title of ['NXT032D Page A', 'NXT032D Page B']) {
      const created = await request(app)
        .post('/v1/personal/expenses')
        .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-page-${randomUUID()}` })
        .send({
          amount: '12.0000',
          currencyCode: 'INR',
          merchantName: title,
          lifeAreaCode: 'P1',
          lifeSubcategoryCode: 'P1.1',
          financialAccountId: bankId,
          origin: 'QUICK_ADD',
        });
      assert.equal(created.status, 201, JSON.stringify(created.body));
    }

    const page1 = await request(app).get('/v1/personal/activity?limit=1').set(auth(uid));
    assert.equal(page1.status, 200, JSON.stringify(page1.body));
    assert.equal(page1.body.data.items.length, 1);
    const cursor = page1.body.data.nextCursor ?? page1.body.nextCursor;
    assert.ok(cursor, JSON.stringify(page1.body));
    const page2 = await request(app)
      .get(`/v1/personal/activity?limit=1&cursor=${encodeURIComponent(String(cursor))}`)
      .set(auth(uid));
    assert.equal(page2.status, 200, JSON.stringify(page2.body));
    assert.equal(page2.body.data.items.length, 1);
    assert.notEqual(page1.body.data.items[0].recentActivityId, page2.body.data.items[0].recentActivityId);

    const scoped = await request(app)
      .get(`/v1/personal/activity?limit=20&momentId=${momentId}`)
      .set(auth(uid));
    assert.equal(scoped.status, 200, JSON.stringify(scoped.body));
    assert.ok(Array.isArray(scoped.body.data.items));

    const synthetic = await withTransaction(async (client) =>
      insertDomainEventAndOutbox(client, ctxFor(uid), {
        eventName: 'NXT032DUNSUPPORTED',
        domainCode: 'PLATFORM',
        aggregateType: 'DEVICE',
        aggregateId: randomUUID(),
        payload: { probe: true },
        topicCode: 'NXT032DUNSUPPORTED',
      })
    );
    const beforeUnsupported = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM projection.recent_activity WHERE source_event_id = $1`,
      [synthetic.domainEventId]
    );
    assert.equal(beforeUnsupported.rows[0]?.n, '0');

    const found = await outboxForDomainEvent(synthetic.domainEventId);
    assert.ok(found, 'unsupported event was not found by domain event id');
    assert.equal(found!.outbox_event_id, synthetic.outboxEventId);
    const row = await claimOutboxById(found!.outbox_event_id, 'nxt032d-unsup');
    assert.ok(row, 'unsupported event could not be claimed by id');
    const published = await dispatchOneOutboxEvent(row!, { workerId: 'nxt032d-unsup' });
    assert.equal(published.outcome, 'published');
    await enqueueOutboxJob({
      outboxEventId: row!.outbox_event_id,
      domainEventId: row!.domain_event_id,
      topicCode: row!.topic_code,
      partitionKey: row!.partition_key,
    });

    const projection = spawnWorker('../workers/projection-worker/src/index.ts', workerEnv());
    const pBuf = collect(projection);
    await waitFor(projection, pBuf, '"msg":"started"');
    await waitFor(projection, pBuf, 'NXT032DUNSUPPORTED', 15000);
    await stopWorker(projection, pBuf);

    const afterUnsupported = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM projection.recent_activity WHERE source_event_id = $1`,
      [synthetic.domainEventId]
    );
    assert.equal(afterUnsupported.rows[0]?.n, '0');
    const stillThere = await getPool().query<{ status: string }>(
      `SELECT status FROM events.outbox_event WHERE outbox_event_id = $1`,
      [synthetic.outboxEventId]
    );
    assert.equal(stillThere.rows[0]?.status, 'PUBLISHED');
    void userId;
  });

  it('19. Business remains fail-closed', async () => {
    const uid = `nxt032d-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const legacy = await request(app).get('/v1/business/companies').set(auth(uid));
    assert.equal(legacy.status, 501);
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032d-biz-${randomUUID()}` })
      .send({ command: 'noop' });
    assert.equal(biz.status, 501);
  });
});
