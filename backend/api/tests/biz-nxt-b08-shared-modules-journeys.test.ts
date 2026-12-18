/**
 * NXT-B08 — Shared modules Gate A journeys (approvals, action center, search, connected).
 * Disposable: momentra_nxt032f_pgdata / :55432 / Redis :56380.
 * Protected backlog 498|0|40489f… must not be touched.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';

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

async function setupCompany(owner: string, label: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B08 ${label} ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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

async function activateTrading(owner: string, companyId: string, name: string) {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: name,
      operatingModel: 'BUY_RESELL',
    });
  assert.equal(draft.status, 201, draft.text);
  const momentId = draft.body.data.momentId as string;
  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['BUY_RESELL', 'SETUP_OPENING_BALANCES'],
      expectedVersion: draft.body.data.version,
    });
  assert.equal(caps.status, 200, caps.text);
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, act.text);
  return momentId;
}

describe('NXT-B08 Shared modules Gate A journeys', () => {
  before(async () => {
    enableRedisForTests();
    await pool.query('SELECT 1');
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('Journey C — approval submit/approve lifecycle + action center refresh', async () => {
    const owner = `b08-appr-owner-${randomUUID()}`;
    const approver = `b08-appr-act-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Appr');
    const momentId = await activateTrading(owner, companyId, 'Approval Hub');

    // Invite independent approver (admin)
    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-ADMIN' });
    assert.equal(invite.status, 201, invite.text);
    const accept = await request(app)
      .post(`/v1/biz/company-invites/${invite.body.data.inviteCode}/accept`)
      .set(auth(approver))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, accept.text);

    const policy = await cmd(owner, {
      commandType: 'ConfigureApprovalPolicy',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        actionCode: 'B08_TEST_ACTION',
        currencyCode: 'INR',
        requiresApproval: true,
        effectiveFrom: '2024-04-01',
      },
    });
    assert.equal(policy.status, 200, policy.text);

    const submit = await cmd(owner, {
      commandType: 'SubmitApprovalRequest',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        actionCode: 'B08_TEST_ACTION',
        payload: { note: 'needs review' },
        currencyCode: 'INR',
        amount: '1000.00',
      },
    });
    assert.equal(submit.status, 200, submit.text);
    const approvalRequestId = submit.body.data.approvalRequestId as string;
    assert.ok(approvalRequestId, submit.text);

    const centerPending = await request(app)
      .get(`/v1/biz/companies/${companyId}/action-center`)
      .set(auth(approver));
    assert.equal(centerPending.status, 200, centerPending.text);
    const pendingItems = centerPending.body.data.items as Array<{ sourceRecordId: string }>;
    assert.ok(
      pendingItems.some((i) => i.sourceRecordId === approvalRequestId),
      JSON.stringify(centerPending.body.data)
    );

    const version = Number(submit.body.data.version ?? 1);
    const approve = await cmd(approver, {
      commandType: 'ApproveRequest',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { approvalRequestId, expectedVersion: version },
    });
    assert.equal(approve.status, 200, approve.text);

    const centerAfter = await request(app)
      .get(`/v1/biz/companies/${companyId}/action-center?momentId=${momentId}`)
      .set(auth(approver));
    assert.equal(centerAfter.status, 200, centerAfter.text);
    const stillPending = (centerAfter.body.data.items as Array<{ sourceRecordId: string }>).some(
      (i) => i.sourceRecordId === approvalRequestId
    );
    assert.equal(stillPending, false, 'resolved approval must leave pending queue');
  });

  it('Journey G — company search returns authorized hits; cross-company denied', async () => {
    const ownerA = `b08-search-a-${randomUUID()}`;
    const ownerB = `b08-search-b-${randomUUID()}`;
    const companyA = await setupCompany(ownerA, 'SearchA');
    const companyB = await setupCompany(ownerB, 'SearchB');
    const momentA = await activateTrading(ownerA, companyA, 'Search Moment Alpha');

    const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
    const product = await cmd(ownerA, {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId: companyA,
      momentId: momentA,
      payload: {
        displayName: 'UniqueWidgetX99',
        skuCode: 'UW-X99',
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
    assert.equal(product.status, 200, product.text);

    const hit = await request(app)
      .get(`/v1/biz/companies/${companyA}/search`)
      .query({ q: 'UniqueWidgetX99' })
      .set(auth(ownerA));
    assert.equal(hit.status, 200, hit.text);
    const items = hit.body.data.items as Array<{ displayName: string; entityType: string }>;
    assert.ok(items.some((i) => i.displayName.includes('UniqueWidgetX99')));

    const cross = await request(app)
      .get(`/v1/biz/companies/${companyA}/search`)
      .query({ q: 'UniqueWidgetX99' })
      .set(auth(ownerB));
    assert.notEqual(cross.status, 200, 'cross-company search must not succeed');

    void companyB;
  });

  it('Journey A — connected moments lists stock-transfer edges only; empty without transfer', async () => {
    const owner = `b08-conn-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Conn');
    const momentId = await activateTrading(owner, companyId, 'Conn Source');
    const empty = await request(app)
      .get(`/v1/biz/companies/${companyId}/connected-moments`)
      .query({ momentId })
      .set(auth(owner));
    assert.equal(empty.status, 200, empty.text);
    assert.equal((empty.body.data.items as unknown[]).length, 0);
    assert.ok(typeof empty.body.data.unavailableReason === 'string');
  });

  it('Journey J — intelligence facts are deterministic counts with coverage', async () => {
    const owner = `b08-intel-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Intel');
    await activateTrading(owner, companyId, 'Intel Moment');
    const facts = await request(app)
      .get(`/v1/biz/companies/${companyId}/intelligence-facts`)
      .set(auth(owner));
    assert.equal(facts.status, 200, facts.text);
    const insights = facts.body.data.insights as Array<{
      insightId: string;
      definition: string;
      coverage: string;
    }>;
    assert.ok(insights.some((i) => i.insightId === 'pending_approvals'));
    assert.ok(insights.every((i) => i.definition && i.coverage));
  });

  it('Journey L — unauthorized action-center on foreign company denied', async () => {
    const ownerA = `b08-sec-a-${randomUUID()}`;
    const ownerB = `b08-sec-b-${randomUUID()}`;
    const companyA = await setupCompany(ownerA, 'SecA');
    await setupCompany(ownerB, 'SecB');
    const denied = await request(app)
      .get(`/v1/biz/companies/${companyA}/action-center`)
      .set(auth(ownerB));
    assert.notEqual(denied.status, 200);
  });
});
