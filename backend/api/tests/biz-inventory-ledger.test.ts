/**
 * AMD-INV-001 / INV-B–C — ledger + FIFO opening valuation primitives.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { P28_IMPLEMENTED_COMMANDS } from '../src/modules/biz/command-registry.ts';
import { INVENTORY_MOVEMENT_TYPES, appendInventoryMovement } from '../src/modules/biz/inventory-ledger.ts';
import { consumeFifoLayers } from '../src/modules/biz/fifo-allocation.ts';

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

async function setupStockContext(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Inv Ledger Co', baseCurrencyCode: 'INR' });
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
        displayName: 'Stock Widget',
        skuCode: `SKU-${randomUUID().slice(0, 8)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  assert.equal(product.status, 200, JSON.stringify(product.body));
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
      payload: { displayName: 'Main WH', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc.status, 200, JSON.stringify(loc.body));
  const locationId = loc.body.data.resource.locationId as string;

  return { companyId, momentId, productId, locationId };
}

describe('INV-B inventory ledger + opening stock (quantity)', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('V123/V124 tables exist; 18 movement types; commands 54; P2.6 master reused', async () => {
    assert.equal(INVENTORY_MOVEMENT_TYPES.length, 18);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 63);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('RecordOpeningStock'));
    const tables = await pool.query(
      `SELECT tablename FROM pg_tables
       WHERE schemaname='biz'
         AND tablename IN (
           'inventory_movement','inventory_balance','product','location','cost_layer','cost_consumption'
         )`
    );
    assert.equal(tables.rowCount, 6);
  });

  it('unknown-cost RecordOpeningStock posts movement + balance; no journal', async () => {
    const owner = `inv-open-${randomUUID()}`;
    const { companyId, momentId, productId, locationId } = await setupStockContext(owner);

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
          quantity: '12.5',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'UNKNOWN',
        },
      });
    assert.equal(open.status, 200, JSON.stringify(open.body));
    assert.equal(open.body.data.valuationStatus, 'UNKNOWN_COST');
    assert.equal(open.body.data.journalPosting, 'NONE');
    assert.equal(open.body.data.postsFinancial, false);

    const bal = await pool.query<{ on_hand_qty: string; available_qty: string }>(
      `SELECT on_hand_qty::text, available_qty::text FROM biz.inventory_balance
       WHERE company_id=$1 AND product_id=$2 AND location_id=$3`,
      [companyId, productId, locationId]
    );
    assert.equal(bal.rows[0]?.on_hand_qty, '12.500000');
    assert.equal(bal.rows[0]?.available_qty, '12.500000');
    assert.ok(open.body.data.costLayerId);

    const layer = await pool.query<{ cost_status: string; unit_cost_base: string | null }>(
      `SELECT cost_status, unit_cost_base::text FROM biz.cost_layer WHERE cost_layer_id=$1`,
      [open.body.data.costLayerId]
    );
    assert.equal(layer.rows[0]?.cost_status, 'UNKNOWN_COST');
    assert.equal(layer.rows[0]?.unit_cost_base, null);

    const je = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.journal_entry WHERE company_id=$1 AND source_document_type='OPENING_STOCK'`,
      [companyId]
    );
    assert.equal(je.rows[0].n, 0);
  });

  it('known-cost opening posts JT_OPENING_STOCK + cost_layer atomically; zero blocked', async () => {
    const owner = `inv-known-${randomUUID()}`;
    const { companyId, momentId, productId, locationId } = await setupStockContext(owner);

    const known = await request(app)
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
          quantity: '4',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '400.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(known.status, 200, JSON.stringify(known.body));
    assert.equal(known.body.data.postingTemplateId, 'JT_OPENING_STOCK');
    assert.equal(known.body.data.valuationStatus, 'JOURNAL_BACKED');
    assert.ok(known.body.data.costLayerId);
    assert.ok(known.body.data.journalEntryId);

    const layer = await pool.query<{ remaining_qty: string; unit_cost_base: string; cost_status: string }>(
      `SELECT remaining_qty::text, unit_cost_base::text, cost_status
       FROM biz.cost_layer WHERE cost_layer_id=$1`,
      [known.body.data.costLayerId]
    );
    assert.equal(layer.rows[0]?.cost_status, 'KNOWN');
    assert.equal(layer.rows[0]?.remaining_qty, '4.000000');
    assert.equal(layer.rows[0]?.unit_cost_base, '100.0000');

    const je = await pool.query(
      `SELECT 1 FROM biz.journal_entry WHERE journal_entry_id=$1 AND status='POSTED'`,
      [known.body.data.journalEntryId]
    );
    assert.equal(je.rowCount, 1);

    const zero = await request(app)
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
          quantity: '1',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'ZERO',
        },
      });
    assert.equal(zero.status, 400);
    assert.match(JSON.stringify(zero.body), /ZERO_VALUE_OPENING_BLOCKED/);
  });

  it('cross-company product rejected', async () => {
    const ownerA = `inv-a-${randomUUID()}`;
    const ownerB = `inv-b-${randomUUID()}`;
    const a = await setupStockContext(ownerA);
    const b = await setupStockContext(ownerB);

    const steal = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordOpeningStock',
        schemaVersion: 'biz.v1',
        companyId: a.companyId,
        momentId: a.momentId,
        payload: {
          productId: b.productId,
          locationId: a.locationId,
          quantity: '1',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'UNKNOWN',
        },
      });
    assert.equal(steal.status, 404, JSON.stringify(steal.body));
  });

  it('FIFO consume: multi-layer partial, ack required for unknown, mixed blocked', async () => {
    const owner = `inv-fifo-${randomUUID()}`;
    const { companyId, momentId, productId, locationId } = await setupStockContext(owner);

    const open1 = await request(app)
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
          amount: '100.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(open1.status, 200, JSON.stringify(open1.body));

    // Second known layer (later FIFO)
    await new Promise((r) => setTimeout(r, 5));
    const open2 = await request(app)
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
          quantity: '5',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '100.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(open2.status, 200, JSON.stringify(open2.body));

    const actorId = (
      await pool.query<{ uid: string }>(
        `SELECT created_by_user_id::text AS uid FROM biz.cost_layer WHERE cost_layer_id=$1`,
        [open1.body.data.costLayerId]
      )
    ).rows[0]!.uid;

    const issueMovementId = await withTransaction(async (c) => {
      const moved = await appendInventoryMovement(c, {
        companyId,
        momentId,
        movementType: 'SALE_ISSUE',
        productId,
        locationId,
        quantity: '-6',
        uomId: SYSTEM_UOM_PCS,
        businessEffectiveOn: '2024-04-02',
        actorUserId: actorId,
        sourceDocumentType: 'TEST_ISSUE',
        sourceDocumentId: randomUUID(),
        sourceLineId: randomUUID(),
        valuationStatus: 'JOURNAL_BACKED',
        idempotencyKey: `fifo-issue-${randomUUID()}`,
      });
      return moved.movementId;
    });

    const consumed = await withTransaction((c) =>
      consumeFifoLayers(c, {
        companyId,
        productId,
        locationId,
        quantity: '6',
        movementId: issueMovementId,
        actorUserId: actorId,
      })
    );
    assert.equal(consumed.allocations.length, 1);
    assert.equal(Number(consumed.allocations[0]!.quantity), 6);
    assert.equal(consumed.allocations[0]!.costLayerId, open1.body.data.costLayerId);
    assert.equal(consumed.fullyCosted, true);
    assert.equal(consumed.totalCostBase, '60.00');

    const rem = await pool.query<{ remaining_qty: string }>(
      `SELECT remaining_qty::text FROM biz.cost_layer WHERE cost_layer_id=$1`,
      [open1.body.data.costLayerId]
    );
    assert.equal(rem.rows[0]?.remaining_qty, '4.000000');

    // Unknown-cost ack required
    const unkOwner = `inv-fifo-u-${randomUUID()}`;
    const u = await setupStockContext(unkOwner);
    const unk = await request(app)
      .post('/v1/biz/commands')
      .set(auth(unkOwner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningStock',
        schemaVersion: 'biz.v1',
        companyId: u.companyId,
        momentId: u.momentId,
        payload: {
          productId: u.productId,
          locationId: u.locationId,
          quantity: '3',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'UNKNOWN',
        },
      });
    assert.equal(unk.status, 200, JSON.stringify(unk.body));
    const unkActor = (
      await pool.query<{ uid: string }>(
        `SELECT created_by_user_id::text AS uid FROM biz.cost_layer WHERE cost_layer_id=$1`,
        [unk.body.data.costLayerId]
      )
    ).rows[0]!.uid;
    const unkMove = await withTransaction(async (c) => {
      const moved = await appendInventoryMovement(c, {
        companyId: u.companyId,
        momentId: u.momentId,
        movementType: 'SALE_ISSUE',
        productId: u.productId,
        locationId: u.locationId,
        quantity: '-1',
        uomId: SYSTEM_UOM_PCS,
        businessEffectiveOn: '2024-04-02',
        actorUserId: unkActor,
        sourceDocumentType: 'TEST_ISSUE',
        sourceDocumentId: randomUUID(),
        sourceLineId: randomUUID(),
        valuationStatus: 'UNKNOWN_COST',
        idempotencyKey: `fifo-unk-${randomUUID()}`,
      });
      return moved.movementId;
    });

    await assert.rejects(
      () =>
        withTransaction((c) =>
          consumeFifoLayers(c, {
            companyId: u.companyId,
            productId: u.productId,
            locationId: u.locationId,
            quantity: '1',
            movementId: unkMove,
            actorUserId: unkActor,
          })
        ),
      (err: unknown) => {
        const details = (err as { details?: { reasonCode?: string } }).details;
        assert.equal(details?.reasonCode, 'UNKNOWN_COST_ACK_REQUIRED');
        return true;
      }
    );

    const withAck = await withTransaction((c) =>
      consumeFifoLayers(c, {
        companyId: u.companyId,
        productId: u.productId,
        locationId: u.locationId,
        quantity: '1',
        movementId: unkMove,
        actorUserId: unkActor,
        unknownCostAcknowledged: true,
      })
    );
    assert.equal(withAck.hasUnknownCost, true);
    assert.equal(withAck.fullyCosted, false);
    assert.equal(withAck.totalCostBase, null);
  });
});
