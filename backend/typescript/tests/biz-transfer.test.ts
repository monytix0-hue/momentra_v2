/**
 * AMD-INV-001 / INV-G — WP-P4.7 same-company stock transfers.
 * No artificial revenue/COGS/purchase. FIFO cost continuity. REL-STAT-01 remains OPEN.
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

async function activateTradingMoment(
  owner: string,
  companyId: string,
  displayName: string
): Promise<{ momentId: string; version: number }> {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName });
  assert.ok([200, 201].includes(draft.status), JSON.stringify(draft.body));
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
  assert.ok([200, 201].includes(caps.status), JSON.stringify(caps.body));
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.ok([200, 201].includes(act.status), JSON.stringify(act.body));
  return { momentId, version: act.body.data.version as number };
}

async function setupTwoMoments(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Transfer Co', baseCurrencyCode: 'INR' });
  assert.ok([200, 201].includes(created.status), JSON.stringify(created.body));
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

  const src = await activateTradingMoment(owner, companyId, 'Source WH');
  const dst = await activateTradingMoment(owner, companyId, 'Dest WH');

  const product = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: src.momentId,
      payload: {
        displayName: 'Xfer Widget',
        skuCode: `X-${randomUUID().slice(0, 6)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  assert.equal(product.status, 200, JSON.stringify(product.body));
  const productId = product.body.data.resource.productId as string;

  const locSrc = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: src.momentId,
      payload: { displayName: 'SRC', locationKind: 'WAREHOUSE' },
    });
  const locDst = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: dst.momentId,
      payload: { displayName: 'DST', locationKind: 'WAREHOUSE' },
    });
  assert.equal(locSrc.status, 200, JSON.stringify(locSrc.body));
  assert.equal(locDst.status, 200, JSON.stringify(locDst.body));

  const open = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningStock',
      schemaVersion: 'biz.v1',
      companyId,
      momentId: src.momentId,
      payload: {
        productId,
        locationId: locSrc.body.data.resource.locationId,
        quantity: '10',
        uomId: SYSTEM_UOM_PCS,
        costStatus: 'KNOWN',
        amount: '1000',
        currencyCode: 'INR',
        businessEffectiveOn: '2024-04-01',
      },
    });
  assert.equal(open.status, 200, JSON.stringify(open.body));

  return {
    companyId,
    sourceMomentId: src.momentId,
    destinationMomentId: dst.momentId,
    productId,
    sourceLocationId: locSrc.body.data.resource.locationId as string,
    destinationLocationId: locDst.body.data.resource.locationId as string,
  };
}

describe('INV-G WP-P4.7 stock transfers', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('commands include transfer set (60); ApproveStockRequest executable', () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 60);
    for (const c of [
      'RequestStockTransfer',
      'ApproveStockRequest',
      'DispatchTransfer',
      'ReceiveTransfer',
    ]) {
      assert.ok(P28_IMPLEMENTED_COMMANDS.includes(c as (typeof P28_IMPLEMENTED_COMMANDS)[number]));
    }
  });

  it('V127 stock_transfer table present; PUBLIC revoked', async () => {
    const cols = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='stock_transfer'`
    );
    assert.ok(cols.rows.length > 0);
    const priv = await pool.query<{ has: boolean }>(
      `SELECT has_table_privilege('public', 'biz.stock_transfer', 'SELECT') AS has`
    );
    assert.equal(priv.rows[0]?.has, false);
  });

  it('request→approve→dispatch→receive preserves FIFO cost; no artificial COGS/revenue; same-endpoint blocked', async () => {
    const owner = `xf-${randomUUID()}`;
    const ctx = await setupTwoMoments(owner);

    const same = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          sourceMomentId: ctx.sourceMomentId,
          destinationMomentId: ctx.sourceMomentId,
          productId: ctx.productId,
          sourceLocationId: ctx.sourceLocationId,
          destinationLocationId: ctx.sourceLocationId,
          quantity: '2',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(same.status, 400);
    assert.equal(same.body.details?.reasonCode, 'TRANSFER_SAME_ENDPOINT');

    const req = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          sourceMomentId: ctx.sourceMomentId,
          destinationMomentId: ctx.destinationMomentId,
          productId: ctx.productId,
          sourceLocationId: ctx.sourceLocationId,
          destinationLocationId: ctx.destinationLocationId,
          quantity: '4',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(req.status, 200, JSON.stringify(req.body));
    assert.equal(req.body.data.statutoryNote, 'REL-STAT-01_OPEN');
    const transferId = req.body.data.transferId as string;

    const earlyDispatch = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(earlyDispatch.status, 400);
    assert.equal(earlyDispatch.body.details?.reasonCode, 'TRANSFER_NOT_APPROVED');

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
    assert.equal(appr.status, 200, JSON.stringify(appr.body));
    assert.equal(appr.body.data.unrestrictedMutationAuthorized, false);

    const disp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(disp.status, 200, JSON.stringify(disp.body));
    assert.equal(disp.body.data.artificialRevenue, false);
    assert.equal(disp.body.data.artificialCogs, false);
    assert.equal(Number(disp.body.data.totalCostBase), 400);

    const srcBal = await pool.query<{ on_hand_qty: string; in_transit_qty: string }>(
      `SELECT on_hand_qty::text, in_transit_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [ctx.companyId, ctx.productId, ctx.sourceLocationId]
    );
    assert.equal(Number(srcBal.rows[0]!.on_hand_qty), 6);
    assert.equal(Number(srcBal.rows[0]!.in_transit_qty), 4);

    const recv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(recv.status, 200, JSON.stringify(recv.body));
    assert.equal(recv.body.data.status, 'RECEIVED');
    assert.equal(recv.body.data.artificialPurchase, false);
    assert.equal(recv.body.data.artificialCogs, false);

    const dstLayer = await pool.query<{ remaining_qty: string; unit_cost_base: string }>(
      `SELECT remaining_qty::text, unit_cost_base::text FROM biz.cost_layer
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3 AND source_transfer_id=$4`,
      [ctx.companyId, ctx.productId, ctx.destinationLocationId, transferId]
    );
    assert.equal(dstLayer.rows.length, 1);
    assert.equal(Number(dstLayer.rows[0]!.remaining_qty), 4);
    assert.equal(Number(dstLayer.rows[0]!.unit_cost_base), 100);

    const srcAfter = await pool.query<{ on_hand_qty: string; in_transit_qty: string }>(
      `SELECT on_hand_qty::text, in_transit_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [ctx.companyId, ctx.productId, ctx.sourceLocationId]
    );
    assert.equal(Number(srcAfter.rows[0]!.in_transit_qty), 0);

    const dstBal = await pool.query<{ on_hand_qty: string }>(
      `SELECT on_hand_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [ctx.companyId, ctx.productId, ctx.destinationLocationId]
    );
    assert.equal(Number(dstBal.rows[0]!.on_hand_qty), 4);

    const cogsOrSales = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
       WHERE je.company_id=$1 AND jl.account_code IN ('COGS','SALES')`,
      [ctx.companyId]
    );
    assert.equal(cogsOrSales.rows[0]!.n, '0');
  });

  it('cross-company transfer request rejected', async () => {
    const a = `xf-a-${randomUUID()}`;
    const b = `xf-b-${randomUUID()}`;
    const ctxA = await setupTwoMoments(a);
    const createdB = await request(app)
      .post('/v1/biz/companies')
      .set(auth(b))
      .set(idem())
      .send({ displayName: 'Other Co', baseCurrencyCode: 'INR' });
    const companyB = createdB.body.data.companyId as string;

    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(b))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctxA.companyId,
        payload: {
          sourceMomentId: ctxA.sourceMomentId,
          destinationMomentId: ctxA.destinationMomentId,
          productId: ctxA.productId,
          sourceLocationId: ctxA.sourceLocationId,
          destinationLocationId: ctxA.destinationLocationId,
          quantity: '1',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.ok([403, 404].includes(denied.status), JSON.stringify(denied.body));

    const foreignMoment = await request(app)
      .post('/v1/biz/commands')
      .set(auth(a))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctxA.companyId,
        payload: {
          sourceMomentId: ctxA.sourceMomentId,
          destinationMomentId: randomUUID(),
          productId: ctxA.productId,
          sourceLocationId: ctxA.sourceLocationId,
          destinationLocationId: ctxA.destinationLocationId,
          quantity: '1',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(foreignMoment.status, 404);
    assert.equal(foreignMoment.body.details?.reasonCode, 'MOMENT_NOT_FOUND');
    void companyB;
  });
});
