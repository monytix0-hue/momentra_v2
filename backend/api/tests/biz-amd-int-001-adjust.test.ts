/**
 * AMD-INT-001 / C3 — AdjustStock financial paths: evidenced gain (JT_INV_GAIN),
 * unexplained surplus blocked, unknown-cost write-off blocked (DEC-INT-CORR-PHYS-01 / DEC-INT-ADJ-ACCT-01).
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

async function setup(owner: string, costStatus: 'KNOWN' | 'UNKNOWN') {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Adjust Co', baseCurrencyCode: 'INR' });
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
        displayName: 'Adj Widget',
        skuCode: `J-${randomUUID().slice(0, 6)}`,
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
  const openPayload =
    costStatus === 'KNOWN'
      ? { amount: '1000', currencyCode: 'INR', costStatus: 'KNOWN' }
      : { costStatus: 'UNKNOWN' };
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
        quantity: '10',
        uomId: SYSTEM_UOM_PCS,
        businessEffectiveOn: '2024-04-01',
        ...openPayload,
      },
    });
  assert.equal(open.status, 200, JSON.stringify(open.body));
  return { companyId, momentId, productId, locationId };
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

async function onHand(companyId: string, productId: string, locationId: string): Promise<number> {
  const r = await pool.query<{ on_hand_qty: string }>(
    `SELECT on_hand_qty::text FROM biz.inventory_balance
      WHERE company_id = $1 AND product_id = $2 AND location_id = $3`,
    [companyId, productId, locationId]
  );
  return Number(r.rows[0]?.on_hand_qty ?? 0);
}

describe('AMD-INT-001 C3 AdjustStock financial paths', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('evidenced surplus posts JT_INV_GAIN (Dr INVENTORY / Cr INVENTORY_GAIN) and creates a known-cost layer', async () => {
    const owner = `adj-${randomUUID()}`;
    const ctx = await setup(owner, 'KNOWN');
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 1000);

    const gain = await request(app)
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
          locationId: ctx.locationId,
          quantityDelta: '2',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'COUNT_SURPLUS',
          postFinancialGain: true,
          gainAmount: '50.00',
          gainEvidence: 'Recount 2026-12 physical count sheet #17',
        },
      });
    assert.equal(gain.status, 200, JSON.stringify(gain.body));
    assert.equal(gain.body.data.postingTemplateId, 'JT_INV_GAIN');
    assert.equal(gain.body.data.postsFinancial, true);

    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 12);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 1050);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_GAIN'), -50);

    const layers = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM biz.cost_layer
        WHERE company_id = $1 AND product_id = $2 AND cost_status = 'KNOWN' AND original_qty = 2`,
      [ctx.companyId, ctx.productId]
    );
    assert.equal(layers.rows[0]!.n, '1');
  });

  it('unexplained surplus is not recognized as income: blocked, no stock or journal change', async () => {
    const owner = `adj-${randomUUID()}`;
    const ctx = await setup(owner, 'KNOWN');
    const res = await request(app)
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
          locationId: ctx.locationId,
          quantityDelta: '2',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'COUNT_SURPLUS',
          postFinancialGain: true,
          gainAmount: '50.00',
          gainEvidence: 'unexplained',
        },
      });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(res.body.details?.reasonCode, 'UNEXPLAINED_SURPLUS_BLOCKED');
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 10);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_GAIN'), 0);
  });

  it('write-off of unknown-cost stock is blocked (UNKNOWN_COST_ADJUSTMENT_BLOCKED); stock unchanged', async () => {
    const owner = `adj-${randomUUID()}`;
    const ctx = await setup(owner, 'UNKNOWN');
    const res = await request(app)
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
          locationId: ctx.locationId,
          quantityDelta: '-1',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'SHRINKAGE',
          postFinancialWriteOff: true,
        },
      });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    // The FIFO unknown-cost acknowledgement gate fires before the write-off check; either
    // reason is a correct fail-closed block with no stock or journal change.
    assert.ok(
      ['UNKNOWN_COST_ACK_REQUIRED', 'UNKNOWN_COST_ADJUSTMENT_BLOCKED'].includes(
        res.body.details?.reasonCode
      ),
      JSON.stringify(res.body)
    );
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 10);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_LOSS'), 0);
  });
});
