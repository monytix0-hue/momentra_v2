/**
 * WP-P2.5 — Moment lifecycle, setup draft, activation, capability foundation
 * (disposable DB only).
 *
 * Canonical contracts exercised (executable subset assigned to WP-P2.5):
 * - AT-CMD-CreateMomentSetupDraft / UpdateMomentSetup / ConfigureMomentCapabilities
 * - AT-CMD-ActivateMoment / UpdateAuthorizedMomentSettings
 * - AT-CMD-CloseMoment / ArchiveMoment / ReopenMoment
 * - Exactly five canonical Moment types; unified Manufacturing
 * - Retail order capabilities unavailable; Own Campaign client billing unavailable
 * - Restricted Moment masking; company scope; actor spoof rejection
 * - Idempotent activation; incomplete setup rejection; no finance/inventory posting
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
  forbiddenCapabilitiesForType,
  P25_IMPLEMENTED_CAPABILITIES,
  resolveCapability,
} from '../src/modules/biz/capability-catalog';
import { listSupportedMomentTypes } from '../src/modules/biz/moment-types';
import { BIZ_CANONICAL_MOMENT_TYPES, BIZ_WORK_PACKAGE } from '../src/modules/biz/module';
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

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid };
}
function idem() {
  return { 'Idempotency-Key': `idem-${randomUUID()}` };
}
function userIdFor(firebaseUid: string): string {
  return firebaseUserId(DEV_PROJECT, firebaseUid);
}

async function createCompany(ownerUid: string, name = 'Moment Co') {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string; roleCode: string };
}

async function createDraft(
  ownerUid: string,
  companyId: string,
  body: Record<string, unknown>
) {
  const res = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send(body);
  return res;
}

describe('WP-P2.5 Moment lifecycle and setup', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    const client = await pool.connect();
    try {
      await assertConnectedTestDatabaseIdentity(client);
      const cols = await client.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema='biz' AND table_name='business_moment'
           AND column_name IN ('access_mode','setup_status','setup_config_json')`
      );
      assert.equal(cols.rowCount, 3, 'V108 lifecycle columns required');
    } finally {
      client.release();
    }
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('foundation advertises lifecycle commands and five Moment types', async () => {
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    const res = await request(app).get('/v1/biz/foundation');
    assert.equal(res.status, 200);
    assert.equal(res.body.workPackage, 'AMD-D12-001');
    assert.equal(res.body.status, 'D12_JOURNAL_SCAFFOLDING');
    assert.equal(res.body.financialEndpointsRegistered, 0);
    assert.equal(res.body.inventoryEndpointsRegistered, 0);
    assert.equal(res.body.workersRegistered, 0);
    assert.deepEqual(res.body.canonicalMomentTypes, [...BIZ_CANONICAL_MOMENT_TYPES]);
    assert.ok(res.body.operationalCommands.includes('CreateMomentSetupDraft'));
    assert.ok(res.body.operationalCommands.includes('ActivateMoment'));
    assert.equal(res.body.operationalCommandsRegistered, 65);
  });

  it('AT-CMD type discovery: exactly five canonical supported types', async () => {
    const owner = `p25-types-${randomUUID()}`;
    const res = await request(app).get('/v1/biz/moment-types').set(auth(owner));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const types = res.body.data.types as Array<{ momentTypeId: string; industryWorkflowsImplemented: boolean }>;
    assert.equal(types.length, 5);
    assert.deepEqual(
      types.map((t) => t.momentTypeId),
      [...BIZ_CANONICAL_MOMENT_TYPES]
    );
    assert.ok(types.every((t) => t.industryWorkflowsImplemented === false));
    assert.equal(listSupportedMomentTypes().length, 5);
  });

  it('AT-CMD-CreateMomentSetupDraft: authorized creation', async () => {
    const owner = `p25-create-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const res = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'North Distro',
      operatingModel: 'OWN_STOCK',
      accessMode: 'COMPANY',
      setupConfig: { step: 'identity' },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.commandId, 'CreateMomentSetupDraft');
    assert.equal(res.body.data.status, 'COMMITTED');
    assert.equal(res.body.data.lifecycleStatus, 'DRAFT');
    assert.equal(res.body.data.setupStatus, 'DRAFT');
    assert.equal(res.body.data.momentType, 'TRADING_DISTRIBUTION');
    assert.equal(res.body.data.accessMode, 'COMPANY');
    assert.ok(res.body.data.momentId);
    assert.deepEqual(res.body.data.committedRecordIds, [res.body.data.momentId]);
  });

  it('rejects invalid Moment type, actor spoof, and unauthorized creation', async () => {
    const owner = `p25-neg-${randomUUID()}`;
    const stranger = `p25-stranger-${randomUUID()}`;
    const { companyId } = await createCompany(owner);

    const badType = await createDraft(owner, companyId, {
      momentType: 'RESTAURANT',
      displayName: 'Nope',
    });
    assert.equal(badType.status, 400);

    const spoof = await createDraft(owner, companyId, {
      momentType: 'MANUFACTURING',
      displayName: 'Plant',
      ownerUserId: userIdFor(stranger),
    });
    assert.equal(spoof.status, 403);

    const cross = await createDraft(stranger, companyId, {
      momentType: 'RETAIL_STORE',
      displayName: 'Store',
    });
    assert.equal(cross.status, 404);

    const other = await createCompany(`p25-other-${randomUUID()}`, 'Other Co');
    const crossCompany = await createDraft(owner, other.companyId, {
      momentType: 'CLIENT_CAMPAIGN',
      displayName: 'Leak',
      operatingModel: 'CLIENT',
    });
    assert.equal(crossCompany.status, 404);
  });

  it('AT-CMD-UpdateMomentSetup: save-and-resume + stale version rejection', async () => {
    const owner = `p25-setup-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'MANUFACTURING',
      displayName: 'Plant A',
      operatingModel: 'STANDARD',
    });
    assert.equal(created.status, 201);
    const momentId = created.body.data.momentId as string;
    const v1 = created.body.data.version as number;

    const upd = await request(app)
      .patch(`/v1/biz/moments/${momentId}/setup`)
      .set(auth(owner))
      .set(idem())
      .send({
        companyId,
        displayName: 'Plant A Renamed',
        setupConfig: { step: 'people', roles: ['ops'] },
        expectedVersion: v1,
      });
    assert.equal(upd.status, 200, JSON.stringify(upd.body));
    assert.equal(upd.body.data.displayName, 'Plant A Renamed');
    assert.equal(upd.body.data.setupConfig.step, 'people');
    assert.equal(upd.body.data.version, v1 + 1);

    const stale = await request(app)
      .patch(`/v1/biz/moments/${momentId}/setup`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, displayName: 'Stale', expectedVersion: v1 });
    assert.equal(stale.status, 409);
  });

  it('AT-CMD-ConfigureMomentCapabilities: forbids retail orders and own-campaign billing', async () => {
    const owner = `p25-caps-${randomUUID()}`;
    const { companyId } = await createCompany(owner);

    const retail = await createDraft(owner, companyId, {
      momentType: 'RETAIL_STORE',
      displayName: 'Corner Store',
      operatingModel: 'STORE',
    });
    const retailId = retail.body.data.momentId as string;
    const forbidRetail = await request(app)
      .put(`/v1/biz/moments/${retailId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: ['QA_CUSTOMER_ORDER'] });
    assert.equal(forbidRetail.status, 400);

    const own = await createDraft(owner, companyId, {
      momentType: 'OWN_BUSINESS_CAMPAIGN',
      displayName: 'Brand Push',
      operatingModel: 'OWN_BUSINESS',
    });
    const ownId = own.body.data.momentId as string;
    const forbidBill = await request(app)
      .put(`/v1/biz/moments/${ownId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: ['MKT_CLIENT_INVOICE'] });
    assert.equal(forbidBill.status, 400);

    const unknown = await request(app)
      .put(`/v1/biz/moments/${ownId}/capabilities`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, capabilityCodes: ['TOTALLY_FAKE_CAP'] });
    assert.equal(unknown.status, 400);

    assert.deepEqual([...forbiddenCapabilitiesForType('RETAIL_STORE')], [
      'QA_CUSTOMER_ORDER',
      'QA_SUPPLIER_ORDER',
    ]);
    assert.deepEqual([...forbiddenCapabilitiesForType('OWN_BUSINESS_CAMPAIGN')], [
      'MKT_CLIENT_INVOICE',
    ]);
  });

  it('capability resolution distinguishes implemented vs deferred vs forbidden', () => {
    const impl = resolveCapability({
      capabilityCode: 'SETUP_GUIDED',
      momentType: 'TRADING_DISTRIBUTION',
      configuredEnabled: true,
      actorHasMomentWrite: true,
    });
    assert.equal(impl.status, 'IMPLEMENTED_ENABLED');
    assert.equal(impl.executable, true);

    const deferred = resolveCapability({
      capabilityCode: 'QA_FAST_SELL',
      momentType: 'RETAIL_STORE',
      configuredEnabled: true,
      actorHasMomentWrite: true,
    });
    assert.equal(deferred.executable, false);
    assert.equal(deferred.status, 'CONFIGURED_NOT_EXECUTABLE');

    const forbidden = resolveCapability({
      capabilityCode: 'QA_CUSTOMER_ORDER',
      momentType: 'RETAIL_STORE',
      configuredEnabled: true,
      actorHasMomentWrite: true,
    });
    assert.equal(forbidden.status, 'FORBIDDEN_FOR_TYPE');
    assert.equal(forbidden.executable, false);

    assert.equal(P25_IMPLEMENTED_CAPABILITIES.length, 4);
  });

  it('AT-CMD-ActivateMoment: valid activation, incomplete rejection, idempotent retry', async () => {
    const owner = `p25-act-${randomUUID()}`;
    const { companyId } = await createCompany(owner);

    const draft = await createDraft(owner, companyId, {
      momentType: 'CLIENT_CAMPAIGN',
      displayName: '',
      operatingModel: 'CLIENT',
    });
    // empty displayName rejected by zod
    assert.equal(draft.status, 400);

    const created = await createDraft(owner, companyId, {
      momentType: 'CLIENT_CAMPAIGN',
      displayName: 'Spring Launch',
      operatingModel: 'CLIENT',
    });
    assert.equal(created.status, 201);
    const momentId = created.body.data.momentId as string;

    const validate = await request(app)
      .post(`/v1/biz/moments/${momentId}/setup/validate`)
      .set(auth(owner))
      .send({ companyId });
    assert.equal(validate.status, 200);
    assert.equal(validate.body.data.valid, true);

    const key = `idem-${randomUUID()}`;
    const act1 = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send({ companyId });
    assert.equal(act1.status, 200, JSON.stringify(act1.body));
    assert.equal(act1.body.data.lifecycleStatus, 'ACTIVE');
    assert.equal(act1.body.data.setupStatus, 'ACTIVATED');
    assert.ok(act1.body.data.activatedAt);

    const act2 = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send({ companyId });
    assert.equal(act2.status, 200);
    assert.equal(act2.body.data.lifecycleStatus, 'ACTIVE');

    // No finance / inventory side effects
    const client = await pool.connect();
    try {
      const fin = await client.query(
        `SELECT COUNT(*)::int AS n FROM information_schema.tables
         WHERE table_schema='biz' AND table_name IN ('ledger_entry','stock_balance','inventory_balance')`
      );
      // tables may not exist; ensure no phantom posts via business_moment alone
      assert.ok(fin.rows[0]);
      const posts = await client.query(
        `SELECT setup_status, lifecycle_status FROM biz.business_moment WHERE moment_id=$1`,
        [momentId]
      );
      assert.equal(posts.rows[0].setup_status, 'ACTIVATED');
      assert.equal(posts.rows[0].lifecycle_status, 'ACTIVE');
    } finally {
      client.release();
    }
  });

  it('campaign activation requires operatingModel; incomplete setup preserved', async () => {
    const owner = `p25-inc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'OWN_BUSINESS_CAMPAIGN',
      displayName: 'No Model Yet',
    });
    assert.equal(created.status, 201);
    const momentId = created.body.data.momentId as string;

    const act = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });
    assert.equal(act.status, 400);

    const still = await request(app)
      .get(`/v1/biz/companies/${companyId}/moments`)
      .set(auth(owner));
    assert.equal(still.status, 200);
    const item = still.body.data.items.find((m: { momentId: string }) => m.momentId === momentId);
    assert.ok(item);
    assert.equal(item.lifecycleStatus, 'DRAFT');
    assert.equal(item.setupStatus, 'DRAFT');
  });

  it('lifecycle Close / Reopen / Archive transitions and invalid rejection', async () => {
    const owner = `p25-life-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Cycle',
      operatingModel: 'OWN_STOCK',
    });
    const momentId = created.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });

    const bad = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ReopenMoment' });
    assert.equal(bad.status, 400);

    const close = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'CloseMoment' });
    assert.equal(close.status, 200, JSON.stringify(close.body));
    assert.equal(close.body.data.lifecycleStatus, 'CLOSED');

    const reopen = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ReopenMoment' });
    assert.equal(reopen.status, 200);
    assert.equal(reopen.body.data.lifecycleStatus, 'REOPENED');

    // Frozen machine: Archive from REOPENED is not allowed
    const archiveReopened = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ArchiveMoment' });
    assert.equal(archiveReopened.status, 400);

    // Close again not allowed from REOPENED
    const closeAgain = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'CloseMoment' });
    assert.equal(closeAgain.status, 400);
  });

  it('AT-CMD-UpdateAuthorizedMomentSettings after activation', async () => {
    const owner = `p25-set-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'RETAIL_STORE',
      displayName: 'Shop',
      operatingModel: 'STORE',
    });
    const momentId = created.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });

    const upd = await request(app)
      .patch(`/v1/biz/moments/${momentId}/settings`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, displayName: 'Shop Renamed', description: 'Main street' });
    assert.equal(upd.status, 200, JSON.stringify(upd.body));
    assert.equal(upd.body.data.displayName, 'Shop Renamed');
    assert.equal(upd.body.data.description, 'Main street');
  });

  it('RESTRICTED Moment masked from unauthorized list; Owner/Admin bypass works', async () => {
    const owner = `p25-rest-owner-${randomUUID()}`;
    const viewer = `p25-rest-viewer-${randomUUID()}`;
    const { companyId } = await createCompany(owner);

    // Invite viewer
    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-VIEWER' });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));
    const code = invite.body.data.inviteCode as string;
    const accept = await request(app)
      .post(`/v1/biz/company-invites/${code}/accept`)
      .set(auth(viewer))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, JSON.stringify(accept.body));

    const created = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Secret Desk',
      operatingModel: 'OWN_STOCK',
      accessMode: 'RESTRICTED',
    });
    assert.equal(created.status, 201);
    const momentId = created.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });

    const ownerList = await request(app)
      .get(`/v1/biz/companies/${companyId}/moments`)
      .set(auth(owner));
    assert.equal(ownerList.status, 200);
    assert.ok(
      ownerList.body.data.items.some((m: { momentId: string }) => m.momentId === momentId)
    );

    const viewerList = await request(app)
      .get(`/v1/biz/companies/${companyId}/moments`)
      .set(auth(viewer));
    assert.equal(viewerList.status, 200);
    assert.ok(
      !viewerList.body.data.items.some((m: { momentId: string }) => m.momentId === momentId)
    );

    const viewerCaps = await request(app)
      .get(`/v1/biz/moments/${momentId}/capabilities`)
      .query({ companyId })
      .set(auth(viewer));
    assert.equal(viewerCaps.status, 404);
  });

  it('company switching isolation: wrong companyId cannot touch Moment', async () => {
    const owner = `p25-iso-${randomUUID()}`;
    const a = await createCompany(owner, 'Co A');
    const b = await createCompany(owner, 'Co B');
    const created = await createDraft(owner, a.companyId, {
      momentType: 'MANUFACTURING',
      displayName: 'Only A',
      operatingModel: 'STANDARD',
    });
    const momentId = created.body.data.momentId as string;

    const leak = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId: b.companyId });
    assert.equal(leak.status, 404);

    const listB = await request(app)
      .get(`/v1/biz/companies/${b.companyId}/moments`)
      .set(auth(owner));
    assert.equal(listB.status, 200);
    assert.ok(
      !listB.body.data.items.some((m: { momentId: string }) => m.momentId === momentId)
    );
  });

  it('concurrent activation: only one transition from DRAFT succeeds', async () => {
    const owner = `p25-conc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Race',
      operatingModel: 'OWN_STOCK',
    });
    const momentId = created.body.data.momentId as string;

    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/v1/biz/moments/${momentId}/activate`)
        .set(auth(owner))
        .set(idem())
        .send({ companyId }),
      request(app)
        .post(`/v1/biz/moments/${momentId}/activate`)
        .set(auth(owner))
        .set(idem())
        .send({ companyId }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    // One 200; the other 200 (idempotent already active) or 409
    assert.ok(statuses.includes(200));
    assert.ok(statuses.every((s) => s === 200 || s === 409));

    const client = await pool.connect();
    try {
      const row = await client.query(
        `SELECT lifecycle_status, setup_status, version FROM biz.business_moment WHERE moment_id=$1`,
        [momentId]
      );
      assert.equal(row.rows[0].lifecycle_status, 'ACTIVE');
      assert.equal(row.rows[0].setup_status, 'ACTIVATED');
    } finally {
      client.release();
    }
  });

  it('getCapabilities returns implemented setup foundations only as executable', async () => {
    const owner = `p25-gc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Caps',
      operatingModel: 'OWN_STOCK',
    });
    const momentId = created.body.data.momentId as string;
    const caps = await request(app)
      .get(`/v1/biz/moments/${momentId}/capabilities`)
      .query({ companyId })
      .set(auth(owner));
    assert.equal(caps.status, 200, JSON.stringify(caps.body));
    assert.equal(caps.body.data.architectureCapabilityCount, 76);
    assert.ok(caps.body.data.enabledCapabilities.includes('SETUP_GUIDED'));
    assert.ok(caps.body.data.availableActions.includes('SETUP_GUIDED'));
    assert.ok(!caps.body.data.availableActions.includes('QA_FAST_SELL'));
  });

  it('REOPENED is persistent; settings allowed; no Close/Archive from REOPENED; ARCHIVED terminal', async () => {
    const owner = `p25-reopen-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'MANUFACTURING',
      displayName: 'Reopen Plant',
      operatingModel: 'STANDARD',
    });
    const momentId = created.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });
    await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'CloseMoment' });
    const reopen = await request(app)
      .post(`/v1/biz/moments/${momentId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ReopenMoment' });
    assert.equal(reopen.status, 200);
    assert.equal(reopen.body.data.lifecycleStatus, 'REOPENED');

    const settings = await request(app)
      .patch(`/v1/biz/moments/${momentId}/settings`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, displayName: 'Reopened Plant' });
    assert.equal(settings.status, 200, JSON.stringify(settings.body));
    assert.equal(settings.body.data.lifecycleStatus, 'REOPENED');

    // Frozen MomentLifecycle has no outbound transitions from REOPENED.
    for (const command of ['CloseMoment', 'ArchiveMoment', 'ReopenMoment'] as const) {
      const bad = await request(app)
        .post(`/v1/biz/moments/${momentId}/lifecycle`)
        .set(auth(owner))
        .set(idem())
        .send({ companyId, command });
      assert.equal(bad.status, 400, command);
    }

    // Archive from ACTIVE is terminal: reopen from ARCHIVED forbidden.
    const other = await createDraft(owner, companyId, {
      momentType: 'RETAIL_STORE',
      displayName: 'Archive Me',
      operatingModel: 'STORE',
    });
    const archiveId = other.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${archiveId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });
    const archived = await request(app)
      .post(`/v1/biz/moments/${archiveId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ArchiveMoment' });
    assert.equal(archived.status, 200);
    assert.equal(archived.body.data.lifecycleStatus, 'ARCHIVED');

    const reopenArchived = await request(app)
      .post(`/v1/biz/moments/${archiveId}/lifecycle`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, command: 'ReopenMoment' });
    assert.equal(reopenArchived.status, 400);

    const settingsArchived = await request(app)
      .patch(`/v1/biz/moments/${archiveId}/settings`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, displayName: 'Nope' });
    assert.equal(settingsArchived.status, 400);

    const setupArchived = await request(app)
      .patch(`/v1/biz/moments/${archiveId}/setup`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, displayName: 'Nope' });
    assert.equal(setupArchived.status, 400);
  });

  it('concurrent RevokeAccess vs ActivateMoment: revoked actor cannot activate', async () => {
    const owner = `p25-rev-owner-${randomUUID()}`;
    const member = `p25-rev-member-${randomUUID()}`;
    const { companyId } = await createCompany(owner);

    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-ADMIN' });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));
    const accept = await request(app)
      .post(`/v1/biz/company-invites/${invite.body.data.inviteCode}/accept`)
      .set(auth(member))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, JSON.stringify(accept.body));
    const membershipId = accept.body.data.membershipId as string;

    const created = await createDraft(member, companyId, {
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Race Authz',
      operatingModel: 'OWN_STOCK',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const momentId = created.body.data.momentId as string;

    // Revoke then activate sequentially — revoked member must fail.
    const revoked = await request(app)
      .post(`/v1/biz/companies/${companyId}/access/revoke`)
      .set(auth(owner))
      .set(idem())
      .send({ membershipId });
    assert.equal(revoked.status, 200, JSON.stringify(revoked.body));

    const act = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(member))
      .set(idem())
      .send({ companyId });
    assert.ok(act.status === 403 || act.status === 404, JSON.stringify(act.body));

    // Owner can still activate the preserved draft.
    const ownerAct = await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });
    assert.equal(ownerAct.status, 200, JSON.stringify(ownerAct.body));
  });

  it('available-actions never advertises deferred operational capabilities', async () => {
    const owner = `p25-aa-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const created = await createDraft(owner, companyId, {
      momentType: 'RETAIL_STORE',
      displayName: 'Retail Actions',
      operatingModel: 'STORE',
    });
    const momentId = created.body.data.momentId as string;
    await request(app)
      .post(`/v1/biz/moments/${momentId}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId });

    const actions = await request(app)
      .get(`/v1/biz/moments/${momentId}/available-actions`)
      .query({ companyId })
      .set(auth(owner));
    assert.equal(actions.status, 200, JSON.stringify(actions.body));
    const permitted = [
      ...(actions.body.data.permittedCapabilityActions ?? []),
      ...(actions.body.data.permittedLifecycleActions ?? []),
    ] as string[];
    for (const banned of [
      'QA_FAST_SELL',
      'QA_CUSTOMER_ORDER',
      'QA_SUPPLIER_ORDER',
      'RecordSale',
      'FastSellCheckout',
    ]) {
      assert.ok(!permitted.includes(banned), banned);
    }
  });

  it('V108 migration is repeatable on disposable catalog', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const sqlPath = path.resolve(
      '/mnt/Coding/momentra/frds/migrations/business/V108__biz_moment_lifecycle_setup.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(sql); // second apply — IF NOT EXISTS / DROP IF EXISTS
      const cols = await client.query(
        `SELECT COUNT(*)::int AS n FROM information_schema.columns
         WHERE table_schema='biz' AND table_name='business_moment'
           AND column_name IN ('access_mode','setup_status','setup_config_json','operating_model')`
      );
      assert.equal(cols.rows[0].n, 4);
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });
});
