/**
 * Group Wedding live records: create WEDDING, persist setup preferences,
 * list/create/patch/delete wedding records. No seed rows.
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
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function userIdFor(uid: string): string {
  return firebaseUserId(projectId, uid);
}

async function ensureUser(userId: string, email: string): Promise<void> {
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, email, 'Group Wedding']
  );
}

async function createWedding(uid: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@wedding.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `wg-moment-${randomUUID()}`)
    .send({
      domainCode: 'GROUP',
      momentTypeCode: 'WEDDING',
      title: 'Live Wedding',
      status: 'DRAFT',
      timezone: 'Asia/Kolkata',
      groupSetup: {
        budgetAmount: '0',
        budgetCurrencyCode: 'INR',
        setupPreferences: {
          couple: 'Live Couple',
          tradition: 'Custom',
          creator: 'Family or couple',
          model: 'Family managed',
        },
      },
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.momentId as string;
}

describe('Group Wedding API', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('creates an empty WEDDING and hydrates live setup preferences', async () => {
    const uid = `wg-setup-${randomUUID().slice(0, 8)}`;
    const momentId = await createWedding(uid);
    const setup = await request(app)
      .get(`/v1/group/moments/${momentId}/setup`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(setup.status, 200, JSON.stringify(setup.body));
    const prefs = (setup.body.data.setupPreferences ?? setup.body.data.payload?.setupPreferences ?? {}) as Record<string, unknown>;
    assert.equal(prefs.couple, 'Live Couple');
    assert.equal(prefs.tradition, 'Custom');

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/wedding-records`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.deepEqual(listed.body.data.items, []);
  });

  it('creates, lists, patches, and deletes a live ceremony record', async () => {
    const uid = `wg-cer-${randomUUID().slice(0, 8)}`;
    const momentId = await createWedding(uid);
    const created = await request(app)
      .post(`/v1/moments/${momentId}/wedding-records`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `wg-cer-${randomUUID()}`)
      .send({
        kind: 'ceremonies',
        title: 'Main ceremony',
        status: 'Planned',
        payload: { venue: 'Saved venue', date: '2026-12-20' },
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const weddingRecordId = created.body.data.weddingRecordId as string;
    assert.ok(weddingRecordId);

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/wedding-records?kind=ceremonies`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.ok((listed.body.data.items as Array<{ title: string }>).some((row) => row.title === 'Main ceremony'));

    const patched = await request(app)
      .patch(`/v1/moments/${momentId}/wedding-records/${weddingRecordId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `wg-cer-patch-${randomUUID()}`)
      .send({ status: 'Ready', payload: { venue: 'Updated venue' } });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.status, 'Ready');
    assert.equal(patched.body.data.payload.venue, 'Updated venue');

    const deleted = await request(app)
      .delete(`/v1/moments/${momentId}/wedding-records/${weddingRecordId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `wg-cer-del-${randomUUID()}`);
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
  });

  it('refuses wedding records on a TRIP moment', async () => {
    const uid = `wg-trip-${randomUUID().slice(0, 8)}`;
    await ensureUser(userIdFor(uid), `${uid}@wedding.local`);
    const created = await request(app)
      .post('/v1/moments')
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `wg-trip-${randomUUID()}`)
      .send({
        domainCode: 'GROUP',
        momentTypeCode: 'TRIP',
        title: 'Live Trip',
        groupSetup: { budgetAmount: '1000', budgetCurrencyCode: 'INR' },
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const momentId = created.body.data.momentId as string;
    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/wedding-records`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 400, JSON.stringify(listed.body));
  });
});
