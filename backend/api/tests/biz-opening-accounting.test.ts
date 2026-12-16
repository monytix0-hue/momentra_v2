/**
 * AMD-FIN-001 — Opening AR/AP journal-backed accounting (disposable DB).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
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

async function setupOpeningContext(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Opening Acct Co', baseCurrencyCode: 'INR' });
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

  const customer = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { displayName: 'Opening Customer' },
    });
  assert.equal(customer.status, 200, JSON.stringify(customer.body));
  const partyId = customer.body.data.resource.partyId as string;

  const supplier = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { displayName: 'Opening Supplier' },
    });
  assert.equal(supplier.status, 200, JSON.stringify(supplier.body));
  const supplierId = supplier.body.data.resource.partyId as string;

  return { companyId, momentId, partyId, supplierId, companyVersion: cutover.body.data.version as number };
}

describe('AMD-FIN-001 opening accounting', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V116 cutover column present; opening risk requires eligible facts (amd-fin-002.risk.v1)', async () => {
    const col = await pool.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema='biz' AND table_name='company' AND column_name='accounting_cutover_on'`
    );
    assert.equal(col.rows.length, 1);
    const risk = classifyCommandRisk({
      commandId: 'RecordOpeningReceivable',
      companyId: randomUUID(),
    });
    assert.equal(risk.status, 'UNAVAILABLE');
    if (risk.status === 'UNAVAILABLE') {
      assert.equal(risk.reasonCode, 'OPENING_AR_EVIDENCE_INCOMPLETE');
    }
    const settleRisk = classifyCommandRisk({
      commandId: 'CollectMoney',
      companyId: randomUUID(),
    });
    assert.equal(settleRisk.status, 'UNAVAILABLE');
    const classified = classifyCommandRisk({
      commandId: 'RecordOpeningReceivable',
      companyId: randomUUID(),
      facts: { eligibleJournalBackedOpening: true },
    });
    assert.equal(classified.status, 'CLASSIFIED');
    if (classified.status === 'CLASSIFIED') {
      assert.equal(classified.evidence.result, 'MEDIUM');
    }
  });

  it('JT_OPENING_AR/AP: balanced equity offset; no revenue/expense/cash; JOURNAL_BACKED', async () => {
    const owner = `open-acct-${randomUUID()}`;
    const { companyId, momentId, partyId, supplierId } = await setupOpeningContext(owner);

    const ar = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          amount: '100000.00',
          currencyCode: 'INR',
          partyId,
          originalObligationOn: '2023-12-15',
          dueOn: '2024-05-01',
        },
      });
    assert.equal(ar.status, 200, JSON.stringify(ar.body));
    assert.equal(ar.body.data.accountingCompleteness, 'JOURNAL_BACKED');
    assert.equal(ar.body.data.postingTemplateId, 'JT_OPENING_AR');
    assert.equal(ar.body.data.accountingCutoverOn, '2024-04-01');
    assert.equal(ar.body.data.settlementEligible, false);

    const ap = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningPayable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          amount: '60000.00',
          currencyCode: 'INR',
          partyId: supplierId,
          originalObligationOn: '2023-11-01',
        },
      });
    assert.equal(ap.status, 200, JSON.stringify(ap.body));
    assert.equal(ap.body.data.postingTemplateId, 'JT_OPENING_AP');

    const arLines = await pool.query<{ account_code: string; debit_base: string; credit_base: string }>(
      `SELECT account_code, debit_base::text, credit_base::text
       FROM biz.journal_line WHERE journal_entry_id = $1 ORDER BY account_code`,
      [ar.body.data.journalEntryId]
    );
    assert.equal(arLines.rows.length, 2);
    const arDr = arLines.rows.find((r) => r.account_code === 'AR');
    const arCr = arLines.rows.find((r) => r.account_code === 'EQUITY');
    assert.ok(arDr && Number(arDr.debit_base) === 100000);
    assert.ok(arCr && Number(arCr.credit_base) === 100000);
    assert.ok(!arLines.rows.some((r) => ['SALES', 'EXPENSE', 'CASH', 'BANK', 'SUSPENSE'].includes(r.account_code)));

    const apLines = await pool.query<{ account_code: string; debit_base: string; credit_base: string }>(
      `SELECT account_code, debit_base::text, credit_base::text
       FROM biz.journal_line WHERE journal_entry_id = $1 ORDER BY account_code`,
      [ap.body.data.journalEntryId]
    );
    const apDr = apLines.rows.find((r) => r.account_code === 'EQUITY');
    const apCr = apLines.rows.find((r) => r.account_code === 'AP');
    assert.ok(apDr && Number(apDr.debit_base) === 60000);
    assert.ok(apCr && Number(apCr.credit_base) === 60000);

    const je = await pool.query<{ business_effective_on: string; source_document_type: string }>(
      `SELECT business_effective_on::text, source_document_type FROM biz.journal_entry WHERE journal_entry_id = $1`,
      [ar.body.data.journalEntryId]
    );
    assert.equal(je.rows[0]!.business_effective_on, '2024-04-01');
    assert.equal(je.rows[0]!.source_document_type, 'OPENING_RECEIVABLE');

    const obl = await pool.query<{
      original_obligation_on: string | null;
      due_on: string | null;
      opening_classification: string;
      journal_entry_id: string;
    }>(
      `SELECT original_obligation_on::text, due_on::text, opening_classification, journal_entry_id::text
       FROM biz.obligation WHERE obligation_id = $1`,
      [ar.body.data.obligationId]
    );
    assert.equal(obl.rows[0]!.original_obligation_on, '2023-12-15');
    assert.equal(obl.rows[0]!.due_on, '2024-05-01');
    assert.equal(obl.rows[0]!.opening_classification, 'OPENING_BALANCE');
    assert.equal(obl.rows[0]!.journal_entry_id, ar.body.data.journalEntryId);

    const listed = await request(app)
      .get(`/v1/biz/companies/${companyId}/obligations`)
      .set(auth(owner));
    assert.equal(listed.status, 200);
    const item = listed.body.data.items.find(
      (i: { obligationId: string }) => i.obligationId === ar.body.data.obligationId
    );
    assert.equal(item.accountingCompleteness, 'JOURNAL_BACKED');
    assert.equal(item.journalPosting, 'POSTED');
    assert.equal(item.settlementEligible, false);
  });

  it('missing cutover blocks posting; cutover locked after opening journal', async () => {
    const owner = `cut-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'No Cutover Co', baseCurrencyCode: 'INR' });
    assert.equal(created.status, 201);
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

    const denied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: { amount: '10.00', currencyCode: 'INR', partyId },
      });
    assert.equal(denied.status, 400);
    assert.match(JSON.stringify(denied.body), /ACCOUNTING_CUTOVER_REQUIRED/);

    const owner2 = `lock-owner-${randomUUID()}`;
    const ctx2 = await setupOpeningContext(owner2);
    const posted = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner2))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId: ctx2.companyId,
        momentId: ctx2.momentId,
        payload: { amount: '1.00', currencyCode: 'INR', partyId: ctx2.partyId },
      });
    assert.equal(posted.status, 200, JSON.stringify(posted.body));

    const ver = await pool.query<{ version: string }>(
      `SELECT version::text FROM biz.company WHERE company_id = $1`,
      [ctx2.companyId]
    );
    const locked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner2))
      .set(idem())
      .send({
        commandType: 'UpdateCompanySettings',
        schemaVersion: 'biz.v1',
        companyId: ctx2.companyId,
        payload: {
          accountingCutoverOn: '2025-01-01',
          expectedVersion: Number(ver.rows[0]!.version),
        },
      });
    assert.equal(locked.status, 403);
    assert.match(JSON.stringify(locked.body), /ACCOUNTING_CUTOVER_LOCKED/);
  });
});
