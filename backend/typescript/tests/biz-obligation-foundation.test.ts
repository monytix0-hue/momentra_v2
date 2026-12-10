/**
 * WP-P3.3 + AMD-FIN-001 — Obligation foundation with journal-backed openings.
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

async function setupOpeningMoment(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Obligation Co', baseCurrencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const companyId = created.body.data.companyId as string;

  const cutover = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: {
        accountingCutoverOn: '2024-04-01',
        expectedVersion: created.body.data.version,
      },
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

  const customer = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { displayName: 'Party' },
    });
  assert.equal(customer.status, 200, JSON.stringify(customer.body));
  const partyId = customer.body.data.resource.partyId as string;

  return { companyId, momentId, partyId };
}

describe('WP-P3.3 obligation foundation', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V115/V116 obligation catalog present; PUBLIC revoked; executable count 31', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_type='BASE TABLE'`
    );
    assert.ok(tables.rows[0].n >= 23);
    const obl = await pool.query(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema='biz' AND table_name='obligation'`
    );
    assert.equal(obl.rows.length, 1);
    const pub = await pool.query<{ ok: boolean }>(
      `SELECT has_table_privilege('public','biz.obligation','SELECT') AS ok`
    );
    assert.equal(pub.rows[0]!.ok, false);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 42);
  });

  it('AT-CMD-RecordOpeningReceivable/Payable: journal-backed; list completeness', async () => {
    const owner = `obl-${randomUUID()}`;
    const { companyId, momentId, partyId } = await setupOpeningMoment(owner);

    const ar = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '1500.50', currencyCode: 'INR', partyId },
      });
    assert.equal(ar.status, 200, JSON.stringify(ar.body));
    assert.equal(ar.body.data.status, 'COMMITTED');
    assert.equal(ar.body.data.obligationKind, 'RECEIVABLE');
    assert.equal(ar.body.data.journalPosting, 'POSTED');
    assert.equal(ar.body.data.accountingCompleteness, 'JOURNAL_BACKED');

    const supplier = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CreateSupplier',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { displayName: 'Supplier' },
      });
    const supplierId = supplier.body.data.resource.partyId as string;

    const ap = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningPayable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '200.00', currencyCode: 'INR', partyId: supplierId },
      });
    assert.equal(ap.status, 200, JSON.stringify(ap.body));
    assert.equal(ap.body.data.obligationKind, 'PAYABLE');

    const listed = await request(app)
      .get(`/v1/biz/companies/${companyId}/obligations`)
      .set(auth(owner));
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.ok(listed.body.data.items.length >= 2);
    const listedAr = listed.body.data.items.find(
      (i: { obligationId: string }) => i.obligationId === ar.body.data.obligationId
    );
    assert.ok(listedAr);
    assert.equal(listedAr.accountingCompleteness, 'JOURNAL_BACKED');
    assert.equal(listedAr.journalPosting, 'POSTED');
    assert.equal(listedAr.settlementEligible, false);

    const arRows = await pool.query(
      `SELECT outstanding_amount::text AS amt, status, journal_entry_id IS NOT NULL AS has_je
       FROM biz.obligation WHERE obligation_id = $1`,
      [ar.body.data.obligationId]
    );
    assert.equal(arRows.rows[0]!.status, 'OPEN');
    assert.match(arRows.rows[0]!.amt, /^1500\.5000$/);
    assert.equal(arRows.rows[0]!.has_je, true);

    const draft2 = await request(app)
      .post(`/v1/biz/companies/${companyId}/setup-drafts`)
      .set(auth(owner))
      .set(idem())
      .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'No Opening Cap' });
    assert.equal(draft2.status, 201);
    const moment2 = draft2.body.data.momentId as string;
    const act2 = await request(app)
      .post(`/v1/biz/moments/${moment2}/activate`)
      .set(auth(owner))
      .set(idem())
      .send({ companyId, expectedVersion: draft2.body.data.version });
    assert.equal(act2.status, 200, JSON.stringify(act2.body));
    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId: moment2,
        payload: { amount: '10.00', currencyCode: 'INR', partyId },
      });
    assert.equal(denied.status, 400);
    assert.match(JSON.stringify(denied.body), /CAPABILITY_NOT_AVAILABLE|SETUP_OPENING_BALANCES/i);
  });

  it('rejects invalid amount and blocked operational engines', async () => {
    const owner = `obl-bad-${randomUUID()}`;
    const { companyId, momentId, partyId } = await setupOpeningMoment(owner);

    const zero = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '0', currencyCode: 'INR', partyId },
      });
    assert.ok([400, 422].includes(zero.status));

    const blocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '10.00', currencyCode: 'INR' },
      });
    assert.ok([400, 403, 501].includes(blocked.status));
  });
});
