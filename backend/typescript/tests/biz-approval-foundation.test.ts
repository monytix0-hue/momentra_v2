/**
 * WP-P2.8 — Shared approvals, audit and governance foundation (disposable DB only).
 *
 * Covers: policy configure/list, gate fail-closed, submit/approve/reject/withdraw,
 * SEC-P16-05 independent approver, policy mutation expiry of APPROVED, deferred engines,
 * audit+outbox side effects, V111 table presence.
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
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { BIZ_WORK_PACKAGE } from '../src/modules/biz/module';
import {
  P28_IMPLEMENTED_COMMANDS,
  classifyCommand,
} from '../src/modules/biz/command-registry';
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

async function createCompany(ownerUid: string, name = 'Approval Co') {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string; version: number };
}

async function inviteAndAccept(
  ownerUid: string,
  companyId: string,
  memberUid: string,
  roleCode = 'ROLE-TPL-ADMIN'
) {
  const invite = await request(app)
    .post(`/v1/biz/companies/${companyId}/invites`)
    .set(auth(ownerUid))
    .set(idem())
    .send({ roleCode });
  assert.equal(invite.status, 201, JSON.stringify(invite.body));
  const accept = await request(app)
    .post(`/v1/biz/company-invites/${invite.body.data.inviteCode}/accept`)
    .set(auth(memberUid))
    .set(idem())
    .send({});
  assert.equal(accept.status, 200, JSON.stringify(accept.body));
  return accept.body.data as { membershipId: string };
}

async function createActiveMoment(ownerUid: string, companyId: string) {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Approval Desk',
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

describe('WP-P2.8 shared approval foundation', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
    const tables = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'biz'
         AND table_name IN ('approval_threshold_rule','approval_request')
       ORDER BY table_name`
    );
    assert.deepEqual(
      tables.rows.map((r) => r.table_name),
      ['approval_request', 'approval_threshold_rule']
    );
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('foundation advertises D12_JOURNAL_SCAFFOLDING with 60 executable commands', async () => {
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 63);
    const res = await request(app).get('/v1/biz/foundation');
    assert.equal(res.status, 200);
    assert.equal(res.body.workPackage, 'AMD-D12-001');
    assert.equal(res.body.status, 'D12_JOURNAL_SCAFFOLDING');
    assert.equal(res.body.operationalCommandsRegistered, 63);
    assert.deepEqual(res.body.commandRegistration.approvalLifecycleCommands, [
      'ConfigureApprovalPolicy',
      'SubmitApprovalRequest',
      'ApproveRequest',
      'RejectRequest',
      'WithdrawApprovalRequest',
    ]);
    assert.equal(res.body.commandRegistration.approvalFailClosedCount, 3);
  });

  it('deferred domain approval engines remain fail-closed', () => {
    assert.equal(classifyCommand('ApproveStockRequest').state, 'EXECUTABLE');
    for (const cmd of [
      'ApproveOrReleaseProductionPlan',
      'SubmitCreativeForApproval',
      'DecideCreativeApproval',
    ]) {
      const c = classifyCommand(cmd);
      assert.equal(c.state, 'APPROVAL_BOUND_FAIL_CLOSED');
    }
  });

  it('ConfigureApprovalPolicy + list policies + gate blocks CreateProduct above threshold', async () => {
    const owner = `p28-pol-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const cfg = await request(app)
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
          thresholdAmount: '1000.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
    assert.equal(cfg.body.data.requiresApproval, true);
    assert.equal(cfg.body.data.thresholdAmount, '1000.00');

    const listed = await request(app)
      .get(`/v1/biz/companies/${companyId}/approval-policies`)
      .set(auth(owner));
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.ok((listed.body.data as unknown[]).length >= 1);

    const blocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Expensive SKU',
          skuCode: `P28-${randomUUID().slice(0, 8)}`,
          baseUomId: SYSTEM_UOM_PCS,
          defaultPrice: '1500.00',
          defaultCurrencyCode: 'INR',
        },
      });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'APPROVAL_REQUIRED');
    assert.equal(blocked.body.details?.reasonCode, 'THRESHOLD_MET');

    const below = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Cheap SKU',
          skuCode: `P28-${randomUUID().slice(0, 8)}`,
          baseUomId: SYSTEM_UOM_PCS,
          defaultPrice: '50.00',
          defaultCurrencyCode: 'INR',
        },
      });
    assert.equal(below.status, 200, JSON.stringify(below.body));
  });

  it('submit → self-approve denied; independent approve; reject; withdraw', async () => {
    const owner = `p28-lc-${randomUUID()}`;
    const admin = `p28-adm-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, admin, 'ROLE-TPL-ADMIN');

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
          targetCommandId: 'CreateProduct',
          currencyCode: 'INR',
          amount: '2000.00',
          payload: {
            displayName: 'Needs Approval',
            skuCode: `P28A-${randomUUID().slice(0, 8)}`,
            baseUomId: SYSTEM_UOM_PCS,
          },
        },
      });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    const approvalRequestId = submit.body.data.approvalRequestId as string;
    assert.equal(submit.body.data.status, 'PENDING');

    const selfApprove = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: 1 },
      });
    assert.equal(selfApprove.status, 403);
    assert.match(String(selfApprove.body.message ?? selfApprove.body.error ?? ''), /Self-approval/i);

    const approve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: 1, decisionNote: 'ok' },
      });
    assert.equal(approve.status, 200, JSON.stringify(approve.body));
    assert.equal(approve.body.data.status, 'APPROVED');
    assert.equal(approve.body.data.decidedByUserId, userIdFor(admin));

    // Second request: reject path
    const submit2 = await request(app)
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
          amount: '3000',
          payload: { displayName: 'Reject me' },
        },
      });
    assert.equal(submit2.status, 200, JSON.stringify(submit2.body));
    const id2 = submit2.body.data.approvalRequestId as string;
    const reject = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'RejectRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId: id2, expectedVersion: 1, decisionNote: 'no' },
      });
    assert.equal(reject.status, 200, JSON.stringify(reject.body));
    assert.equal(reject.body.data.status, 'REJECTED');

    // Third: withdraw by submitter
    const submit3 = await request(app)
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
          amount: '4000',
          payload: { displayName: 'Withdraw me' },
        },
      });
    const id3 = submit3.body.data.approvalRequestId as string;
    const withdraw = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'WithdrawApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId: id3, expectedVersion: 1 },
      });
    assert.equal(withdraw.status, 200, JSON.stringify(withdraw.body));
    assert.equal(withdraw.body.data.status, 'WITHDRAWN');

    const queue = await request(app)
      .get(`/v1/biz/companies/${companyId}/approval-queue?status=APPROVED`)
      .set(auth(admin));
    assert.equal(queue.status, 200, JSON.stringify(queue.body));
    assert.ok((queue.body.data as { approvalRequestId: string }[]).some((r) => r.approvalRequestId === approvalRequestId));

    const detail = await request(app)
      .get(`/v1/biz/companies/${companyId}/approval-requests/${approvalRequestId}`)
      .set(auth(admin));
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.data.status, 'APPROVED');
    assert.ok(detail.body.data.payload?._approvalMeta);
  });

  it('policy change expires previously APPROVED requests for same action', async () => {
    const owner = `p28-exp-${randomUUID()}`;
    const admin = `p28-exp-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, admin);

    const submit = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'UpdateProduct',
          currencyCode: 'INR',
          amount: '5000',
          payload: { productId: randomUUID() },
        },
      });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    const approvalRequestId = submit.body.data.approvalRequestId as string;

    const approve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: 1 },
      });
    assert.equal(approve.status, 200, JSON.stringify(approve.body));

    const cfg = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'UpdateProduct',
          currencyCode: 'INR',
          thresholdAmount: '1.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
    assert.ok(Number(cfg.body.data.expiredApprovedCount) >= 1);

    const row = await pool.query(
      `SELECT status FROM biz.approval_request WHERE approval_request_id = $1`,
      [approvalRequestId]
    );
    assert.equal(row.rows[0].status, 'EXPIRED');
  });

  it('audit + outbox rows written for ConfigureApprovalPolicy', async () => {
    const owner = `p28-aud-${randomUUID()}`;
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
          actionCode: 'CreateLocation',
          currencyCode: 'INR',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
    const ruleId = cfg.body.data.ruleId as string;

    const audit = await pool.query(
      `SELECT action_code, resource_type, resource_id
       FROM audit.audit_record
       WHERE resource_id = $1 AND action_code = 'BIZ_APPROVAL_POLICY_CONFIGURE'
       ORDER BY created_at DESC LIMIT 1`,
      [ruleId]
    );
    assert.equal(audit.rowCount, 1, 'expected audit row');

    const outbox = await pool.query(
      `SELECT event_name, aggregate_type, aggregate_id
       FROM events.domain_event
       WHERE aggregate_id = $1 AND event_name = 'ApprovalPolicyConfigured'
       ORDER BY created_at DESC LIMIT 1`,
      [ruleId]
    );
    assert.equal(outbox.rowCount, 1, 'expected outbox row');
  });

  it('no FX: mismatched currency does not match INR policy (CreateProduct proceeds)', async () => {
    const owner = `p28-fx-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const cfg = await request(app)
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
          thresholdAmount: '10.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));

    const usd = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'USD priced',
          skuCode: `P28U-${randomUUID().slice(0, 8)}`,
          baseUomId: SYSTEM_UOM_PCS,
          defaultPrice: '9999.00',
          defaultCurrencyCode: 'USD',
        },
      });
    // No USD policy → NO_POLICY → allowed (no silent FX conversion into INR threshold).
    assert.equal(usd.status, 200, JSON.stringify(usd.body));
  });
});
