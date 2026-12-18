/**
 * AMD-INV-001 / FIN-H — Authoritative risk facts + real approved Finance execution.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { enableCompanyAccounts } from '../src/modules/biz/financial-accounts.ts';
import { classifyCommandRisk } from '../src/modules/biz/risk-classification.ts';
import { resolveAuthoritativeRiskFacts, rejectClientRiskFactSupply } from '../src/modules/biz/risk-facts.ts';
import { executeApprovedCommand } from '../src/modules/biz/approved-execution.ts';
import type { RequestContext } from '../src/platform/request-context/context.ts';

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

async function setupOpeningContext(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Risk Facts Co', baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const companyId = created.body.data.companyId as string;
  const version = created.body.data.version as number;

  const cutover = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: version },
    });
  assert.equal(cutover.status, 200, JSON.stringify(cutover.body));

  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'Trading' });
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

  const actor = (
    await pool.query<{ user_id: string }>(
      `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
      [companyId]
    )
  ).rows[0]!.user_id;

  await withTransaction((c) =>
    enableCompanyAccounts(c, {
      companyId,
      accountCodes: ['CASH', 'BANK', 'EQUITY'],
      actorUserId: actor,
    })
  );

  return { companyId, momentId, actorUserId: actor };
}

describe('FIN-H authoritative risk facts + approved Finance execution', () => {
  before(async () => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('rejects client-supplied risk eligibility facts', () => {
    assert.throws(() => rejectClientRiskFactSupply({ eligiblePositiveAmount: true }));
  });

  it('resolves opening cash facts and classifies MEDIUM without client flags', async () => {
    const owner = `rf-open-${randomUUID()}`;
    const { companyId, momentId } = await setupOpeningContext(owner);
    const payload = {
      companyId,
      momentId,
      balanceStatus: 'AMOUNT',
      amount: '100.00',
      currencyCode: 'INR',
    };
    const resolved = await withTransaction((client) =>
      resolveAuthoritativeRiskFacts(client, ctxFor(owner), {
        commandId: 'RecordOpeningCash',
        companyId,
        payload,
      })
    );
    assert.equal(resolved.facts.eligiblePositiveAmount, true);
    const risk = classifyCommandRisk({
      commandId: 'RecordOpeningCash',
      companyId,
      facts: resolved.facts,
    });
    assert.equal(risk.status, 'CLASSIFIED');
    if (risk.status === 'CLASSIFIED') assert.equal(risk.evidence.result, 'MEDIUM');
  });

  it('SubmitApprovalRequest snapshots risk facts; approve + execute runs real RecordOpeningCash', async () => {
    const owner = `rf-exec-${randomUUID()}`;
    const approver = `rf-exec-a-${randomUUID()}`;
    const { companyId, momentId } = await setupOpeningContext(owner);

    await inviteAccept(owner, companyId, approver, 'ROLE-TPL-ADMIN');

    const policy = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'RecordOpeningCash',
          currencyCode: 'INR',
          riskClass: 'MEDIUM',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(policy.status, 200, JSON.stringify(policy.body));

    const openingPayload = {
      companyId,
      momentId,
      balanceStatus: 'AMOUNT',
      amount: '250.00',
      currencyCode: 'INR',
    };

    const blocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: openingPayload,
      });
    assert.equal(blocked.status, 403, JSON.stringify(blocked.body));
    assert.equal(blocked.body.code, 'APPROVAL_REQUIRED');

    const submit = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          actionCode: 'RecordOpeningCash',
          targetCommandId: 'RecordOpeningCash',
          currencyCode: 'INR',
          amount: '250.00',
          payload: openingPayload,
        },
      });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    const approvalRequestId = submit.body.data.approvalRequestId as string;
    const ver = submit.body.data.version as number;

    const meta = await pool.query<{ payload_json: { _approvalMeta?: { riskClassification?: { status?: string; result?: string } } } }>(
      `SELECT payload_json FROM biz.approval_request WHERE approval_request_id=$1`,
      [approvalRequestId]
    );
    const riskSnap = meta.rows[0]?.payload_json?._approvalMeta?.riskClassification;
    assert.equal(riskSnap?.status, 'CLASSIFIED');
    assert.equal(riskSnap?.result, 'MEDIUM');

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

    const executed = await withTransaction((client) =>
      executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
    );
    assert.equal(executed.status, 'COMMITTED');
    assert.ok(executed.resourceId);

    const evidence = await pool.query(
      `SELECT status FROM biz.opening_account_evidence WHERE company_id=$1 AND status='AMOUNT'`,
      [companyId]
    );
    assert.equal(evidence.rowCount, 1);

    const replay = await withTransaction((client) =>
      executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
    );
    assert.equal(replay.idempotentReplay, true);
  });

  it('blocks approved execution when requester membership is revoked', async () => {
    const owner = `rf-rev-${randomUUID()}`;
    const approver = `rf-rev-a-${randomUUID()}`;
    const { companyId, momentId } = await setupOpeningContext(owner);

    await inviteAccept(owner, companyId, approver, 'ROLE-TPL-ADMIN');

    await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          actionCode: 'RecordOpeningCash',
          currencyCode: 'INR',
          riskClass: 'MEDIUM',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });

    const submit = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          actionCode: 'RecordOpeningCash',
          targetCommandId: 'RecordOpeningCash',
          currencyCode: 'INR',
          amount: '10.00',
          payload: {
            companyId,
            momentId,
            balanceStatus: 'AMOUNT',
            amount: '10.00',
            currencyCode: 'INR',
          },
        },
      });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    const approvalRequestId = submit.body.data.approvalRequestId as string;
    const ver = submit.body.data.version as number;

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

    const members = await pool.query<{ user_id: string; role_code: string; membership_id: string; version: string }>(
      `SELECT user_id, role_code, membership_id, version::text FROM biz.company_membership WHERE company_id=$1`,
      [companyId]
    );
    const ownerRow = members.rows.find((r) => r.role_code.includes('OWNER'))!;
    const approverId = members.rows.find((r) => r.user_id !== ownerRow.user_id)!.user_id;

    // Soft-revoke requester (owner) membership status for precheck.
    await pool.query(
      `UPDATE biz.company_membership SET status='REVOKED' WHERE company_id=$1 AND user_id=$2`,
      [companyId, ownerRow.user_id]
    );

    await assert.rejects(
      () =>
        withTransaction((client) =>
          executeApprovedCommand(client, ctxFor(approverId), { companyId, approvalRequestId })
        ),
      (e: unknown) =>
        e instanceof Error &&
        'details' in e &&
        (e as { details?: { reasonCode?: string } }).details?.reasonCode === 'REQUESTER_REVOKED'
    );

    // Restore for DB cleanliness of subsequent tests in same suite if any share DB state.
    await pool.query(
      `UPDATE biz.company_membership SET status='ACTIVE' WHERE company_id=$1 AND user_id=$2`,
      [companyId, ownerRow.user_id]
    );
  });
});
