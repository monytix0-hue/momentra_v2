/**
 * NXT-B08.2 — A–D closure acceptance (plans, share update, documents, marketing + zero-posting).
 * Disposable acceptance: nxt032f :55432. Rehearsal was :55442. Do not ack protected backlog.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { snapshotPostingCounters } from '../src/modules/biz/closure-commands.ts';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_REDIS_URL =
  process.env.MOMENTRA_TEST_REDIS_URL ?? 'redis://127.0.0.1:56380/15';
process.env.REDIS_URL = process.env.REDIS_URL ?? process.env.MOMENTRA_TEST_REDIS_URL;
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.BIZ_WORKERS_PRODUCTION_ENABLED = '0';
process.env.BIZ_SCHEDULERS_ENABLED = '0';

const app = createApp();
const pool = getPool();

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? randomUUID() };
}
async function cmd(owner: string, body: Record<string, unknown>, key?: string) {
  return request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
}

async function setupCompany(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B082 ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, created.text);
  const companyId = created.body.data.companyId as string;
  await cmd(owner, {
    commandType: 'UpdateCompanySettings',
    schemaVersion: 'biz.v1',
    companyId,
    payload: { accountingCutoverOn: '2024-04-01', expectedVersion: created.body.data.version },
  });
  return companyId;
}

async function activateMoment(
  owner: string,
  companyId: string,
  momentType: string,
  name: string,
  caps: string[]
) {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, momentType, displayName: name, operatingModel: 'BUY_RESELL' });
  assert.equal(draft.status, 201, draft.text);
  const momentId = draft.body.data.momentId as string;
  await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, capabilityCodes: caps, expectedVersion: draft.body.data.version });
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId });
  assert.equal(act.status, 200, act.text);
  return momentId;
}

describe('NXT-B08.2 closure A–D journeys', () => {
  before(async () => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('Plans/targets create revise archive + OCC + unauthorized', async () => {
    const owner = `b082-plan-${randomUUID()}`;
    const stranger = `b082-x-${randomUUID()}`;
    const companyId = await setupCompany(owner);
    const momentId = await activateMoment(owner, companyId, 'TRADING_DISTRIBUTION', 'PlanMom', [
      'BUY_RESELL',
      'SETUP_OPENING_BALANCES',
    ]);
    const plan = await cmd(owner, {
      commandType: 'CreateBusinessPlan',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        momentId,
        title: 'Q1 Plan',
        periodKind: 'QUARTER',
        periodStart: '2026-01-01',
        periodEnd: '2026-03-31',
      },
    });
    assert.equal(plan.status, 200, plan.text);
    const planId = plan.body.data.planId as string;
    const rev = await cmd(owner, {
      commandType: 'ReviseBusinessPlan',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, planId, expectedVersion: 1, changeSummary: 'rename', title: 'Q1 Plan v2' },
    });
    assert.equal(rev.status, 200, rev.text);
    const stale = await cmd(owner, {
      commandType: 'ReviseBusinessPlan',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, planId, expectedVersion: 1, changeSummary: 'stale' },
    });
    assert.equal(stale.status, 409);
    const tgt = await cmd(owner, {
      commandType: 'DefineBusinessTarget',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        momentId,
        planId,
        metricCode: 'SALES_REVENUE',
        unitCode: 'INR',
        targetValue: 100000,
        currencyCode: 'INR',
        periodKind: 'QUARTER',
        periodStart: '2026-01-01',
        periodEnd: '2026-03-31',
      },
    });
    assert.equal(tgt.status, 200, tgt.text);
    const targetId = tgt.body.data.targetId as string;
    const tgt2 = await cmd(owner, {
      commandType: 'ReviseBusinessTarget',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, targetId, expectedVersion: 1, targetValue: 120000 },
    });
    assert.equal(tgt2.status, 200, tgt2.text);
    const hist = await request(app)
      .get(`/v1/biz/companies/${companyId}/targets?momentId=${momentId}&includeSuperseded=1`)
      .set(auth(owner));
    assert.equal(hist.status, 200);
    assert.ok((hist.body.data.items as unknown[]).length >= 2);
    const denied = await cmd(stranger, {
      commandType: 'CreateBusinessPlan',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        momentId,
        title: 'x',
        periodKind: 'MONTH',
        periodStart: '2026-01-01',
      },
    });
    assert.ok(denied.status === 403 || denied.status === 404);
    const arch = await cmd(owner, {
      commandType: 'ArchiveBusinessPlan',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, planId, expectedVersion: rev.body.data.version },
    });
    assert.equal(arch.status, 200, arch.text);
  });

  it('Share update create/correct + cross-company denial', async () => {
    const owner = `b082-upd-${randomUUID()}`;
    const other = `b082-upd2-${randomUUID()}`;
    const companyId = await setupCompany(owner);
    const otherCo = await setupCompany(other);
    const momentId = await activateMoment(owner, companyId, 'RETAIL_STORE', 'UpdMom', [
      'RETAIL_SELL',
      'SETUP_OPENING_BALANCES',
    ]);
    const posted = await cmd(owner, {
      commandType: 'PostBusinessUpdate',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, momentId, body: 'Week update', visibility: 'MOMENT_MEMBERS' },
    });
    assert.equal(posted.status, 200, posted.text);
    const updateId = posted.body.data.updateId as string;
    const corr = await cmd(owner, {
      commandType: 'CorrectBusinessUpdate',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, updateId, expectedVersion: 1, body: 'Week update corrected', reason: 'typo' },
    });
    assert.equal(corr.status, 200, corr.text);
    const list = await request(app)
      .get(`/v1/biz/companies/${companyId}/updates?momentId=${momentId}`)
      .set(auth(owner));
    assert.equal(list.status, 200);
    assert.equal((list.body.data.items as unknown[]).length, 1);
    const x = await cmd(other, {
      commandType: 'PostBusinessUpdate',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { companyId, momentId, body: 'intrude' },
    });
    assert.ok(x.status === 403 || x.status === 404);
    void otherCo;
  });

  it('Document register rejects invalid media; registers COMPLETED scoped media', async () => {
    const owner = `b082-doc-${randomUUID()}`;
    const companyId = await setupCompany(owner);
    const momentId = await activateMoment(owner, companyId, 'MANUFACTURING', 'DocMom', [
      'MFG_PRODUCE',
      'SETUP_OPENING_BALANCES',
    ]);
    const bad = await cmd(owner, {
      commandType: 'RegisterBusinessDocument',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        momentId,
        categoryCode: 'RECEIPT',
        title: 'Bad',
        mediaUploadId: randomUUID(),
      },
    });
    assert.equal(bad.status, 400);
    const mem = await pool.query<{ user_id: string }>(
      `SELECT user_id::text FROM biz.company_membership WHERE company_id = $1 LIMIT 1`,
      [companyId]
    );
    const userId = mem.rows[0]?.user_id;
    assert.ok(userId);
    const mediaId = randomUUID();
    await pool.query(
      `INSERT INTO platform.media_upload (
         media_upload_id, user_id, scope_type, scope_id, content_type, bucket, object_key, size_bytes, status, completed_at
       ) VALUES ($1,$2::uuid,'MOMENT',$3::uuid,'application/pdf','biz-docs',$4,12,'COMPLETED',now())`,
      [mediaId, userId, momentId, `obj-${mediaId}`]
    );
    const reg = await cmd(owner, {
      commandType: 'RegisterBusinessDocument',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        momentId,
        categoryCode: 'RECEIPT',
        title: 'Receipt 1',
        mediaUploadId: mediaId,
        sourceRecordType: 'TEST',
        sourceRecordId: randomUUID(),
      },
    });
    assert.equal(reg.status, 200, reg.text);
    const list = await request(app)
      .get(`/v1/biz/companies/${companyId}/documents?momentId=${momentId}`)
      .set(auth(owner));
    assert.equal(list.status, 200);
    assert.equal((list.body.data.items as unknown[]).length, 1);
    const arch = await cmd(owner, {
      commandType: 'ArchiveBusinessDocument',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        companyId,
        documentId: reg.body.data.documentId,
        expectedVersion: 1,
      },
    });
    assert.equal(arch.status, 200, arch.text);
  });

  it('Marketing execution + zero financial/inventory posting invariant', async () => {
    const owner = `b082-mkt-${randomUUID()}`;
    const companyId = await setupCompany(owner);
    const clientMom = await activateMoment(owner, companyId, 'CLIENT_CAMPAIGN', 'ClientCamp', [
      'MKT_CLIENT_INVOICE',
      'SETUP_OPENING_BALANCES',
    ]);
    const ownMom = await activateMoment(owner, companyId, 'OWN_BUSINESS_CAMPAIGN', 'OwnCamp', [
      'MKT_OWN_PROMOTE',
      'SETUP_OPENING_BALANCES',
    ]);
    const creative = await cmd(owner, {
      commandType: 'RecordCampaignCreative',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: clientMom,
      payload: { companyId, momentId: clientMom, title: 'Hero', channelCode: 'IG' },
    });
    assert.equal(creative.status, 200, creative.text);
    const cal = await cmd(owner, {
      commandType: 'UpsertCampaignCalendarEntry',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: clientMom,
      payload: {
        companyId,
        momentId: clientMom,
        title: 'Launch',
        entryDate: '2026-04-01',
        creativeId: creative.body.data.creativeId,
      },
    });
    assert.equal(cal.status, 200, cal.text);
    const act = await cmd(owner, {
      commandType: 'RecordCampaignActivity',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: ownMom,
      payload: {
        companyId,
        momentId: ownMom,
        activityType: 'POST',
        title: 'Story post',
        occurredOn: '2026-04-02',
      },
    });
    assert.equal(act.status, 200, act.text);
    const before = await pool.connect().then(async (c) => {
      try {
        return await snapshotPostingCounters(c, companyId);
      } finally {
        c.release();
      }
    });
    const result = await cmd(owner, {
      commandType: 'RecordCampaignResult',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: clientMom,
      payload: {
        companyId,
        momentId: clientMom,
        metricCode: 'IMPRESSIONS',
        metricUnit: 'COUNT',
        observedValue: 1500,
        periodStart: '2026-04-01',
        periodEnd: '2026-04-07',
        channelCode: 'IG',
      },
    });
    assert.equal(result.status, 200, result.text);
    assert.equal(result.body.data.postingInvariant, 'ZERO');
    const after = await pool.connect().then(async (c) => {
      try {
        return await snapshotPostingCounters(c, companyId);
      } finally {
        c.release();
      }
    });
    assert.deepEqual(after, before);
    const corr = await cmd(owner, {
      commandType: 'CorrectCampaignResult',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: clientMom,
      payload: {
        companyId,
        resultId: result.body.data.resultId,
        expectedVersion: 1,
        observedValue: 1600,
      },
    });
    assert.equal(corr.status, 200, corr.text);
    const after2 = await pool.connect().then(async (c) => {
      try {
        return await snapshotPostingCounters(c, companyId);
      } finally {
        c.release();
      }
    });
    assert.deepEqual(after2, before);
    // Trading moment rejected for marketing cmds
    const trading = await activateMoment(owner, companyId, 'TRADING_DISTRIBUTION', 'T', [
      'BUY_RESELL',
      'SETUP_OPENING_BALANCES',
    ]);
    const bad = await cmd(owner, {
      commandType: 'RecordCampaignResult',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: trading,
      payload: {
        companyId,
        momentId: trading,
        metricCode: 'X',
        metricUnit: 'U',
        observedValue: 1,
        periodStart: '2026-01-01',
        periodEnd: '2026-01-02',
      },
    });
    assert.equal(bad.status, 400);
  });
});
