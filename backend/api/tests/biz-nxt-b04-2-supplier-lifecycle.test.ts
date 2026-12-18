/**
 * NXT-B04.2 — Supplier lifecycle on disposable WP-P21.
 * Order → Purchase (IBR) → partial/remaining receipt → partial/final PaySomeone.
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

async function accountNet(companyId: string, accountCode: string): Promise<number> {
  const r = await pool.query<{ net: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
      WHERE je.company_id = $1 AND jl.account_code = $2 AND je.status = 'POSTED'`,
    [companyId, accountCode]
  );
  return Number(r.rows[0]!.net);
}

async function setupSupplierCtx(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B042 Sup ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Trading Sup',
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
  await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });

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

  const loc = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Main WH', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc.status, 200, loc.text);
  const locationId = loc.body.data.resource.locationId as string;

  const supplier = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: `Sup ${randomUUID().slice(0, 4)}` },
    });
  assert.equal(supplier.status, 200, supplier.text);
  const supplierId = supplier.body.data.resource.partyId as string;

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
  const cashAcct = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
    (a) => a.accountCode === 'CASH'
  );
  assert.ok(cashAcct);

  return {
    companyId,
    momentId,
    productId,
    locationId,
    supplierId,
    cashAccountId: cashAcct!.companyAccountId,
  };
}

describe('NXT-B04.2 supplier lifecycle', () => {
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

  it('order → purchase IBR → partial/remaining receipt → partial/final payment', async () => {
    const owner = `b042-sup-${randomUUID()}`;
    const ctx = await setupSupplierCtx(owner);

    // 1) Supplier order — commitment only (no AP / inventory)
    const order = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateSupplierOrder',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.supplierId,
          currencyCode: 'INR',
          lines: [{ productId: ctx.productId, quantity: '10', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(order.status, 200, order.text);
    const orderId = order.body.data.orderId as string;
    const orderLineId = order.body.data.lineIds[0] as string;
    assert.equal(await accountNet(ctx.companyId, 'AP'), 0);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 0);
    const mv0 = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.inventory_movement WHERE company_id=$1`,
      [ctx.companyId]
    );
    assert.equal(mv0.rows[0].n, 0);

    // 2) Purchase PENDING_RECEIPT — AP + IBR, no movement
    const purchase = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'PENDING_RECEIPT',
          partyId: ctx.supplierId,
          productId: ctx.productId,
          uomId: SYSTEM_UOM_PCS,
          quantity: '10',
          amount: '1000.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [
            {
              productId: ctx.productId,
              quantity: '10',
              unitPrice: '100.00',
              lineTotal: '1000.00',
            },
          ],
        },
      });
    assert.equal(purchase.status, 200, purchase.text);
    assert.equal(purchase.body.data.postingTemplateId, 'JT_IBR_RECOGNIZE');
    assert.equal(purchase.body.data.postsInventory, false);
    const recognitionId = purchase.body.data.recognitionId as string;
    const obligationId = purchase.body.data.obligationId as string;
    assert.ok(recognitionId);
    assert.ok(obligationId);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -1000);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_PENDING_RECEIPT'), 1000);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 0);
    const mv1 = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.inventory_movement WHERE company_id=$1`,
      [ctx.companyId]
    );
    assert.equal(mv1.rows[0].n, 0, 'purchase must not create inventory movement');

    // Journal linked for PaySomeone eligibility
    const jeLink = await pool.query(
      `SELECT je.source_document_id::text AS src, o.journal_entry_id::text AS jid
         FROM biz.obligation o
         JOIN biz.journal_entry je ON je.journal_entry_id = o.journal_entry_id
        WHERE o.obligation_id = $1`,
      [obligationId]
    );
    assert.equal(jeLink.rows[0].src, obligationId);

    // 3) Partial receipt 4 @ 400 against order + pending recognition
    const recv1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          orderLineId,
          locationId: ctx.locationId,
          quantity: '4',
          costStatus: 'KNOWN',
          amount: '400.00',
          currencyCode: 'INR',
          pendingRecognitionId: recognitionId,
        },
      });
    assert.equal(recv1.status, 200, recv1.text);
    assert.equal(recv1.body.data.postsInventory, true);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 400);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_PENDING_RECEIPT'), 600);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -1000, 'receipt must not repost AP');

    const line1 = await pool.query(
      `SELECT received_qty::text AS r FROM biz.order_line WHERE order_line_id=$1`,
      [orderLineId]
    );
    assert.equal(Number(line1.rows[0].r), 4);

    // Over-receipt blocked
    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId,
          locationId: ctx.locationId,
          quantity: '7',
          costStatus: 'KNOWN',
          amount: '700.00',
          currencyCode: 'INR',
          pendingRecognitionId: recognitionId,
        },
      });
    assert.equal(over.status, 400, over.text);

    // 4) Remaining receipt 6 @ 600
    const recv2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          orderLineId,
          locationId: ctx.locationId,
          quantity: '6',
          costStatus: 'KNOWN',
          amount: '600.00',
          currencyCode: 'INR',
          pendingRecognitionId: recognitionId,
        },
      });
    assert.equal(recv2.status, 200, recv2.text);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 1000);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_PENDING_RECEIPT'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -1000);

    const rec = await pool.query(
      `SELECT status, remaining_qty::text AS rq FROM biz.acquisition_recognition WHERE recognition_id=$1`,
      [recognitionId]
    );
    assert.ok(['MATCHED', 'CLOSED', 'FULFILLED'].includes(String(rec.rows[0].status)) || Number(rec.rows[0].rq) === 0);

    // 5) Partial payment 400
    const pay1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId,
          amount: '400.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(pay1.status, 200, pay1.text);
    const obl1 = await pool.query(
      `SELECT status, outstanding_amount::text AS o FROM biz.obligation WHERE obligation_id=$1`,
      [obligationId]
    );
    assert.equal(obl1.rows[0].status, 'PARTIAL');
    assert.equal(Number(obl1.rows[0].o), 600);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -600);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 1000, 'payment must not reverse inventory');

    // Independent GST rejected on payment
    const badGst = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId,
          amount: '10.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
          gstRate: '18',
        },
      });
    assert.equal(badGst.status, 400, badGst.text);

    // 6) Final payment 600
    const pay2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId,
          amount: '600.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(pay2.status, 200, pay2.text);
    const obl2 = await pool.query(
      `SELECT status, outstanding_amount::text AS o FROM biz.obligation WHERE obligation_id=$1`,
      [obligationId]
    );
    assert.equal(Number(obl2.rows[0].o), 0);
    assert.ok(['SETTLED', 'PAID', 'CLOSED', 'FULFILLED'].includes(String(obl2.rows[0].status)));
    assert.equal(await accountNet(ctx.companyId, 'AP'), 0);

    // Order lineage retained
    const ord = await pool.query(`SELECT order_id FROM biz.commercial_order WHERE order_id=$1`, [orderId]);
    assert.equal(ord.rows.length, 1);
  });
});
