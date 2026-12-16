/**
 * AMD-INV-001 / INV-F — WP-P4.6 ReceiveGoods / DispatchGoods / CompleteHandover.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { P28_IMPLEMENTED_COMMANDS } from '../src/modules/biz/command-registry.ts';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_REDIS_URL =
  process.env.MOMENTRA_TEST_REDIS_URL ?? 'redis://127.0.0.1:56379/15';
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

async function setupTrading(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Fulfil Co', baseCurrencyCode: 'INR' });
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
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'Trading' });
  const momentId = draft.body.data.momentId as string;
  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_OPENING_BALANCES'],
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
        displayName: 'Fulfil Widget',
        skuCode: `F-${randomUUID().slice(0, 6)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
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
      payload: { displayName: 'WH', locationKind: 'WAREHOUSE' },
    });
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
      payload: { displayName: 'Supplier' },
    });
  const customer = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Customer' },
    });
  return {
    companyId,
    momentId,
    productId,
    locationId,
    supplierId: supplier.body.data.resource.partyId as string,
    customerId: customer.body.data.resource.partyId as string,
  };
}

describe('INV-F WP-P4.6 fulfilment', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('commands include Receive/Dispatch/Handover (54)', () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 63);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('ReceiveGoods'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('DispatchGoods'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('CompleteHandover'));
  });

  it('receive known-cost then dispatch posts JT_COGS_FIFO; over-receipt blocked; no revenue', async () => {
    const owner = `ff-${randomUUID()}`;
    const ctx = await setupTrading(owner);

    const po = await request(app)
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
          lines: [{ productId: ctx.productId, quantity: '10', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(po.status, 200, JSON.stringify(po.body));
    const poLineId = po.body.data.lineIds[0] as string;

    const recv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: poLineId,
          locationId: ctx.locationId,
          quantity: '10',
          costStatus: 'KNOWN',
          amount: '200.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv.status, 200, JSON.stringify(recv.body));
    assert.equal(recv.body.data.postsFinancial, true);
    assert.equal(recv.body.data.postingTemplateId, 'JT_GRNI_RECEIPT');
    assert.equal(recv.body.data.apJournal, 'JT_GRNI_RECEIPT');

    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: poLineId,
          locationId: ctx.locationId,
          quantity: '1',
          costStatus: 'UNKNOWN',
        },
      });
    assert.equal(over.status, 400);
    assert.match(JSON.stringify(over.body), /OVER_RECEIPT_FORBIDDEN/);

    const so = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateCustomerOrder',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.customerId,
          lines: [{ productId: ctx.productId, quantity: '4', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(so.status, 200, JSON.stringify(so.body));
    const soLineId = so.body.data.lineIds[0] as string;

    const dispatch = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: soLineId,
          locationId: ctx.locationId,
          quantity: '4',
        },
      });
    assert.equal(dispatch.status, 200, JSON.stringify(dispatch.body));
    assert.equal(dispatch.body.data.postingTemplateId, 'JT_COGS_FIFO');
    assert.equal(dispatch.body.data.revenuePosted, false);
    assert.equal(dispatch.body.data.totalCostBase, '80.00');

    const sales = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
       WHERE je.company_id=$1 AND jl.account_code='SALES'`,
      [ctx.companyId]
    );
    assert.equal(sales.rows[0].n, 0);
  });

  it('handover consumes reservation and posts COGS without second sale', async () => {
    const owner = `ho-${randomUUID()}`;
    const ctx = await setupTrading(owner);

    // seed stock via known opening
    const open = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningStock',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          productId: ctx.productId,
          locationId: ctx.locationId,
          quantity: '5',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '50.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(open.status, 200, JSON.stringify(open.body));

    const so = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateCustomerOrder',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.customerId,
          lines: [{ productId: ctx.productId, quantity: '3', uomId: SYSTEM_UOM_PCS }],
        },
      });
    const soLineId = so.body.data.lineIds[0] as string;

    const reserve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          productId: ctx.productId,
          locationId: ctx.locationId,
          quantity: '3',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'CUSTOMER_ORDER_LINE',
          sourceDocumentId: soLineId,
        },
      });
    assert.equal(reserve.status, 200, JSON.stringify(reserve.body));

    const hand = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CompleteHandover',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: soLineId,
          locationId: ctx.locationId,
          quantity: '3',
          reservationId: reserve.body.data.reservationId,
        },
      });
    assert.equal(hand.status, 200, JSON.stringify(hand.body));
    assert.equal(hand.body.data.postingTemplateId, 'JT_COGS_FIFO');
    assert.equal(hand.body.data.revenuePosted, false);

    const resStatus = await pool.query<{ status: string }>(
      `SELECT status FROM biz.stock_reservation WHERE reservation_id=$1`,
      [reserve.body.data.reservationId]
    );
    assert.equal(resStatus.rows[0]?.status, 'CONSUMED');
  });
});
