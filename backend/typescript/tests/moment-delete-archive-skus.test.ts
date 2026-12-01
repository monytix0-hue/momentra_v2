/**
 * Business moment delete — optional archive of moment-tagged SKU/PRODUCT masters.
 */
process.env.ALLOW_DEV_AUTH = '1';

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
    [userId, email, 'Delete SKU Test']
  );
}

async function createCompany(uid: string, name: string): Promise<string> {
  const res = await request(app)
    .post('/v1/companies')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `del-sku-co-${randomUUID()}`)
    .send({ displayName: name, legalName: `${name} Legal`, timezone: 'UTC' });
  if (res.status === 501) return '';
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.companyId as string;
}

async function createOpsMoment(uid: string, companyId: string, title: string): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `del-sku-mom-${randomUUID()}`)
    .send({
      domainCode: 'BUSINESS',
      momentTypeCode: 'BUSINESS_OPERATIONS',
      title,
      companyId,
      businessSetup: {
        familyCode: 'BUSINESS_OPERATIONS',
        preferences: {
          coreOps: 'Growth',
          scope: 'Company-wide',
          model: 'Centralized',
          cadence: 'Monthly',
          monthlyBudget: '100000',
          monitoringStyle: 'Proactive',
        },
      },
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

async function momentVersion(uid: string, momentId: string): Promise<number> {
  const res = await request(app)
    .get(`/v1/moments/${momentId}`)
    .set('X-Dev-Firebase-Uid', uid);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data.version as number;
}

describe('Business moment delete archiveMomentSkus', () => {
  before(async () => {
    await getPool().query('SELECT 1');
    const table = await getPool().query<{ ok: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'business' AND table_name = 'operating_master'
       ) AS ok`
    );
    if (!table.rows[0]?.ok) {
      throw new Error('Run business migrations including operating_master before this test.');
    }
  });

  after(async () => {
    await closePool();
  });

  it('archives moment-tagged SKU/PRODUCT and keeps company-shared SKUs', async () => {
    const uid = `del-sku-${randomUUID().slice(0, 8)}`;
    await ensureUser(userIdFor(uid), `${uid}@delsku.local`);
    const companyId = await createCompany(uid, `DelSku ${uid}`);
    if (!companyId) return;

    const momentId = await createOpsMoment(uid, companyId, `Ops ${uid}`);

    const tagged = await request(app)
      .post(`/v1/companies/${companyId}/operating-masters`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `sku-tag-${randomUUID()}`)
      .send({ kind: 'SKU', name: `Tagged ${uid}`, momentId, unit: 'pcs' });
    assert.equal(tagged.status, 201, JSON.stringify(tagged.body));
    const taggedId = (tagged.body.data.id ?? tagged.body.data.masterId) as string;
    assert.ok(taggedId);

    const shared = await request(app)
      .post(`/v1/companies/${companyId}/operating-masters`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `sku-share-${randomUUID()}`)
      .send({ kind: 'SKU', name: `Shared ${uid}`, unit: 'pcs' });
    assert.equal(shared.status, 201, JSON.stringify(shared.body));
    const sharedId = (shared.body.data.id ?? shared.body.data.masterId) as string;
    assert.ok(sharedId);

    const exact = await request(app)
      .get(`/v1/companies/${companyId}/operating-masters`)
      .query({ momentId, momentIdExact: 'true', kind: 'SKU' })
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(exact.status, 200, JSON.stringify(exact.body));
    const exactIds = (exact.body.data.items as Array<{ id?: string; masterId?: string }>).map(
      (i) => i.id ?? i.masterId
    );
    assert.ok(exactIds.includes(taggedId), JSON.stringify(exactIds));
    assert.ok(!exactIds.includes(sharedId), JSON.stringify(exactIds));

    const version = await momentVersion(uid, momentId);
    const del = await request(app)
      .post(`/v1/moments/${momentId}/delete`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `del-${randomUUID()}`)
      .send({ expectedVersion: version, archiveMomentSkus: true });
    assert.ok([200, 201].includes(del.status), JSON.stringify(del.body));
    assert.equal(del.body.data.status, 'DELETED');
    assert.equal(del.body.data.archivedSkuCount, 1);

    const listActive = await request(app)
      .get(`/v1/companies/${companyId}/operating-masters`)
      .query({ kind: 'SKU' })
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listActive.status, 200, JSON.stringify(listActive.body));
    const activeIds = (listActive.body.data.items as Array<{ id?: string; masterId?: string }>).map(
      (i) => i.id ?? i.masterId
    );
    assert.ok(activeIds.includes(sharedId), 'shared company SKU must remain active');
    assert.ok(!activeIds.includes(taggedId), 'tagged SKU must not remain in active list');

    const listArchived = await request(app)
      .get(`/v1/companies/${companyId}/operating-masters`)
      .query({ kind: 'SKU', includeArchived: 'true', momentId, momentIdExact: 'true' })
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listArchived.status, 200, JSON.stringify(listArchived.body));
    const archived = listArchived.body.data.items as Array<{ id?: string; masterId?: string; status: string }>;
    assert.ok(
      archived.some((i) => (i.id ?? i.masterId) === taggedId && i.status === 'ARCHIVED'),
      JSON.stringify(archived)
    );
  });

  it('keeps moment-tagged SKUs when archiveMomentSkus is omitted', async () => {
    const uid = `del-keep-${randomUUID().slice(0, 8)}`;
    await ensureUser(userIdFor(uid), `${uid}@delsku.local`);
    const companyId = await createCompany(uid, `KeepSku ${uid}`);
    if (!companyId) return;

    const momentId = await createOpsMoment(uid, companyId, `Keep Ops ${uid}`);
    const tagged = await request(app)
      .post(`/v1/companies/${companyId}/operating-masters`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `sku-keep-${randomUUID()}`)
      .send({ kind: 'PRODUCT', name: `KeepTagged ${uid}`, momentId, unit: 'kg' });
    assert.equal(tagged.status, 201, JSON.stringify(tagged.body));
    const taggedId = (tagged.body.data.id ?? tagged.body.data.masterId) as string;

    const version = await momentVersion(uid, momentId);
    const del = await request(app)
      .post(`/v1/moments/${momentId}/delete`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `del-keep-${randomUUID()}`)
      .send({ expectedVersion: version });
    assert.ok([200, 201].includes(del.status), JSON.stringify(del.body));
    assert.equal(del.body.data.archivedSkuCount, undefined);

    const listActive = await request(app)
      .get(`/v1/companies/${companyId}/operating-masters`)
      .query({ kind: 'PRODUCT' })
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listActive.status, 200, JSON.stringify(listActive.body));
    const activeIds = (listActive.body.data.items as Array<{ id?: string; masterId?: string }>).map(
      (i) => i.id ?? i.masterId
    );
    assert.ok(activeIds.includes(taggedId), 'tagged PRODUCT must remain when keep path is used');
  });
});
