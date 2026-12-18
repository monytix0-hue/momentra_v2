/**
 * NXT-B04.1 — Trading Pulse read projection.
 * Disposable identity: momentra_wp_p21_test / momentra-local-disposable-wp-p21
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';

// Set disposable-DB identity before app/config import. Static imports would
// freeze DATABASE_URL from .env and miss this isolated Postgres.
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID = 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_REDIS_URL = 'redis://127.0.0.1:56380/15';
process.env.REDIS_URL = process.env.MOMENTRA_TEST_REDIS_URL;
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.BIZ_WORKERS_PRODUCTION_ENABLED = '0';
process.env.BIZ_SCHEDULERS_ENABLED = '0';

type App = Parameters<typeof request>[0];
let app: App;
let pool: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }> };
let closePool: () => Promise<void>;
let closeQueues: () => Promise<void>;
let closeRedis: () => Promise<void>;
let enableRedisForTests: () => void;

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' };
}
function idem() {
  return { 'Idempotency-Key': randomUUID() };
}

async function setupTrading(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B04 Pulse ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, created.text);
  const companyId = created.body.data.companyId as string;
  const settings = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: created.body.data.version },
    });
  assert.equal(settings.status, 200, settings.text);
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Trading Pulse',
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
      capabilityCodes: ['SETUP_GUIDED', 'SETUP_CAPABILITY_MULTISELECT', 'SETUP_OPENING_BALANCES'],
      expectedVersion: draft.body.data.version,
    });
  assert.equal(caps.status, 200, caps.text);
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, act.text);

  const customer = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: `Cust ${randomUUID().slice(0, 4)}` },
    });
  assert.equal(customer.status, 200, customer.text);
  const partyId = customer.body.data.resource.partyId as string;

  const cash = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { balanceStatus: 'AMOUNT', amount: '100000.00', currencyCode: 'INR' },
    });
  assert.equal(cash.status, 200, cash.text);

  const accounts = await request(app).get(`/v1/biz/companies/${companyId}/accounts`).set(auth(owner));
  assert.equal(accounts.status, 200, accounts.text);
  const cashAcct = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
    (a) => a.accountCode === 'CASH'
  );
  assert.ok(cashAcct, 'CASH account enabled');

  return { companyId, momentId, partyId, cashAccountId: cashAcct!.companyAccountId };
}

describe('NXT-B04.1 Trading Pulse projection', () => {
  before(async () => {
    const appMod = await import('../src/app.ts');
    const poolMod = await import('../src/platform/database/pool.ts');
    const queueMod = await import('../src/platform/queue/outbox-queue.ts');
    const redisMod = await import('../src/platform/redis/client.ts');
    app = appMod.createApp();
    pool = poolMod.getPool();
    closePool = poolMod.closePool;
    closeQueues = queueMod.closeQueues;
    closeRedis = redisMod.closeRedis;
    enableRedisForTests = redisMod.enableRedisForTests;
    enableRedisForTests();
    const id = await pool.query(
      `SELECT current_database() AS db,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker`
    );
    assert.equal(id.rows[0].db, 'momentra_wp_p21_test');
    assert.equal(id.rows[0].marker, 'momentra-local-disposable-wp-p21');
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('aggregates RecordSale and RecordExpense and denies another company', async () => {
    const owner = `b04-pulse-${randomUUID()}`;
    const stranger = `b04-pulse-stranger-${randomUUID()}`;
    const { companyId, momentId, partyId, cashAccountId } = await setupTrading(owner);

    const sale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordSale',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          partyId,
          amount: '1180.00',
          currencyCode: 'INR',
          taxTreatment: 'TAX_EXTRA',
          taxAmount: '180.00',
        },
      });
    assert.equal(sale.status, 200, sale.text);

    const expense = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordExpense',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          amount: '250.00',
          currencyCode: 'INR',
          companyAccountId: cashAccountId,
          description: 'Office supplies',
        },
      });
    assert.equal(expense.status, 200, expense.text);

    const pulse = await request(app)
      .get(`/v1/biz/companies/${companyId}/trading-pulse`)
      .query({ momentId })
      .set(auth(owner));
    assert.equal(pulse.status, 200, pulse.text);
    const data = pulse.body.data;

    assert.equal(data.sales.availability, 'live');
    assert.equal(Number(data.sales.amount), 1000);
    assert.equal(data.expenses.availability, 'live');
    assert.equal(Number(data.expenses.amount), 250);
    assert.equal(data.receivables.availability, 'live');
    assert.equal(Number(data.receivables.outstandingAmount), 1180);
    assert.ok((data.receivables.openCount as number) >= 1);

    assert.equal(data.purchases.availability, 'zero');
    assert.equal(Number(data.purchases.amount), 0);
    assert.equal(data.payables.availability, 'zero');
    assert.equal(data.gst.availability, 'live');
    assert.equal(Number(data.gst.outputGst), 180);
    assert.equal(data.targetBudget.availability, 'unavailable');
    assert.equal(data.targetBudget.targetAmount, null);
    assert.notEqual(data.orders.availability, 'live');
    assert.ok(data.orders.availability === 'zero' || data.orders.availability === 'unavailable');
    assert.equal(data.activity.availability, 'live');
    assert.ok(
      (data.activity.items as Array<{ eventType: string }>).some((row) => row.eventType === 'SaleRecorded')
    );

    const denied = await request(app)
      .get(`/v1/biz/companies/${companyId}/trading-pulse`)
      .query({ momentId })
      .set(auth(stranger));
    assert.equal(denied.status, 404, denied.text);
    assert.equal(denied.body.data, undefined);
  });
});
