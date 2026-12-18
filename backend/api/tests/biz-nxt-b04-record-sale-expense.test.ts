/**
 * NXT-B04 — RecordSale / RecordExpense isolated financial acceptance.
 * Disposable identity: momentra_wp_p21_test / momentra-local-disposable-wp-p21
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
function idem() {
  return { 'Idempotency-Key': randomUUID() };
}

async function setupTrading(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B04 Co ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      displayName: 'Trading B04',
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

  // Ensure cash exists for expense + partial sale settlement
  const cash = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        balanceStatus: 'AMOUNT',
        amount: '100000.00',
        currencyCode: 'INR',
      },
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

describe('NXT-B04 RecordSale / RecordExpense', () => {
  before(async () => {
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

  it('RecordSale posts AR accrual without inventory and supports idempotent replay', async () => {
    const owner = `b04-sale-${randomUUID()}`;
    const { companyId, momentId, partyId } = await setupTrading(owner);
    const key = randomUUID();
    const body = {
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
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set({ 'Idempotency-Key': key }).send(body);
    assert.equal(first.status, 200, first.text);
    assert.equal(first.body.data.postsInventory, false);
    assert.equal(Number(first.body.data.grossAmount), 1180);
    assert.equal(Number(first.body.data.outstandingAmount), 1180);
    const saleId = first.body.data.saleDocumentId as string;
    const obligationId = first.body.data.obligationId as string;

    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set({ 'Idempotency-Key': key }).send(body);
    assert.equal(replay.status, 200, replay.text);
    assert.equal(replay.body.data.saleDocumentId, saleId);

    const obl = await pool.query(
      `SELECT obligation_kind, outstanding_amount::text AS outstanding, status
       FROM biz.obligation WHERE obligation_id = $1 AND company_id = $2`,
      [obligationId, companyId]
    );
    assert.equal(obl.rows[0].obligation_kind, 'RECEIVABLE');
    assert.equal(Number(obl.rows[0].outstanding), 1180);
    assert.equal(obl.rows[0].status, 'OPEN');

    const journals = await pool.query(
      `SELECT count(*)::int AS n FROM biz.journal_entry
       WHERE company_id = $1 AND source_command_id = $2`,
      [companyId, `RecordSale:${saleId}`]
    );
    assert.equal(journals.rows[0].n, 1);
  });

  it('RecordExpense posts EXPENSE/CASH without GST fields and rejects Own Campaign sale', async () => {
    const owner = `b04-exp-${randomUUID()}`;
    const { companyId, momentId, cashAccountId } = await setupTrading(owner);
    const exp = await request(app)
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
          categoryCode: 'OPS',
        },
      });
    assert.equal(exp.status, 200, exp.text);
    assert.equal(exp.body.data.gstFieldsAccepted, false);
    assert.equal(exp.body.data.amount, '250.00');

    // Own campaign forbids RecordSale
    const draft = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        momentType: 'OWN_BUSINESS_CAMPAIGN',
        displayName: 'Own Promo',
        operatingModel: 'OWN_PROMOTION',
      });
    assert.equal(draft.status, 201, draft.text);
    const ownMomentId = draft.body.data.momentId as string;
    const caps = await request(app)
      .put(`/v1/biz/moments/${ownMomentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: [], expectedVersion: draft.body.data.version });
    await request(app)
      .post(`/v1/biz/moments/${ownMomentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, expectedVersion: caps.body.data.version });

    const cust = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateCustomer',
        schemaVersion: 'biz.v1',
        companyId,
        momentId: ownMomentId,
        payload: { displayName: 'ShouldNotSell' },
      });
    const partyId = cust.body.data.resource.partyId as string;
    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordSale',
        schemaVersion: 'biz.v1',
        companyId,
        momentId: ownMomentId,
        payload: { partyId, amount: '10.00', currencyCode: 'INR' },
      });
    assert.equal(denied.status, 403, denied.text);
  });

  it('concurrent RecordSale with same idempotency key yields one obligation', async () => {
    const owner = `b04-conc-${randomUUID()}`;
    const { companyId, momentId, partyId } = await setupTrading(owner);
    const key = randomUUID();
    const body = {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { partyId, amount: '500.00', currencyCode: 'INR', taxTreatment: 'NOT_RECORDED' },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set({ 'Idempotency-Key': key }).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set({ 'Idempotency-Key': key }).send(body),
    ]);
    assert.equal(a.status, 200, a.text);
    assert.equal(b.status, 200, b.text);
    assert.equal(a.body.data.saleDocumentId, b.body.data.saleDocumentId);
    const count = await pool.query(
      `SELECT count(*)::int AS n FROM biz.obligation
       WHERE company_id = $1 AND moment_id = $2 AND obligation_kind = 'RECEIVABLE'
         AND original_amount = 500.00`,
      [companyId, momentId]
    );
    assert.equal(count.rows[0].n, 1);
  });

  it('RecordSale itemized lines + partial amountReceivedNow settles once without inventory', async () => {
    const owner = `b04-lines-${randomUUID()}`;
    const { companyId, momentId, partyId, cashAccountId } = await setupTrading(owner);
    const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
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
          displayName: `Bag ${randomUUID().slice(0, 4)}`,
          skuCode: `SKU-${randomUUID().slice(0, 6)}`,
          baseUomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(product.status, 200, product.text);
    const productId = product.body.data.resource.productId as string;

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
          amount: '1000.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          amountReceivedNow: '400.00',
          settlementCompanyAccountId: cashAccountId,
          lines: [
            {
              productId,
              quantity: '2',
              unitPrice: '500.00',
              lineTotal: '1000.00',
            },
          ],
        },
      });
    assert.equal(sale.status, 200, sale.text);
    assert.equal(sale.body.data.postsInventory, false);
    assert.equal(Number(sale.body.data.lineCount), 1);
    assert.equal(Number(sale.body.data.outstandingAmount), 600);

    const obl = await pool.query(
      `SELECT outstanding_amount::text AS outstanding, status
       FROM biz.obligation WHERE obligation_id = $1 AND company_id = $2`,
      [sale.body.data.obligationId, companyId]
    );
    assert.equal(Number(obl.rows[0].outstanding), 600);
    assert.equal(obl.rows[0].status, 'PARTIAL');

    // Cross-company denial
    const other = `b04-xco-${randomUUID()}`;
    const otherCo = await setupTrading(other);
    const cross = await request(app)
      .post('/v1/biz/commands')
      .set(auth(other))
      .set(idem())
      .send({
        commandType: 'RecordSale',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { partyId, amount: '10.00', currencyCode: 'INR' },
      });
    assert.ok([403, 404].includes(cross.status), cross.text);

    // Expense rejects invented GST rate fields via strict schema
    const badExp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordExpense',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          amount: '50.00',
          currencyCode: 'INR',
          companyAccountId: cashAccountId,
          gstRate: '18',
        },
      });
    assert.equal(badExp.status, 400, badExp.text);

    void otherCo;
  });
});
