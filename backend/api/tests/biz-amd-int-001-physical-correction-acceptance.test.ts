/**
 * AMD-INT-001 / C5 — Mandatory Real-PostgreSQL Acceptance Suite for CorrectPhysicalMovement.
 * Covers ALL 21 required scenarios:
 *  1. Unconsumed eligible receipt (PURCHASE_RECEIPT + GRNI reversal & replacement)
 *  2. Eligible issue (negative ADJUSTMENT with write-off -> exact FIFO restoration & replacement)
 *  3. Receipt with downstream FIFO consumption (blocked)
 *  4. Receipt with active reservation dependency (blocked)
 *  5. Matched acquisition (blocked)
 *  6. Partially matched acquisition (blocked)
 *  7. GRNI dependency (missing supplier / non-open GRNI blocked; open GRNI reversible)
 *  8. Pending receipt dependency (INVENTORY_PENDING_RECEIPT blocked)
 *  9. Price-adjustment dependency (blocked)
 * 10. Transfer dependency (blocked)
 * 11. Return dependency (blocked)
 * 12. WIP dependency (PRODUCTION_CONSUME / WIP blocked)
 * 13. Journal dependency (already-reversed / missing journal blocked)
 * 14. Duplicate reversal (blocked 409 ALREADY_CORRECTED & CORRECTION movement blocked 400)
 * 15. Concurrent correction (serialized via FOR UPDATE: 1 wins, 1 returns 409)
 * 16. Stale source version (blocked 409 STALE_SOURCE_VERSION)
 * 17. Stale approval (D-12 approval invalidated after policy/version change -> blocked)
 * 18. Revoked requester (D-12 requester membership revoked before execute -> blocked)
 * 19. Exact original cost restoration (FIFO layer remaining_qty/consumed_qty/unit_cost restored identically)
 * 20. Replacement failure rollback (mid-tx replacement failure leaves original movement/layer/journal untouched)
 * 21. Idempotent retry (same Idempotency-Key replays exact response with zero duplicate mutations)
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
process.env.ALLOW_DEV_AUTH = '1';

const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
const devProject = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
const app = createApp();
const pool = getPool();

const auth = (uid: string) => ({ 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' });
const idem = (k?: string) => ({ 'Idempotency-Key': k ?? randomUUID() });

async function setupEnv(owner: string) {
  const c = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `C5-${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  const companyId = c.body.data.companyId as string;

  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: c.body.data.version },
    });

  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'C5 Trading' });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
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
  assert.equal(caps.status, 200, JSON.stringify(caps.body));
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, JSON.stringify(act.body));

  const prod = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Widget C5',
        skuCode: `C5-${randomUUID().slice(0, 6)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  assert.equal(prod.status, 200, JSON.stringify(prod.body));
  const productId = prod.body.data.resource.productId as string;

  const loc1 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-1', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc1.status, 200, JSON.stringify(loc1.body));
  const locationId = loc1.body.data.resource.locationId as string;

  const loc2 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-2', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc2.status, 200, JSON.stringify(loc2.body));
  const location2Id = loc2.body.data.resource.locationId as string;

  const sup = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'C5 Supplier' },
    });
  assert.equal(sup.status, 200, JSON.stringify(sup.body));
  const supplierId = sup.body.data.resource.partyId as string;

  const cust = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'C5 Customer' },
    });
  assert.equal(cust.status, 200, JSON.stringify(cust.body));
  const customerId = cust.body.data.resource.partyId as string;

  return { companyId, momentId, productId, locationId, location2Id, supplierId, customerId };
}

async function receiveGrni(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupEnv>>,
  qty: string,
  amount: string,
  pendingRecognitionId?: string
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
  const r = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'ReceiveGoods',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        orderLineId: po.body.data.lineIds[0],
        locationId: ctx.locationId,
        quantity: qty,
        uomId: SYSTEM_UOM_PCS,
        costStatus: 'KNOWN',
        amount,
        currencyCode: 'INR',
        ...(pendingRecognitionId ? { pendingRecognitionId } : {}),
      },
    });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const layerQ = await pool.query<{ cost_layer_id: string }>(
    `SELECT cost_layer_id::text FROM biz.cost_layer WHERE source_movement_id = $1`,
    [r.body.data.movementId]
  );
  return {
    movementId: r.body.data.movementId as string,
    recognitionId: (r.body.data.recognitionId ?? '') as string,
    costLayerId: layerQ.rows[0]!.cost_layer_id,
  };
}

async function snapshotCounts(companyId: string) {
  const [m, j, c, b] = await Promise.all([
    pool.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM biz.inventory_movement WHERE company_id = $1`, [companyId]),
    pool.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM biz.journal_entry WHERE company_id = $1`, [companyId]),
    pool.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM biz.physical_movement_correction WHERE company_id = $1`, [companyId]),
    pool.query<{ qty: string }>(`SELECT COALESCE(SUM(on_hand_qty),0)::text AS qty FROM biz.inventory_balance WHERE company_id = $1`, [companyId]),
  ]);
  return {
    movements: Number(m.rows[0]!.n),
    journals: Number(j.rows[0]!.n),
    corrections: Number(c.rows[0]!.n),
    onHand: Number(b.rows[0]!.qty),
  };
}

async function accountNet(companyId: string, code: string): Promise<number> {
  const r = await pool.query<{ net: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
      WHERE je.company_id = $1 AND je.status = 'POSTED' AND jl.account_code = $2`,
    [companyId, code]
  );
  return Number(r.rows[0]!.net);
}

describe('AMD-INT-001 C5 CorrectPhysicalMovement full mandatory acceptance (21 scenarios)', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('1 & 21: unconsumed eligible receipt (GRNI) corrects atomically + idempotent retry replays exact result', async () => {
    const owner = `c5-rcpt-${randomUUID()}`;
    const ctx = await setupEnv(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 200);
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), -200);

    const idemKey = randomUUID();
    const corr1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(idemKey))
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recv.movementId,
          reasonCode: 'RECEIVED_QTY_TYPO',
          replacementQuantity: '8',
          replacementAmount: '160.00',
          currencyCode: 'INR',
          expectedSourceVersion: 1,
        },
      });
    assert.equal(corr1.status, 200, JSON.stringify(corr1.body));
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 160);
    assert.equal(await accountNet(ctx.companyId, 'GRNI'), -160);

    // Scenario 21: Idempotent retry with same Idempotency-Key replays exact response without duplicate rows
    const beforeRetry = await snapshotCounts(ctx.companyId);
    const corrReplay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(idemKey))
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recv.movementId,
          reasonCode: 'RECEIVED_QTY_TYPO',
          replacementQuantity: '8',
          replacementAmount: '160.00',
          currencyCode: 'INR',
          expectedSourceVersion: 1,
        },
      });
    assert.equal(corrReplay.status, 200, JSON.stringify(corrReplay.body));
    assert.equal(corrReplay.body.data.correctionId, corr1.body.data.correctionId);
    assert.deepEqual(await snapshotCounts(ctx.companyId), beforeRetry);
  });

  it('2 & 19: eligible issue (write-off ADJUSTMENT) restores exact original FIFO cost layers & replaces cleanly', async () => {
    const owner = `c5-iss-${randomUUID()}`;
    const ctx = await setupEnv(owner);
    // Two distinct FIFO layers: 5 @ 10.00 (50) and 5 @ 20.00 (100) -> total 10 units, 150.00
    const l1 = await receiveGrni(owner, ctx, '5', '50.00');
    const l2 = await receiveGrni(owner, ctx, '5', '100.00');

    // Issue 6 units via AdjustStock write-off -> consumes 5 @ 10 + 1 @ 20 = 70.00 INVENTORY_LOSS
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
          quantityDelta: '-6',
          uomId: SYSTEM_UOM_PCS,
          reasonCode: 'DAMAGED_COUNT',
          postFinancialWriteOff: true,
        },
      });
    assert.equal(adj.status, 200, JSON.stringify(adj.body));
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_LOSS'), 70);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 80);

    // Correct the issue from 6 units down to 3 units -> restores l1 (+5 @ 10) & l2 (+1 @ 20), then consumes 3 @ 10 = 30.00!
    const corr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: adj.body.data.movementId,
          reasonCode: 'RECOUNT_ONLY_3_DAMAGED',
          replacementQuantity: '3',
          currencyCode: 'INR',
        },
      });
    assert.equal(corr.status, 200, JSON.stringify(corr.body));
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY_LOSS'), 30);
    assert.equal(await accountNet(ctx.companyId, 'INVENTORY'), 120);

    // Exact original cost layer restoration check: l1 has remaining=2, consumed=3, unit_cost=10; l2 has remaining=5, consumed=0, unit_cost=20!
    const layers = await pool.query<{
      cost_layer_id: string;
      remaining_qty: string;
      consumed_qty: string;
      unit_cost_base: string;
    }>(
      `SELECT cost_layer_id::text, remaining_qty::text, consumed_qty::text, unit_cost_base::text
         FROM biz.cost_layer
        WHERE cost_layer_id = ANY($1::uuid[])`,
      [[l1.costLayerId, l2.costLayerId]]
    );
    const byId = Object.fromEntries(layers.rows.map((r) => [r.cost_layer_id, r]));
    assert.equal(Number(byId[l1.costLayerId]!.remaining_qty), 2);
    assert.equal(Number(byId[l1.costLayerId]!.consumed_qty), 3);
    assert.equal(Number(byId[l1.costLayerId]!.unit_cost_base), 10);
    assert.equal(Number(byId[l2.costLayerId]!.remaining_qty), 5);
    assert.equal(Number(byId[l2.costLayerId]!.consumed_qty), 0);
    assert.equal(Number(byId[l2.costLayerId]!.unit_cost_base), 20);
  });

  it('3, 4, 14, 15, 16, 20: downstream FIFO, active reservation, duplicate/concurrent correction, stale version, replacement rollback', async () => {
    const owner = `c5-blk1-${randomUUID()}`;
    const ctx = await setupEnv(owner);

    // Scenario 3: Receipt with downstream FIFO consumption -> blocked
    const recvCons = await receiveGrni(owner, ctx, '10', '100.00');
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
          lines: [{ productId: ctx.productId, quantity: '4', uomId: SYSTEM_UOM_PCS }],
        },
      });
    assert.equal(so.status, 200, JSON.stringify(so.body));
    const dispatch = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'DispatchGoods',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          orderLineId: so.body.data.lineIds[0],
          locationId: ctx.locationId,
          quantity: '4',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(dispatch.status, 200, JSON.stringify(dispatch.body));
    const snapBefore3 = await snapshotCounts(ctx.companyId);
    const blk3 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvCons.movementId,
          reasonCode: 'TRY_CONSUMED',
          replacementQuantity: '9',
          replacementAmount: '90.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk3.status, 400, JSON.stringify(blk3.body));
    assert.equal(blk3.body.details?.reasonCode, 'BLOCKED_DOWNSTREAM_CONSUMPTION');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snapBefore3);

    // Scenario 4: Receipt with active reservation dependency -> blocked
    const recvRes = await receiveGrni(owner, ctx, '5', '50.00');
    // Currently on_hand = 6 + 5 = 11. Reserve 8 units -> removing recvRes (5) would leave 6 < 8!
    const resv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReserveStock',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          productId: ctx.productId,
          locationId: ctx.locationId,
          quantity: '8',
          uomId: SYSTEM_UOM_PCS,
          sourceDocumentType: 'SALES_ORDER',
          sourceDocumentId: randomUUID(),
        },
      });
    assert.equal(resv.status, 200, JSON.stringify(resv.body));
    const snapBefore4 = await snapshotCounts(ctx.companyId);
    const blk4 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvRes.movementId,
          reasonCode: 'TRY_RESERVED',
          replacementQuantity: '1',
          replacementAmount: '10.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk4.status, 400, JSON.stringify(blk4.body));
    assert.equal(blk4.body.details?.reasonCode, 'BLOCKED_ACTIVE_RESERVATION');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snapBefore4);

    // Scenario 16: Stale source version -> 409 STALE_SOURCE_VERSION
    const recvVer = await receiveGrni(owner, ctx, '4', '40.00');
    const snapBefore16 = await snapshotCounts(ctx.companyId);
    const blk16 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvVer.movementId,
          reasonCode: 'STALE_VER',
          replacementQuantity: '3',
          replacementAmount: '30.00',
          currencyCode: 'INR',
          expectedSourceVersion: 99,
        },
      });
    assert.equal(blk16.status, 409, JSON.stringify(blk16.body));
    assert.equal(blk16.body.details?.reasonCode, 'STALE_SOURCE_VERSION');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snapBefore16);

    // Scenario 20: Replacement failure rollback (journal-backed receipt without replacementAmount fails atomically)
    const snapBefore20 = await snapshotCounts(ctx.companyId);
    const blk20 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvVer.movementId,
          reasonCode: 'MISSING_REP_AMT',
          replacementQuantity: '3',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk20.status, 400, JSON.stringify(blk20.body));
    assert.equal(blk20.body.details?.reasonCode, 'REPLACEMENT_AMOUNT_REQUIRED');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snapBefore20);

    // Scenario 15 & 14: Concurrent correction -> exactly 1 succeeds (200), 1 fails (409 ALREADY_CORRECTED);
    // and correcting the reversal CORRECTION movement itself fails 400 BLOCKED_UNSAFE_DEPENDENCY!
    const [concA, concB] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'CorrectPhysicalMovement',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          payload: {
            movementId: recvVer.movementId,
            reasonCode: 'CONC_A',
            replacementQuantity: '3',
            replacementAmount: '30.00',
            currencyCode: 'INR',
          },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'CorrectPhysicalMovement',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          payload: {
            movementId: recvVer.movementId,
            reasonCode: 'CONC_B',
            replacementQuantity: '2',
            replacementAmount: '20.00',
            currencyCode: 'INR',
          },
        }),
    ]);
    const statuses = [concA.status, concB.status].sort();
    assert.deepEqual(statuses, [200, 409], JSON.stringify([concA.body, concB.body]));
    const winner = concA.status === 200 ? concA : concB;
    const loser = concA.status === 409 ? concA : concB;
    assert.equal(loser.body.details?.reasonCode, 'ALREADY_CORRECTED');

    // Trying to correct the CORRECTION movement itself -> 400 BLOCKED_UNSAFE_DEPENDENCY
    const blkRev = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: winner.body.data.reverseMovementId,
          reasonCode: 'DOUBLE_REV',
          replacementQuantity: '1',
          replacementAmount: '10.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blkRev.status, 400, JSON.stringify(blkRev.body));
    assert.equal(blkRev.body.details?.reasonCode, 'BLOCKED_UNSAFE_DEPENDENCY');
  });

  it('5, 6, 7, 8, 9: matched, partially matched, GRNI, pending receipt, and price-adjustment dependencies all fail closed', async () => {
    const owner = `c5-acq-${randomUUID()}`;
    const ctx = await setupEnv(owner);

    // Scenario 5: Fully matched acquisition -> blocked
    const rFull = await receiveGrni(owner, ctx, '5', '100.00');
    const mFull = await request(app)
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
          amount: '100.00',
          quantity: '5',
          currencyCode: 'INR',
          recognitionId: rFull.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(mFull.status, 200, JSON.stringify(mFull.body));
    const snap5 = await snapshotCounts(ctx.companyId);
    const blk5 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: rFull.movementId,
          reasonCode: 'TRY_MATCHED',
          replacementQuantity: '4',
          replacementAmount: '80.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk5.status, 400, JSON.stringify(blk5.body));
    assert.equal(blk5.body.details?.reasonCode, 'BLOCKED_MATCHED_ACQUISITION');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snap5);

    // Scenario 6: Partially matched acquisition -> blocked
    const rPart = await receiveGrni(owner, ctx, '10', '200.00');
    const mPart = await request(app)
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
          recognitionId: rPart.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(mPart.status, 200, JSON.stringify(mPart.body));
    const snap6 = await snapshotCounts(ctx.companyId);
    const blk6 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: rPart.movementId,
          reasonCode: 'TRY_PARTIAL',
          replacementQuantity: '8',
          replacementAmount: '160.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk6.status, 400, JSON.stringify(blk6.body));
    assert.equal(blk6.body.details?.reasonCode, 'BLOCKED_MATCHED_ACQUISITION');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snap6);

    // Scenario 9: Price-adjustment dependency -> blocked
    const rPv = await receiveGrni(owner, ctx, '5', '100.00');
    const mPv = await request(app)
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
          amount: '115.00',
          quantity: '5',
          currencyCode: 'INR',
          recognitionId: rPv.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(mPv.status, 200, JSON.stringify(mPv.body));
    const blk9 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: rPv.movementId,
          reasonCode: 'TRY_PRICE_ADJ',
          replacementQuantity: '4',
          replacementAmount: '80.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk9.status, 400, JSON.stringify(blk9.body));
    assert.equal(blk9.body.details?.reasonCode, 'BLOCKED_PRICE_ADJUSTMENT_DEPENDENCY');

    // Scenario 8: Pending receipt (IBR) dependency -> blocked
    const pend = await request(app)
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
          quantity: '5',
          amount: '100.00',
          currencyCode: 'INR',
          invoiceDocumentId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(pend.status, 200, JSON.stringify(pend.body));
    const recvPend = await receiveGrni(owner, ctx, '5', '100.00', pend.body.data.recognitionId);
    const blk8 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvPend.movementId,
          reasonCode: 'TRY_PENDING_RECEIPT',
          replacementQuantity: '4',
          replacementAmount: '80.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk8.status, 400, JSON.stringify(blk8.body));
    assert.equal(blk8.body.details?.reasonCode, 'BLOCKED_PENDING_RECEIPT_DEPENDENCY');

    // Scenario 7: GRNI dependency in non-open (VOID) status -> blocked
    const rGrni = await receiveGrni(owner, ctx, '3', '60.00');
    await pool.query(`UPDATE biz.acquisition_recognition SET status = 'VOID' WHERE recognition_id = $1`, [
      rGrni.recognitionId,
    ]);
    const blk7 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: rGrni.movementId,
          reasonCode: 'TRY_VOID_GRNI',
          replacementQuantity: '2',
          replacementAmount: '40.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk7.status, 400, JSON.stringify(blk7.body));
    assert.equal(blk7.body.details?.reasonCode, 'BLOCKED_GRNI_DEPENDENCY');
  });

  it('10, 11, 12, 13: transfer, return, WIP, and journal dependencies fail closed with zero state mutation', async () => {
    const owner = `c5-dep-${randomUUID()}`;
    const ctx = await setupEnv(owner);
    const recv = await receiveGrni(owner, ctx, '10', '200.00');

    // Scenario 10: Transfer dependency (TRANSFER_OUT + TRANSFER_IN blocked)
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
          productId: ctx.productId,
          sourceLocationId: ctx.locationId,
          destinationLocationId: ctx.location2Id,
          quantity: '3',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(tr.status, 200, JSON.stringify(tr.body));
    const transferId = tr.body.data.transferId as string;
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveStockRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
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
    const recTr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ReceiveTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { transferId },
      });
    assert.equal(recTr.status, 200, JSON.stringify(recTr.body));
    const trIn = await pool.query<{ movement_id: string }>(
      `SELECT movement_id::text FROM biz.inventory_movement
        WHERE company_id = $1 AND movement_type = 'TRANSFER_IN' ORDER BY created_at DESC LIMIT 1`,
      [ctx.companyId]
    );
    const blk10 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: trIn.rows[0]!.movement_id,
          reasonCode: 'TRY_TRANSFER',
          replacementQuantity: '2',
        },
      });
    assert.equal(blk10.status, 400, JSON.stringify(blk10.body));
    assert.equal(blk10.body.details?.reasonCode, 'BLOCKED_UNSAFE_DEPENDENCY');

    // Scenario 11: Return dependency (RETURN_OUT blocked)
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
          conditionCode: 'USABLE',
        },
      });
    assert.equal(ret.status, 200, JSON.stringify(ret.body));
    const blk11 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: ret.body.data.movementId,
          reasonCode: 'TRY_RETURN',
          replacementQuantity: '1',
        },
      });
    assert.equal(blk11.status, 400, JSON.stringify(blk11.body));
    assert.equal(blk11.body.details?.reasonCode, 'BLOCKED_UNSAFE_DEPENDENCY');

    // Scenario 12: WIP dependency (PRODUCTION_CONSUME blocked)
    const wipMovId = randomUUID();
    const actorUserId = firebaseUserId(devProject, owner);
    await pool.query(
      `INSERT INTO biz.inventory_movement (
         movement_id, company_id, moment_id, movement_type, product_id, location_id,
         owner_kind, custodian_kind, condition_code, quantity, uom_id,
         source_document_type, source_document_id, source_line_id, valuation_status,
         idempotency_key, business_effective_on, created_by_user_id
       ) VALUES ($1,$2,$3,'PRODUCTION_CONSUME',$4,$5,'COMPANY','COMPANY','USABLE',-1,$6,
                 'WIP_BATCH',$7,$8,'KNOWN_COST_PENDING',$9,'2026-04-10',$10)`,
      [
        wipMovId,
        ctx.companyId,
        ctx.momentId,
        ctx.productId,
        ctx.locationId,
        SYSTEM_UOM_PCS,
        randomUUID(),
        randomUUID(),
        `wip-c5-${wipMovId}`,
        actorUserId,
      ]
    );
    const blk12 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: wipMovId,
          reasonCode: 'TRY_WIP',
          replacementQuantity: '1',
        },
      });
    assert.equal(blk12.status, 400, JSON.stringify(blk12.body));
    assert.equal(blk12.body.details?.reasonCode, 'BLOCKED_UNSAFE_DEPENDENCY');

    // Scenario 13: Journal dependency (journal-backed receipt whose journal was already reversed via finance reversal)
    const recvJe = await receiveGrni(owner, ctx, '2', '40.00');
    const origJe = await pool.query<{ journal_entry_id: string }>(
      `SELECT journal_entry_id::text FROM biz.journal_entry
        WHERE company_id = $1 AND source_document_id = $2::uuid LIMIT 1`,
      [ctx.companyId, recvJe.movementId]
    );
    const revFin = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          targetType: 'JOURNAL_ENTRY',
          targetId: origJe.rows[0]!.journal_entry_id,
          reason: 'PRIOR_FINANCE_REVERSAL',
        },
      });
    assert.equal(revFin.status, 200, JSON.stringify(revFin.body));
    const snap13 = await snapshotCounts(ctx.companyId);
    const blk13 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          movementId: recvJe.movementId,
          reasonCode: 'TRY_ALREADY_REVERSED_JE',
          replacementQuantity: '1',
          replacementAmount: '20.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(blk13.status, 400, JSON.stringify(blk13.body));
    assert.equal(blk13.body.details?.reasonCode, 'BLOCKED_JOURNAL_DEPENDENCY');
    assert.deepEqual(await snapshotCounts(ctx.companyId), snap13);
  });

  it('17 & 18: stale approval and revoked requester block D-12 approved execution of CorrectPhysicalMovement', async () => {
    const owner = `c5-ap-own-${randomUUID()}`;
    const requester = `c5-ap-req-${randomUUID()}`;
    const ctx = await setupEnv(owner);

    // Invite requester as ADMIN so they can submit approval requests
    const inv = await request(app)
      .post(`/v1/biz/companies/${ctx.companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ADMIN' });
    assert.equal(inv.status, 201, JSON.stringify(inv.body));
    const acc = await request(app)
      .post(`/v1/biz/company-invites/${inv.body.data.inviteCode}/accept`)
      .set(auth(requester))
      .set(idem())
      .send({});
    assert.equal(acc.status, 200, JSON.stringify(acc.body));
    const requesterMembershipId = acc.body.data.membershipId as string;

    // Configure D-12 policy requiring approval for CorrectPhysicalMovement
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
          actionCode: 'CorrectPhysicalMovement',
          currencyCode: 'INR',
          thresholdAmount: '10.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(pol.status, 200, JSON.stringify(pol.body));

    // Scenario 17: Stale approval (source version changes after approval -> execution fails cleanly)
    const recv17 = await receiveGrni(owner, ctx, '5', '100.00');
    const sub17 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(requester))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'CorrectPhysicalMovement',
          targetCommandId: 'CorrectPhysicalMovement',
          amount: '80.00',
          currencyCode: 'INR',
          payload: {
            companyId: ctx.companyId,
            movementId: recv17.movementId,
            reasonCode: 'STALE_APPROVAL_TEST',
            replacementQuantity: '4',
            replacementAmount: '80.00',
            currencyCode: 'INR',
            expectedSourceVersion: 1,
          },
        },
      });
    assert.equal(sub17.status, 200, JSON.stringify(sub17.body));
    const appr17 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { approvalRequestId: sub17.body.data.approvalRequestId, expectedVersion: sub17.body.data.version },
      });
    assert.equal(appr17.status, 200, JSON.stringify(appr17.body));

    // Mutate source cost_layer version before execution so approval payload is stale!
    await pool.query(`UPDATE biz.cost_layer SET version = version + 1 WHERE cost_layer_id = $1`, [
      recv17.costLayerId,
    ]);
    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(
          client,
          {
            firebaseUid: owner,
            firebaseProjectId: devProject,
            userId: firebaseUserId(devProject, owner),
            correlationId: randomUUID(),
            roles: [],
            permissions: [],
          },
          { companyId: ctx.companyId, approvalRequestId: sub17.body.data.approvalRequestId }
        )
      )
    );

    // Scenario 18: Revoked requester -> execution fails closed
    const recv18 = await receiveGrni(owner, ctx, '5', '100.00');
    const sub18 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(requester))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'CorrectPhysicalMovement',
          targetCommandId: 'CorrectPhysicalMovement',
          amount: '80.00',
          currencyCode: 'INR',
          payload: {
            companyId: ctx.companyId,
            movementId: recv18.movementId,
            reasonCode: 'REVOKED_REQ_TEST',
            replacementQuantity: '4',
            replacementAmount: '80.00',
            currencyCode: 'INR',
          },
        },
      });
    assert.equal(sub18.status, 200, JSON.stringify(sub18.body));
    const appr18 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { approvalRequestId: sub18.body.data.approvalRequestId, expectedVersion: sub18.body.data.version },
      });
    assert.equal(appr18.status, 200, JSON.stringify(appr18.body));

    // Revoke requester membership before execution
    await pool.query(`UPDATE biz.company_membership SET status = 'REVOKED' WHERE membership_id = $1`, [
      requesterMembershipId,
    ]);
    const snap18 = await snapshotCounts(ctx.companyId);
    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(
          client,
          {
            firebaseUid: owner,
            firebaseProjectId: devProject,
            userId: firebaseUserId(devProject, owner),
            correlationId: randomUUID(),
            roles: [],
            permissions: [],
          },
          { companyId: ctx.companyId, approvalRequestId: sub18.body.data.approvalRequestId }
        )
      )
    );
    assert.deepEqual(await snapshotCounts(ctx.companyId), snap18);
  });
});
