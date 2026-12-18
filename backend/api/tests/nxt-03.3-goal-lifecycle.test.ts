/**
 * NXT-03.3 FUTURE_GOAL lifecycle: create, optional amount/currency/date,
 * milestone progress, edit, complete, archive. INFORMATIONAL_CHECKIN only.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = process.env.MOMENTRA_REQUIRE_TEST_DB ?? '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
delete process.env.REDIS_URL;

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

async function ensureUser(uid: string): Promise<string> {
  const userId = firebaseUserId(projectId, uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt033-goal.local`, 'NXT-03.3 Goal']
  );
  return userId;
}

async function createMoment(uid: string, momentTypeCode: string): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `n33-g-m-${randomUUID()}`)
    .send({ domainCode: 'PERSONAL', momentTypeCode, title: `Goal ${uid.slice(0, 8)}` });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

describe('NXT-03.3 FUTURE_GOAL lifecycle', () => {
  before(async () => {
    const identity = await getPool().query<{ current_database: string; marker: string }>(
      `SELECT current_database(),
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker`
    );
    assert.equal(identity.rows[0]?.current_database, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
  });

  after(async () => {
    await closePool();
  });

  it('creates goal with amount/currency/date, milestone progress, edit, complete, archive', async () => {
    const uid = `n33-goal-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const lifeId = await createMoment(uid, 'LIFE_RHYTHM');
    const futureId = await createMoment(uid, 'FUTURE_GOAL');

    const rejected = await request(app)
      .post(`/v1/moments/${lifeId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-life-${randomUUID()}` })
      .send({ title: 'Wrong moment', targetAmount: '100.00', currencyCode: 'INR' });
    assert.notEqual(rejected.status, 201, JSON.stringify(rejected.body));

    const created = await request(app)
      .post(`/v1/moments/${futureId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-c-${randomUUID()}` })
      .send({
        title: 'Native goal',
        targetAmount: '2500.00',
        currencyCode: 'USD',
        targetAt: '2027-12-31T00:00:00.000Z',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const goalId = created.body.data.goalId as string;
    assert.ok(goalId);

    const fetched = await request(app).get(`/v1/personal/goals/${goalId}`).set(auth(uid));
    assert.equal(fetched.status, 200, JSON.stringify(fetched.body));
    assert.equal(fetched.body.data.currencyCode, 'USD');
    assert.equal(Number(fetched.body.data.targetAmount), 2500);
    assert.equal(fetched.body.data.contributionKind, 'INFORMATIONAL_CHECKIN');
    assert.ok(fetched.body.data.targetDate);

    const milestone = await request(app)
      .post(`/v1/moments/${futureId}/milestones`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-ms-${randomUUID()}` })
      .send({ title: 'First checkpoint', goalId, status: 'COMPLETED' });
    assert.equal(milestone.status, 201, JSON.stringify(milestone.body));

    const listed = await request(app).get('/v1/personal/goals').set(auth(uid));
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const rows = listed.body.data?.items ?? listed.body.data;
    const row = (Array.isArray(rows) ? rows : []).find((g: { goalId: string }) => g.goalId === goalId);
    assert.ok(row, 'goal listed');
    assert.ok(Number(row.progressPercent) > 0 || Number(row.completedMilestoneCount) >= 1);

    const activity = await request(app).get('/v1/personal/activity').set(auth(uid));
    assert.equal(activity.status, 200);
    const acts = activity.body.data?.items ?? activity.body.data ?? [];
    const milestoneAct = (Array.isArray(acts) ? acts : []).find(
      (a: { activityCode?: string }) => a.activityCode === 'MILESTONE_RECORDED'
    );
    assert.ok(milestoneAct, 'MILESTONE_RECORDED activity present');

    const patched = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-p-${randomUUID()}` })
      .send({ title: 'Native goal edited', targetAmount: '3000.00', currencyCode: 'USD' });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.title, 'Native goal edited');
    assert.equal(Number(patched.body.data.targetAmount), 3000);

    const completed = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-done-${randomUUID()}` })
      .send({ status: 'COMPLETED' });
    assert.equal(completed.status, 200, JSON.stringify(completed.body));
    assert.equal(completed.body.data.status, 'COMPLETED');

    const archived = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-g-a-${randomUUID()}` })
      .send({ status: 'ARCHIVED' });
    assert.equal(archived.status, 200, JSON.stringify(archived.body));
    assert.equal(archived.body.data.status, 'ARCHIVED');
  });
});
