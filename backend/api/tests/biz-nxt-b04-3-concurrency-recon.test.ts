/**
 * NXT-B04.3 — Extended competing-key concurrency + deterministic reconciliation fixture.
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

async function setupTrading(owner: string, openingCash = '100000.00') {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B043 Conc ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      displayName: 'Trading Conc',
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
        skuCode: `C-${randomUUID().slice(0, 6)}`,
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
      payload: { balanceStatus: 'AMOUNT', amount: openingCash, currencyCode: 'INR' },
    });

  const accounts = await request(app).get(`/v1/biz/companies/${companyId}/accounts`).set(auth(owner));
  const cash = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
    (a) => a.accountCode === 'CASH'
  );
  assert.ok(cash);

  return {
    companyId,
    momentId,
    productId,
    locationA: locA.body.data.resource.locationId as string,
    locationB: locB.body.data.resource.locationId as string,
    supplierId: supplier.body.data.resource.partyId as string,
    customerId: customer.body.data.resource.partyId as string,
    cashAccountId: cash!.companyAccountId,
  };
}

async function onHand(companyId: string, productId: string, locationId: string): Promise<number> {
  const r = await pool.query<{ q: string }>(
    `SELECT COALESCE(on_hand_qty, 0)::text AS q FROM biz.inventory_balance
      WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
    [companyId, productId, locationId]
  );
  return Number(r.rows[0]?.q ?? 0);
}

async function accountNet(companyId: string, accountCode: string): Promise<number> {
  const r = await pool.query<{ n: string }>(
    `SELECT COALESCE(SUM(debit_base) - SUM(credit_base), 0)::text AS n
     FROM biz.journal_line jl
     JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
     WHERE je.company_id=$1 AND jl.account_code=$2 AND je.status='POSTED'`,
    [companyId, accountCode]
  );
  return Number(r.rows[0]?.n ?? 0);
}

async function receiveStock(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  qty: string,
  amount: string
) {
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
        lines: [{ productId: ctx.productId, quantity: qty, uomId: SYSTEM_UOM_PCS }],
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
        quantity: qty,
        costStatus: 'KNOWN',
        amount,
        currencyCode: 'INR',
      },
    });
  assert.equal(recv.status, 200, recv.text);
  return { poLineId, movementId: recv.body.data.movementId as string };
}

function assertOneWinner(statuses: number[], bodies: unknown[]) {
  const wins = statuses.filter((s) => s === 200).length;
  assert.equal(wins, 1, JSON.stringify({ statuses, bodies }));
  assert.ok(statuses.some((s) => s !== 200));
}

describe('NXT-B04.3 concurrency and reconciliation', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('same-key RecordSale replay is idempotent; different-key competing CollectMoney cannot over-settle', async () => {
    const owner = `b043-sale-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const key = randomUUID();
    const saleBody = {
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        partyId: ctx.customerId,
        amount: '1200.00',
        currencyCode: 'INR',
        taxTreatment: 'TAX_EXTRA',
        taxAmount: '0.00',
      },
    };
    const [s1, s2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(saleBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(saleBody),
    ]);
    assert.equal(s1.status, 200, s1.text);
    assert.equal(s2.status, 200, s2.text);
    assert.equal(s1.body.data.obligationId, s2.body.data.obligationId);
    const obligationId = s1.body.data.obligationId as string;

    const collectBody = {
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        obligationId,
        amount: '1200.00',
        currencyCode: 'INR',
        companyAccountId: ctx.cashAccountId,
      },
    };
    const [c1, c2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(collectBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(collectBody),
    ]);
    assertOneWinner([c1.status, c2.status], [c1.body, c2.body]);
    const obl = await pool.query(`SELECT outstanding_amount::text AS o, status FROM biz.obligation WHERE obligation_id=$1`, [
      obligationId,
    ]);
    assert.equal(Number(obl.rows[0].o), 0);
  });

  it('competing RecordPurchase PENDING_RECEIPT different keys remain independent; competing PaySomeone cannot overpay', async () => {
    const owner = `b043-pur-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const mkPurchase = () => ({
      commandType: 'RecordPurchase',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        mode: 'PENDING_RECEIPT',
        partyId: ctx.supplierId,
        productId: ctx.productId,
        uomId: SYSTEM_UOM_PCS,
        quantity: '2',
        amount: '200.00',
        currencyCode: 'INR',
        taxTreatment: 'NOT_RECORDED',
        lines: [{ productId: ctx.productId, quantity: '2', unitPrice: '100.00', lineTotal: '200.00' }],
      },
    });
    const [p1, p2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(mkPurchase()),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(mkPurchase()),
    ]);
    assert.equal(p1.status, 200, p1.text);
    assert.equal(p2.status, 200, p2.text);
    assert.notEqual(p1.body.data.obligationId, p2.body.data.obligationId);

    const obligationId = p1.body.data.obligationId as string;
    const payBody = {
      commandType: 'PaySomeone',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        obligationId,
        amount: '200.00',
        currencyCode: 'INR',
        companyAccountId: ctx.cashAccountId,
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(payBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(payBody),
    ]);
    assertOneWinner([a.status, b.status], [a.body, b.body]);
  });

  it('competing DispatchGoods cannot over-dispatch; competing ReturnGoods cannot over-return', async () => {
    const owner = `b043-disp-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const stock = await receiveStock(owner, ctx, '10', '100.00');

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
          lines: [{ productId: ctx.productId, quantity: '6', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(so.status, 200, so.text);
    const soLineId = so.body.data.lineIds[0] as string;
    const dispatchBody = {
      commandType: 'DispatchGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        orderLineId: soLineId,
        locationId: ctx.locationA,
        quantity: '6',
      },
    };
    const [d1, d2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(dispatchBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(dispatchBody),
    ]);
    assertOneWinner([d1.status, d2.status], [d1.body, d2.body]);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 4);

    const retBody = {
      commandType: 'ReturnGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        sourceMovementId: stock.movementId,
        quantity: '4',
        conditionCode: 'USABLE',
        locationId: ctx.locationA,
      },
    };
    const [r1, r2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(retBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(retBody),
    ]);
    assertOneWinner([r1.status, r2.status], [r1.body, r2.body]);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 0);
  });

  it('competing TransferStock dispatch cannot double-move; independent transfers both succeed', async () => {
    const owner = `b043-xfer-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    await receiveStock(owner, ctx, '10', '100.00');

    const req1 = await request(app)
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
          quantity: '3',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(req1.status, 200, req1.text);
    const transferId = req1.body.data.transferId as string;
    const approve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveStockRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(approve.status, 200, approve.text);

    const dispatchBody = {
      commandType: 'DispatchTransfer',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: { transferId },
    };
    const [t1, t2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(dispatchBody),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(dispatchBody),
    ]);
    assertOneWinner([t1.status, t2.status], [t1.body, t2.body]);

    // Legitimate independent second transfer for remaining qty
    const req2 = await request(app)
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
          quantity: '2',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(req2.status, 200, req2.text);
    const tid2 = req2.body.data.transferId as string;
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveStockRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId: tid2 },
      });
    const ok = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId: tid2 },
      });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 5);
  });

  it('opening → purchase/receipt → sale/dispatch → collect → pay → expense → customer refund → supplier credit', async () => {
    const owner = `b043-recon-${randomUUID()}`;
    // Expected independent ledger (INR, scale 2 display / 4 storage):
    // Opening cash 100000
    // Purchase PENDING_RECEIPT 10 @ 50 = AP 500, IBR 500
    // Receive 10 → INV 500, IBR 0
    // Sale 800 TAX_EXTRA 0 → AR 800, SALES 800
    // Dispatch 4 units (COGS path may or may not post — assert inventory qty)
    // Collect 800 → cash +800, AR 0
    // PaySomeone 500 → cash -500, AP 0
    // Expense 200 cash → cash -200, EXPENSE 200
    // Customer refund SETTLEMENT reverse → cash -800, AR 800 then void sale → AR 0, SALES 0
    // Supplier unpaid second purchase 300 then journal void → AP net 0
    const ctx = await setupTrading(owner, '100000.00');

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
          amount: '500.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [{ productId: ctx.productId, quantity: '10', unitPrice: '50.00', lineTotal: '500.00' }],
        },
      });
    assert.equal(purchase.status, 200, purchase.text);
    const recognitionId = purchase.body.data.recognitionId as string;
    const apObl = purchase.body.data.obligationId as string;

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
          amount: '500.00',
          currencyCode: 'INR',
          pendingRecognitionId: recognitionId,
        },
      });
    assert.equal(recv.status, 200, recv.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 10);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_PENDING_RECEIPT'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -500);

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
          amount: '800.00',
          currencyCode: 'INR',
          taxTreatment: 'TAX_EXTRA',
          taxAmount: '0.00',
        },
      });
    assert.equal(sale.status, 200, sale.text);
    const arObl = sale.body.data.obligationId as string;
    const saleJe = sale.body.data.journalEntryId as string;
    assert.equal(await accountNet(ctx.companyId, 'SALES'), -800);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 800);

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
    const soLineId = so.body.data.lineIds[0] as string;
    const disp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { orderLineId: soLineId, locationId: ctx.locationA, quantity: '4' },
      });
    assert.equal(disp.status, 200, disp.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 6);

    const collect = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: arObl,
          amount: '800.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(collect.status, 200, collect.text);
    const settlementId = collect.body.data.settlementId as string;

    const pay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: apObl,
          amount: '500.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(pay.status, 200, pay.text);

    const expense = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordExpense',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '200.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
          description: 'Ops expense',
          categoryCode: 'OPS',
        },
      });
    assert.equal(expense.status, 200, expense.text);

    // Mid-state cash: 100000 + 800 - 500 - 200 = 100100
    assert.equal(await accountNet(ctx.companyId, 'CASH'), 100100);

    const refund = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: settlementId,
          reason: 'Customer actual refund',
        },
      });
    assert.equal(refund.status, 200, refund.text);
    assert.equal(await accountNet(ctx.companyId, 'CASH'), 99300);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 800);

    const credit = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'JOURNAL_ENTRY',
          targetId: saleJe,
          reason: 'Customer full credit after refund',
        },
      });
    assert.equal(credit.status, 200, credit.text);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 0);
    assert.equal(await accountNet(ctx.companyId, 'SALES'), 0);

    // Physical customer return of dispatched goods is N/A without outbound source movement linkage here;
    // supplier return against receipt:
    const ret = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId: recv.body.data.movementId,
          quantity: '2',
          conditionCode: 'USABLE',
          locationId: ctx.locationA,
        },
      });
    assert.equal(ret.status, 200, ret.text);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 4);

    const supplier2 = await request(app)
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
          quantity: '1',
          amount: '300.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [{ productId: ctx.productId, quantity: '1', unitPrice: '300.00', lineTotal: '300.00' }],
        },
      });
    assert.equal(supplier2.status, 200, supplier2.text);
    const voidSup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'JOURNAL_ENTRY',
          targetId: supplier2.body.data.journalEntryId,
          reason: 'Supplier unpaid credit',
        },
      });
    assert.equal(voidSup.status, 200, voidSup.text);

    // Final expected:
    // Cash 99300; AR 0; AP 0 (paid first + voided second); SALES 0; EXPENSE +200; INV qty 4
    assert.equal(await accountNet(ctx.companyId, 'CASH'), 99300);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AP'), 0);
    assert.equal(await accountNet(ctx.companyId, 'SALES'), 0);
    assert.ok(await accountNet(ctx.companyId, 'EXPENSE') >= 200);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationA), 4);

    // Trial balance residual must be zero across all posted lines
    const tb = await pool.query<{ d: string; c: string }>(
      `SELECT COALESCE(SUM(debit_base),0)::text AS d, COALESCE(SUM(credit_base),0)::text AS c
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
       WHERE je.company_id=$1 AND je.status='POSTED'`,
      [ctx.companyId]
    );
    assert.equal(Number(tb.rows[0].d), Number(tb.rows[0].c), 'trial balance must balance');

    // No orphan OPEN obligations with zero journal evidence after voids
    const orphan = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.obligation
       WHERE company_id=$1 AND status IN ('OPEN','PARTIAL') AND outstanding_amount > 0`,
      [ctx.companyId]
    );
    assert.equal(orphan.rows[0].n, 0);

    // Pulse projection must respond for the company (availability may be live/zero/insufficient)
    const pulse = await request(app)
      .get(`/v1/biz/companies/${ctx.companyId}/trading-pulse`)
      .query({ momentId: ctx.momentId })
      .set(auth(owner));
    assert.equal(pulse.status, 200, pulse.text);

    const cmds = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.correction_record WHERE company_id=$1`,
      [ctx.companyId]
    );
    assert.ok(cmds.rows[0].n >= 2);
  });
});
