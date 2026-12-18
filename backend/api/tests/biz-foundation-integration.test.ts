/**
 * WP-P2.10 — Consolidated foundation integration (P2 exit gate).
 *
 * End-to-end journeys over real /v1/biz routes + shared command TX boundaries.
 * Disposable PG required. Isolated Redis for outbox publish checks.
 * Does not implement finance/inventory/industry engines.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.REDIS_URL =
  process.env.MOMENTRA_TEST_REDIS_URL ?? 'redis://127.0.0.1:56379/15';
process.env.BIZ_OUTBOX_TEST_CONSUMER = '1';
process.env.BIZ_WORKERS_PRODUCTION_ENABLED = '0';
process.env.BIZ_SCHEDULERS_ENABLED = '0';

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import {
  BIZ_CANONICAL_MOMENT_TYPES,
  BIZ_WORK_PACKAGE,
  P28_IMPLEMENTED_COMMANDS,
  bizFoundationEventInventory,
  bizWorkerActivationStatus,
  forbiddenCapabilitiesForType,
} from '../src/modules/biz';
import { CANONICAL_PERMISSION_IDS } from '../src/modules/biz/authz/permissions';
import { CANONICAL_ROLE_TEMPLATE_IDS } from '../src/modules/biz/authz/role-templates';
import { AUTHZ_POLICY_ID } from '../src/modules/biz/authz/permissions';
import { claimOutboxBatch, dispatchOneOutboxEvent } from '../src/platform/queue/outbox-dispatch';
import { closeQueues, OUTBOX_QUEUE_NAME } from '../src/platform/queue/outbox-queue';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { closePool, getPool } from '../src/platform/database/pool';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client';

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

async function createCompany(ownerUid: string, name: string) {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string; version: number };
}

async function createDraft(
  ownerUid: string,
  companyId: string,
  body: Record<string, unknown>
) {
  return request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send(body);
}

async function activateMoment(ownerUid: string, companyId: string, momentId: string, version?: number) {
  return request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(ownerUid))
    .set(idem())
    .send({ companyId, ...(version != null ? { expectedVersion: version } : {}) });
}

describe('WP-P2.10 foundation integration gate', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
    enableRedisForTests();
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    assert.equal(OUTBOX_QUEUE_NAME, 'momentra-outbox');
  });

  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('INT inventory: 63 commands, 39+24+1 events, 11 roles, 48 perms, workers off', async () => {
    const foundation = await request(app).get('/v1/biz/foundation');
    assert.equal(foundation.status, 200);
    assert.equal(foundation.body.workPackage, 'AMD-D12-001');
    assert.equal(foundation.body.status, 'D12_JOURNAL_SCAFFOLDING');
    assert.equal(foundation.body.operationalCommandsRegistered, 65);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 65);
    assert.deepEqual(foundation.body.operationalCommands, [...P28_IMPLEMENTED_COMMANDS]);
    assert.equal(foundation.body.financialEndpointsRegistered, 0);
    assert.equal(foundation.body.inventoryEndpointsRegistered, 0);
    assert.equal(foundation.body.workersRegistered, 0);
    assert.equal(foundation.body.schedulersRegistered, 0);
    assert.equal(foundation.body.emergencyAccessEnabled, false);
    assert.equal(foundation.body.emergencyExportDatasets, 0);

    const inv = bizFoundationEventInventory();
    assert.equal(inv.freezeRegisteredBridge, 39);
    assert.equal(inv.extensionEvidence, 24);
    assert.equal(inv.securityAudit, 1);
    assert.equal(CANONICAL_ROLE_TEMPLATE_IDS.length, 11);
    assert.equal(CANONICAL_PERMISSION_IDS.length, 48);
    assert.equal(AUTHZ_POLICY_ID, 'AUTHZ-EVAL-01');
    assert.equal(bizWorkerActivationStatus().productionWorkersEnabled, false);
    assert.equal(bizWorkerActivationStatus().schedulersEnabled, false);
    assert.equal(BIZ_CANONICAL_MOMENT_TYPES.length, 5);
  });

  it('INT-ATC-001/002: company workspace journey + multi-company isolation', async () => {
    const owner = `p210-co-${randomUUID().slice(0, 8)}`;
    const member = `p210-mem-${randomUUID().slice(0, 8)}`;
    const stranger = `p210-str-${randomUUID().slice(0, 8)}`;

    const a = await createCompany(owner, 'Alpha Co');
    const b = await createCompany(owner, 'Beta Co');

    const list = await request(app).get('/v1/biz/companies').set(auth(owner));
    assert.equal(list.status, 200, JSON.stringify(list.body));
    const companies = (list.body.data?.companies ??
      list.body.data?.items ??
      list.body.data) as Array<{ companyId: string }>;
    assert.ok(Array.isArray(companies), JSON.stringify(list.body));
    const ids = companies.map((c) => c.companyId);
    assert.ok(ids.includes(a.companyId));
    assert.ok(ids.includes(b.companyId));

    const settings = await request(app)
      .patch(`/v1/biz/companies/${a.companyId}/settings`)
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Alpha Renamed', expectedVersion: a.version });
    assert.equal(settings.status, 200, JSON.stringify(settings.body));

    const invite = await request(app)
      .post(`/v1/biz/companies/${a.companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-VIEWER' });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));
    const inviteCode = invite.body.data.inviteCode as string;
    assert.ok(inviteCode);
    // Secret must not echo as hash-looking storage field in response beyond inviteCode plaintext once
    assert.equal(invite.body.data.inviteCodeHash, undefined);

    const accept = await request(app)
      .post(`/v1/biz/company-invites/${inviteCode}/accept`)
      .set(auth(member))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, JSON.stringify(accept.body));

    const cross = await request(app)
      .post(`/v1/biz/companies/${a.companyId}/setup-drafts`)
      .set(auth(stranger))
      .set(idem())
      .send({
        momentType: 'TRADING_DISTRIBUTION',
        displayName: 'Leak',
        operatingModel: 'OWN_STOCK',
        accessMode: 'COMPANY',
      });
    assert.ok([403, 404].includes(cross.status));

    const betaLeak = await request(app)
      .post(`/v1/biz/companies/${b.companyId}/setup-drafts`)
      .set(auth(member))
      .set(idem())
      .send({
        momentType: 'TRADING_DISTRIBUTION',
        displayName: 'Should Fail',
        operatingModel: 'OWN_STOCK',
        accessMode: 'COMPANY',
      });
    assert.ok([403, 404].includes(betaLeak.status));

    // Last-owner protection: sole owner cannot revoke self
    const selfRevoke = await request(app)
      .post(`/v1/biz/companies/${b.companyId}/access/revoke`)
      .set(auth(owner))
      .set(idem())
      .send({ membershipId: b.membershipId, reason: 'self' });
    assert.ok([400, 403, 409].includes(selfRevoke.status), JSON.stringify(selfRevoke.body));
  });

  it('INT-ATC-003/004: five Moment types lifecycle + retail/own-campaign forbids', async () => {
    const owner = `p210-mt-${randomUUID().slice(0, 8)}`;
    const { companyId } = await createCompany(owner, 'Moment Types Co');

    const specs: Array<{
      momentType: (typeof BIZ_CANONICAL_MOMENT_TYPES)[number];
      operatingModel: string;
      displayName: string;
    }> = [
      { momentType: 'TRADING_DISTRIBUTION', operatingModel: 'OWN_STOCK', displayName: 'TD' },
      { momentType: 'MANUFACTURING', operatingModel: 'STANDARD', displayName: 'MFG' },
      { momentType: 'RETAIL_STORE', operatingModel: 'STORE', displayName: 'Retail' },
      { momentType: 'CLIENT_CAMPAIGN', operatingModel: 'CLIENT', displayName: 'Client' },
      { momentType: 'OWN_BUSINESS_CAMPAIGN', operatingModel: 'OWN_BUSINESS', displayName: 'Own' },
    ];

    const moments: Array<{ momentId: string; momentType: string; version: number }> = [];
    for (const spec of specs) {
      const draft = await createDraft(owner, companyId, {
        ...spec,
        accessMode: 'COMPANY',
        setupConfig: { step: 'identity' },
      });
      assert.equal(draft.status, 201, JSON.stringify(draft.body));
      const momentId = draft.body.data.momentId as string;
      let version = draft.body.data.version as number;

      const upd = await request(app)
        .patch(`/v1/biz/moments/${momentId}/setup`)
        .set(auth(owner))
        .set(idem())
        .send({
          companyId,
          displayName: `${spec.displayName} Updated`,
          setupConfig: { step: 'ready' },
          expectedVersion: version,
        });
      assert.equal(upd.status, 200, JSON.stringify(upd.body));
      version = upd.body.data.version as number;

      const caps = await request(app)
        .put(`/v1/biz/moments/${momentId}/capabilities`)
        .set(auth(owner))
        .set(idem())
        .send({ companyId, capabilityCodes: ['SETUP_GUIDED'] });
      assert.ok([200, 201].includes(caps.status), JSON.stringify(caps.body));

      const act = await activateMoment(owner, companyId, momentId);
      assert.equal(act.status, 200, JSON.stringify(act.body));
      assert.equal(act.body.data.lifecycleStatus, 'ACTIVE');
      moments.push({
        momentId,
        momentType: spec.momentType,
        version: act.body.data.version as number,
      });
    }

    // Retail forbid customer/PO orders
    const retail = moments.find((m) => m.momentType === 'RETAIL_STORE')!;
    assert.ok([...forbiddenCapabilitiesForType('RETAIL_STORE')].includes('QA_CUSTOMER_ORDER'));
    const forbidRetail = await request(app)
      .put(`/v1/biz/moments/${retail.momentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: ['QA_CUSTOMER_ORDER'] });
    assert.equal(forbidRetail.status, 400);

    const own = moments.find((m) => m.momentType === 'OWN_BUSINESS_CAMPAIGN')!;
    const forbidOwn = await request(app)
      .put(`/v1/biz/moments/${own.momentId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: ['MKT_CLIENT_INVOICE'] });
    assert.equal(forbidOwn.status, 400);

    // Close → Reopen (persistent) → no Close from REOPENED; Archive terminal
    const td = moments.find((m) => m.momentType === 'TRADING_DISTRIBUTION')!;
    const closed = await request(app)
      .post(`/v1/biz/moments/${td.momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'CloseMoment' });
    assert.equal(closed.status, 200, JSON.stringify(closed.body));
    assert.equal(closed.body.data.lifecycleStatus, 'CLOSED');

    const reopened = await request(app)
      .post(`/v1/biz/moments/${td.momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ReopenMoment' });
    assert.equal(reopened.status, 200, JSON.stringify(reopened.body));
    assert.equal(reopened.body.data.lifecycleStatus, 'REOPENED');

    const actions = await request(app)
      .get(`/v1/biz/moments/${td.momentId}/available-actions`)
      .set(auth(owner))
      .query({ companyId });
    assert.equal(actions.status, 200);
    const life = actions.body.data.permittedLifecycleActions as string[];
    assert.ok(life.includes('UpdateAuthorizedMomentSettings'));
    assert.equal(life.includes('CloseMoment'), false);
    assert.equal(life.includes('ArchiveMoment'), false);

    // Unsupported type
    const bad = await createDraft(owner, companyId, {
      momentType: 'RESTAURANT',
      displayName: 'Nope',
      operatingModel: 'STORE',
    });
    assert.equal(bad.status, 400);
  });

  it('master data journey: product/material/party/location/channel without stock/finance', async () => {
    const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
    const SYSTEM_UOM_KG = '11111111-1111-4111-8111-111111111102';
    const owner = `p210-md-${randomUUID().slice(0, 8)}`;
    const { companyId } = await createCompany(owner, 'Master Co');
    const draft = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Masters Moment',
      operatingModel: 'OWN_STOCK',
      accessMode: 'COMPANY',
    });
    assert.equal(draft.status, 201);
    const momentId = draft.body.data.momentId as string;
    await activateMoment(owner, companyId, momentId);

    const t0 = performance.now();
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
          displayName: 'Widget',
          skuCode: `SKU-${randomUUID().slice(0, 6)}`,
          productKind: 'FINISHED',
          baseUomId: SYSTEM_UOM_PCS,
          defaultPrice: '10.00',
          defaultCurrencyCode: 'INR',
        },
      });
    assert.equal(product.status, 200, JSON.stringify(product.body));
    assert.equal(product.body.data.postsFinancial, false);
    assert.equal(product.body.data.postsInventory, false);
    const productMs = performance.now() - t0;

    const material = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateMaterial',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          displayName: 'Steel',
          skuCode: `MAT-${randomUUID().slice(0, 6)}`,
          baseUomId: SYSTEM_UOM_KG,
        },
      });
    assert.equal(material.status, 200, JSON.stringify(material.body));

    const customer = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateCustomer',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { displayName: 'Acme Buyer' },
      });
    assert.equal(customer.status, 200, JSON.stringify(customer.body));

    const location = await request(app)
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
    assert.equal(location.status, 200, JSON.stringify(location.body));

    const channel = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateChannel',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { displayName: 'Walk-in', channelCode: `CH-${randomUUID().slice(0, 4)}` },
      });
    assert.equal(channel.status, 200, JSON.stringify(channel.body));

    // Master create must not create stock rows (inventory tables may exist from WP-P4.2).
    for (const t of ['inventory_balance', 'stock_balance']) {
      const exists = await pool.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema='biz' AND table_name=$1`,
        [t]
      );
      if (exists.rowCount) {
        const c = await pool.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n FROM biz.${t} WHERE company_id = $1`,
          [companyId]
        );
        assert.equal(c.rows[0]!.n, '0', `unexpected ${t} rows after master create`);
      }
    }
    assert.ok(productMs < 5000, `CreateProduct took ${productMs}ms`);
  });

  it('INT-ATC-005/006/007: idempotent create + conflicting payload + atomic event/outbox', async () => {
    const owner = `p210-idem-${randomUUID().slice(0, 8)}`;
    const key = `idem-p210-${randomUUID()}`;
    const a = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem(key))
      .send({ displayName: 'Idem Co' });
    assert.equal(a.status, 201);
    const b = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem(key))
      .send({ displayName: 'Idem Co' });
    assert.equal(b.status, 201);
    assert.equal(a.body.data.companyId, b.body.data.companyId);

    const conflict = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem(key))
      .send({ displayName: 'Different Payload' });
    assert.ok([409, 400].includes(conflict.status), JSON.stringify(conflict.body));

    const companyId = a.body.data.companyId as string;
    const events = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.domain_event
       WHERE aggregate_id = $1 AND event_name = 'CompanyCreated'`,
      [companyId]
    );
    assert.equal(events.rows[0]!.n, '1');
    const outbox = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM events.outbox_event oe
       JOIN events.domain_event de ON de.domain_event_id = oe.domain_event_id
       WHERE de.aggregate_id = $1 AND de.event_name = 'CompanyCreated'`,
      [companyId]
    );
    assert.equal(outbox.rows[0]!.n, '1');
  });

  it('approval lifecycle: configure → submit → approve; approved≠executed; engines fail-closed', async () => {
    const owner = `p210-ap-${randomUUID().slice(0, 8)}`;
    const approver = `p210-apr-${randomUUID().slice(0, 8)}`;
    const { companyId } = await createCompany(owner, 'Approval Co');

    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-ADMIN' });
    assert.equal(invite.status, 201);
    const accept = await request(app)
      .post(`/v1/biz/company-invites/${invite.body.data.inviteCode}/accept`)
      .set(auth(approver))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200);

    const policy = await request(app)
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
    assert.equal(policy.status, 200, JSON.stringify(policy.body));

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
          amount: '250.00',
          payload: { displayName: 'Needs approval' },
        },
      });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    const approvalRequestId = submit.body.data.approvalRequestId as string;
    assert.ok(approvalRequestId);

    const self = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: 1 },
      });
    assert.equal(self.status, 403);

    const approved = await request(app)
      .post('/v1/biz/commands')
      .set(auth(approver))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId, expectedVersion: 1, decisionNote: 'ok' },
      });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.data.status, 'APPROVED');

    const engine = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ApproveOrReleaseProductionPlan',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { approvalRequestId },
      });
    assert.ok([400, 403, 422, 501].includes(engine.status));
  });

  it('outbox publish path for committed foundation event (shared momentra-outbox)', async () => {
    enableRedisForTests();
    const owner = `p210-ob-${randomUUID().slice(0, 8)}`;
    const { companyId } = await createCompany(owner, 'Outbox Co');
    const pending = await pool.query<{
      outbox_event_id: string;
      domain_event_id: string;
      topic_code: string;
      partition_key: string | null;
    }>(
      `SELECT oe.outbox_event_id, oe.domain_event_id, oe.topic_code, oe.partition_key
       FROM events.outbox_event oe
       JOIN events.domain_event de ON de.domain_event_id = oe.domain_event_id
       WHERE de.aggregate_id = $1 AND oe.status = 'PENDING'
       ORDER BY oe.created_at DESC LIMIT 1`,
      [companyId]
    );
    assert.equal(pending.rows.length, 1);
    await pool.query(
      `UPDATE events.outbox_event
       SET status='PROCESSING', locked_by='p210-worker', locked_at=now(),
           attempt_count = attempt_count + 1
       WHERE outbox_event_id = $1`,
      [pending.rows[0]!.outbox_event_id]
    );
    const result = await dispatchOneOutboxEvent(pending.rows[0]!, { workerId: 'p210-worker' });
    assert.equal(result.outcome, 'published');
    const claimed = await claimOutboxBatch(1, 'p210-other');
    assert.equal(
      claimed.some((r) => r.outbox_event_id === pending.rows[0]!.outbox_event_id),
      false
    );
  });

  it('database catalog: 52 biz tables (47 + V128 AMD-INT-001); V103=0; PUBLIC revoke; V106–V128 present', async () => {
    const tables = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_type = 'BASE TABLE'`
    );
    assert.equal(tables.rows[0]!.n, '52');

    const v103 = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM momentra_migration_ledger
       WHERE migration_file ILIKE '%V103%'`
    );
    assert.equal(v103.rows[0]!.n, '0');

    const migs = await pool.query<{ migration_file: string }>(
      `SELECT migration_file FROM momentra_migration_ledger
       WHERE migration_file ~ 'V10[6-9]|V1[12][0-9]'
       ORDER BY migration_file`
    );
    const names = migs.rows.map((r) => r.migration_file);
    for (const need of [
      'V106__biz_schema_foundation.sql',
      'V107__biz_tenant_foundation_tables.sql',
      'V108__biz_moment_lifecycle_setup.sql',
      'V109__biz_master_data_foundation.sql',
      'V110__biz_command_idempotency_extension.sql',
      'V111__biz_approval_foundation.sql',
      'V112__biz_approval_d12_policy_dimensions.sql',
      'V113__biz_journal_foundation.sql',
      'V114__biz_financial_accounts_foundation.sql',
      'V115__biz_obligation_foundation.sql',
      'V116__biz_opening_accounting_amd_fin_001.sql',
      'V117__biz_settlement_foundation.sql',
      'V118__biz_amd_fin_002_accounts_opening_cash_bank.sql',
      'V119__biz_advance_foundation.sql',
      'V120__biz_tax_infrastructure.sql',
      'V121__biz_fx_snapshot.sql',
      'V122__biz_correction_foundation.sql',
      'V123__biz_inventory_movement_ledger.sql',
      'V124__biz_cost_layer_and_inventory_accounts.sql',
      'V125__biz_stock_reservation.sql',
      'V126__biz_order_quotation_commitments.sql',
      'V127__biz_stock_transfer.sql',
      'V128__biz_amd_int_001_shared_engine_accounts.sql',
    ]) {
      assert.ok(names.some((n) => n.includes(need.replace('.sql', '')) || n === need), need);
    }

    // AMD-D12-001 typed dimension columns present
    const d12 = await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='approval_threshold_rule'
         AND column_name IN ('threshold_quantity','quantity_uom_id','role_template_id','location_id','risk_class')`
    );
    assert.equal(d12.rows.length, 5);
  });

  it('API surface: /v1/biz + /api/v1/biz stay fail-closed; production /v1/business remains mounted', async () => {
    const a = await request(app).get('/v1/biz/foundation');
    const b = await request(app).get('/api/v1/biz/foundation');
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    assert.equal(a.body.workPackage, b.body.workPackage);
    assert.equal(a.body.runtimeEnabled, false);

    const production = await request(app).get('/v1/business/moments');
    assert.notEqual(production.status, 501);
  });
});
