/**
 * AMD-INV-001 / INV-D — WP-P4.4 ReserveStock / ReleaseReservation.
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
import { classifyCommandRisk, INV_RISK_CLASSIFIER_VERSION } from '../src/modules/biz/risk-classification.ts';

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

async function setupWithStock(owner: string, openQty = '20') {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Reserve Co', baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const companyId = created.body.data.companyId as string;
  const version = created.body.data.version as number;

  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: version },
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
        displayName: 'Reserve Widget',
        skuCode: `SKU-${randomUUID().slice(0, 8)}`,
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
      payload: { displayName: 'Reserve WH', locationKind: 'WAREHOUSE' },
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
        quantity: openQty,
        uomId: SYSTEM_UOM_PCS,
        costStatus: 'UNKNOWN',
      },
    });
  assert.equal(open.status, 200, JSON.stringify(open.body));

  return { companyId, momentId, productId, locationId };
}

describe('INV-D WP-P4.4 reservations', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('V125 stock_reservation; commands 45; risk LOW with eligibility facts', async () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 45);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('ReserveStock'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('ReleaseReservation'));
    const t = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema='biz' AND table_name='stock_reservation'`
    );
    assert.equal(t.rowCount, 1);

    const risk = classifyCommandRisk({
      commandId: 'ReserveStock',
      companyId: randomUUID(),
      facts: { eligibleUsableOwnedAvailability: true },
    });
    assert.equal(risk.status, 'CLASSIFIED');
    if (risk.status === 'CLASSIFIED') {
      assert.equal(risk.evidence.result, 'LOW');
      assert.equal(risk.evidence.classificationVersion, INV_RISK_CLASSIFIER_VERSION);
    }
  });

  it('reserve reduces available not on-hand; release restores; over-reserve rejected', async () => {
    const owner = `rsv-${randomUUID()}`;
    const { companyId, momentId, productId, locationId } = await setupWithStock(owner, '10');

    const reserve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          productId,
          locationId,
          quantity: '4',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'MANUAL_HOLD',
          sourceDocumentId: randomUUID(),
        },
      });
    assert.equal(reserve.status, 200, JSON.stringify(reserve.body));
    assert.equal(reserve.body.data.postsFinancial, false);
    assert.equal(Number(reserve.body.data.availableQty), 6);
    assert.equal(Number(reserve.body.data.onHandQty), 10);

    const bal = await pool.query<{ on_hand_qty: string; reserved_qty: string; available_qty: string }>(
      `SELECT on_hand_qty::text, reserved_qty::text, available_qty::text
       FROM biz.inventory_balance WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [companyId, productId, locationId]
    );
    assert.equal(Number(bal.rows[0]?.on_hand_qty), 10);
    assert.equal(Number(bal.rows[0]?.reserved_qty), 4);
    assert.equal(Number(bal.rows[0]?.available_qty), 6);

    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          productId,
          locationId,
          quantity: '7',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'MANUAL_HOLD',
          sourceDocumentId: randomUUID(),
        },
      });
    assert.equal(over.status, 400);
    assert.match(JSON.stringify(over.body), /INSUFFICIENT_AVAILABLE_STOCK/);

    const release = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReleaseReservation',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { reservationId: reserve.body.data.reservationId },
      });
    assert.equal(release.status, 200, JSON.stringify(release.body));
    assert.equal(release.body.data.status, 'RELEASED');
    assert.equal(Number(release.body.data.availableQty), 10);
    assert.equal(Number(release.body.data.reservedQty), 0);

    const je = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.journal_entry WHERE company_id=$1`,
      [companyId]
    );
    assert.equal(je.rows[0].n, 0);
  });

  it('cross-company product rejected; double full release rejected', async () => {
    const ownerA = `rsv-a-${randomUUID()}`;
    const ownerB = `rsv-b-${randomUUID()}`;
    const a = await setupWithStock(ownerA, '5');
    const b = await setupWithStock(ownerB, '5');

    const steal = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId: a.companyId,
        momentId: a.momentId,
        payload: {
          productId: b.productId,
          locationId: a.locationId,
          quantity: '1',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'MANUAL_HOLD',
          sourceDocumentId: randomUUID(),
        },
      });
    assert.equal(steal.status, 404);

    const reserve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId: a.companyId,
        momentId: a.momentId,
        payload: {
          productId: a.productId,
          locationId: a.locationId,
          quantity: '2',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'MANUAL_HOLD',
          sourceDocumentId: randomUUID(),
        },
      });
    assert.equal(reserve.status, 200, JSON.stringify(reserve.body));

    const release1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReleaseReservation',
        schemaVersion: 'biz.v1',
        companyId: a.companyId,
        payload: { reservationId: reserve.body.data.reservationId },
      });
    assert.equal(release1.status, 200);

    const release2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReleaseReservation',
        schemaVersion: 'biz.v1',
        companyId: a.companyId,
        payload: { reservationId: reserve.body.data.reservationId },
      });
    assert.equal(release2.status, 400);
    assert.match(JSON.stringify(release2.body), /RESERVATION_NOT_ACTIVE/);
  });
});
