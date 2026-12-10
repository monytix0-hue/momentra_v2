/**
 * AMD-FIN-002 / F-P37 — CorrectOrReversePostedRecord finance-only paths.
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
import { classifyCommandRisk } from '../src/modules/biz/risk-classification.ts';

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

async function setupCollectable(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Corr Co', baseCurrencyCode: 'INR' });
  const companyId = created.body.data.companyId as string;
  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: created.body.data.version },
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
  const customer = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { displayName: 'Customer' },
    });
  const partyId = customer.body.data.resource.partyId as string;
  const ar = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningReceivable',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { amount: '50000.00', currencyCode: 'INR', partyId },
    });
  assert.equal(ar.status, 200, JSON.stringify(ar.body));
  return { companyId, momentId, obligationId: ar.body.data.obligationId as string };
}

describe('AMD-FIN-002 F-P37 corrections', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V122 correction_record; commands 42; risk HIGH; inventory blocked path UNAVAILABLE', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_name='correction_record'`
    );
    assert.equal(tables.rows[0].n, 1);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 42);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('CorrectOrReversePostedRecord'));

    const risk = classifyCommandRisk({
      commandId: 'CorrectOrReversePostedRecord',
      companyId: randomUUID(),
      facts: { eligibleFinanceOnlyCorrection: true },
    });
    assert.equal(risk.status, 'CLASSIFIED');
    if (risk.status === 'CLASSIFIED') assert.equal(risk.evidence.result, 'HIGH');

    const inv = classifyCommandRisk({
      commandId: 'CorrectOrReversePostedRecord',
      companyId: randomUUID(),
      facts: { inventoryDependent: true },
    });
    assert.equal(inv.status, 'UNAVAILABLE');
  });

  it('reverses settlement; restores obligation; rejects duplicate and inventory-dependent', async () => {
    const owner = `corr-${randomUUID()}`;
    const { companyId, momentId, obligationId } = await setupCollectable(owner);

    const collect = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          obligationId,
          amount: '20000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
        },
      });
    assert.equal(collect.status, 200, JSON.stringify(collect.body));
    const settlementId = collect.body.data.settlementId as string;
    const originalJournalId = collect.body.data.journalEntryId as string;

    const before = await pool.query<{ outstanding_amount: string; status: string }>(
      `SELECT outstanding_amount::text, status FROM biz.obligation WHERE obligation_id=$1`,
      [obligationId]
    );
    assert.equal(before.rows[0].status, 'PARTIAL');

    const rev = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: settlementId,
          reason: 'Incorrect collection amount recorded',
        },
      });
    assert.equal(rev.status, 200, JSON.stringify(rev.body));
    assert.equal(rev.body.data.immutableOriginal, true);
    assert.equal(rev.body.data.originalJournalEntryId, originalJournalId);

    const after = await pool.query<{ outstanding_amount: string; status: string }>(
      `SELECT outstanding_amount::text, status FROM biz.obligation WHERE obligation_id=$1`,
      [obligationId]
    );
    assert.equal(after.rows[0].status, 'OPEN');
    assert.equal(Number(after.rows[0].outstanding_amount), 50000);

    const originalJe = await pool.query<{ status: string }>(
      `SELECT status FROM biz.journal_entry WHERE journal_entry_id=$1`,
      [originalJournalId]
    );
    assert.equal(originalJe.rows[0].status, 'POSTED'); // immutable original retained

    const link = await pool.query<{ reversal_of_journal_entry_id: string }>(
      `SELECT reversal_of_journal_entry_id::text FROM biz.journal_entry WHERE journal_entry_id=$1`,
      [rev.body.data.reversalJournalEntryId]
    );
    assert.equal(link.rows[0].reversal_of_journal_entry_id, originalJournalId);

    const revJe = await pool.query<{ debit: string; credit: string }>(
      `SELECT SUM(debit_base)::text AS debit, SUM(credit_base)::text AS credit
       FROM biz.journal_line WHERE journal_entry_id=$1`,
      [rev.body.data.reversalJournalEntryId]
    );
    assert.equal(revJe.rows[0].debit, revJe.rows[0].credit);

    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: settlementId,
          reason: 'retry duplicate',
        },
      });
    assert.equal(dup.status, 400);

    const invBlocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: settlementId,
          reason: 'inventory path',
          inventoryDependent: true,
        },
      });
    assert.equal(invBlocked.status, 400);
  });
});
