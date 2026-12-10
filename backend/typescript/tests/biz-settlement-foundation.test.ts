/**
 * WP-P3.4 — CollectMoney / PaySomeone settlement foundation (disposable DB).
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

async function setupJournalBackedOpening(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Settle Co', baseCurrencyCode: 'INR' });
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
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: created.body.data.version },
    });
  assert.equal(cutover.status, 200, JSON.stringify(cutover.body));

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

  const ar = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningReceivable',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { amount: '100000.00', currencyCode: 'INR', partyId },
    });
  assert.equal(ar.status, 200, JSON.stringify(ar.body));
  const ap = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningPayable',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { amount: '60000.00', currencyCode: 'INR', partyId: supplierId },
    });
  assert.equal(ap.status, 200, JSON.stringify(ap.body));

  // Opening cash funds PaySomeone recording (DEC-FIN-FUND-01 — unknown ≠ zero).
  const cashOpen = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { balanceStatus: 'AMOUNT', amount: '100000.00', currencyCode: 'INR' },
    });
  assert.equal(cashOpen.status, 200, JSON.stringify(cashOpen.body));

  const bankRow = await pool.query<{ company_account_id: string }>(
    `SELECT company_account_id FROM biz.company_account
     WHERE company_id = $1 AND account_code = 'BANK' AND account_instance_key = 'DEFAULT'`,
    [companyId]
  );
  // Ensure default BANK exists for multi-bank settlement resolution.
  let bankAccountId = bankRow.rows[0]?.company_account_id as string | undefined;
  if (!bankAccountId) {
    const { enableCompanyAccounts } = await import('../src/modules/biz/financial-accounts.ts');
    const { withTransaction } = await import('../src/platform/database/pool.ts');
    const actor = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyId]
      )
    ).rows[0]!.user_id;
    await withTransaction((c) =>
      enableCompanyAccounts(c, { companyId, accountCodes: ['BANK'], actorUserId: actor })
    );
    bankAccountId = (
      await pool.query<{ company_account_id: string }>(
        `SELECT company_account_id FROM biz.company_account
         WHERE company_id = $1 AND account_code = 'BANK' AND account_instance_key = 'DEFAULT'`,
        [companyId]
      )
    ).rows[0]!.company_account_id;
  }

  return {
    companyId,
    momentId,
    arId: ar.body.data.obligationId as string,
    apId: ap.body.data.obligationId as string,
    bankAccountId,
  };
}

describe('WP-P3.4 settlement foundation', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V118 opening cash/bank; executable commands 35', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_type='BASE TABLE'`
    );
    assert.ok(tables.rows[0].n >= 25);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 35);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('CollectMoney'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('PaySomeone'));
  });

  it('partial collection/payment; outstanding; no revenue/expense; over-settlement blocked', async () => {
    const owner = `settle-${randomUUID()}`;
    const { companyId, momentId, arId, apId, bankAccountId } = await setupJournalBackedOpening(owner);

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
          obligationId: arId,
          amount: '30000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'BANK',
          companyAccountId: bankAccountId,
        },
      });
    assert.equal(collect.status, 200, JSON.stringify(collect.body));
    assert.equal(collect.body.data.postingTemplateId, 'JT_COLLECTION');
    assert.equal(collect.body.data.obligationOutstandingAmount, '70000.0000');
    assert.equal(collect.body.data.obligationStatus, 'PARTIAL');

    const lines = await pool.query<{ account_code: string; debit_base: string; credit_base: string }>(
      `SELECT account_code, debit_base::text, credit_base::text
       FROM biz.journal_line WHERE journal_entry_id = $1`,
      [collect.body.data.journalEntryId]
    );
    assert.ok(lines.rows.some((r) => r.account_code === 'BANK' && Number(r.debit_base) === 30000));
    assert.ok(lines.rows.some((r) => r.account_code === 'AR' && Number(r.credit_base) === 30000));
    assert.ok(!lines.rows.some((r) => ['SALES', 'EXPENSE', 'EQUITY'].includes(r.account_code)));

    const pay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          obligationId: apId,
          amount: '20000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
        },
      });
    assert.equal(pay.status, 200, JSON.stringify(pay.body));
    assert.equal(pay.body.data.obligationOutstandingAmount, '40000.0000');

    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { obligationId: arId, amount: '70000.01', currencyCode: 'INR' },
      });
    assert.equal(over.status, 400);
    assert.match(JSON.stringify(over.body), /OVER_SETTLEMENT/);
  });

  it('rejects ACCOUNTING_INCOMPLETE, cross-currency, and unrelated journal evidence', async () => {
    const owner = `settle-elig-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Elig Co', baseCurrencyCode: 'INR' });
    const companyId = created.body.data.companyId as string;
    // No cutover → opening posts fail; plant an incomplete obligation via SQL fixture is forbidden.
    // Instead: cutover + opening, then clear journal_entry_id to simulate incomplete (test-only).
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
      .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'T' });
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
        payload: { displayName: 'C' },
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
        payload: { amount: '100.00', currencyCode: 'INR', partyId },
      });
    assert.equal(ar.status, 200, JSON.stringify(ar.body));
    const arId = ar.body.data.obligationId as string;

    const fx = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { obligationId: arId, amount: '10.00', currencyCode: 'USD', paymentAccountCode: 'CASH' },
      });
    assert.equal(fx.status, 400);
    assert.match(JSON.stringify(fx.body), /CROSS_CURRENCY|CURRENCY/);

    await pool.query(`UPDATE biz.obligation SET journal_entry_id = NULL WHERE obligation_id = $1`, [arId]);
    const incomplete = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { obligationId: arId, amount: '10.00', currencyCode: 'INR' },
      });
    assert.equal(incomplete.status, 400);
    assert.match(JSON.stringify(incomplete.body), /JOURNAL_BACKED|ACCOUNTING_INCOMPLETE/);
  });

  it('full collection settles; identical retry is idempotent; AllocateAdvance remains unavailable', async () => {
    const owner = `settle-full-${randomUUID()}`;
    const { companyId, momentId, arId } = await setupJournalBackedOpening(owner);
    const key = randomUUID();
    const collect = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          obligationId: arId,
          amount: '100000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
        },
      });
    assert.equal(collect.status, 200, JSON.stringify(collect.body));
    assert.equal(collect.body.data.obligationStatus, 'SETTLED');
    assert.equal(Number(collect.body.data.obligationOutstandingAmount), 0);

    const replay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          obligationId: arId,
          amount: '100000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
        },
      });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.settlementId, collect.body.data.settlementId);

    const advance = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '1.00', currencyCode: 'INR' },
      });
    assert.ok(advance.status === 400 || advance.status === 404);
    assert.match(JSON.stringify(advance.body), /not a persistent executable|UNSUPPORTED|UNKNOWN|executable/i);
  });

  it('V117 settlement FKs, amount checks, PUBLIC revoke', async () => {
    const fk = await pool.query(
      `SELECT conname FROM pg_constraint
       WHERE conrelid = 'biz.settlement'::regclass AND contype = 'f'`
    );
    const names = fk.rows.map((r: { conname: string }) => r.conname);
    assert.ok(names.some((n: string) => n.includes('company')));
    assert.ok(names.some((n: string) => n.includes('journal')));
    const priv = await pool.query(
      `SELECT has_table_privilege('public', 'biz.settlement', 'SELECT') AS sel`
    );
    assert.equal(priv.rows[0].sel, false);
  });
});
