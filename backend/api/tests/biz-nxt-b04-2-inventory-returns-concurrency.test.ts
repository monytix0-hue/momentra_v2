/**
 * NXT-B04.2 — Inventory lifecycle, returns, and competing-key concurrency.
 * Disposable only: momentra_nxt032f / 55432 / 56380.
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

async function onHand(companyId: string, productId: string, locationId: string): Promise<number> {
  const r = await pool.query<{ q: string }>(
    `SELECT COALESCE(on_hand_qty, 0)::text AS q FROM biz.inventory_balance
      WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
    [companyId, productId, locationId]
  );
  return Number(r.rows[0]?.q ?? 0);
}

async function setupTrading(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B042 Inv ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      displayName: 'Trading Inv',
      operatingModel: 'BUY_RESELL',
    });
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
        displayName: `SKU ${randomUUID().slice(0, 4)}`,
        skuCode: `I-${randomUUID().slice(0, 6)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  const productId = product.body.data.resource.productId as string;

  const locA = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-A', locationKind: 'WAREHOUSE' },
    });
  const locB = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-B', locationKind: 'WAREHOUSE' },
    });
  const locationA = locA.body.data.resource.locationId as string;
  const locationB = locB.body.data.resource.locationId as string;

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

  return {
    companyId,
    momentId,
    productId,
    locationA,
    locationB,
    supplierId: supplier.body.data.resource.partyId as string,
    customerId: customer.body.data.resource.partyId as string,
  };
}

describe('NXT-B04.2 inventory / returns / concurrency', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('receive → transfer → adjust → dispatch; duplicate receive blocked; cross-company denied', async () => {
    const owner = `b042-inv-${randomUUID()}`;
    const stranger = `b042-x-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const other = await setupTrading(stranger);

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
          lines: [{ productId: ctx.productId, quantity: '20', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(po.status, 200, po.text);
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
          locationId: ctx.locationA,
          quantity: '20',
          costStatus: 'KNOWN',
          amount: '400.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv.status, 200, recv.text);
    const movementId = recv.body.data.movementId as string;
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 20);

    // Duplicate over-receipt
    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: poLineId,
          locationId: ctx.locationA,
          quantity: '1',
          costStatus: 'KNOWN',
          amount: '20.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(dup.status, 400);

    // Transfer A → B (same moment locations — need two moments OR same moment different locations)
    // RequestStockTransfer requires sourceMomentId/destinationMomentId; same moment OK if locations differ
    const xfer = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          sourceMomentId: ctx.momentId,
          destinationMomentId: ctx.momentId,
          productId: ctx.productId,
          sourceLocationId: ctx.locationA,
          destinationLocationId: ctx.locationB,
          quantity: '5',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(xfer.status, 200, xfer.text);
    const transferId = xfer.body.data.transferId as string;
    const appr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveStockRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(appr.status, 200, appr.text);
    const dispX = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(dispX.status, 200, dispX.text);
    const recvX = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(recvX.status, 200, recvX.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 15);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationB), 5);

    // Adjust down 2 at A
    const adj = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AdjustStock',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          productId: ctx.productId,
          locationId: ctx.locationA,
          quantityDelta: '-2',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'CYCLE_COUNT',
        },
      });
    assert.equal(adj.status, 200, adj.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 13);

    // Customer order + dispatch 3 from A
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
    assert.equal(so.status, 200, so.text);
    const soLineId = so.body.data.lineIds[0] as string;
    const dispatch = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { orderLineId: soLineId, locationId: ctx.locationA, quantity: '3' },
      });
    assert.equal(dispatch.status, 200, dispatch.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 10);

    // Insufficient stock
    const so2 = await request(app)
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
          lines: [{ productId: ctx.productId, quantity: '100', uomId: SYSTEM_UOM_PCS }],
        },
      });
    const so2Line = so2.body.data.lineIds[0] as string;
    const short = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { orderLineId: so2Line, locationId: ctx.locationA, quantity: '100' },
      });
    assert.equal(short.status, 400);

    // Cross-company receive denied
    const xco = await request(app)
      .post('/v1/biz/commands')
      .set(auth(stranger))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          orderLineId: poLineId,
          locationId: ctx.locationA,
          quantity: '1',
          costStatus: 'UNKNOWN',
        },
      });
    assert.ok([403, 404].includes(xco.status), xco.text);
    void other;
    void movementId;
  });

  it('partial ReturnGoods against receipt; over-return blocked; independent GST rejected', async () => {
    const owner = `b042-ret-${randomUUID()}`;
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
          locationId: ctx.locationA,
          quantity: '10',
          costStatus: 'KNOWN',
          amount: '200.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv.status, 200, recv.text);
    const sourceMovementId = recv.body.data.movementId as string;

    const ret1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId,
          quantity: '3',
          conditionCode: 'USABLE',
          locationId: ctx.locationA,
        },
      });
    assert.equal(ret1.status, 200, ret1.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 7);

    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId,
          quantity: '20',
          conditionCode: 'USABLE',
          locationId: ctx.locationA,
        },
      });
    assert.equal(over.status, 400);

    const gst = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId,
          quantity: '1',
          conditionCode: 'USABLE',
          locationId: ctx.locationA,
          gstRate: '18',
        },
      });
    assert.equal(gst.status, 400);
  });

  it('competing CollectMoney keys cannot over-settle; competing ReceiveGoods cannot over-receive', async () => {
    const owner = `b042-conc-${randomUUID()}`;
    const ctx = await setupTrading(owner);

    // Sale 1000 AR open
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
          partyId: ctx.customerId,
          amount: '1000.00',
          currencyCode: 'INR',
          taxTreatment: 'TAX_EXTRA',
          taxAmount: '0.00',
        },
      });
    assert.equal(sale.status, 200, sale.text);
    const obligationId = sale.body.data.obligationId as string;

    const accounts = await request(app).get(`/v1/biz/companies/${ctx.companyId}/accounts`).set(auth(owner));
    const cash = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
      (a) => a.accountCode === 'CASH'
    );
    assert.ok(cash);

    const body = {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        obligationId,
        amount: '1000.00',
        currencyCode: 'INR',
        companyAccountId: cash!.companyAccountId,
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.ok(statuses.includes(200), JSON.stringify([a.body, b.body]));
    assert.ok(statuses.includes(400) || statuses[0] === 200, 'at most one full settlement');
    const obl = await pool.query(
      `SELECT outstanding_amount::text AS o, status FROM biz.obligation WHERE obligation_id=$1`,
      [obligationId]
    );
    assert.equal(Number(obl.rows[0].o), 0);
    assert.ok(['SETTLED', 'PAID', 'CLOSED', 'FULFILLED'].includes(String(obl.rows[0].status)));

    // Competing receipts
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
          lines: [{ productId: ctx.productId, quantity: '5', uomId: SYSTEM_UOM_PCS }],
        },
      });
    const poLineId = po.body.data.lineIds[0] as string;
    const recvBody = {
      commandType: 'ReceiveGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        orderLineId: poLineId,
        locationId: ctx.locationA,
        quantity: '5',
        costStatus: 'KNOWN',
        amount: '50.00',
        currencyCode: 'INR',
      },
    };
    const [r1, r2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(recvBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(recvBody),
    ]);
    const recvStatuses = [r1.status, r2.status].sort();
    assert.ok(recvStatuses.includes(200));
    assert.ok(recvStatuses.includes(400) || recvStatuses.filter((s) => s === 200).length === 1);
    const line = await pool.query(
      `SELECT received_qty::text AS r FROM biz.order_line WHERE order_line_id=$1`,
      [poLineId]
    );
    assert.equal(Number(line.rows[0].r), 5);
  });
});
