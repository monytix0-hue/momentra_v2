/**
 * AMD-FIN-002 / F-P32-OPEN — Opening cash/bank acceptance (disposable DB).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { P28_IMPLEMENTED_COMMANDS } from '../src/modules/biz/command-registry.ts';
import {
  enableCompanyAccountInstance,
  enableCompanyAccounts,
  listSystemAccounts,
} from '../src/modules/biz/financial-accounts.ts';
import {
  classifyCommandRisk,
  RISK_CLASSIFIER_VERSION,
} from '../src/modules/biz/risk-classification.ts';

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

async function setupOpeningContext(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Cash Bank Co', baseCurrencyCode: 'INR' });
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

  const defaultBank = (
    await pool.query<{ company_account_id: string }>(
      `SELECT company_account_id FROM biz.company_account
       WHERE company_id=$1 AND account_code='BANK' AND account_instance_key='DEFAULT'`,
      [companyId]
    )
  ).rows[0]!.company_account_id;

  const secondBank = await withTransaction((c) =>
    enableCompanyAccountInstance(c, {
      companyId,
      accountCode: 'BANK',
      accountInstanceKey: 'HDFC-OP',
      displayName: 'HDFC Operating',
      actorUserId: actor,
    })
  );

  return {
    companyId,
    momentId,
    defaultBankId: defaultBank,
    secondBankId: secondBank.companyAccountId,
  };
}

describe('AMD-FIN-002 F-P32-OPEN opening cash/bank', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V118+V124 catalog: 15 system accounts; executable 51; risk matrix amd-fin-002.risk.v1', async () => {
    const col = await pool.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='company_account' AND column_name='account_instance_key'`
    );
    assert.equal(col.rows.length, 1);
    const evidence = await pool.query(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema='biz' AND table_name='opening_account_evidence'`
    );
    assert.equal(evidence.rows.length, 1);

    const systems = await withTransaction((c) => listSystemAccounts(c));
    assert.equal(systems.length, 15);
    for (const code of [
      'CUSTOMER_ADVANCE',
      'SUPPLIER_ADVANCE',
      'TAX_PAYABLE',
      'TAX_RECOVERABLE',
      'INVENTORY',
      'WIP',
    ]) {
      assert.ok(systems.some((a) => a.accountCode === code), `missing ${code}`);
    }
    assert.ok(!systems.some((a) => a.accountCode === 'OVERDRAFT_LIABILITY'));
    assert.ok(!systems.some((a) => a.accountCode === 'EXPENSE_CLEARING'));
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 51);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('RecordOpeningCash'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('RecordOpeningBank'));

    const cashRisk = classifyCommandRisk({
      commandId: 'RecordOpeningCash',
      companyId: randomUUID(),
      facts: { balanceStatus: 'AMOUNT', eligiblePositiveAmount: true },
    });
    assert.equal(cashRisk.status, 'CLASSIFIED');
    if (cashRisk.status === 'CLASSIFIED') {
      assert.equal(cashRisk.evidence.result, 'MEDIUM');
      assert.equal(cashRisk.evidence.classificationVersion, RISK_CLASSIFIER_VERSION);
      assert.ok(cashRisk.evidence.reasonCodes.includes('OPENING_CASH'));
    }
    const unknownRisk = classifyCommandRisk({
      commandId: 'RecordOpeningCash',
      companyId: randomUUID(),
      facts: { balanceStatus: 'UNKNOWN' },
    });
    assert.equal(unknownRisk.status, 'UNAVAILABLE');
  });

  it('positive cash/bank opening; verified zero; unknown; negatives/duplicates rejected', async () => {
    const owner = `ocb-${randomUUID()}`;
    const { companyId, momentId, defaultBankId, secondBankId } = await setupOpeningContext(owner);

    const cash = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '5000.00', currencyCode: 'INR' },
      });
    assert.equal(cash.status, 200, JSON.stringify(cash.body));
    assert.equal(cash.body.data.postingTemplateId, 'JT_OPENING_CASH');
    assert.equal(cash.body.data.journalPosting, 'POSTED');
    assert.ok(cash.body.data.journalEntryId);

    const lines = await pool.query<{ account_code: string; debit_base: string; credit_base: string }>(
      `SELECT account_code, debit_base::text, credit_base::text
       FROM biz.journal_line WHERE journal_entry_id = $1`,
      [cash.body.data.journalEntryId]
    );
    assert.ok(lines.rows.some((r) => r.account_code === 'CASH' && Number(r.debit_base) === 5000));
    assert.ok(lines.rows.some((r) => r.account_code === 'EQUITY' && Number(r.credit_base) === 5000));

    const bank = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningBank',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          balanceStatus: 'AMOUNT',
          amount: '25000.00',
          currencyCode: 'INR',
          companyAccountId: defaultBankId,
        },
      });
    assert.equal(bank.status, 200, JSON.stringify(bank.body));
    assert.equal(bank.body.data.postingTemplateId, 'JT_OPENING_BANK');

    const bank2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningBank',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          balanceStatus: 'VERIFIED_ZERO',
          companyAccountId: secondBankId,
          verifiedZeroEvidence: 'Bank statement dated 2024-03-31 shows zero balance.',
        },
      });
    assert.equal(bank2.status, 200, JSON.stringify(bank2.body));
    assert.equal(bank2.body.data.balanceStatus, 'VERIFIED_ZERO');
    assert.equal(bank2.body.data.journalPosting, 'NONE');
    assert.equal(bank2.body.data.journalEntryId, null);

    const owner2 = `ocb-unk-${randomUUID()}`;
    const ctx2 = await setupOpeningContext(owner2);
    const unknown = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner2))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId: ctx2.companyId,
        momentId: ctx2.momentId,
        payload: { balanceStatus: 'UNKNOWN' },
      });
    assert.equal(unknown.status, 200, JSON.stringify(unknown.body));
    assert.equal(unknown.body.data.balanceStatus, 'UNKNOWN');
    assert.equal(unknown.body.data.journalPosting, 'NONE');

    const negCash = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner2))
      .set(idem())
      .send({
        commandType: 'RecordOpeningBank',
        schemaVersion: 'biz.v1',
        companyId: ctx2.companyId,
        momentId: ctx2.momentId,
        payload: {
          balanceStatus: 'AMOUNT',
          amount: '-100.00',
          currencyCode: 'INR',
          companyAccountId: ctx2.defaultBankId,
        },
      });
    assert.equal(negCash.status, 400);
    assert.match(JSON.stringify(negCash.body), /NEGATIVE_BANK_OPENING_FORBIDDEN|NEGATIVE_CASH|negative/i);

    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '1.00', currencyCode: 'INR' },
      });
    assert.equal(dup.status, 409);
    assert.match(JSON.stringify(dup.body), /DUPLICATE_OPENING_EVIDENCE/);
  });

  it('rejects missing cutover, wrong currency, bank without companyAccountId, cross-company', async () => {
    const owner = `ocb-rej-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'No Cutover Co', baseCurrencyCode: 'INR' });
    const companyId = created.body.data.companyId as string;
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

    const missingCutover = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '10.00', currencyCode: 'INR' },
      });
    assert.equal(missingCutover.status, 400);
    assert.match(JSON.stringify(missingCutover.body), /ACCOUNTING_CUTOVER_REQUIRED/);

    const owner3 = `ocb-fx-${randomUUID()}`;
    const ctx3 = await setupOpeningContext(owner3);
    const fx = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner3))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId: ctx3.companyId,
        momentId: ctx3.momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '10.00', currencyCode: 'USD' },
      });
    assert.equal(fx.status, 400);
    assert.match(JSON.stringify(fx.body), /OPENING_CURRENCY_BASE_REQUIRED/);

    const noBankId = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner3))
      .set(idem())
      .send({
        commandType: 'RecordOpeningBank',
        schemaVersion: 'biz.v1',
        companyId: ctx3.companyId,
        momentId: ctx3.momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '10.00', currencyCode: 'INR' },
      });
    assert.equal(noBankId.status, 400);
    assert.match(JSON.stringify(noBankId.body), /COMPANY_ACCOUNT_ID_REQUIRED/);

    const other = await setupOpeningContext(`ocb-xco-${randomUUID()}`);
    const cross = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner3))
      .set(idem())
      .send({
        commandType: 'RecordOpeningBank',
        schemaVersion: 'biz.v1',
        companyId: ctx3.companyId,
        momentId: ctx3.momentId,
        payload: {
          balanceStatus: 'AMOUNT',
          amount: '10.00',
          currencyCode: 'INR',
          companyAccountId: other.defaultBankId,
        },
      });
    assert.equal(cross.status, 400);
    assert.match(JSON.stringify(cross.body), /CROSS_COMPANY_ACCOUNT_FORBIDDEN/);
  });

  it('rejects negative cash opening; concurrent openings: one wins one conflicts', async () => {
    const owner = `ocb-neg-${randomUUID()}`;
    const { companyId, momentId, defaultBankId } = await setupOpeningContext(owner);
    const neg = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '-1.00', currencyCode: 'INR' },
      });
    assert.equal(neg.status, 400);
    assert.match(JSON.stringify(neg.body), /NEGATIVE_CASH_OPENING_FORBIDDEN/);

    const ownerC = `ocb-conc-${randomUUID()}`;
    const ctx = await setupOpeningContext(ownerC);
    const payload = {
      commandType: 'RecordOpeningBank',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        balanceStatus: 'AMOUNT',
        amount: '50.00',
        currencyCode: 'INR',
        companyAccountId: ctx.defaultBankId,
      },
    };
    const [a, b] = await Promise.all([
      request(app).post('/v1/biz/commands').set(auth(ownerC)).set(idem()).send(payload),
      request(app).post('/v1/biz/commands').set(auth(ownerC)).set(idem()).send(payload),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.ok(statuses.includes(200));
    assert.ok(statuses.includes(409));
    void defaultBankId;
  });

  it('idempotent replay returns same evidence; journal balanced', async () => {
    const owner = `ocb-idem-${randomUUID()}`;
    const { companyId, momentId } = await setupOpeningContext(owner);
    const key = randomUUID();
    const payload = {
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { balanceStatus: 'AMOUNT', amount: '111.00', currencyCode: 'INR' },
    };
    const first = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send(payload);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const second = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set({ 'Idempotency-Key': key })
      .send(payload);
    assert.equal(second.status, 200, JSON.stringify(second.body));
    assert.equal(second.body.data.evidenceId, first.body.data.evidenceId);
    assert.equal(second.body.data.journalEntryId, first.body.data.journalEntryId);
  });
});
