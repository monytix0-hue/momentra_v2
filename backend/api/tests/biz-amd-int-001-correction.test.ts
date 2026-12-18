/**
 * AMD-INT-001 / C4-C5 — CorrectPhysicalMovement (reverse + replace) and
 * LinkInvoiceToSourceLines (explicit invoice-line link) acceptance.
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
    .send({ displayName: 'Correct Co', baseCurrencyCode: 'INR' });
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
        displayName: 'Corr Widget',
        skuCode: `C-${randomUUID().slice(0, 6)}`,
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
    openingMovementId: open.body.data.movementId as string,
    supplierId: supplier.body.data.resource.partyId as string,
  };
}

async function onHand(companyId: string, productId: string, locationId: string): Promise<number> {
  const r = await pool.query<{ on_hand_qty: string }>(
    `SELECT on_hand_qty::text FROM biz.inventory_balance
      WHERE company_id = $1 AND product_id = $2 AND location_id = $3`,
    [companyId, productId, locationId]
  );
  return Number(r.rows[0]?.on_hand_qty ?? 0);
}

describe('AMD-INT-001 C4-C5 correction and invoice linking', () => {
  it('AllocateProductionCost is NOT executable (source-expense dependency not available; fail-closed)', () => {
    assert.equal(
      (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('AllocateProductionCost'),
      false
    );
  });

  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('CorrectPhysicalMovement reverses the original and records a replacement; double correction blocked', async () => {
    const owner = `cor-${randomUUID()}`;
    const ctx = await setup(owner);
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 10);

    const corr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: ctx.openingMovementId,
          reasonCode: 'MISCOUNT',
          replacementQuantity: '8',
          replacementAmount: '800.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(corr.status, 200, JSON.stringify(corr.body));
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 8);

    const links = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM biz.physical_movement_correction
        WHERE company_id = $1 AND original_movement_id = $2`,
      [ctx.companyId, ctx.openingMovementId]
    );
    assert.equal(links.rows[0]!.n, '1');

    const again = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: ctx.openingMovementId,
          reasonCode: 'MISCOUNT',
          replacementQuantity: '7',
          replacementAmount: '700.00',
          currencyCode: 'INR',
        },
      });
    // Second correction of the same original is a version/state conflict (409).
    assert.equal(again.status, 409, JSON.stringify(again.body));
    assert.equal(again.body.details?.reasonCode, 'ALREADY_CORRECTED');
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 8, 'blocked correction must not move stock');
  });

  it('CorrectPhysicalMovement requires a correction reason', async () => {
    const owner = `cor-${randomUUID()}`;
    const ctx = await setup(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: ctx.openingMovementId,
          reasonCode: '   ',
          replacementQuantity: '8',
        },
      });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(await onHand(ctx.companyId, ctx.productId, ctx.locationId), 10);
  });

  it('LinkInvoiceToSourceLines links one explicit invoice line to a GRNI recognition and clears GRNI', async () => {
    const owner = `lnk-${randomUUID()}`;
    const ctx = await setup(owner);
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
          lines: [{ productId: ctx.productId, quantity: '3', uomId: SYSTEM_UOM_PCS }],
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
          locationId: ctx.locationId,
          quantity: '3',
          costStatus: 'KNOWN',
          amount: '60.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv.status, 200, JSON.stringify(recv.body));
    const recognitionId = recv.body.data.recognitionId as string;
    const invoiceLineId = randomUUID();

    const link = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'LinkInvoiceToSourceLines',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId,
          matchedQty: '3',
          matchedAmount: '60.00',
          currencyCode: 'INR',
          partyId: ctx.supplierId,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(link.status, 200, JSON.stringify(link.body));

    const rec = await pool.query<{ status: string; remaining_qty: string }>(
      `SELECT status, remaining_qty::text FROM biz.acquisition_recognition WHERE recognition_id = $1`,
      [recognitionId]
    );
    assert.equal(rec.rows[0]!.status, 'MATCHED');
    assert.equal(Number(rec.rows[0]!.remaining_qty), 0);

    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'LinkInvoiceToSourceLines',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          matchedQty: '1',
          matchedAmount: '20.00',
          currencyCode: 'INR',
          partyId: ctx.supplierId,
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(dup.status, 400, JSON.stringify(dup.body));
  });
});
