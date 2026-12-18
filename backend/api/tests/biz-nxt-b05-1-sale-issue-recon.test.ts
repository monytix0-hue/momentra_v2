/**
 * NXT-B05.1 — Sale-linked SALE_ISSUE, atomicity, Quick Sale no-stock, recon fixture.
 * Disposable: momentra_nxt032f_pgdata / :55432 / Redis :56380.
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

async function onHand(companyId: string, productId: string, locationId: string) {
  const r = await pool.query<{ q: string }>(
    `SELECT COALESCE(trim_scale(on_hand_qty), 0)::text AS q FROM biz.inventory_balance
     WHERE company_id=$1 AND product_id=$2 AND location_id=$3
       AND owner_kind='COMPANY' AND condition_code='USABLE'`,
    [companyId, productId, locationId],
  );
  return r.rows[0]?.q ?? '0';
}

function assertQty(actual: string, expected: string | number, msg?: string) {
  assert.equal(Number(actual), Number(expected), msg ?? `qty ${actual} !== ${expected}`);
}

async function setupRetailStocked(owner: string, openingQty = '20') {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B051 Retail ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      displayName: 'Corner Store B051',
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

  const supplier = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Tea Supplier' },
    });
  assert.equal(supplier.status, 200, supplier.text);
  const supplierId = supplier.body.data.resource.partyId as string;

  await request(app)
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

  const loc = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Front Counter', locationKind: 'STORE' },
    });
  assert.equal(loc.status, 200, loc.text);
  const locationId = loc.body.data.resource.locationId as string;

  const open = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningStock',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        productId,
        locationId,
        quantity: openingQty,
        uomId: SYSTEM_UOM_PCS,
        costStatus: 'UNKNOWN',
      },
    });
  assert.equal(open.status, 200, open.text);

  return {
    companyId,
    momentId,
    partyId,
    supplierId,
    productId,
    locationId,
    cashAccountId: cashAcct!.companyAccountId,
  };
}

describe('NXT-B05.1 Retail sale-issue + recon', () => {
  before(async () => {
    enableRedisForTests();
    await pool.query('SELECT 1');
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('itemized sale with physicalHandover posts exactly one SALE_ISSUE per line', async () => {
    const owner = `b051-h-${randomUUID()}`;
    const ctx = await setupRetailStocked(owner, '20');
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 20);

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
          amount: '60.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          productId: ctx.productId,
          quantity: '3',
          uomId: SYSTEM_UOM_PCS,
          lines: [
            {
              productId: ctx.productId,
              productLabel: 'Retail Tea',
              quantity: '3',
              uomId: SYSTEM_UOM_PCS,
              unitPrice: '20.00',
              lineTotal: '60.00',
            },
          ],
          amountReceivedNow: '60.00',
          settlementCompanyAccountId: ctx.cashAccountId,
          physicalHandover: true,
          locationId: ctx.locationId,
          unknownCostAcknowledged: true,
        },
      });
    assert.equal(sale.status, 200, sale.text);
    assert.equal(sale.body.data.postsInventory, true);
    assert.equal(sale.body.data.inventoryIssues?.length, 1);
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 17);

    const moves = await pool.query<{ c: number; src: string }>(
      `SELECT COUNT(*)::int AS c, MAX(source_document_type) AS src
       FROM biz.inventory_movement
       WHERE company_id=$1 AND movement_type='SALE_ISSUE' AND source_document_id=$2`,
      [ctx.companyId, sale.body.data.saleDocumentId],
    );
    assert.equal(moves.rows[0].c, 1);
    assert.equal(moves.rows[0].src, 'SALE_INVOICE');

    const orders = await pool.query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM biz.commercial_order WHERE company_id=$1`,
      [ctx.companyId],
    );
    assert.equal(orders.rows[0].c, 0, 'must not invent customer orders');
  });

  it('Quick Sale amount-only rejects physicalHandover inventing stock', async () => {
    const owner = `b051-q-${randomUUID()}`;
    const ctx = await setupRetailStocked(owner, '10');
    const before = await onHand(ctx.companyId, ctx.productId, ctx.locationId);
    const bad = await request(app)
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
          amount: '100.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          amountReceivedNow: '100.00',
          settlementCompanyAccountId: ctx.cashAccountId,
          physicalHandover: true,
          locationId: ctx.locationId,
        },
      });
    assert.equal(bad.status, 400, bad.text);
    assert.match(JSON.stringify(bad.body), /HANDOVER_REQUIRES_ITEMIZATION/);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), before);

    const ok = await request(app)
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
          amount: '100.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          amountReceivedNow: '100.00',
          settlementCompanyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.body.data.postsInventory, false);
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), before);
  });

  it('idempotent replay of handover sale does not double-issue stock', async () => {
    const owner = `b051-i-${randomUUID()}`;
    const ctx = await setupRetailStocked(owner, '15');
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
        lines: [
          {
            productId: ctx.productId,
            quantity: '2',
            uomId: SYSTEM_UOM_PCS,
            unitPrice: '20.00',
            lineTotal: '40.00',
          },
        ],
        amountReceivedNow: '40.00',
        settlementCompanyAccountId: ctx.cashAccountId,
        physicalHandover: true,
        locationId: ctx.locationId,
        unknownCostAcknowledged: true,
      },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(payload);
    assert.equal(first.status, 200, first.text);
    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(payload);
    assert.equal(replay.status, 200, replay.text);
    assert.equal(first.body.data.saleDocumentId, replay.body.data.saleDocumentId);
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 13);
  });

  it('competing sales against limited stock — at most available qty issued', async () => {
    const owner = `b051-c-${randomUUID()}`;
    const ctx = await setupRetailStocked(owner, '3');
    const mk = (amount: string, qty: string) => ({
      commandType: 'RecordSale',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        partyId: ctx.partyId,
        amount,
        currencyCode: 'INR',
        taxTreatment: 'NOT_RECORDED',
        lines: [
          {
            productId: ctx.productId,
            quantity: qty,
            uomId: SYSTEM_UOM_PCS,
            unitPrice: '10.00',
            lineTotal: amount,
          },
        ],
        amountReceivedNow: amount,
        settlementCompanyAccountId: ctx.cashAccountId,
        physicalHandover: true,
        locationId: ctx.locationId,
        unknownCostAcknowledged: true,
      },
    });
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(mk('20.00', '2')),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(mk('20.00', '2')),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.ok(statuses.includes(200), JSON.stringify([a.body, b.body]));
    assert.ok(statuses.includes(400) || statuses.includes(409), 'one competitor must fail');
    const finalQty = Number(await onHand(ctx.companyId, ctx.productId, ctx.locationId));
    assert.ok(finalQty >= 0 && finalQty <= 1, `final on-hand ${finalQty}`);
    const saleIssues = await pool.query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM biz.inventory_movement
       WHERE company_id=$1 AND movement_type='SALE_ISSUE'`,
      [ctx.companyId],
    );
    assert.ok(saleIssues.rows[0].c <= 2);
  });

  it('deterministic recon fixture: open 20 + purchase 10 − fast 3 − itemized 2 + return path qty check', async () => {
    const owner = `b051-r-${randomUUID()}`;
    const ctx = await setupRetailStocked(owner, '20');

    // Accepted purchase receipt via DIRECT_ACQUIRE (+10)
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
          mode: 'DIRECT_ACQUIRE',
          partyId: ctx.supplierId,
          amount: '500.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          productId: ctx.productId,
          quantity: '10',
          uomId: SYSTEM_UOM_PCS,
          locationId: ctx.locationId,
        },
      });
    assert.equal(purchase.status, 200, purchase.text);
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 30);

    // Fast Sell handover −3
    const fast = await request(app)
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
          amount: '90.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [
            {
              productId: ctx.productId,
              quantity: '3',
              uomId: SYSTEM_UOM_PCS,
              unitPrice: '30.00',
              lineTotal: '90.00',
            },
          ],
          amountReceivedNow: '90.00',
          settlementCompanyAccountId: ctx.cashAccountId,
          physicalHandover: true,
          locationId: ctx.locationId,
          unknownCostAcknowledged: true,
        },
      });
    assert.equal(fast.status, 200, fast.text);

    // Itemized handover −2
    const itemized = await request(app)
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
          amount: '50.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [
            {
              productId: ctx.productId,
              quantity: '2',
              uomId: SYSTEM_UOM_PCS,
              unitPrice: '25.00',
              lineTotal: '50.00',
            },
          ],
          amountReceivedNow: '50.00',
          settlementCompanyAccountId: ctx.cashAccountId,
          physicalHandover: true,
          locationId: ctx.locationId,
          unknownCostAcknowledged: true,
        },
      });
    assert.equal(itemized.status, 200, itemized.text);

    // Quick Sale — no stock
    const quick = await request(app)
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
          amount: '15.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          amountReceivedNow: '15.00',
          settlementCompanyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(quick.status, 200, quick.text);
    assert.equal(quick.body.data.postsInventory, false);

    // Expected before returns: 20+10-3-2 = 25
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 25);

    // Customer physical return of 1 unit from Fast Sell issue
    const srcMove = await pool.query<{ movement_id: string }>(
      `SELECT movement_id FROM biz.inventory_movement
       WHERE company_id=$1 AND movement_type='SALE_ISSUE' AND source_document_id=$2
       ORDER BY created_at ASC LIMIT 1`,
      [ctx.companyId, fast.body.data.saleDocumentId],
    );
    assert.ok(srcMove.rows[0]?.movement_id);
    const custReturn = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId: srcMove.rows[0]!.movement_id,
          quantity: '1',
          locationId: ctx.locationId,
          unknownCostAcknowledged: true,
        },
      });
    assert.equal(custReturn.status, 200, custReturn.text);
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 26);

    // Supplier return 2 from purchase receipt
    const purchaseMove = await pool.query<{ movement_id: string }>(
      `SELECT movement_id FROM biz.inventory_movement
       WHERE company_id=$1 AND movement_type='PURCHASE_RECEIPT'
       ORDER BY created_at DESC LIMIT 1`,
      [ctx.companyId],
    );
    assert.ok(purchaseMove.rows[0]?.movement_id);
    const supReturn = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReturnGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMovementId: purchaseMove.rows[0]!.movement_id,
          quantity: '2',
          locationId: ctx.locationId,
          unknownCostAcknowledged: true,
        },
      });
    assert.equal(supReturn.status, 200, supReturn.text);

    // Expected: 20+10-3-2+1-2 = 24
    assertQty(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 24);

    const obligations = await pool.query<{ kind: string; c: number }>(
      `SELECT obligation_kind AS kind, COUNT(*)::int AS c FROM biz.obligation
       WHERE company_id=$1 GROUP BY obligation_kind`,
      [ctx.companyId],
    );
    assert.ok(obligations.rows.some((r) => r.kind === 'RECEIVABLE' || r.kind === 'PAYABLE'));
  });
});
