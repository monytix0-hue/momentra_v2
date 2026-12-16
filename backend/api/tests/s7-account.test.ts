/**
 * S7 account / consent / devices list tests.
 */
process.env.ALLOW_DEV_AUTH = '1';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/platform/database/pool';
import { config } from '../src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';
const uid = `s7-acct-${randomUUID().slice(0, 8)}`;

function auth() {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

describe('S7 account + consents + devices', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('PATCH /me updates displayName', async () => {
    await request(app).get('/v1/me').set(auth()).expect(200);
    const res = await request(app)
      .patch('/v1/me')
      .set(auth())
      .send({ displayName: 'S7 Tester' })
      .expect(200);
    assert.equal(res.body.data.displayName, 'S7 Tester');
  });

  it('PATCH /me updates optional birth year, location text and consent', async () => {
    const res = await request(app)
      .patch('/v1/me')
      .set(auth())
      .send({
        birthYear: 1990,
        locationText: 'Bengaluru, IN',
        locationConsentGranted: true,
      })
      .expect(200);
    assert.equal(res.body.data.birthYear, 1990);
    assert.equal(res.body.data.locationText, 'Bengaluru, IN');
    assert.equal(res.body.data.locationConsentGranted, true);
  });

  it('GET /me bootstrap surfaces optional demographic fields', async () => {
    const res = await request(app).get('/v1/me').set(auth()).expect(200);
    assert.equal(res.body.data.birthYear, 1990);
    assert.equal(res.body.data.locationText, 'Bengaluru, IN');
    assert.equal(res.body.data.locationConsentGranted, true);
  });

  it('PATCH /me rejects out-of-range birth year', async () => {
    await request(app)
      .patch('/v1/me')
      .set(auth())
      .send({ birthYear: 1800 })
      .expect(400);
  });

  it('PATCH /me can clear birth year and location by passing null', async () => {
    const res = await request(app)
      .patch('/v1/me')
      .set(auth())
      .send({ birthYear: null, locationText: null, locationConsentGranted: false })
      .expect(200);
    assert.equal(res.body.data.birthYear, null);
    assert.equal(res.body.data.locationText, null);
    assert.equal(res.body.data.locationConsentGranted, false);
  });

  it('GET /me/devices + register + list', async () => {
    const deviceId = `dev-${randomUUID().slice(0, 8)}`;
    await request(app)
      .post('/v1/me/devices')
      .set({ ...auth(), 'Idempotency-Key': randomUUID() })
      .send({ deviceId, platform: 'ANDROID', pushToken: 'tok-s7' })
      .expect(201);
    const list = await request(app).get('/v1/me/devices').set(auth()).expect(200);
    assert.ok(list.body.data.items.some((d: { deviceId: string }) => d.deviceId === deviceId));
  });

  it('consent grant + list + withdraw', async () => {
    await request(app)
      .post('/v1/me/consents/grant')
      .set({ ...auth(), 'Idempotency-Key': randomUUID() })
      .send({ purposeCode: 'PERSONAL_ANALYTICS' })
      .expect(201);
    const listed = await request(app).get('/v1/me/consents').set(auth()).expect(200);
    const row = listed.body.data.purposes.find((p: { code: string }) => p.code === 'PERSONAL_ANALYTICS');
    assert.equal(row?.granted, true);
    const withdrawn = await request(app)
      .post('/v1/me/consents/withdraw')
      .set({ ...auth(), 'Idempotency-Key': randomUUID() })
      .send({ purposeCode: 'PERSONAL_ANALYTICS' })
      .expect(200);
    assert.equal(withdrawn.body.data.status, 'WITHDRAWN');
    assert.ok(withdrawn.body.data.consentId);
  });

  it('GET /me/export returns principal-scoped package', async () => {
    const res = await request(app).get('/v1/me/export').set(auth()).expect(200);
    assert.ok(res.body.data.exportedAt);
    assert.equal(res.body.data.profile.userId.length > 0, true);
    assert.ok(Array.isArray(res.body.data.devices));
    assert.ok(Array.isArray(res.body.data.consents));
    assert.ok(Array.isArray(res.body.data.processors));
    assert.ok(res.body.data.processors.length >= 1);
    // V106 demographic / location fields are part of the export.
    assert.ok('birthYear' in res.body.data.profile);
    assert.ok('locationText' in res.body.data.profile);
    assert.ok('locationConsentGranted' in res.body.data.profile);
  });

  it('GET /me/erasure-preflight allows clean account', async () => {
    const res = await request(app).get('/v1/me/erasure-preflight').set(auth()).expect(200);
    assert.equal(res.body.data.canErase, true);
    assert.equal(res.body.data.blockers.length, 0);
  });

  it('DELETE /me performs principal-owned erasure', async () => {
    const me = await request(app).get('/v1/me').set(auth()).expect(200);
    const userId = me.body.data.userId as string;
    assert.ok(userId);

    // Re-populate demographic data so erasure of those fields is observable.
    await request(app)
      .patch('/v1/me')
      .set(auth())
      .send({ birthYear: 1985, locationText: 'Mumbai, IN', locationConsentGranted: true })
      .expect(200);

    await request(app)
      .post('/v1/me/consents/grant')
      .set({ ...auth(), 'Idempotency-Key': randomUUID() })
      .send({ purposeCode: 'AI_INSIGHT_GENERATION' })
      .expect(201);
    const res = await request(app).delete('/v1/me').set(auth()).expect(200);
    assert.equal(res.body.data.status, 'DELETED');
    assert.equal(res.body.data.userId, userId);
    assert.ok(res.body.data.erased);
    assert.ok(res.body.data.erased.consentsWithdrawn >= 1);

    const row = await getPool().query<{
      status: string;
      display_name: string | null;
      email: string;
      birth_year: number | null;
      location_text: string | null;
      location_consent_granted: boolean;
    }>(
      `SELECT status, display_name, email, birth_year, location_text, location_consent_granted
       FROM core.user_profile WHERE user_id = $1`,
      [userId],
    );
    assert.equal(row.rows[0].status, 'DELETED');
    assert.equal(row.rows[0].display_name, null);
    assert.ok(row.rows[0].email.startsWith('erased-'));
    // V106 demographic / location data is erased alongside identity.
    assert.equal(row.rows[0].birth_year, null);
    assert.equal(row.rows[0].location_text, null);
    assert.equal(row.rows[0].location_consent_granted, false);
  });
});
