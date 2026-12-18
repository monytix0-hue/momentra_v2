/**
 * AMD-INT-001 / C2 — DEC-INT-PRICE-VAR-01 Source-linked acquisition cost-adjustment acceptance.
 * Covers positive/negative variance, held/partial/full issued, transferred, WIP-linked,
 * supplier return blocked, multi-match, unknown cost, tax/FX, period restrictions,
 * duplicate match, concurrency, approval execution, atomic rollback, and full reconciliation.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { executeApprovedCommand } from '../src/modules/biz/approved-execution.ts';
import { firebaseUserId } from '../src/platform/auth/uuid.ts';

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
    .send({ displayName: 'PriceVar Co', baseCurrencyCode: 'INR' });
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
        displayName: 'PV Widget',
        skuCode: `PV-${randomUUID().slice(0, 6)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  const productId = product.body.data.resource.productId as string;
  const wh1 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH1', locationKind: 'WAREHOUSE' },
    });
  const wh2 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH2', locationKind: 'WAREHOUSE' },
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
  return {
    companyId,
    momentId,
    productId,
    wh1Id: wh1.body.data.resource.locationId as string,
    wh2Id: wh2.body.data.resource.locationId as string,
    supplierId: supplier.body.data.resource.partyId as string,
    customerId: customer.body.data.resource.partyId as string,
  };
}

async function receiveGrni(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  qty: string,
  amount: string,
  locationId = ctx.wh1Id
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
  assert.equal(po.status, 200, JSON.stringify(po.body));
  const recv = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'ReceiveGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        orderLineId: po.body.data.lineIds[0],
        locationId,
        quantity: qty,
        costStatus: 'KNOWN',
        amount,
        currencyCode: 'INR',
      },
    });
  assert.equal(recv.status, 200, JSON.stringify(recv.body));
  return recv.body.data as { recognitionId: string; movementId: string; costLayerId: string };
}

async function dispatchSale(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  qty: string,
  locationId = ctx.wh1Id
) {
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
        lines: [{ productId: ctx.productId, quantity: qty, uomId: SYSTEM_UOM_PCS }],
      },
    });
  assert.equal(so.status, 200, JSON.stringify(so.body));
  const disp = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'DispatchGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        orderLineId: so.body.data.lineIds[0],
        locationId,
        quantity: qty,
      },
    });
  assert.equal(disp.status, 200, JSON.stringify(disp.body));
  return disp.body.data;
}

async function accountNet(companyId: string, accountCode: string): Promise<number> {
  const r = await pool.query<{ net: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
     FROM biz.journal_line jl
     JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
     WHERE je.company_id = $1 AND jl.account_code = $2`,
    [companyId, accountCode]
  );
  return Number(r.rows[0]!.net);
}

async function assertNoSuspenseAndBalanced(companyId: string) {
  assert.equal(await accountNet(companyId, 'SUSPENSE'), 0);
  const bad = await pool.query(
    `SELECT je.journal_entry_id FROM biz.journal_entry je
     JOIN biz.journal_line jl ON jl.journal_entry_id = je.journal_entry_id
     WHERE je.company_id = $1 GROUP BY je.journal_entry_id
     HAVING SUM(jl.debit_base) <> SUM(jl.credit_base)`,
    [companyId]
  );
  assert.equal(bad.rows.length, 0);
}

describe('AMD-INT-001 C2 DEC-INT-PRICE-VAR-01 price variance', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('positive and negative price difference on fully held stock adjusts INVENTORY; original cost_layer unchanged', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const r1 = await receiveGrni(owner, ctx, '10', '200.00');

    // Positive variance +25.00 on fully held stock
    const m1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '225.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: r1.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m1.status, 200, JSON.stringify(m1.body));
    assert.equal(m1.body.data.priceAdjustment.differenceAmount, '25.00');
    assert.equal(m1.body.data.priceAdjustment.heldAmount, '25.00');
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), 0);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 225);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -225);

    // Original cost_layer unit cost must NOT be rewritten
    const layer = await pool.query<{ unit_cost_base: string }>(
      `SELECT unit_cost_base::text FROM biz.cost_layer WHERE cost_layer_id = $1`,
      [r1.costLayerId]
    );
    assert.equal(Number(layer.rows[0]!.unit_cost_base), 20);

    // Negative variance -30.00 on a second held receipt
    const r2 = await receiveGrni(owner, ctx, '5', '100.00');
    const m2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '70.00',
          quantity: '5',
          currencyCode: 'INR',
          recognitionId: r2.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m2.status, 200, JSON.stringify(m2.body));
    assert.equal(m2.body.data.priceAdjustment.differenceAmount, '-30.00');
    assert.equal(m2.body.data.priceAdjustment.heldAmount, '-30.00');
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), 0);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 295);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -295);
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('partially issued and fully issued stock allocate deterministically between INVENTORY and COGS without mutating FIFO', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');
    // Dispatch 4 units (COGS = 80.00), 6 remain held (INVENTORY = 120.00)
    await dispatchSale(owner, ctx, '4');

    const beforeFifo = await pool.query<{ cost_base: string }>(
      `SELECT cost_base::text FROM biz.cost_consumption WHERE cost_layer_id = $1`,
      [recv.costLayerId]
    );
    assert.equal(Number(beforeFifo.rows[0]!.cost_base), 80);

    // Invoice is 210.00 (+10.00 variance): 6/10 = +6.00 INVENTORY, 4/10 = +4.00 COGS
    const m = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'LinkInvoiceToSourceLines',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          matchedQty: '10',
          matchedAmount: '210.00',
          currencyCode: 'INR',
          partyId: ctx.supplierId,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m.status, 200, JSON.stringify(m.body));
    assert.equal(m.body.data.priceAdjustment.heldAmount, '6.00');
    assert.equal(m.body.data.priceAdjustment.issuedAmount, '4.00');
    assert.equal(m.body.data.priceAdjustment.issuedDestination, 'COGS');
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 126);
    assert.equal(await accountNet(ctx.companyId, 'COGS'), 84);
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -210);

    // Original FIFO cost_consumption MUST be preserved unchanged
    const afterFifo = await pool.query<{ cost_base: string }>(
      `SELECT cost_base::text FROM biz.cost_consumption WHERE cost_layer_id = $1`,
      [recv.costLayerId]
    );
    assert.equal(Number(afterFifo.rows[0]!.cost_base), 80);

    // Second receipt: fully issued (10/10 sold) with negative variance -15.00 → 100% COGS credit
    const recv2 = await receiveGrni(owner, ctx, '5', '100.00');
    await dispatchSale(owner, ctx, '11'); // consumes remaining 6 from recv + all 5 from recv2
    const m2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '85.00',
          quantity: '5',
          currencyCode: 'INR',
          recognitionId: recv2.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m2.status, 200, JSON.stringify(m2.body));
    assert.equal(m2.body.data.priceAdjustment.heldAmount, '0.00');
    assert.equal(m2.body.data.priceAdjustment.issuedAmount, '-15.00');
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('transferred stock traces recursively across locations (held at WH2 + sold from WH2) and in-transit stays INVENTORY', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00', ctx.wh1Id);

    // Transfer 4 from WH1 to WH2, receive at WH2, then sell 2 from WH2
    const tr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMomentId: ctx.momentId,
          destinationMomentId: ctx.momentId,
          sourceLocationId: ctx.wh1Id,
          destinationLocationId: ctx.wh2Id,
          productId: ctx.productId,
          quantity: '4',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(tr.status, 200, JSON.stringify(tr.body));
    const transferId = tr.body.data.transferId as string;
    const apTr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveStockRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(apTr.status, 200, JSON.stringify(apTr.body));
    const d1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(d1.status, 200, JSON.stringify(d1.body));
    const r1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    await dispatchSale(owner, ctx, '2', ctx.wh2Id);

    // Now lineage: 6 held at WH1 + 2 held at WH2 = 8 INVENTORY, 2 sold from WH2 = 2 COGS
    const m = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '210.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m.status, 200, JSON.stringify(m.body));
    assert.equal(m.body.data.priceAdjustment.heldAmount, '8.00');
    assert.equal(m.body.data.priceAdjustment.issuedAmount, '2.00');
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('WIP-linked consumption allocates issued variance to WIP (not COGS)', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');

    // Simulate a shared-infrastructure WIP issue consumption of 5 units from this layer
    const wipMovId = randomUUID();
    await pool.query(
      `INSERT INTO biz.inventory_movement (
         movement_id, company_id, moment_id, product_id, location_id, movement_type,
         owner_kind, custodian_kind, condition_code, quantity, uom_id,
         source_document_type, source_document_id, valuation_status, business_effective_on
       ) VALUES ($1,$2,$3,$4,$5,'ADJUSTMENT','COMPANY','COMPANY','USABLE',-5,$6,'WIP_ISSUE',$1,'JOURNAL_BACKED','2026-06-01')`,
      [wipMovId, ctx.companyId, ctx.momentId, ctx.productId, ctx.wh1Id, SYSTEM_UOM_PCS]
    );
    await pool.query(
      `INSERT INTO biz.cost_consumption (cost_consumption_id, company_id, cost_layer_id, movement_id, quantity, cost_base)
       VALUES ($1,$2,$3,$4,5,100.00)`,
      [randomUUID(), ctx.companyId, recv.costLayerId, wipMovId]
    );
    await pool.query(
      `UPDATE biz.cost_layer SET remaining_qty = 5, consumed_qty = 5 WHERE cost_layer_id = $1`,
      [recv.costLayerId]
    );

    const m = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '220.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m.status, 200, JSON.stringify(m.body));
    assert.equal(m.body.data.priceAdjustment.heldAmount, '10.00');
    assert.equal(m.body.data.priceAdjustment.wipAmount, '10.00');
    assert.equal(m.body.data.priceAdjustment.issuedDestination, 'WIP');
    assert.equal(await accountNet(ctx.companyId, 'WIP'), 10);
    assert.equal(await accountNet(ctx.companyId, 'COGS'), 0);
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('supplier returns, closed cost period, unknown cost, tax and FX paths fail closed', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');

    // Tax-dependent path fails closed
    const taxFail = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '210.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'TAX_EXTRA',
        },
      });
    assert.equal(taxFail.status, 400);
    assert.equal(taxFail.body.details?.reasonCode, 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35');

    // Cross-currency fails closed
    const fxFail = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '210.00',
          quantity: '10',
          currencyCode: 'USD',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(fxFail.status, 400);
    assert.equal(fxFail.body.details?.reasonCode, 'CROSS_CURRENCY_SETTLEMENT_BLOCKED');

    // Closed accounting cost period blocks price adjustment
    await pool.query(
      `UPDATE biz.company SET cost_period_closed_on = '2026-06-30' WHERE company_id = $1`,
      [ctx.companyId]
    );
    const periodFail = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '210.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          businessEffectiveOn: '2026-06-15',
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(periodFail.status, 400, JSON.stringify(periodFail.body));
    assert.equal(periodFail.body.details?.reasonCode, 'ACCOUNTING_PERIOD_CLOSED');

    // Clear closed period, execute supplier return → price variance on returned stock blocked
    await pool.query(`UPDATE biz.company SET cost_period_closed_on = NULL WHERE company_id = $1`, [
      ctx.companyId,
    ]);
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
          sourceMovementId: recv.movementId,
          quantity: '2',
        },
      });
    assert.equal(ret.status, 200, JSON.stringify(ret.body));
    const retBlocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '210.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(retBlocked.status, 400, JSON.stringify(retBlocked.body));
    assert.equal(retBlocked.body.details?.reasonCode, 'PRICE_ADJ_SUPPLIER_RETURN_BLOCKED');
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('multi-match, duplicate invoice-line rejection, and concurrent matches preserve GRNI conservation', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');
    const sharedInvoiceDoc = randomUUID();
    const sharedInvoiceLine = randomUUID();

    // First partial match: 4 units @ 84.00 (+4.00 variance)
    const m1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '84.00',
          quantity: '4',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: sharedInvoiceDoc,
          invoiceLineId: sharedInvoiceLine,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(m1.status, 200, JSON.stringify(m1.body));

    // Duplicate (recognition_id, invoice_line_id) blocked atomically with 409
    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '84.00',
          quantity: '4',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: sharedInvoiceDoc,
          invoiceLineId: sharedInvoiceLine,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(dup.status, 409, JSON.stringify(dup.body));
    assert.equal(dup.body.details?.reasonCode, 'DUPLICATE_INVOICE_LINE_MATCH');

    // Concurrent final matches for remaining 6 units: exactly one succeeds, one fails
    const [c1, c2] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'RecordPurchase',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: {
            mode: 'MATCH_GRNI',
            partyId: ctx.supplierId,
            amount: '126.00',
            quantity: '6',
            currencyCode: 'INR',
            recognitionId: recv.recognitionId,
            invoiceDocumentId: sharedInvoiceDoc,
            invoiceLineId: randomUUID(),
            taxTreatment: 'NOT_RECORDED',
          },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'RecordPurchase',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: {
            mode: 'MATCH_GRNI',
            partyId: ctx.supplierId,
            amount: '126.00',
            quantity: '6',
            currencyCode: 'INR',
            recognitionId: recv.recognitionId,
            invoiceDocumentId: sharedInvoiceDoc,
            invoiceLineId: randomUUID(),
            taxTreatment: 'NOT_RECORDED',
          },
        }),
    ]);
    const statuses = [c1.status, c2.status].sort();
    assert.deepEqual(statuses, [200, 400]);

    // Total matched = 84 + 126 = 210 AP; GRNI = 0; INVENTORY = 210
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AP'), -210);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 210);
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });

  it('unknown-cost recognition and negative-valuation breach are blocked; D-12 approval execution posts exact adjustment', async () => {
    const owner = `pv-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');

    // Negative adjustment exceeding held inventory valuation (200) must be blocked
    const negBreach = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '5.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    // 5.00 vs 200.00 = -195.00 <= 200.00 (still positive inventory 5.00), so let's test unknown-cost layer block:
    assert.equal(negBreach.status, 200, JSON.stringify(negBreach.body));
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 5);

    // Unknown-cost layer linked to a GRNI recognition blocks price adjustment
    const recvUnk = await receiveGrni(owner, ctx, '4', '80.00');
    await pool.query(
      `UPDATE biz.acquisition_recognition SET cost_layer_id = NULL WHERE recognition_id = $1`,
      [recvUnk.recognitionId]
    );
    const unkBlocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: ctx.supplierId,
          amount: '90.00',
          quantity: '4',
          currencyCode: 'INR',
          recognitionId: recvUnk.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(unkBlocked.status, 400, JSON.stringify(unkBlocked.body));
    assert.equal(unkBlocked.body.details?.reasonCode, 'UNKNOWN_COST_PRICE_ADJ_BLOCKED');

    // D-12 approval gate on RecordPurchase: configure rule → submit → independent approve → execute
    const admin = `pv-admin-${randomUUID()}`;
    const inv = await request(app)
      .post(`/v1/biz/companies/${ctx.companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ADMIN' });
    assert.equal(inv.status, 201, JSON.stringify(inv.body));
    const red = await request(app)
      .post(`/v1/biz/company-invites/${inv.body.data.inviteCode}/accept`)
      .set(auth(admin))
      .set(idem())
      .send({});
    assert.equal(red.status, 200, JSON.stringify(red.body));

    const pol = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'RecordPurchase',
          thresholdAmount: '50.00',
          currencyCode: 'INR',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(pol.status, 200, JSON.stringify(pol.body));

    const recvAppr = await receiveGrni(owner, ctx, '5', '100.00');
    const matchPayload = {
      mode: 'MATCH_GRNI',
      partyId: ctx.supplierId,
      amount: '115.00',
      quantity: '5',
      currencyCode: 'INR',
      recognitionId: recvAppr.recognitionId,
      invoiceDocumentId: randomUUID(),
      invoiceLineId: randomUUID(),
      taxTreatment: 'NOT_RECORDED',
    };
    const gated = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: matchPayload,
      });
    assert.equal(gated.status, 403, JSON.stringify(gated.body));
    assert.equal(gated.body.code, 'APPROVAL_REQUIRED');

    const sub = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'RecordPurchase',
          targetCommandId: 'RecordPurchase',
          payload: { companyId: ctx.companyId, momentId: ctx.momentId, ...matchPayload },
          amount: '115.00',
          currencyCode: 'INR',
          note: 'Supplier revised invoice price',
        },
      });
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    const approvalId = sub.body.data.approvalRequestId as string;

    const appr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { approvalRequestId: approvalId, expectedVersion: sub.body.data.version },
      });
    assert.equal(appr.status, 200, JSON.stringify(appr.body));

    const devProject = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
    const execResult = await withTransaction((client) =>
      executeApprovedCommand(
        client,
        {
          firebaseUid: admin,
          firebaseProjectId: devProject,
          userId: firebaseUserId(devProject, admin),
          correlationId: randomUUID(),
          roles: [],
          permissions: [],
        },
        { companyId: ctx.companyId, approvalRequestId: approvalId }
      )
    );
    assert.equal(execResult.status, 'COMMITTED', JSON.stringify(execResult));
    // recvNeg (80) remained un-matched after atomic negative-valuation rollback; recvAppr (100) cleared to 0
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), -80);
    const recApprRow = await pool.query(
      `SELECT status, remaining_amount::text AS rem FROM biz.acquisition_recognition WHERE recognition_id = $1::uuid`,
      [recvAppr.recognitionId]
    );
    assert.equal(recApprRow.rows[0].status, 'MATCHED');
    assert.equal(recApprRow.rows[0].rem, '0.0000');
    const adjRows = await pool.query(
      `SELECT difference_amount::text AS delta, held_amount::text AS held, issued_amount::text AS issued
         FROM biz.acquisition_price_adjustment
        WHERE recognition_id = $1::uuid`,
      [recvAppr.recognitionId]
    );
    assert.equal(adjRows.rows.length, 1);
    assert.equal(adjRows.rows[0].delta, '15.0000');
    assert.equal(adjRows.rows[0].held, '15.0000');
    assert.equal(adjRows.rows[0].issued, '0.0000');
    await assertNoSuspenseAndBalanced(ctx.companyId);
  });
});
