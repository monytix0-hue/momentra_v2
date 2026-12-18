/**
 * NXT-B04.3 — Financial returns & refunds (customer + supplier).
 * Disposable only: momentra_nxt032f / 55432 / 56380.
 * ReturnGoods is inventory-only; cash refund = CorrectOrReverse SETTLEMENT;
 * unpaid full credit = CorrectOrReverse JOURNAL_ENTRY (voids OPEN obligation).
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

async function setupTrading(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `B043 Fin ${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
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
      displayName: 'Trading Fin',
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
        skuCode: `F-${randomUUID().slice(0, 6)}`,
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
      payload: { displayName: 'WH-F', locationKind: 'WAREHOUSE' },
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
  const cash = (accounts.body.data.items as Array<{ companyAccountId: string; accountCode: string }>).find(
    (a) => a.accountCode === 'CASH'
  );
  assert.ok(cash);

  return {
    companyId,
    momentId,
    productId,
    locationId,
    supplierId: supplier.body.data.resource.partyId as string,
    customerId: customer.body.data.resource.partyId as string,
    cashAccountId: cash!.companyAccountId,
  };
}

async function recordSale(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  amount: string
) {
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
        amount,
        currencyCode: 'INR',
        taxTreatment: 'TAX_EXTRA',
        taxAmount: '0.00',
      },
    });
  assert.equal(sale.status, 200, sale.text);
  return {
    obligationId: sale.body.data.obligationId as string,
    journalEntryId: sale.body.data.journalEntryId as string,
    saleDocumentId: sale.body.data.saleDocumentId as string,
  };
}

async function collect(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupTrading>>,
  obligationId: string,
  amount: string
) {
  const r = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CollectMoney',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        obligationId,
        amount,
        currencyCode: 'INR',
        companyAccountId: ctx.cashAccountId,
      },
    });
  assert.equal(r.status, 200, r.text);
  return {
    settlementId: r.body.data.settlementId as string,
    journalEntryId: r.body.data.journalEntryId as string,
  };
}

async function oblState(obligationId: string) {
  const r = await pool.query<{ outstanding_amount: string; status: string; original_amount: string }>(
    `SELECT outstanding_amount::text, status, original_amount::text FROM biz.obligation WHERE obligation_id=$1`,
    [obligationId]
  );
  return r.rows[0];
}

async function cashBalance(companyId: string): Promise<number> {
  const r = await pool.query<{ bal: string }>(
    `SELECT COALESCE(SUM(debit_base) - SUM(credit_base), 0)::text AS bal
     FROM biz.journal_line jl
     JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
     WHERE je.company_id = $1 AND jl.account_code = 'CASH' AND je.status = 'POSTED'`,
    [companyId]
  );
  return Number(r.rows[0]?.bal ?? 0);
}

async function settlementStatus(settlementId: string) {
  const r = await pool.query<{ status: string }>(
    `SELECT status FROM biz.settlement WHERE settlement_id=$1`,
    [settlementId]
  );
  return r.rows[0]?.status;
}

describe('NXT-B04.3 financial returns and refunds', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('unpaid invoice: full financial credit voids AR; no cash movement; ReturnGoods does not refund', async () => {
    const owner = `b043-unpaid-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const cashBefore = await cashBalance(ctx.companyId);
    const sale = await recordSale(owner, ctx, '5000.00');
    assert.equal((await oblState(sale.obligationId)).status, 'OPEN');

    // Physical return path is independent — stock setup via purchase/receive first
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
          quantity: '5',
          costStatus: 'KNOWN',
          amount: '100.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv.status, 200, recv.text);
    const settlementsBefore = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.settlement WHERE company_id=$1`,
      [ctx.companyId]
    );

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
          quantity: '1',
          conditionCode: 'USABLE',
          locationId: ctx.locationId,
        },
      });
    assert.equal(ret.status, 200, ret.text);
    assert.equal(ret.body.data.postsFinancial ?? false, false);
    const settlementsAfter = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.settlement WHERE company_id=$1`,
      [ctx.companyId]
    );
    assert.equal(settlementsAfter.rows[0].n, settlementsBefore.rows[0].n, 'ReturnGoods must not create refund settlement');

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
          targetId: sale.journalEntryId,
          reason: 'Customer unpaid invoice full credit',
        },
      });
    assert.equal(credit.status, 200, credit.text);
    const after = await oblState(sale.obligationId);
    assert.equal(after.status, 'VOID');
    assert.equal(Number(after.outstanding_amount), 0);
    assert.equal(await cashBalance(ctx.companyId), cashBefore, 'unpaid credit must not move cash');

    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'JOURNAL_ENTRY',
          targetId: sale.journalEntryId,
          reason: 'repeat credit',
        },
      });
    assert.ok([400, 409].includes(dup.status), dup.text);
  });

  it('partially paid: reverse settlement restores AR; then full credit voids; excess collect rejected', async () => {
    const owner = `b043-partial-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const sale = await recordSale(owner, ctx, '10000.00');
    const col = await collect(owner, ctx, sale.obligationId, '4000.00');
    assert.equal((await oblState(sale.obligationId)).status, 'PARTIAL');
    assert.equal(Number((await oblState(sale.obligationId)).outstanding_amount), 6000);

    const blocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'JOURNAL_ENTRY',
          targetId: sale.journalEntryId,
          reason: 'must reverse settlement first',
        },
      });
    assert.equal(blocked.status, 400, blocked.text);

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
          targetId: col.settlementId,
          reason: 'Partial payment refund to customer via authorized CASH',
        },
      });
    assert.equal(refund.status, 200, refund.text);
    assert.equal(await settlementStatus(col.settlementId), 'REVERSED');
    const mid = await oblState(sale.obligationId);
    assert.equal(mid.status, 'OPEN');
    assert.equal(Number(mid.outstanding_amount), 10000);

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
          targetId: sale.journalEntryId,
          reason: 'Full financial credit after refund',
        },
      });
    assert.equal(credit.status, 200, credit.text);
    assert.equal((await oblState(sale.obligationId)).status, 'VOID');

    const excess = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: sale.obligationId,
          amount: '1.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(excess.status, 400, excess.text);
  });

  it('fully paid: actual refund via SETTLEMENT reverse on authorized CASH; then void sale', async () => {
    const owner = `b043-full-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const cashOpen = await cashBalance(ctx.companyId);
    const sale = await recordSale(owner, ctx, '2500.00');
    const col = await collect(owner, ctx, sale.obligationId, '2500.00');
    assert.equal((await oblState(sale.obligationId)).status, 'SETTLED');
    const cashAfterCollect = await cashBalance(ctx.companyId);
    assert.equal(cashAfterCollect, cashOpen + 2500);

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
          targetId: col.settlementId,
          reason: 'Full refund through original CASH account',
        },
      });
    assert.equal(refund.status, 200, refund.text);
    assert.equal(await cashBalance(ctx.companyId), cashOpen);
    assert.equal((await oblState(sale.obligationId)).status, 'OPEN');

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
          targetId: sale.journalEntryId,
          reason: 'Full credit after refund',
        },
      });
    assert.equal(credit.status, 200, credit.text);
    assert.equal((await oblState(sale.obligationId)).status, 'VOID');

    const reRefund = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: col.settlementId,
          reason: 'excess refund',
        },
      });
    assert.ok([400, 409].includes(reRefund.status), reRefund.text);
  });

  it('supplier unpaid purchase: full credit voids AP; paid purchase refund via PaySomeone reverse', async () => {
    const owner = `b043-sup-${randomUUID()}`;
    const ctx = await setupTrading(owner);

    const unpaid = await request(app)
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
          quantity: '3',
          amount: '3000.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [
            {
              productId: ctx.productId,
              quantity: '3',
              unitPrice: '1000.00',
              lineTotal: '3000.00',
            },
          ],
        },
      });
    assert.equal(unpaid.status, 200, unpaid.text);
    const apId = unpaid.body.data.obligationId as string;
    const apJe = unpaid.body.data.journalEntryId as string;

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
          targetId: apJe,
          reason: 'Supplier unpaid invoice credit',
        },
      });
    assert.equal(credit.status, 200, credit.text);
    assert.equal((await oblState(apId)).status, 'VOID');

    const paid = await request(app)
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
          amount: '1500.00',
          currencyCode: 'INR',
          taxTreatment: 'NOT_RECORDED',
          lines: [
            {
              productId: ctx.productId,
              quantity: '1',
              unitPrice: '1500.00',
              lineTotal: '1500.00',
            },
          ],
        },
      });
    assert.equal(paid.status, 200, paid.text);
    const payObl = paid.body.data.obligationId as string;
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
          obligationId: payObl,
          amount: '1500.00',
          currencyCode: 'INR',
          companyAccountId: ctx.cashAccountId,
        },
      });
    assert.equal(pay.status, 200, pay.text);
    const rev = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: pay.body.data.settlementId,
          reason: 'Supplier payment reverse / refund recovery',
        },
      });
    assert.equal(rev.status, 200, rev.text);
    assert.equal((await oblState(payObl)).status, 'OPEN');
  });

  it('concurrent competing refunds: only one SETTLEMENT reverse commits', async () => {
    const owner = `b043-conc-ref-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const sale = await recordSale(owner, ctx, '800.00');
    const col = await collect(owner, ctx, sale.obligationId, '800.00');

    const body = {
      commandType: 'CorrectOrReversePostedRecord',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        targetType: 'SETTLEMENT',
        targetId: col.settlementId,
        reason: 'competing refund',
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
    ]);
    const ok = [a, b].filter((r) => r.status === 200);
    const bad = [a, b].filter((r) => r.status !== 200);
    assert.equal(ok.length, 1, JSON.stringify([a.body, b.body]));
    assert.equal(bad.length, 1);
    assert.equal(await settlementStatus(col.settlementId), 'REVERSED');
    assert.equal((await oblState(sale.obligationId)).status, 'OPEN');
  });

  it('concurrent competing unpaid credits: only one JOURNAL_ENTRY reverse voids', async () => {
    const owner = `b043-conc-cr-${randomUUID()}`;
    const ctx = await setupTrading(owner);
    const sale = await recordSale(owner, ctx, '900.00');
    const body = {
      commandType: 'CorrectOrReversePostedRecord',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      payload: {
        targetType: 'JOURNAL_ENTRY',
        targetId: sale.journalEntryId,
        reason: 'competing credit',
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem()).send(body),
    ]);
    const ok = [a, b].filter((r) => r.status === 200);
    assert.equal(ok.length, 1, JSON.stringify([a.body, b.body]));
    assert.equal((await oblState(sale.obligationId)).status, 'VOID');
  });
});
