/**
 * NXT-B04.1 — isolated live commercial journeys (A/B/D subset) on disposable WP-P21.
 * Does not touch protected original backlog (498|0|40489f…).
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
function idem() {
  return { 'Idempotency-Key': randomUUID() };
}

describe('NXT-B04.1 live journeys A/B/D (isolated)', () => {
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

  it('A workspace setup + B sale/partial collect + D expense reconcile once', async () => {
    const owner = `b041-live-${randomUUID()}`;

    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: `B041 Live ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
        displayName: 'Trading Live',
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
        payload: { displayName: `LiveCust ${randomUUID().slice(0, 4)}` },
      });
    assert.equal(customer.status, 200, customer.text);
    const partyId = customer.body.data.resource.partyId as string;

    const cashOpen = await request(app)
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
    assert.equal(cashOpen.status, 200, cashOpen.text);

    const accounts = await request(app).get(`/v1/biz/companies/${companyId}/accounts`).set(auth(owner));
    assert.equal(accounts.status, 200, accounts.text);
    const cash = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
      (a) => a.accountCode === 'CASH'
    );
    assert.ok(cash, 'CASH account required');
    const cashAccountId = cash.companyAccountId;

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
          displayName: `Widget ${randomUUID().slice(0, 4)}`,
          skuCode: `SKU-${randomUUID().slice(0, 6)}`,
          baseUomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(product.status, 200, product.text);
    const productId = product.body.data.resource.productId as string;

    // B — itemized sale 1000, collect 400 now → PARTIAL AR 600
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
          taxTreatment: 'TAX_EXTRA',
          taxAmount: '0.00',
          amountReceivedNow: '400.00',
          settlementCompanyAccountId: cashAccountId,
          lines: [{ productId, quantity: '2', unitPrice: '500.00', lineTotal: '1000.00' }],
        },
      });
    assert.equal(sale.status, 200, sale.text);
    assert.equal(sale.body.data.postsInventory, false);
    assert.equal(Number(sale.body.data.outstandingAmount), 600);
    const obligationId = sale.body.data.obligationId as string;
    const saleJournalId = sale.body.data.journalEntryId as string;

    const obl = await pool.query(
      `SELECT status, outstanding_amount::text AS outstanding, original_amount::text AS original
       FROM biz.obligation WHERE obligation_id = $1 AND company_id = $2`,
      [obligationId, companyId]
    );
    assert.equal(obl.rows[0]?.status, 'PARTIAL');
    assert.equal(Number(obl.rows[0]?.outstanding), 600);
    assert.equal(Number(obl.rows[0]?.original), 1000);

    const journalCount = await pool.query(
      `SELECT count(*)::int AS c FROM biz.journal_entry WHERE journal_entry_id = $1 AND company_id = $2`,
      [saleJournalId, companyId]
    );
    assert.equal(journalCount.rows[0].c, 1);

    // Remaining collection
    const collect = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          obligationId,
          amount: '600.00',
          currencyCode: 'INR',
          companyAccountId: cashAccountId,
        },
      });
    assert.equal(collect.status, 200, collect.text);

    const obl2 = await pool.query(
      `SELECT status, outstanding_amount::text AS outstanding
       FROM biz.obligation WHERE obligation_id = $1 AND company_id = $2`,
      [obligationId, companyId]
    );
    assert.equal(Number(obl2.rows[0]?.outstanding), 0);
    assert.ok(['SETTLED', 'PAID', 'CLOSED', 'FULFILLED'].includes(String(obl2.rows[0]?.status)), obl2.rows[0]?.status);

    // D — expense + independent GST reject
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
          amount: '75.00',
          currencyCode: 'INR',
          companyAccountId: cashAccountId,
          description: 'Live journey expense',
        },
      });
    assert.equal(exp.status, 200, exp.text);
    assert.equal(exp.body.data.gstFieldsAccepted, false);
    assert.ok(exp.body.data.journalEntryId);

    const badGst = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordExpense',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          amount: '10.00',
          currencyCode: 'INR',
          companyAccountId: cashAccountId,
          gstRate: '18',
        },
      });
    assert.equal(badGst.status, 400, badGst.text);

    const pulse = await request(app)
      .get(`/v1/biz/companies/${companyId}/trading-pulse`)
      .query({ momentId })
      .set(auth(owner));
    assert.equal(pulse.status, 200, pulse.text);
    const data = pulse.body.data;
    assert.equal(data.sales.availability, 'live');
    assert.equal(Number(data.sales.amount), 1000);
    assert.equal(data.expenses.availability, 'live');
    assert.equal(Number(data.expenses.amount), 75);
    assert.equal(data.receivables.availability, 'zero');
    assert.equal(Number(data.receivables.outstandingAmount), 0);
  });
});
