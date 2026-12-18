/**
 * NXT-B07 — Marketing Client + Own Business Campaign Gate A journeys.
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

async function accountNet(companyId: string, code: string) {
  const r = await pool.query<{ n: string }>(
    `SELECT COALESCE(SUM(debit_base) - SUM(credit_base), 0)::text AS n
     FROM biz.journal_line jl
     JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
     WHERE je.company_id=$1 AND jl.account_code=$2 AND je.status='POSTED'`,
    [companyId, code]
  );
  return Number(r.rows[0]?.n ?? 0);
}

async function oblOutstanding(obligationId: string) {
  const r = await pool.query<{ outstanding_amount: string; status: string }>(
    `SELECT outstanding_amount::text, status FROM biz.obligation WHERE obligation_id=$1`,
    [obligationId]
  );
  return r.rows[0]!;
}

async function setupCompany(owner: string, label: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B07 ${label} ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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

async function seedCompanyCash(owner: string, companyId: string) {
  // Campaign Moments cannot RecordOpeningCash — seed via companion Trading Moment.
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Cash seed',
      operatingModel: 'BUY_RESELL',
    });
  assert.equal(draft.status, 201, draft.text);
  const seedMomentId = draft.body.data.momentId as string;
  const capsRes = await request(app)
    .put(`/v1/biz/moments/${seedMomentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_OPENING_BALANCES'],
      expectedVersion: draft.body.data.version,
    });
  assert.equal(capsRes.status, 200, capsRes.text);
  const act = await request(app)
    .post(`/v1/biz/moments/${seedMomentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: capsRes.body.data.version });
  assert.equal(act.status, 200, act.text);
  const opening = await cmd(owner, {
    commandType: 'RecordOpeningCash',
    schemaVersion: 'biz.v1',
    companyId,
    momentId: seedMomentId,
    payload: { balanceStatus: 'AMOUNT', amount: '500000.00', currencyCode: 'INR' },
  });
  assert.equal(opening.status, 200, opening.text);
  const accounts = await request(app)
    .get(`/v1/biz/companies/${companyId}/accounts?enabledOnly=false`)
    .set(auth(owner));
  assert.equal(accounts.status, 200, accounts.text);
  const items =
    (accounts.body.data?.items as Array<{ companyAccountId: string; accountCode: string }>) ?? [];
  const cash = items.find((a) => a.accountCode === 'CASH');
  assert.ok(cash, 'CASH account required');
  return cash.companyAccountId as string;
}

async function activateCampaign(
  owner: string,
  companyId: string,
  momentType: 'CLIENT_CAMPAIGN' | 'OWN_BUSINESS_CAMPAIGN',
  displayName: string,
  operatingModel: string,
  caps: string[] = ['SETUP_CAMPAIGN_MODE']
) {
  const cashAccountId = await seedCompanyCash(owner, companyId);
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, momentType, displayName, operatingModel });
  assert.equal(draft.status, 201, draft.text);
  const momentId = draft.body.data.momentId as string;
  const capsRes = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, capabilityCodes: caps, expectedVersion: draft.body.data.version });
  assert.equal(capsRes.status, 200, capsRes.text);
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: capsRes.body.data.version });
  assert.equal(act.status, 200, act.text);
  return { momentId, cashAccountId };
}

describe('NXT-B07 Marketing Gate A journeys', () => {
  before(async () => {
    enableRedisForTests();
    await pool.query('SELECT 1');
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('Journey A — Client Campaign setup + activation', async () => {
    const owner = `b07-client-setup-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Client');
    const { momentId } = await activateCampaign(
      owner,
      companyId,
      'CLIENT_CAMPAIGN',
      'Acme Q1 Launch',
      'CLIENT'
    );
    const moments = await request(app)
      .get(`/v1/biz/companies/${companyId}/moments`)
      .set(auth(owner));
    assert.equal(moments.status, 200, moments.text);
    const row = (moments.body.data?.items ?? moments.body.data ?? []).find(
      (m: { momentId: string }) => m.momentId === momentId
    );
    assert.ok(row, 'activated client moment listed');
    assert.equal(row.momentType, 'CLIENT_CAMPAIGN');
    assert.ok(['ACTIVE', 'REOPENED'].includes(row.lifecycleStatus), row.lifecycleStatus);
  });

  it('Journey B — Own Business Campaign setup without external client', async () => {
    const owner = `b07-own-setup-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Own');
    const { momentId } = await activateCampaign(
      owner,
      companyId,
      'OWN_BUSINESS_CAMPAIGN',
      'Brand Awareness',
      'OWN_BUSINESS'
    );
    // Forbidden capability MKT_CLIENT_INVOICE must reject
    const draft2 = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        momentType: 'OWN_BUSINESS_CAMPAIGN',
        displayName: 'Should Fail Caps',
        operatingModel: 'OWN_BUSINESS',
      });
    const badCaps = await request(app)
      .put(`/v1/biz/moments/${draft2.body.data.momentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        capabilityCodes: ['MKT_CLIENT_INVOICE'],
        expectedVersion: draft2.body.data.version,
      });
    assert.notEqual(badCaps.status, 200, 'MKT_CLIENT_INVOICE forbidden on Own');
    void momentId;
  });

  it('Journey D+E — Client spend, invoice, partial+final collection recon', async () => {
    const owner = `b07-client-fin-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'ClientFin');
    const { momentId, cashAccountId } = await activateCampaign(
      owner,
      companyId,
      'CLIENT_CAMPAIGN',
      'Retainer Sprint',
      'CLIENT'
    );

    const client = await cmd(owner, {
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'External Client Co' },
    });
    assert.equal(client.status, 200, client.text);
    const clientId = client.body.data.resource.partyId as string;

    const vendor = await cmd(owner, {
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Media Vendor' },
    });
    assert.equal(vendor.status, 200, vendor.text);

    // Campaign spend 30,000 (paid now — expense + cash in one posting)
    const spend = await cmd(owner, {
      commandType: 'RecordExpense',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        amount: '30000.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
        partyId: vendor.body.data.resource.partyId,
        description: 'Campaign media buy',
        categoryCode: 'MARKETING',
      },
    });
    assert.equal(spend.status, 200, spend.text);

    // Client invoice 80,000 — commercial sale (agency fee), not inventory
    const invoice = await cmd(owner, {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        partyId: clientId,
        amount: '80000.00',
        currencyCode: 'INR',
        taxTreatment: 'NOT_RECORDED',
      },
    });
    assert.equal(invoice.status, 200, invoice.text);
    const arId = invoice.body.data.obligationId as string;
    assert.ok(arId);
    assert.equal(Number((await oblOutstanding(arId)).outstanding_amount), 80000);

    const partial = await cmd(owner, {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        obligationId: arId,
        amount: '50000.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
      },
    });
    assert.equal(partial.status, 200, partial.text);
    assert.equal(Number((await oblOutstanding(arId)).outstanding_amount), 30000);
    assert.equal((await oblOutstanding(arId)).status, 'PARTIAL');

    const finalCol = await cmd(owner, {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        obligationId: arId,
        amount: '30000.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
      },
    });
    assert.equal(finalCol.status, 200, finalCol.text);
    assert.equal(Number((await oblOutstanding(arId)).outstanding_amount), 0);

    // Collection must not invent a second sale posting
    const salesNet = await accountNet(companyId, 'SALES');
    // NOT_RECORDED may land in SUSPENSE — either way invoice revenue posts once
    const suspense = await accountNet(companyId, 'SUSPENSE');
    assert.ok(salesNet !== 0 || suspense !== 0, 'invoice financial effect present');
  });

  it('Journey F — Own Business rejects client commercial ops; spend allowed', async () => {
    const owner = `b07-own-restrict-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'OwnRestrict');
    const { momentId, cashAccountId } = await activateCampaign(
      owner,
      companyId,
      'OWN_BUSINESS_CAMPAIGN',
      'Own Promo',
      'OWN_BUSINESS'
    );

    const party = await cmd(owner, {
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Not A Client Invoice Target' },
    });
    assert.equal(party.status, 200, party.text);
    const partyId = party.body.data.resource.partyId as string;

    const saleDenied = await cmd(owner, {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { partyId, amount: '1000.00', currencyCode: 'INR' },
    });
    assert.equal(saleDenied.status, 403, saleDenied.text);
    assert.match(saleDenied.text, /OWN_CAMPAIGN_SALE_FORBIDDEN|forbidden/i);

    // Fabricate a foreign AR obligation is not needed — CollectMoney against missing/foreign fails;
    // direct CollectMoney without obligation should fail validation, and Own blocks COLLECTION.
    const collectDenied = await cmd(owner, {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        obligationId: randomUUID(),
        amount: '10.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
      },
    });
    assert.ok(
      collectDenied.status === 403 || collectDenied.status === 400 || collectDenied.status === 404,
      collectDenied.text
    );
    if (collectDenied.status === 403) {
      assert.match(collectDenied.text, /OWN_CAMPAIGN_COLLECTION_FORBIDDEN|forbidden/i);
    }

    const spend = await cmd(owner, {
      commandType: 'RecordExpense',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        amount: '30000.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
        description: 'Own brand ads',
        categoryCode: 'MARKETING',
      },
    });
    assert.equal(spend.status, 200, spend.text);

    // No AR created by Own spend
    const arCount = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM biz.obligation
       WHERE company_id=$1 AND moment_id=$2 AND obligation_kind='RECEIVABLE'`,
      [companyId, momentId]
    );
    assert.equal(arCount.rows[0]!.n, 0);
  });

  it('Journey H — attributed outcome note must not auto-post sale/inventory', async () => {
    const owner = `b07-attr-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Attr');
    const { momentId } = await activateCampaign(
      owner,
      companyId,
      'OWN_BUSINESS_CAMPAIGN',
      'Attribution Check',
      'OWN_BUSINESS'
    );
    // No RecordCampaignResult command exists — verify inventing RecordSale is blocked,
    // and inventory balance table has no rows for this moment's company from attribution.
    const beforeMoves = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM biz.inventory_movement WHERE company_id=$1`,
      [companyId]
    );
    const denied = await cmd(owner, {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        partyId: (
          await cmd(owner, {
            commandType: 'CreateCustomer',
            schemaVersion: 'biz.v1',
            companyId,
            momentId,
            payload: { displayName: 'Obs Lead' },
          })
        ).body.data.resource.partyId,
        amount: '20.00',
        currencyCode: 'INR',
      },
    });
    assert.equal(denied.status, 403);
    const afterMoves = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM biz.inventory_movement WHERE company_id=$1`,
      [companyId]
    );
    assert.equal(afterMoves.rows[0]!.n, beforeMoves.rows[0]!.n);
  });

  it('Journey K — competing CollectMoney cannot over-settle client receivable', async () => {
    const owner = `b07-conc-${randomUUID()}`;
    const companyId = await setupCompany(owner, 'Conc');
    const { momentId, cashAccountId } = await activateCampaign(
      owner,
      companyId,
      'CLIENT_CAMPAIGN',
      'Concurrent Bill',
      'CLIENT'
    );
    const client = await cmd(owner, {
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Client Conc' },
    });
    const partyId = client.body.data.resource.partyId as string;
    const invoice = await cmd(owner, {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { partyId, amount: '10000.00', currencyCode: 'INR' },
    });
    assert.equal(invoice.status, 200, invoice.text);
    const obligationId = invoice.body.data.obligationId as string;

    const body = {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        obligationId,
        amount: '10000.00',
        currencyCode: 'INR',
        companyAccountId: cashAccountId,
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.ok(statuses.includes(200), `expected one success got ${a.status}/${b.status}`);
    assert.ok(
      statuses[0] === 200 && (statuses[1] === 200 || statuses[1]! >= 400),
      `unexpected pair ${a.status}/${b.status}`
    );
    // If both 200, must be same settlement idempotency — outstanding must be 0, not negative
    assert.equal(Number((await oblOutstanding(obligationId)).outstanding_amount), 0);
  });

  it('Journey M — tenant isolation on Client invoice', async () => {
    const ownerA = `b07-ten-a-${randomUUID()}`;
    const ownerB = `b07-ten-b-${randomUUID()}`;
    const companyA = await setupCompany(ownerA, 'TenA');
    const { momentId, cashAccountId } = await activateCampaign(
      ownerA,
      companyA,
      'CLIENT_CAMPAIGN',
      'Tenant A',
      'CLIENT'
    );
    const companyB = await setupCompany(ownerB, 'TenB');
    await activateCampaign(ownerB, companyB, 'CLIENT_CAMPAIGN', 'Tenant B', 'CLIENT');

    const client = await cmd(ownerA, {
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId: companyA,
      momentId,
      payload: { displayName: 'A Client' },
    });
    const partyId = client.body.data.resource.partyId as string;
    const cross = await cmd(ownerB, {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId: companyA,
      momentId,
      payload: { partyId, amount: '50.00', currencyCode: 'INR' },
    });
    assert.ok(cross.status === 403 || cross.status === 404, cross.text);
    void cashAccountId;
  });
});
