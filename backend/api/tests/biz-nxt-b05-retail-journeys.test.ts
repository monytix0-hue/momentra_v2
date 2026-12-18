/**
 * NXT-B05 — Retail journeys on disposable momentra_nxt032f / 55432 / 56380.
 * Covers: Retail activation, order rejection, Quick Sale (no stock invent),
 * Fast Sell itemized RecordSale, idempotent retry, expense, cross-company reject.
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

const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
const app = createApp();
const pool = getPool();

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? randomUUID() };
}

async function setupRetail(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B05 Retail ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, created.text);
  const companyId = created.body.data.companyId as string;
  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: created.body.data.version },
    });
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      momentType: 'RETAIL_STORE',
      displayName: 'Corner Store',
      operatingModel: 'STORE',
    });
  assert.equal(draft.status, 201, draft.text);
  const momentId = draft.body.data.momentId as string;
  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['RETAIL_SELL', 'SETUP_OPENING_BALANCES'],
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
      payload: { displayName: 'Walk-in' },
    });
  assert.equal(customer.status, 200, customer.text);
  const partyId = customer.body.data.resource.partyId as string;

  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { balanceStatus: 'AMOUNT', amount: '50000.00', currencyCode: 'INR' },
    });

  const accounts = await request(app).get(`/v1/biz/companies/${companyId}/accounts`).set(auth(owner));
  const cashAcct = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
    (a) => a.accountCode === 'CASH',
  );
  assert.ok(cashAcct);

  const product = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Retail Tea',
        skuCode: `TEA-${randomUUID().slice(0, 4)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  assert.equal(product.status, 200, product.text);
  const productId = product.body.data.resource.productId as string;

  return {
    companyId,
    momentId,
    partyId,
    productId,
    cashAccountId: cashAcct!.companyAccountId,
  };
}

describe('NXT-B05 Retail journeys', () => {
  before(async () => {
    enableRedisForTests();
    await pool.query('SELECT 1');
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('Journey A — activate Retail Moment and reject obsolete customer order', async () => {
    const owner = `b05-a-${randomUUID()}`;
    const ctx = await setupRetail(owner);
    const forbidden = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateCustomerOrder',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.partyId,
          currencyCode: 'INR',
          lines: [{ productId: ctx.productId, quantity: '1', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(forbidden.status, 400, forbidden.text);
    assert.match(JSON.stringify(forbidden.body), /RETAIL_ORDER_FORBIDDEN|Retail forbids/i);
  });

  it('Journey C — Quick Sale amount-only posts financials without inventing inventory lines', async () => {
    const owner = `b05-c-${randomUUID()}`;
    const ctx = await setupRetail(owner);
    const beforeInv = await pool.query(
      `SELECT COALESCE(SUM(on_hand_qty::numeric), 0)::text AS q FROM biz.inventory_balance WHERE company_id = $1`,
      [ctx.companyId],
    );
    const sale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordSale',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.partyId,
          amount: '250.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          amountReceivedNow: '250.00',
          settlementCompanyAccountId: ctx.cashAccountId,
          notes: 'Quick Sale amount-only',
        },
      });
    assert.equal(sale.status, 200, sale.text);
    const afterInv = await pool.query(
      `SELECT COALESCE(SUM(on_hand_qty::numeric), 0)::text AS q FROM biz.inventory_balance WHERE company_id = $1`,
      [ctx.companyId],
    );
    assert.equal(afterInv.rows[0].q, beforeInv.rows[0].q);
    const moves = await pool.query(
      `SELECT COUNT(*)::int AS c FROM biz.inventory_movement WHERE company_id = $1 AND movement_type = 'SALE_ISSUE'`,
      [ctx.companyId],
    );
    assert.equal(moves.rows[0].c, 0);
  });

  it('Journey B — Fast Sell itemized RecordSale with idempotent retry', async () => {
    const owner = `b05-b-${randomUUID()}`;
    const ctx = await setupRetail(owner);
    const key = randomUUID();
    const payload = {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        partyId: ctx.partyId,
        amount: '40.00',
        currencyCode: 'INR',
        taxTreatment: 'NOT_RECORDED',
        productId: ctx.productId,
        quantity: '2',
        uomId: SYSTEM_UOM_PCS,
        lines: [
          {
            productId: ctx.productId,
            productLabel: 'Retail Tea',
            quantity: '2',
            uomId: SYSTEM_UOM_PCS,
            unitPrice: '20.00',
            lineTotal: '40.00',
          },
        ],
        amountReceivedNow: '40.00',
        settlementCompanyAccountId: ctx.cashAccountId,
        physicalHandover: false,
        notes: 'Itemized Fast Sell without handover — stock unchanged',
      },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(payload);
    assert.equal(first.status, 200, first.text);
    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(payload);
    assert.equal(replay.status, 200, replay.text);
    assert.equal(first.body.data.saleDocumentId, replay.body.data.saleDocumentId);
    assert.equal(first.body.data.postsInventory, false);
    const moves = await pool.query(
      `SELECT COUNT(*)::int AS c FROM biz.inventory_movement WHERE company_id = $1 AND movement_type = 'SALE_ISSUE'`,
      [ctx.companyId],
    );
    assert.equal(moves.rows[0].c, 0, 'without physicalHandover, no SALE_ISSUE');
  });

  it('Journey F — expense with selected cash account', async () => {
    const owner = `b05-f-${randomUUID()}`;
    const ctx = await setupRetail(owner);
    const exp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordExpense',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '75.00',
          currencyCode: 'INR',
          categoryCode: 'OPS',
          companyAccountId: ctx.cashAccountId,
          description: 'Store cleaning',
        },
      });
    assert.equal(exp.status, 200, exp.text);
  });

  it('Journey K — cross-company RecordSale rejected', async () => {
    const owner = `b05-k-${randomUUID()}`;
    const other = `b05-k2-${randomUUID()}`;
    const a = await setupRetail(owner);
    const b = await setupRetail(other);
    const cross = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordSale',
        schemaVersion: 'biz.v1',
        companyId: b.companyId,
        momentId: b.momentId,
        payload: {
          partyId: b.partyId,
          amount: '10.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.ok([401, 403, 404].includes(cross.status), cross.text);
  });
});
