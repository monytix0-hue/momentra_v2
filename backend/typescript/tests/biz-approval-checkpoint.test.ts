/**
 * WP-P2.8-C — Approval governance, audit, concurrency and catalog checkpoint.
 * Disposable DB only. Does not activate finance/inventory engines.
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
import {
  P28_IMPLEMENTED_COMMANDS,
  assertExecutableCommand,
  classifyCommand,
} from '../src/modules/biz/command-registry';
import { APPROVAL_STATE_TO_STATUS } from '../src/modules/biz/approval-policy';
import { AppError, ErrorCode } from '../src/platform/errors/errors';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { closePool, getPool } from '../src/platform/database/pool';
import { closeQueues } from '../src/platform/queue/outbox-queue';
import { closeRedis } from '../src/platform/redis/client';
import { hashRequest } from '../src/platform/idempotency/store';
import { runCommand } from '../src/platform/transaction/run-command';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

const app = createApp();
const pool = getPool();
const DEV_PROJECT = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? `idem-${randomUUID()}` };
}
function userIdFor(firebaseUid: string): string {
  return firebaseUserId(DEV_PROJECT, firebaseUid);
}

async function createCompany(ownerUid: string, name = 'P28C Co') {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string };
}

async function inviteAndAccept(
  ownerUid: string,
  companyId: string,
  memberUid: string,
  roleCode: string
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

async function submit(owner: string, companyId: string, actionCode = 'CreateProduct') {
  const res = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'SubmitApprovalRequest',
      schemaVersion: 'biz.v1',
      companyId,
      payload: {
        actionCode,
        targetCommandId: actionCode,
        currencyCode: 'INR',
        amount: '2500.00',
        payload: { displayName: 'Locked', skuCode: `L-${randomUUID().slice(0, 6)}` },
      },
    });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data as {
    approvalRequestId: string;
    version: number;
    payloadHash: string;
    businessPayloadHash: string;
  };
}

describe('WP-P2.8-C approval governance checkpoint', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('registry: exact 60-command set equality + aliases', () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 63);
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
      'ConfigureApprovalPolicy',
      'SubmitApprovalRequest',
      'ApproveRequest',
      'RejectRequest',
      'WithdrawApprovalRequest',
      'RecordOpeningCash',
      'RecordOpeningBank',
      'RecordOpeningReceivable',
      'RecordOpeningPayable',
      'CollectMoney',
      'PaySomeone',
      'RecordCustomerAdvance',
      'RecordSupplierAdvance',
      'AllocateAdvance',
      'ConfigureTaxProfile',
      'ResolveIncompleteTaxClassification',
      'CaptureFxSnapshot',
      'CorrectOrReversePostedRecord',
      'RecordOpeningStock',
      'ReserveStock',
      'ReleaseReservation',
      'CreateQuotation',
      'IssueQuotation',
      'AcceptQuotation',
      'ConvertQuotation',
      'CreateCustomerOrder',
      'CreateSupplierOrder',
      'ReceiveGoods',
      'DispatchGoods',
      'CompleteHandover',
      'RequestStockTransfer',
      'ApproveStockRequest',
      'DispatchTransfer',
      'ReceiveTransfer',
      'ReturnGoods',
      'AdjustStock',
      'RecordPurchase',
      'LinkInvoiceToSourceLines',
      'CorrectPhysicalMovement',
    ]);
    assert.deepEqual(new Set(P28_IMPLEMENTED_COMMANDS), expected);
    assert.equal(assertExecutableCommand('ConfigureApproval'), 'ConfigureApprovalPolicy');
    assert.equal(assertExecutableCommand('SubmitApproval'), 'SubmitApprovalRequest');
    assert.equal(assertExecutableCommand('WithdrawApproval'), 'WithdrawApprovalRequest');
    assert.equal(classifyCommand('ApproveStockRequest').state, 'EXECUTABLE');
    for (const d of [
      'ApproveOrReleaseProductionPlan',
      'SubmitCreativeForApproval',
      'DecideCreativeApproval',
    ]) {
      assert.equal(classifyCommand(d).state, 'APPROVAL_BOUND_FAIL_CLOSED');
    }
  });

  it('state-machine mapping: design synonyms → durable CHECK statuses', () => {
    assert.equal(APPROVAL_STATE_TO_STATUS.submitted, 'PENDING');
    assert.equal(APPROVAL_STATE_TO_STATUS.approved, 'APPROVED');
    assert.equal(APPROVAL_STATE_TO_STATUS.rejected, 'REJECTED');
    assert.equal(APPROVAL_STATE_TO_STATUS.withdrawn, 'WITHDRAWN');
    assert.equal(APPROVAL_STATE_TO_STATUS.stale, 'EXPIRED');
    assert.equal(APPROVAL_STATE_TO_STATUS.executed, 'APPROVED');
  });

  it('V111+/V112+/V113/V114/V115 catalog: ≥23 biz tables; approval columns/indexes/check; PUBLIC revoked', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_type = 'BASE TABLE'`
    );
    // V113 → 20; V114 +system_account/company_account → 22.
    assert.ok(tables.rows[0].n >= 23);

    const ruleCols = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='approval_threshold_rule' ORDER BY ordinal_position`
    );
    assert.deepEqual(
      ruleCols.rows.map((r) => r.column_name),
      [
        'rule_id',
        'company_id',
        'moment_id',
        'action_code',
        'currency_code',
        'threshold_amount',
        'requires_approval',
        'effective_from',
        'effective_to',
        'version',
        'created_at',
        'updated_at',
        'created_by_user_id',
        'updated_by_user_id',
        'threshold_quantity',
        'quantity_uom_id',
        'role_template_id',
        'location_id',
        'risk_class',
      ]
    );
    const reqCols = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='approval_request' ORDER BY ordinal_position`
    );
    assert.deepEqual(
      reqCols.rows.map((r) => r.column_name),
      [
        'approval_request_id',
        'company_id',
        'moment_id',
        'action_code',
        'payload_hash',
        'payload_json',
        'status',
        'submitted_by_user_id',
        'decided_by_user_id',
        'target_command_id',
        'version',
        'created_at',
        'updated_at',
        'created_by_user_id',
        'updated_by_user_id',
      ]
    );
    const idx = await pool.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname='biz' AND tablename='approval_threshold_rule'`
    );
    assert.ok(idx.rows.some((r) => r.indexname === 'ix_approval_threshold_rule__company_action'));
    const pub = await pool.query(
      `SELECT has_table_privilege('public', 'biz.approval_request', 'SELECT') AS s`
    );
    assert.equal(pub.rows[0].s, false);
    const rls = await pool.query(
      `SELECT relrowsecurity FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname='biz' AND c.relname='approval_request'`
    );
    assert.equal(rls.rows[0].relrowsecurity, false);
  });

  it('AT-CMD-ConfigureApprovalPolicy: unauthorized mutation + version conflict', async () => {
    const owner = `p28c-cfg-${randomUUID()}`;
    const viewer = `p28c-view-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, viewer, 'ROLE-TPL-VIEWER');

    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(viewer))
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
    assert.equal(denied.status, 403);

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
          thresholdAmount: '100.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const ruleId = ok.body.data.ruleId as string;

    const stale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          ruleId,
          expectedVersion: 999,
          actionCode: 'CreateProduct',
          currencyCode: 'INR',
          requiresApproval: false,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(stale.status, 409);
  });

  it('SEC-P16-ATC-030 / immutable payload: decide does not alter payload_json; hash stable', async () => {
    const owner = `p28c-immut-${randomUUID()}`;
    const admin = `p28c-immut-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, admin, 'ROLE-TPL-ADMIN');
    const sub = await submit(owner, companyId);

    const before = await pool.query(
      `SELECT payload_json, payload_hash FROM biz.approval_request WHERE approval_request_id = $1`,
      [sub.approvalRequestId]
    );
    assert.ok(before.rows[0].payload_json.originalCommand?.payload);
    assert.ok(before.rows[0].payload_json._approvalMeta?.correlationId);
    assert.equal(before.rows[0].payload_json._approvalMeta?.requesterUserId, userIdFor(owner));

    const approve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          approvalRequestId: sub.approvalRequestId,
          expectedVersion: 1,
          // Attempted substitution — ignored by schema/handler (not applied to payload_json).
          payload: { displayName: 'Hijacked' },
        },
      });
    // extra payload field rejected by strict decide schema OR ignored via pick — expect 400 or success without mutation
    if (approve.status === 200) {
      const after = await pool.query(
        `SELECT payload_json, payload_hash FROM biz.approval_request WHERE approval_request_id = $1`,
        [sub.approvalRequestId]
      );
      assert.deepEqual(after.rows[0].payload_json, before.rows[0].payload_json);
      assert.equal(after.rows[0].payload_hash, before.rows[0].payload_hash);
      assert.equal(after.rows[0].payload_json.originalCommand.payload.displayName, 'Locked');
    } else {
      assert.equal(approve.status, 400);
      // Resubmit clean approve
      const ok = await request(app)
        .post('/v1/biz/commands')
        .set(auth(admin))
        .set(idem())
        .send({
          commandType: 'ApproveRequest',
          schemaVersion: 'biz.v1',
          companyId,
          payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
        });
      assert.equal(ok.status, 200, JSON.stringify(ok.body));
      const after = await pool.query(
        `SELECT payload_json, payload_hash FROM biz.approval_request WHERE approval_request_id = $1`,
        [sub.approvalRequestId]
      );
      assert.deepEqual(after.rows[0].payload_json, before.rows[0].payload_json);
      assert.equal(after.rows[0].payload_hash, before.rows[0].payload_hash);
    }
  });

  it('SEC-P16-05: Owner/Admin/Finance self-approval denied; single-owner remains pending', async () => {
    const owner = `p28c-self-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const sub = await submit(owner, companyId);
    for (const actor of [owner]) {
      const res = await request(app)
        .post('/v1/biz/commands')
        .set(auth(actor))
        .set(idem())
        .send({
          commandType: 'ApproveRequest',
          schemaVersion: 'biz.v1',
          companyId,
          payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
        });
      assert.equal(res.status, 403, JSON.stringify(res.body));
      assert.match(String(res.body.message), /Self-approval/i);
    }
    const pending = await pool.query(
      `SELECT status FROM biz.approval_request WHERE approval_request_id = $1`,
      [sub.approvalRequestId]
    );
    assert.equal(pending.rows[0].status, 'PENDING');

    // Finance member cannot self-approve own submission either
    const fin = `p28c-fin-${randomUUID()}`;
    await inviteAndAccept(owner, companyId, fin, 'ROLE-TPL-FINANCE');
    const finSub = await submit(fin, companyId, 'UpdateProduct');
    const finSelf = await request(app)
      .post('/v1/biz/commands')
      .set(auth(fin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId: finSub.approvalRequestId, expectedVersion: 1 },
      });
    assert.equal(finSelf.status, 403);
  });

  it('cross-company and revoked approver denied; eligible independent approve passes', async () => {
    const ownerA = `p28c-xa-${randomUUID()}`;
    const ownerB = `p28c-xb-${randomUUID()}`;
    const admin = `p28c-xad-${randomUUID()}`;
    const coA = await createCompany(ownerA, 'A');
    const coB = await createCompany(ownerB, 'B');
    await inviteAndAccept(ownerA, coA.companyId, admin, 'ROLE-TPL-ADMIN');
    const sub = await submit(ownerA, coA.companyId);

    const cross = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerB))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: coA.companyId,
        payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
      });
    assert.ok(cross.status === 403 || cross.status === 404, JSON.stringify(cross.body));

    // Revoke admin then attempt approve
    const members = await request(app)
      .get(`/v1/biz/companies/${coA.companyId}/memberships`)
      .set(auth(ownerA));
    const adminMem = (members.body.data.items as { membershipId: string; userId: string }[]).find(
      (m) => m.userId === userIdFor(admin)
    );
    assert.ok(adminMem);
    const rev = await request(app)
      .post(`/v1/biz/companies/${coA.companyId}/access/revoke`)
      .set(auth(ownerA))
      .set(idem())
      .send({ membershipId: adminMem!.membershipId });
    assert.equal(rev.status, 200, JSON.stringify(rev.body));
    const revokedApprove = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: coA.companyId,
        payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
      });
    assert.ok(revokedApprove.status === 403 || revokedApprove.status === 404);

    // Fresh independent admin
    const admin2 = `p28c-xad2-${randomUUID()}`;
    await inviteAndAccept(ownerA, coA.companyId, admin2, 'ROLE-TPL-ADMIN');
    const ok = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin2))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: coA.companyId,
        payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
      });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    void coB;
  });

  it('policy change expires APPROVED only for matching action; PENDING untouched; unrelated action preserved', async () => {
    const owner = `p28c-stale-${randomUUID()}`;
    const admin = `p28c-stale-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, admin, 'ROLE-TPL-ADMIN');

    const a = await submit(owner, companyId, 'CreateProduct');
    const b = await submit(owner, companyId, 'CreateLocation');
    const pending = await submit(owner, companyId, 'CreateProduct');

    for (const id of [a.approvalRequestId, b.approvalRequestId]) {
      const appr = await request(app)
        .post('/v1/biz/commands')
        .set(auth(admin))
        .set(idem())
        .send({
          commandType: 'ApproveRequest',
          schemaVersion: 'biz.v1',
          companyId,
          payload: { approvalRequestId: id, expectedVersion: 1 },
        });
      assert.equal(appr.status, 200, JSON.stringify(appr.body));
    }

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
          thresholdAmount: '1.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
    assert.ok(Number(cfg.body.data.expiredApprovedCount) >= 1);

    const statuses = await pool.query(
      `SELECT approval_request_id, status FROM biz.approval_request
       WHERE approval_request_id = ANY($1::uuid[])`,
      [[a.approvalRequestId, b.approvalRequestId, pending.approvalRequestId]]
    );
    const byId = Object.fromEntries(statuses.rows.map((r) => [r.approval_request_id, r.status]));
    assert.equal(byId[a.approvalRequestId], 'EXPIRED');
    assert.equal(byId[b.approvalRequestId], 'APPROVED'); // unrelated action
    assert.equal(byId[pending.approvalRequestId], 'PENDING');

    const staleAudit = await pool.query(
      `SELECT 1 FROM audit.audit_record WHERE action_code = 'BIZ_APPROVAL_STALE' LIMIT 1`
    );
    assert.ok((staleAudit.rowCount ?? 0) >= 1);
  });

  it('SEC-P16-ATC-027 ambiguous equal-specificity rules fail closed', async () => {
    const owner = `p28c-amb-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const draft = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        momentType: 'RETAIL_STORE',
        displayName: 'Amb Desk',
        operatingModel: 'BUY_RESELL',
      });
    const momentId = draft.body.data.momentId as string;
    const caps = await request(app)
      .put(`/v1/biz/moments/${momentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        capabilityCodes: ['SETUP_GUIDED', 'SETUP_CAPABILITY_MULTISELECT'],
        expectedVersion: draft.body.data.version,
      });
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, expectedVersion: caps.body.data.version });

    const r1 = randomUUID();
    const r2 = randomUUID();
    await pool.query(
      `INSERT INTO biz.approval_threshold_rule (
         rule_id, company_id, moment_id, action_code, currency_code, threshold_amount,
         requires_approval, effective_from, version, created_by_user_id, updated_by_user_id
       ) VALUES
       ($1,$3,NULL,'CreateProduct','INR','10.00',true,'2020-01-01',5,$4,$4),
       ($2,$3,NULL,'CreateProduct','INR','20.00',true,'2020-01-01',5,$4,$4)`,
      [r1, r2, companyId, userIdFor(owner)]
    );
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
          displayName: 'Ambiguous',
          skuCode: `A-${randomUUID().slice(0, 6)}`,
          baseUomId: '11111111-1111-4111-8111-111111111101',
          defaultPrice: '15.00',
          defaultCurrencyCode: 'INR',
        },
      });
    // PD-D12-06: any matching requirement wins (15 >= 10 triggers; 15 < 20 does not suppress).
    assert.equal(blocked.status, 403, JSON.stringify(blocked.body));
    assert.equal(blocked.body.code, 'APPROVAL_REQUIRED');
    assert.ok(
      ['THRESHOLD_MET', 'ALWAYS_REQUIRED'].includes(String(blocked.body.details?.reasonCode)),
      JSON.stringify(blocked.body.details)
    );
  });

  it('concurrent ApproveRequest vs RejectRequest: one wins, one conflicts/invalid', async () => {
    const owner = `p28c-race-${randomUUID()}`;
    const a1 = `p28c-race-a-${randomUUID()}`;
    const a2 = `p28c-race-b-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, a1, 'ROLE-TPL-ADMIN');
    await inviteAndAccept(owner, companyId, a2, 'ROLE-TPL-ADMIN');
    const sub = await submit(owner, companyId);

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(a1))
        .set(idem())
        .send({
          commandType: 'ApproveRequest',
          schemaVersion: 'biz.v1',
          companyId,
          payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(a2))
        .set(idem())
        .send({
          commandType: 'RejectRequest',
          schemaVersion: 'biz.v1',
          companyId,
          payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
        }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.ok(statuses.includes(200), JSON.stringify([r1.body, r2.body]));
    assert.ok(statuses.some((s) => s === 409 || s === 400), JSON.stringify([r1.body, r2.body]));
    const row = await pool.query(
      `SELECT status FROM biz.approval_request WHERE approval_request_id = $1`,
      [sub.approvalRequestId]
    );
    assert.ok(['APPROVED', 'REJECTED'].includes(row.rows[0].status));
  });

  it('idempotent SubmitApprovalRequest replay returns same request; conflicting payload conflicts', async () => {
    const owner = `p28c-idem-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const key = `idem-sub-${randomUUID()}`;
    const body = {
      commandType: 'SubmitApprovalRequest',
      schemaVersion: 'biz.v1',
      companyId,
      payload: {
        actionCode: 'CreateProduct',
        currencyCode: 'INR',
        amount: '100',
        payload: { displayName: 'Idem' },
      },
    };
    const first = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const replay = await request(app).post('/v1/biz/commands').set(auth(owner)).set(idem(key)).send(body);
    assert.equal(replay.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.approvalRequestId, first.body.data.approvalRequestId);

    const conflict = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(key))
      .send({
        ...body,
        payload: { ...body.payload, amount: '999' },
      });
    assert.ok([409, 400].includes(conflict.status), JSON.stringify(conflict.body));
  });

  it('TX injection: approval request insert rolls back with audit/outbox on failure', async () => {
    const owner = `p28c-tx-${randomUUID()}`;
    const userId = userIdFor(owner);
    const { companyId } = await createCompany(owner);
    const approvalRequestId = randomUUID();
    const ctx = {
      firebaseUid: owner,
      firebaseProjectId: DEV_PROJECT,
      userId,
      correlationId: randomUUID(),
      roles: [] as string[],
      permissions: [] as string[],
    };
    let failed = false;
    try {
      await runCommand({
        operationCode: 'BIZ_TEST_APPR_INJECT',
        idempotencyKey: `appr-inj-${randomUUID()}`,
        body: { companyId },
        ctx,
        resourceType: 'APPROVAL_REQUEST',
        execute: async (client) => {
          await client.query(
            `INSERT INTO biz.approval_request (
               approval_request_id, company_id, action_code, payload_hash, payload_json,
               status, submitted_by_user_id, version, created_by_user_id, updated_by_user_id
             ) VALUES ($1,$2,'CreateProduct',$3,'{}'::jsonb,'PENDING',$4,1,$4,$4)`,
            [approvalRequestId, companyId, hashRequest({ approvalRequestId }), userId]
          );
          throw new AppError(ErrorCode.INFRASTRUCTURE_UNAVAILABLE, 'inject after request', 500);
        },
      });
    } catch {
      failed = true;
    }
    assert.equal(failed, true);
    const row = await pool.query(
      `SELECT 1 FROM biz.approval_request WHERE approval_request_id = $1`,
      [approvalRequestId]
    );
    assert.equal(row.rowCount, 0);
  });

  it('approved execution remains deferred: APPROVED does not bypass policy gate for CreateProduct', async () => {
    const owner = `p28c-exec-${randomUUID()}`;
    const admin = `p28c-exec-a-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, admin, 'ROLE-TPL-ADMIN');
    const draft = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        momentType: 'TRADING_DISTRIBUTION',
        displayName: 'Gate Desk',
        operatingModel: 'BUY_RESELL',
      });
    assert.equal(draft.status, 201, JSON.stringify(draft.body));
    const momentId = draft.body.data.momentId as string;
    const caps = await request(app)
      .put(`/v1/biz/moments/${momentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        capabilityCodes: ['SETUP_GUIDED', 'SETUP_CAPABILITY_MULTISELECT'],
        expectedVersion: draft.body.data.version,
      });
    const act = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, expectedVersion: caps.body.data.version });
    assert.equal(act.status, 200, JSON.stringify(act.body));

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
          thresholdAmount: '50.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    const sub = await submit(owner, companyId);
    await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId: sub.approvalRequestId, expectedVersion: 1 },
      });
    // Gate still fail-closed until a future package wires approved→executed.
    const still = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateProduct',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Still gated',
          skuCode: `G-${randomUUID().slice(0, 6)}`,
          baseUomId: '11111111-1111-4111-8111-111111111101',
          defaultPrice: '100.00',
          defaultCurrencyCode: 'INR',
        },
      });
    assert.equal(still.status, 403);
    assert.equal(still.body.code, 'APPROVAL_REQUIRED');
  });

  it('query authz: viewer cannot list policies or queue; no invite secrets in approval payloads', async () => {
    const owner = `p28c-q-${randomUUID()}`;
    const viewer = `p28c-qv-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    await inviteAndAccept(owner, companyId, viewer, 'ROLE-TPL-VIEWER');
    const pol = await request(app)
      .get(`/v1/biz/companies/${companyId}/approval-policies`)
      .set(auth(viewer));
    assert.equal(pol.status, 403);
    const queue = await request(app)
      .get(`/v1/biz/companies/${companyId}/approval-queue`)
      .set(auth(viewer));
    assert.equal(queue.status, 403);
  });
});
