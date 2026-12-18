/**
 * AMD-INV-001 / INV-H — WP-P4.8 ReturnGoods + AdjustStock (quantity integrity).
 * Financial write-off remains blocked.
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

async function setup(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Return Co', baseCurrencyCode: 'INR' });
  assert.ok([200, 201].includes(created.status));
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
        displayName: 'Ret Widget',
        skuCode: `R-${randomUUID().slice(0, 6)}`,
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
        costStatus: 'KNOWN',
        amount: '1000',
        currencyCode: 'INR',
        businessEffectiveOn: '2024-04-01',
      },
    });
  assert.equal(open.status, 200, JSON.stringify(open.body));
  return { companyId, momentId, productId, locationId, openingMovementId: open.body.data.movementId as string };
}

describe('INV-H WP-P4.8 returns and AdjustStock', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('commands include ReturnGoods and AdjustStock (60)', () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 65);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('ReturnGoods'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('AdjustStock'));
  });

  it('AdjustStock quantity down consumes FIFO; known-cost write-off posts INVENTORY_LOSS; negative stock blocked', async () => {
    const owner = `ra-${randomUUID()}`;
    const ctx = await setup(owner);

    const loss = await request(app)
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
    assert.equal(loss.status, 200, JSON.stringify(loss.body));
    assert.equal(loss.body.data.postingTemplateId, 'JT_INV_LOSS');
    assert.equal(loss.body.data.postsFinancial, true);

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
          locationId: ctx.locationId,
          quantityDelta: '-3',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'CYCLE_COUNT',
        },
      });
    assert.equal(adj.status, 200, JSON.stringify(adj.body));
    assert.equal(adj.body.data.postsFinancial, false);
    assert.equal(adj.body.data.financialWriteOffBlocked, true);

    const bal = await pool.query<{ on_hand_qty: string }>(
      `SELECT on_hand_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [ctx.companyId, ctx.productId, ctx.locationId]
    );
    assert.equal(Number(bal.rows[0]!.on_hand_qty), 6);

    const over = await request(app)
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
          quantityDelta: '-20',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'BAD',
        },
      });
    assert.equal(over.status, 400);
    assert.equal(over.body.details?.reasonCode, 'NEGATIVE_STOCK_FORBIDDEN');
  });

  it('supplier-linked ReturnGoods outbound; over-return blocked; opening return restores nothing commercial', async () => {
    const owner = `rg-${randomUUID()}`;
    const ctx = await setup(owner);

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
          sourceMovementId: ctx.openingMovementId,
          quantity: '2',
          conditionCode: 'USABLE',
          locationId: ctx.locationId,
        },
      });
    assert.equal(ret.status, 200, JSON.stringify(ret.body));
    assert.equal(ret.body.data.returnKind, 'OUTBOUND');
    assert.equal(ret.body.data.postsFinancial, false);

    const bal = await pool.query<{ on_hand_qty: string }>(
      `SELECT on_hand_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [ctx.companyId, ctx.productId, ctx.locationId]
    );
    assert.equal(Number(bal.rows[0]!.on_hand_qty), 8);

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
          sourceMovementId: ctx.openingMovementId,
          quantity: '9',
          locationId: ctx.locationId,
        },
      });
    assert.equal(over.status, 400);
    assert.equal(over.body.details?.reasonCode, 'OVER_RETURN_FORBIDDEN');
  });
});
