/**
 * AMD-D12-001 — Approval dimension + precedence + approved execution infrastructure.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import type { RequestContext } from '../src/platform/request-context/context.ts';
import { BIZ_WORK_PACKAGE } from '../src/modules/biz/module.ts';
import {
  clearSyntheticApprovedHandlers,
  executeApprovedCommand,
  registerSyntheticApprovedHandler,
} from '../src/modules/biz/approved-execution.ts';
import { evaluateApprovalRequirement } from '../src/modules/biz/approval-policy.ts';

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

const PCS = '11111111-1111-4111-8111-111111111101';
const app = createApp();
const pool = getPool();

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' };
}
function idem() {
  return { 'Idempotency-Key': randomUUID() };
}
function ctxFor(userId: string): RequestContext {
  return {
    firebaseUid: 'test',
    firebaseProjectId: 'test',
    userId,
    correlationId: randomUUID(),
    roles: [],
    permissions: [],
  };
}

async function createCompany(owner: string) {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `D12 ${randomUUID().slice(0, 8)}`, baseCurrencyCode: 'INR' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { companyId: res.body.data.companyId as string };
}

async function inviteAccept(owner: string, companyId: string, member: string, roleCode: string) {
  const inv = await request(app)
    .post(`/v1/biz/companies/${companyId}/invites`)
    .set(auth(owner))
    .set(idem())
    .send({ roleCode, expiresInHours: 72 });
  assert.equal(inv.status, 201, JSON.stringify(inv.body));
  const code = inv.body.data.inviteCode as string;
  const acc = await request(app)
    .post(`/v1/biz/company-invites/${code}/accept`)
    .set(auth(member))
    .set(idem())
    .send({});
  assert.equal(acc.status, 200, JSON.stringify(acc.body));
}

describe('AMD-D12-001 approval amendment', () => {
  before(() => {
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    enableRedisForTests();
  });
  after(async () => {
    clearSyntheticApprovedHandlers();
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('qty without UOM / UOM without qty rejected; positive pair accepted', async () => {
    const owner = `d12-qty-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const bad1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          thresholdQuantity: '10',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(bad1.status, 400, JSON.stringify(bad1.body));

    const bad2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          quantityUomId: PCS,
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(bad2.status, 400, JSON.stringify(bad2.body));

    const ok = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          thresholdQuantity: '10',
          quantityUomId: PCS,
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.data.thresholdQuantity, '10');
    assert.equal(ok.body.data.quantityUomId, PCS);
  });

  it('PD-D12-06: permissive specific rule cannot suppress company-wide mandatory', async () => {
    const owner = `d12-prec-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    const draft = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'M' });
    const momentId = draft.body.data.momentId as string;
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          requiresApproval: false,
          effectiveFrom: '2020-01-01',
        },
      });

    await withTransaction(async (client) => {
      const r = await evaluateApprovalRequirement(client, {
        companyId,
        momentId,
        actionCode: 'CreateProduct',
        currencyCode: 'INR',
        amount: '1',
        requesterRoleTemplateId: 'ROLE-TPL-OWNER',
        riskClassificationAvailable: false,
      });
      assert.equal(r.required, true);
      assert.equal(r.outcome, 'APPROVAL_REQUIRED');
      assert.ok(r.triggeringRules.length >= 1);
    });
  });

  it('unknown risk rejected; client risk on submit rejected', async () => {
    const owner = `d12-risk-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const bad = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          riskClass: 'ULTRA',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(bad.status, 400, JSON.stringify(bad.body));

    const ok = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          riskClass: 'HIGH',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));

    const submit = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          amount: '1',
          riskClass: 'LOW',
          payload: { x: 1 },
        },
      });
    assert.equal(submit.status, 400, JSON.stringify(submit.body));
  });

  it('approved execution: missing handler fail-closed; synthetic commits once; revoked requester blocked', async () => {
    const owner = `d12-exec-${randomUUID()}`;
    const approver = `d12-exec-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAccept(owner, companyId, approver, 'ROLE-TPL-ADMIN');

    const sub = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'RecordSale',
          targetCommandId: 'RecordSale',
          currencyCode: 'INR',
          amount: '100',
          payload: { note: 'x' },
        },
      });
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    const approvalRequestId = sub.body.data.approvalRequestId as string;
    const ver = sub.body.data.version as number;

    const appr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(approver))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: ver },
      });
    assert.equal(appr.status, 200, JSON.stringify(appr.body));

    const members = await pool.query<{ user_id: string; role_code: string }>(
      `SELECT user_id, role_code FROM biz.company_membership WHERE company_id=$1`,
      [companyId]
    );
    const ownerId = members.rows.find((r) => r.role_code.includes('OWNER'))!.user_id;
    const approverId = members.rows.find((r) => r.user_id !== ownerId)!.user_id;

    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
      )
    );

    registerSyntheticApprovedHandler('SYNTHETIC_TEST_POST', async () => ({ resourceId: randomUUID() }));
    await pool.query(
      `UPDATE biz.approval_request SET target_command_id = 'SYNTHETIC_TEST_POST',
         payload_json = jsonb_set(payload_json, '{originalCommand,commandId}', '"SYNTHETIC_TEST_POST"')
       WHERE approval_request_id = $1`,
      [approvalRequestId]
    );

    const first = await withTransaction((client) =>
      executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
    );
    assert.equal(first.status, 'COMMITTED');

    const second = await withTransaction((client) =>
      executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
    );
    assert.equal(second.idempotentReplay, true);

    const sub2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'RecordSale',
          targetCommandId: 'SYNTHETIC_TEST_POST',
          currencyCode: 'INR',
          amount: '1',
          payload: { note: 'y' },
        },
      });
    assert.equal(sub2.status, 200, JSON.stringify(sub2.body));
    const id2 = sub2.body.data.approvalRequestId as string;
    const v2 = sub2.body.data.version as number;
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(approver))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId: id2, expectedVersion: v2 },
      });
    await pool.query(
      `UPDATE biz.company_membership SET status='REVOKED' WHERE company_id=$1 AND user_id=$2`,
      [companyId, ownerId]
    );
    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId: id2 })
      )
    );
  });

  it('invalid role template rejected; currency mismatch yields NO_POLICY', async () => {
    const owner = `d12-role-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const bad = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          roleTemplateId: 'ROLE-CUSTOM-BOSS',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(bad.status, 400, JSON.stringify(bad.body));

    await withTransaction(async (client) => {
      const r = await evaluateApprovalRequirement(client, {
        companyId,
        actionCode: 'CreateProduct',
        currencyCode: 'USD',
        amount: '999',
        requesterRoleTemplateId: 'ROLE-TPL-OWNER',
        riskClassificationAvailable: false,
      });
      assert.equal(r.reasonCode, 'NO_POLICY');
    });
  });

  it('qty threshold >= triggers; below does not; missing qty evidence blocks', async () => {
    const owner = `d12-qtyt-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const cfg = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          thresholdQuantity: '10',
          quantityUomId: PCS,
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));

    await withTransaction(async (client) => {
      const below = await evaluateApprovalRequirement(client, {
        companyId,
        actionCode: 'CreateProduct',
        currencyCode: 'INR',
        quantity: '9.9999',
        quantityUomId: PCS,
        requesterRoleTemplateId: 'ROLE-TPL-OWNER',
        riskClassificationAvailable: false,
      });
      assert.equal(below.required, false);

      const at = await evaluateApprovalRequirement(client, {
        companyId,
        actionCode: 'CreateProduct',
        currencyCode: 'INR',
        quantity: '10',
        quantityUomId: PCS,
        requesterRoleTemplateId: 'ROLE-TPL-OWNER',
        riskClassificationAvailable: false,
      });
      assert.equal(at.required, true);
      assert.equal(at.outcome, 'APPROVAL_REQUIRED');

      const missing = await evaluateApprovalRequirement(client, {
        companyId,
        actionCode: 'CreateProduct',
        currencyCode: 'INR',
        quantity: null,
        quantityUomId: null,
        requesterRoleTemplateId: 'ROLE-TPL-OWNER',
        riskClassificationAvailable: false,
        failClosedOnUnresolvedEvidence: true,
      });
      assert.equal(missing.outcome, 'EVALUATION_BLOCKED');
    });
  });

  it('payload fingerprint mismatch rejected; concurrent synthetic execution commits once', async () => {
    const owner = `d12-conc-${randomUUID()}`;
    const approver = `d12-conc-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAccept(owner, companyId, approver, 'ROLE-TPL-ADMIN');

    registerSyntheticApprovedHandler('SYNTHETIC_TEST_ONCE', async () => ({ resourceId: randomUUID() }));
    const sub = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'RecordSale',
          targetCommandId: 'SYNTHETIC_TEST_ONCE',
          currencyCode: 'INR',
          amount: '1',
          payload: { note: 'once' },
        },
      });
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    const approvalRequestId = sub.body.data.approvalRequestId as string;
    const ver = sub.body.data.version as number;
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(approver))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: ver },
      });

    const members = await pool.query<{ user_id: string; role_code: string }>(
      `SELECT user_id, role_code FROM biz.company_membership WHERE company_id=$1`,
      [companyId]
    );
    const approverId = members.rows.find((r) => !r.role_code.includes('OWNER'))!.user_id;

    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(client, ctxFor(approverId), {
          companyId,
          approvalRequestId,
          expectedPayloadHash: 'deadbeef',
        })
      )
    );

    const [a, b] = await Promise.all([
      withTransaction((client) =>
        executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
      ),
      withTransaction((client) =>
        executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
      ).catch((e: Error) => e),
    ]);
    const statuses = [a, b]
      .filter((x) => x && typeof x === 'object' && 'status' in x)
      .map((x) => (x as { status: string; idempotentReplay?: boolean }).status);
    assert.ok(statuses.includes('COMMITTED'));
    const committed = await pool.query(
      `SELECT count(*)::int AS n FROM biz.approved_command_execution
       WHERE approval_request_id=$1 AND status='COMMITTED'`,
      [approvalRequestId]
    );
    assert.equal(committed.rows[0].n, 1);
  });
});
