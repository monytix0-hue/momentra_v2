/**
 * AMD-INT-001 / C2 — acquisition accounting acceptance.
 * DEC-INT-GRNI-01 (GRNI on ReceiveGoods known-cost), DEC-INT-IBR-01 (pending receipt),
 * explicit-line invoice matching (RecordPurchase MATCH_GRNI / LinkInvoiceToSourceLines).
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
    .send({ displayName: 'Acq Co', baseCurrencyCode: 'INR' });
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
        displayName: 'Acq Widget',
        skuCode: `A-${randomUUID().slice(0, 6)}`,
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
  return {
    companyId,
    momentId,
    productId,
    locationId,
    supplierId: supplier.body.data.resource.partyId as string,
  };
}

async function receiveKnownCost(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  quantity: string,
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
        lines: [{ productId: ctx.productId, quantity, uomId: SYSTEM_UOM_PCS }],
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
        quantity,
        costStatus: 'KNOWN',
        amount,
        currencyCode: 'INR',
      },
    });
  assert.equal(recv.status, 200, JSON.stringify(recv.body));
  return recv.body.data as {
    recognitionId: string;
    postingTemplateId: string;
    apJournal: string;
    postsFinancial: boolean;
  };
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

describe('AMD-INT-001 C2 acquisition accounting', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('ReceiveGoods known-cost posts JT_GRNI_RECEIPT (Dr INVENTORY / Cr GRNI) and opens a GRNI recognition', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveKnownCost(owner, ctx, '10', '200.00');

    assert.equal(recv.postingTemplateId, 'JT_GRNI_RECEIPT');
    assert.equal(recv.apJournal, 'JT_GRNI_RECEIPT');
    assert.equal(recv.postsFinancial, true);
    assert.ok(recv.recognitionId);

    const rec = await pool.query<{ status: string; remaining_qty: string; remaining_amount: string; recognition_kind: string }>(
      `SELECT status, remaining_qty::text, remaining_amount::text, recognition_kind
         FROM biz.acquisition_recognition WHERE recognition_id = $1`,
      [recv.recognitionId]
    );
    assert.equal(rec.rows[0]!.recognition_kind, 'GRNI');
    assert.equal(rec.rows[0]!.status, 'OPEN');
    assert.equal(Number(rec.rows[0]!.remaining_qty), 10);
    assert.equal(Number(rec.rows[0]!.remaining_amount), 200);

    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 200);
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), -200);
  });

  it('RecordPurchase MATCH_GRNI matches an explicit invoice line: Dr GRNI / Cr AP, recognition closes; over-match blocked', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveKnownCost(owner, ctx, '10', '200.00');
    const invoiceDocumentId = randomUUID();
    const invoiceLineId = randomUUID();

    const match = await request(app)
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
          amount: '200.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId,
          invoiceLineId,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(match.status, 200, JSON.stringify(match.body));
    assert.equal(match.body.data.postingTemplateId, 'JT_GRNI_MATCH_INVOICE');
    assert.equal(match.body.data.postsFinancial, true);

    const rec = await pool.query<{ status: string; remaining_qty: string }>(
      `SELECT status, remaining_qty::text FROM biz.acquisition_recognition WHERE recognition_id = $1`,
      [recv.recognitionId]
    );
    assert.equal(Number(rec.rows[0]!.remaining_qty), 0);
    assert.equal(rec.rows[0]!.status, 'MATCHED');

    const lines = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM biz.acquisition_match_line
        WHERE recognition_id = $1 AND invoice_line_id = $2`,
      [recv.recognitionId, invoiceLineId]
    );
    assert.equal(lines.rows[0]!.n, '1');

    assert.equal(await accountNet(ctx.companyId, 'GRNI'), 0, 'GRNI cleared by invoice match');

    const over = await request(app)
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
          amount: '1.00',
          quantity: '1',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(over.status, 400, JSON.stringify(over.body));
    // A fully matched (MATCHED) GRNI recognition is no longer eligible for matching.
    assert.equal(over.body.details?.reasonCode, 'RECOGNITION_NOT_GRNI');
  });

  it('partial GRNI match is quantity-bounded: matching more than remaining quantity is blocked (MATCH_QTY_EXCEEDED)', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveKnownCost(owner, ctx, '10', '200.00');

    const first = await request(app)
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
          amount: '80.00',
          quantity: '4',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(first.status, 200, JSON.stringify(first.body));

    const rec = await pool.query<{ status: string; remaining_qty: string }>(
      `SELECT status, remaining_qty::text FROM biz.acquisition_recognition WHERE recognition_id = $1`,
      [recv.recognitionId]
    );
    assert.equal(rec.rows[0]!.status, 'PARTIAL');
    assert.equal(Number(rec.rows[0]!.remaining_qty), 6);

    const exceed = await request(app)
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
          amount: '140.00',
          quantity: '7',
          currencyCode: 'INR',
          recognitionId: recv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(exceed.status, 400, JSON.stringify(exceed.body));
    assert.equal(exceed.body.details?.reasonCode, 'MATCH_QTY_EXCEEDED');
  });

  it('GRNI match with price variance blocked when allowPriceAdjustment=false (no silent price change)', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const recv = await receiveKnownCost(owner, ctx, '10', '200.00');

    const variance = await request(app)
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
          allowPriceAdjustment: false,
        },
      });
    assert.equal(variance.status, 400, JSON.stringify(variance.body));
    assert.equal(variance.body.details?.reasonCode, 'PRICE_VARIANCE_BLOCKED');

    const rec = await pool.query<{ remaining_qty: string }>(
      `SELECT remaining_qty::text FROM biz.acquisition_recognition WHERE recognition_id = $1`,
      [recv.recognitionId]
    );
    assert.equal(Number(rec.rows[0]!.remaining_qty), 10, 'blocked match must not consume GRNI');
  });

  it('RecordPurchase PENDING_RECEIPT posts JT_IBR_RECOGNIZE (Dr INVENTORY_PENDING_RECEIPT / Cr AP) with no inventory movement', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);

    const pending = await request(app)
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
          locationId: ctx.locationId,
          quantity: '5',
          amount: '100.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(pending.status, 200, JSON.stringify(pending.body));
    assert.equal(pending.body.data.postingTemplateId, 'JT_IBR_RECOGNIZE');
    assert.equal(pending.body.data.postsInventory, false);

    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_PENDING_RECEIPT'), 100);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 0);
    const mv = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM biz.inventory_movement WHERE company_id = $1`,
      [ctx.companyId]
    );
    assert.equal(mv.rows[0]!.n, '0', 'IBR recognition must not create inventory movement');
  });

  it('every journal entry for the company is balanced (debits = credits)', async () => {
    const owner = `acq-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    await receiveKnownCost(owner, ctx, '4', '80.00');
    const unbalanced = await pool.query<{ journal_entry_id: string }>(
      `SELECT je.journal_entry_id
         FROM biz.journal_entry je
         JOIN biz.journal_line jl ON jl.journal_entry_id = je.journal_entry_id
        WHERE je.company_id = $1
        GROUP BY je.journal_entry_id
       HAVING SUM(jl.debit_base) <> SUM(jl.credit_base)`,
      [ctx.companyId]
    );
    assert.equal(unbalanced.rows.length, 0);
  });
});
