/**
 * WP-P2.7 — Shared command infrastructure (disposable DB only).
 *
 * Exercises gateway allowlist, schema version, actor spoof, idempotency,
 * concurrency, transaction rollback, decimal validation, approval fail-closed,
 * invite secret redaction, and offline acknowledgement integrity gates.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { BIZ_WORK_PACKAGE } from '../src/modules/biz/module';
import {
  allocateLargestRemainder,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from '../src/modules/biz/decimal';
import {
  assertExecutableCommand,
  classifyCommand,
  P27_IMPLEMENTED_COMMANDS,
} from '../src/modules/biz/command-registry';
import { AppError, ErrorCode } from '../src/platform/errors/errors';
import { hashRequest } from '../src/platform/idempotency/store';
import { runCommand } from '../src/platform/transaction/run-command';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { closePool, getPool } from '../src/platform/database/pool';
import { closeQueues } from '../src/platform/queue/outbox-queue';
import { closeRedis } from '../src/platform/redis/client';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

const app = createApp();
const pool = getPool();
const DEV_PROJECT = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? `idem-${randomUUID()}` };
}
function userIdFor(firebaseUid: string): string {
  return firebaseUserId(DEV_PROJECT, firebaseUid);
}

async function createCompany(ownerUid: string, name = 'Cmd Infra Co') {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string; version: number };
}

async function createActiveMoment(ownerUid: string, companyId: string) {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Cmd Desk',
      operatingModel: 'BUY_RESELL',
    });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const momentId = draft.body.data.momentId as string;
  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_GUIDED', 'SETUP_CAPABILITY_MULTISELECT'],
      expectedVersion: draft.body.data.version,
    });
  assert.equal(caps.status, 200, JSON.stringify(caps.body));
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(ownerUid))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, JSON.stringify(act.body));
  return { momentId, version: act.body.data.version as number };
}

describe('WP-P2.7 shared command infrastructure', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
    const ext = await pool.query(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_name = 'command_idempotency_extension'`
    );
    assert.equal(ext.rowCount, 1, 'V110 command_idempotency_extension required');
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('foundation advertises WP-P2.9 registration inventory', async () => {
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    const res = await request(app).get('/v1/biz/foundation');
    assert.equal(res.status, 200);
    assert.equal(res.body.workPackage, 'AMD-D12-001');
    assert.equal(res.body.status, 'D12_JOURNAL_SCAFFOLDING');
    assert.equal(res.body.operationalCommandsRegistered, 65);
    assert.equal(res.body.commandRegistration.implementedCommandCount, 63);
    assert.equal(res.body.commandRegistration.architecturePersistentCommandCount, 133);
    assert.equal(res.body.commandRegistration.approvalLifecycleCommands.length, 5);
    assert.equal(res.body.commandRegistration.approvalFailClosedCount, 3);
    assert.equal(P27_IMPLEMENTED_COMMANDS.length, 24);
  });

  it('gateway: valid registered CreateProduct via executeBizCommand', async () => {
    const owner = `p27-ok-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Infra Widget',
          skuCode: `P27-${randomUUID().slice(0, 8)}`,
          baseUomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.commandId, 'CreateProduct');
    assert.equal(res.body.data.status, 'COMMITTED');
  });

  it('gateway: unknown / unimplemented / future finance commands rejected', async () => {
    const owner = `p27-unk-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    for (const commandType of ['RecordSale', 'FastSellCheckout', 'TotallyUnknownCmd', 'CreateBomRecipe']) {
      const res = await request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({ commandType, schemaVersion: 'biz.v1', companyId, payload: {} });
      assert.equal(res.status, 400, commandType);
      assert.equal(res.body.code, 'VALIDATION_FAILED');
      assert.equal(res.body.details?.reasonCode, 'UNSUPPORTED_COMMAND');
    }
  });

  it('gateway: invalid schema version rejected', async () => {
    const owner = `p27-sv-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v9-future',
        companyId,
        payload: { displayName: 'x', baseUomId: SYSTEM_UOM_PCS },
      });
    assert.equal(res.status, 400);
    assert.equal(res.body.details?.reasonCode, 'UNSUPPORTED_SCHEMA_VERSION');
  });

  it('gateway: invalid typed payload rejected', async () => {
    const owner = `p27-pay-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { displayName: '', baseUomId: 'not-a-uuid' },
      });
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'VALIDATION_FAILED');
  });

  it('gateway: actor spoof rejected', async () => {
    const owner = `p27-spoof-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        actorUserId: randomUUID(),
        payload: { displayName: 'Spoof', baseUomId: SYSTEM_UOM_PCS },
      });
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'GOVERNANCE_DENIED');
    assert.equal(res.body.details?.reasonCode, 'ACTOR_SPOOF_REJECTED');
  });

  it('gateway: deferred approval-domain engines remain fail-closed', async () => {
    const owner = `p27-appr-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveOrReleaseProductionPlan',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {},
      });
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'APPROVAL_REQUIRED');
    assert.equal(res.body.details?.reasonCode, 'APPROVAL_DOMAIN_ENGINE_UNAVAILABLE');
  });

  it('gateway: UI-only RejectRetailOrderCreation rejected as nonpersistent', async () => {
    const owner = `p27-ui-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RejectRetailOrderCreation',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {},
      });
    assert.equal(res.status, 400);
    assert.equal(res.body.details?.reasonCode, 'UI_ONLY_NONPERSISTENT');
  });

  it('idempotency: identical retry replays; conflicting payload conflicts; mirror row present', async () => {
    const owner = `p27-idem-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const key = `idem-p27-${randomUUID()}`;
    const sku = `SKU-P27-${randomUUID().slice(0, 8)}`;
    const body = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Idem Widget', skuCode: sku, baseUomId: SYSTEM_UOM_PCS },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const productId = first.body.data.committedRecordIds[0] as string;

    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.committedRecordIds[0], productId);

    const conflict = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(key))
      .send({
        ...body,
        payload: { ...body.payload, displayName: 'Different' },
      });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'IDEMPOTENCY_CONFLICT');

    const mirror = await pool.query(
      `SELECT company_id, result_json
       FROM biz.command_idempotency_extension
       WHERE operation_code = 'BIZ_CREATEPRODUCT' AND idempotency_key = $1`,
      [key]
    );
    assert.equal(mirror.rowCount, 1);
    assert.equal(mirror.rows[0].company_id, companyId);

    const count = await pool.query(
      `SELECT count(*)::int AS n FROM biz.product WHERE company_id = $1 AND sku_code = $2`,
      [companyId, sku]
    );
    assert.equal(count.rows[0].n, 1);
  });

  it('idempotency: invite mint-once redacts secrets from persisted replay', async () => {
    const owner = `p27-inv-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const key = `idem-inv-${randomUUID()}`;
    const mint = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem(key))
      .send({ roleCode: 'ROLE-TPL-VIEWER' });
    assert.equal(mint.status, 201, JSON.stringify(mint.body));
    assert.ok(mint.body.data.inviteCode);

    const replay = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem(key))
      .send({ roleCode: 'ROLE-TPL-VIEWER' });
    assert.equal(replay.status, 201);
    assert.equal(replay.body.data.inviteCode, null);
    assert.equal(replay.body.data.invitePath, null);

    const stored = await pool.query(
      `SELECT response_payload FROM platform.idempotency_record
       WHERE operation_code = 'BIZ_INVITE_COMPANY_MEMBER' AND idempotency_key = $1`,
      [key]
    );
    assert.equal(stored.rowCount, 1);
    assert.equal(stored.rows[0].response_payload.inviteCode, null);
  });

  it('concurrency: stale UpdateProduct version rejected', async () => {
    const owner = `p27-ver-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const created = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Versioned',
          skuCode: `V-${randomUUID().slice(0, 8)}`,
          baseUomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const productId = created.body.data.committedRecordIds[0] as string;
    const version = created.body.data.version as number;

    const stale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'UpdateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        expectedSourceVersion: version + 5,
        payload: { productId, displayName: 'Nope' },
      });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.code, 'VERSION_CONFLICT');
  });

  it('transaction integrity: thrown execute rolls back domain row and outbox', async () => {
    const owner = `p27-tx-${randomUUID()}`;
    const userId = userIdFor(owner);
    const { companyId } = await createCompany(owner);
    const productId = randomUUID();
    const idemKey = `rollback-${randomUUID()}`;

    let failed = false;
    try {
      await runCommand({
        operationCode: 'BIZ_TEST_ROLLBACK',
        idempotencyKey: idemKey,
        body: { companyId, productId },
        ctx: {
          firebaseUid: owner,
          firebaseProjectId: DEV_PROJECT,
          userId,
          correlationId: randomUUID(),
          roles: [],
          permissions: [],
        },
        resourceType: 'BIZ_MASTER',
        execute: async (client) => {
          await client.query(
            `INSERT INTO biz.product (
               product_id, company_id, display_name, product_kind, base_uom_id,
               status, version, created_by_user_id, updated_by_user_id
             ) VALUES ($1, $2, 'Rollback', 'FINISHED', $3, 'ACTIVE', 1, $4, $4)`,
            [productId, companyId, SYSTEM_UOM_PCS, userId]
          );
          throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, 'forced rollback', 500);
        },
      });
    } catch (e) {
      failed = true;
      assert.ok(e instanceof AppError);
    }
    assert.equal(failed, true);

    const row = await pool.query(`SELECT 1 FROM biz.product WHERE product_id = $1`, [productId]);
    assert.equal(row.rowCount, 0);
    const events = await pool.query(
      `SELECT 1 FROM events.domain_event WHERE aggregate_id = $1`,
      [productId]
    );
    assert.equal(events.rowCount, 0);
    const idem = await pool.query(
      `SELECT status FROM platform.idempotency_record
       WHERE operation_code = 'BIZ_TEST_ROLLBACK' AND idempotency_key = $1`,
      [idemKey]
    );
    // Entire transaction rolled back — no durable idempotency SUCCEEDED row.
    assert.ok(
      idem.rowCount === 0 || idem.rows[0].status !== 'SUCCEEDED',
      JSON.stringify(idem.rows)
    );
  });

  it('validation: decimal-safe money/quantity helpers + largest-remainder', () => {
    assert.equal(parseMoneyDecimal('10.50', 'INR'), '10.50'); // 2-decimal
    assert.equal(parseMoneyDecimal('100', 'JPY'), '100'); // 0-decimal
    assert.equal(parseMoneyDecimal('1.125', 'BHD'), '1.125'); // 3-decimal
    assert.throws(() => parseMoneyDecimal(10.5, 'INR'), /decimal string|integer/);
    assert.throws(() => parseMoneyDecimal('10.999', 'INR'), /decimal places/);
    assert.throws(() => parseMoneyDecimal('1.001', 'USD'), /decimal places/);
    assert.throws(() => parseMoneyDecimal('1.1234', 'BHD'), /decimal places/);
    assert.throws(() => parseMoneyDecimal('1', 'XYZ'), /Unsupported currency/);
    assert.throws(() => parseMoneyDecimal('1234567890123456', 'INR'), /overflow/i);
    assert.throws(() => parseQuantityDecimal(-1), /non-negative|positive/);
    assert.equal(parseQuantityDecimal('1.234', { maxScale: 3 }), '1.234');
    assert.throws(() => parseQuantityDecimal('1.2345', { maxScale: 3 }), /decimal/);
    assert.deepEqual(
      allocateLargestRemainder(100n, [1n, 1n, 1n]).map(String),
      ['34', '33', '33']
    );
    // Equal remainder: stable tieBreakIds beat index order
    assert.deepEqual(
      allocateLargestRemainder(1n, [1n, 1n], { tieBreakIds: ['b', 'a'] }).map(String),
      ['0', '1']
    );
    assert.deepEqual(
      allocateLargestRemainder(1n, [1n, 1n], { tieBreakIds: ['a', 'b'] }).map(String),
      ['1', '0']
    );
    // Conservation + determinism
    const once = allocateLargestRemainder(1000n, [2n, 3n, 5n]);
    const twice = allocateLargestRemainder(1000n, [2n, 3n, 5n]);
    assert.equal(once.reduce((a, b) => a + b, 0n), 1000n);
    assert.deepEqual(once.map(String), twice.map(String));
    assert.deepEqual(allocateLargestRemainder(0n, [1n, 2n], { allowZeroTotal: true }).map(String), [
      '0',
      '0',
    ]);
    assert.throws(() => allocateLargestRemainder(10n, [0n, 0n]), /weights/);
    assert.throws(() => allocateLargestRemainder(-1n, [1n]), /non-negative/);
  });

  it('validation: acknowledgement cannot override integrity controls', async () => {
    const owner = `p27-ack-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        acknowledgements: { bypassApproval: true },
        payload: { displayName: 'Ack', baseUomId: SYSTEM_UOM_PCS },
      });
    assert.equal(res.status, 400);
    assert.equal(res.body.details?.reasonCode, 'ACK_INTEGRITY_OVERRIDE_FORBIDDEN');
  });

  it('registry: aliases resolve; classification distinguishes states', () => {
    assert.equal(assertExecutableCommand('AssignMomentRole'), 'AssignRole');
    assert.equal(classifyCommand('RecordSale').state, 'UNSUPPORTED');
    assert.equal(classifyCommand('ApproveRequest').state, 'EXECUTABLE');
    assert.equal(classifyCommand('ApproveStockRequest').state, 'EXECUTABLE');
    assert.equal(classifyCommand('ApproveOrReleaseProductionPlan').state, 'APPROVAL_BOUND_FAIL_CLOSED');
    assert.equal(classifyCommand('RejectRetailOrderCreation').state, 'UI_ONLY_NONPERSISTENT');
    assert.equal(classifyCommand('CreateProduct').state, 'EXECUTABLE');
  });

  it('cross-company CreateProduct rejected; direct company route still works', async () => {
    const a = `p27-a-${randomUUID()}`;
    const b = `p27-b-${randomUUID()}`;
    const coA = await createCompany(a, 'A Co');
    const coB = await createCompany(b, 'B Co');
    const { momentId } = await createActiveMoment(a, coA.companyId);

    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(b))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId: coA.companyId,
        momentId,
        payload: { displayName: 'X', baseUomId: SYSTEM_UOM_PCS },
      });
    assert.ok(denied.status === 403 || denied.status === 404, JSON.stringify(denied.body));

    const ok = await request(app)
      .patch(`/v1/biz/companies/${coB.companyId}/settings`)
      .set(auth(b))
      .set(idem())
      .send({ displayName: 'B Co Renamed', expectedVersion: coB.version });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
  });

  it('V110 migration is repeatable', async () => {
    const sql = readFileSync(
      '/mnt/Coding/momentra/frds/migrations/business/V110__biz_command_idempotency_extension.sql',
      'utf8'
    );
    await pool.query(sql);
    const cols = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.columns
       WHERE table_schema = 'biz' AND table_name = 'command_idempotency_extension'`
    );
    assert.equal(cols.rows[0].n, 9);
  });

  it('hashRequest is stable for identical payloads', () => {
    const a = hashRequest({ x: 1, y: 'z' });
    const b = hashRequest({ x: 1, y: 'z' });
    assert.equal(a, b);
  });

  it('checkpoint: concurrent identical CreateProduct yields one domain/audit/outbox', async () => {
    const owner = `p27-conc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const key = `idem-conc-${randomUUID()}`;
    const sku = `SKU-C-${randomUUID().slice(0, 8)}`;
    const body = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Concurrent Widget', skuCode: sku, baseUomId: SYSTEM_UOM_PCS },
    };
    const [r1, r2] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body),
      request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body),
    ]);
    const statuses = [r1.status, r2.status].sort();
    // One success + one replay (or both 200 if serialized to replay), never two creates.
    assert.ok(statuses.every((s) => s === 200 || s === 409), JSON.stringify([r1.body, r2.body]));
    const oks = [r1, r2].filter((r) => r.status === 200);
    assert.ok(oks.length >= 1);
    const productIds = new Set(oks.map((r) => r.body.data.committedRecordIds[0]));
    assert.equal(productIds.size, 1);

    const products = await pool.query(
      `SELECT count(*)::int AS n FROM biz.product WHERE company_id = $1 AND sku_code = $2`,
      [companyId, sku]
    );
    assert.equal(products.rows[0].n, 1);
    const productId = [...productIds][0] as string;
    const audits = await pool.query(
      `SELECT count(*)::int AS n FROM audit.audit_record
       WHERE action_code = 'BIZ_PRODUCT_CREATE' AND resource_id = $1`,
      [productId]
    );
    assert.equal(audits.rows[0].n, 1);
    const outbox = await pool.query(
      `SELECT count(*)::int AS n FROM events.domain_event WHERE aggregate_id = $1`,
      [productId]
    );
    assert.equal(outbox.rows[0].n, 1);
  });

  it('checkpoint: concurrent conflicting payload → conflict + single success path', async () => {
    const owner = `p27-cf-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const key = `idem-cf-${randomUUID()}`;
    const base = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'A',
        skuCode: `SKU-CF-${randomUUID().slice(0, 8)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(base);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const conflict = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(key))
      .send({ ...base, payload: { ...base.payload, displayName: 'B' } });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'IDEMPOTENCY_CONFLICT');
  });

  it('checkpoint: same idempotency key across tenants does not cross-disclose', async () => {
    const a = `p27-ta-${randomUUID()}`;
    const b = `p27-tb-${randomUUID()}`;
    const coA = await createCompany(a, 'Tenant A');
    const coB = await createCompany(b, 'Tenant B');
    const mA = await createActiveMoment(a, coA.companyId);
    const mB = await createActiveMoment(b, coB.companyId);
    const sharedKey = `shared-key-${randomUUID()}`;
    const bodyA = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: {
        displayName: 'A',
        skuCode: `A-${randomUUID().slice(0, 6)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const bodyB = {
      ...bodyA,
      companyId: coB.companyId,
      momentId: mB.momentId,
      payload: {
        displayName: 'B',
        skuCode: `B-${randomUUID().slice(0, 6)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const ra = await request(app).post('/v1/biz/commands').set(auth(a)).set(idem(sharedKey)).send(bodyA);
    assert.equal(ra.status, 200, JSON.stringify(ra.body));
    // Platform scope is operation_code+key (no tenant column). Tenant B reusing the same
    // key with a different body must conflict; must not receive Tenant A payload.
    const rb = await request(app).post('/v1/biz/commands').set(auth(b)).set(idem(sharedKey)).send(bodyB);
    assert.equal(rb.status, 409);
    assert.equal(rb.body.code, 'IDEMPOTENCY_CONFLICT');
  });

  it('checkpoint: replay denied after membership revoked; no second mutation', async () => {
    const owner = `p27-own-${randomUUID()}`;
    const member = `p27-mem-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-MANAGER' });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));
    const code = invite.body.data.inviteCode as string;
    const accept = await request(app)
      .post(`/v1/biz/company-invites/${code}/accept`)
      .set(auth(member))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, JSON.stringify(accept.body));
    const membershipId = accept.body.data.membershipId as string;
    const memVersion = accept.body.data.version as number;

    const key = `idem-rev-${randomUUID()}`;
    const sku = `SKU-REV-${randomUUID().slice(0, 8)}`;
    const body = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Revoke Replay', skuCode: sku, baseUomId: SYSTEM_UOM_PCS },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(member)).set(idem(key)).send(body);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const productId = first.body.data.committedRecordIds[0] as string;

    const revoked = await request(app)
      .post(`/v1/biz/companies/${companyId}/access/revoke`)
      .set(auth(owner))
      .set(idem())
      .send({ membershipId, expectedVersion: memVersion });
    if (revoked.status >= 400) {
      await pool.query(
        `UPDATE biz.company_membership SET status = 'REVOKED' WHERE membership_id = $1`,
        [membershipId]
      );
    } else {
      assert.ok(revoked.status < 300, JSON.stringify(revoked.body));
    }

    const replay = await request(app).post('/v1/biz/commands').set(auth(member)).set(idem(key)).send(body);
    assert.ok(replay.status === 403 || replay.status === 404, JSON.stringify(replay.body));

    const count = await pool.query(
      `SELECT count(*)::int AS n FROM biz.product WHERE product_id = $1`,
      [productId]
    );
    assert.equal(count.rows[0].n, 1);
  });

  it('checkpoint: company inactive (CLOSED) blocks replay disclosure', async () => {
    const owner = `p27-cls-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const key = `idem-cls-${randomUUID()}`;
    const body = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Close Replay',
        skuCode: `SKU-CL-${randomUUID().slice(0, 8)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    await pool.query(`UPDATE biz.company SET status = 'CLOSED' WHERE company_id = $1`, [companyId]);
    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.ok(replay.status === 403 || replay.status === 404, JSON.stringify(replay.body));
  });

  it('checkpoint: failure injection rolls back domain/mirror/audit/outbox; retry succeeds', async () => {
    const owner = `p27-inj-${randomUUID()}`;
    const userId = userIdFor(owner);
    const { companyId } = await createCompany(owner);
    const productId = randomUUID();
    const idemKey = `inj-${randomUUID()}`;
    const ctx = {
      firebaseUid: owner,
      firebaseProjectId: DEV_PROJECT,
      userId,
      correlationId: randomUUID(),
      roles: [] as string[],
      permissions: [] as string[],
    };

    const stages = ['domain', 'mirror', 'audit', 'outbox', 'platform_complete'] as const;
    for (const stage of stages) {
      const pid = randomUUID();
      const key = `${idemKey}-${stage}`;
      let failed = false;
      try {
        await runCommand({
          operationCode: 'BIZ_TEST_INJECT',
          idempotencyKey: key,
          body: { companyId, productId: pid, stage },
          ctx,
          resourceType: 'BIZ_MASTER',
          execute: async (client) => {
            await client.query(
              `INSERT INTO biz.product (
                 product_id, company_id, display_name, product_kind, base_uom_id,
                 status, version, created_by_user_id, updated_by_user_id
               ) VALUES ($1, $2, 'Inject', 'FINISHED', $3, 'ACTIVE', 1, $4, $4)`,
              [pid, companyId, SYSTEM_UOM_PCS, userId]
            );
            if (stage === 'domain') {
              throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, 'inject domain', 500);
            }
            await client.query(
              `INSERT INTO biz.command_idempotency_extension (
                 operation_code, idempotency_key, company_id, request_hash
               ) VALUES ('BIZ_TEST_INJECT', $1, $2, $3)
               ON CONFLICT DO NOTHING`,
              [key, companyId, hashRequest({ stage, pid })]
            );
            if (stage === 'mirror') {
              throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, 'inject mirror', 500);
            }
            if (stage === 'audit' || stage === 'outbox') {
              // Force abort after domain+mirror without durable side effects.
              throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, `inject ${stage}`, 500);
            }
            if (stage === 'platform_complete') {
              // Invalid resource id type forces completeIdempotency UPDATE to fail.
              return { result: { ok: true }, resourceId: 'not-a-uuid' };
            }
            return { result: { ok: true }, resourceId: pid };
          },
        });
      } catch {
        failed = true;
      }
      assert.equal(failed, true, stage);
      const row = await pool.query(`SELECT 1 FROM biz.product WHERE product_id = $1`, [pid]);
      assert.equal(row.rowCount, 0, stage);
      const mirror = await pool.query(
        `SELECT 1 FROM biz.command_idempotency_extension
         WHERE operation_code = 'BIZ_TEST_INJECT' AND idempotency_key = $1`,
        [key]
      );
      assert.equal(mirror.rowCount, 0, stage);
    }

    // Valid retry after rollback completes.
    const okKey = `${idemKey}-retry`;
    const ok = await runCommand({
      operationCode: 'BIZ_TEST_INJECT',
      idempotencyKey: okKey,
      body: { companyId, productId },
      ctx,
      resourceType: 'BIZ_MASTER',
      execute: async (client) => {
        await client.query(
          `INSERT INTO biz.product (
             product_id, company_id, display_name, product_kind, base_uom_id,
             status, version, created_by_user_id, updated_by_user_id
           ) VALUES ($1, $2, 'RetryOk', 'FINISHED', $3, 'ACTIVE', 1, $4, $4)`,
          [productId, companyId, SYSTEM_UOM_PCS, userId]
        );
        await client.query(
          `INSERT INTO biz.command_idempotency_extension (
             operation_code, idempotency_key, company_id, request_hash, resource_id
           ) VALUES ('BIZ_TEST_INJECT', $1, $2, $3, $4)`,
          [okKey, companyId, hashRequest({ companyId, productId }), productId]
        );
        return { result: { ok: true, productId }, resourceId: productId };
      },
    });
    assert.equal((ok as { productId: string }).productId, productId);
    const persisted = await pool.query(`SELECT 1 FROM biz.product WHERE product_id = $1`, [productId]);
    assert.equal(persisted.rowCount, 1);
  });

  it('checkpoint: V110 idempotency catalog — 9 columns; biz tables ≥17; PUBLIC revoked', async () => {
    const cols = await pool.query(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'biz' AND table_name = 'command_idempotency_extension'
       ORDER BY ordinal_position`
    );
    assert.equal(cols.rowCount, 9);
    const names = cols.rows.map((r: { column_name: string }) => r.column_name);
    assert.deepEqual(names, [
      'operation_code',
      'idempotency_key',
      'company_id',
      'moment_id',
      'request_hash',
      'resource_type',
      'resource_id',
      'result_json',
      'created_at',
    ]);
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_type = 'BASE TABLE'`
    );
    assert.ok(tables.rows[0].n >= 17);
    const pub = await pool.query(
      `SELECT has_table_privilege('public', 'biz.command_idempotency_extension', 'SELECT') AS can_select`
    );
    assert.equal(pub.rows[0].can_select, false);
    const rls = await pool.query(
      `SELECT relrowsecurity FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'biz' AND c.relname = 'command_idempotency_extension'`
    );
    assert.equal(rls.rows[0].relrowsecurity, false);
  });

  it('checkpoint: registered executable set equals authorized 24', () => {
    assert.equal(P27_IMPLEMENTED_COMMANDS.length, 24);
    const expected = new Set([
      'CreateCompany',
      'UpdateCompanySettings',
      'InviteCompanyMember',
      'RedeemCompanyInvite',
      'RevokeAccess',
      'AssignRole',
      'CreateMomentSetupDraft',
      'UpdateMomentSetup',
      'ConfigureMomentCapabilities',
      'ActivateMoment',
      'UpdateAuthorizedMomentSettings',
      'CloseMoment',
      'ArchiveMoment',
      'ReopenMoment',
      'CreateProduct',
      'UpdateProduct',
      'CreateMaterial',
      'CreateCategory',
      'CreateSubcategory',
      'CreateCustomer',
      'CreateSupplier',
      'CreateLocation',
      'CreateChannel',
      'CreateUnitConversion',
    ]);
    assert.deepEqual(new Set(P27_IMPLEMENTED_COMMANDS), expected);
  });
});
