/**
 * AMD-FIN-002 / F-P34-ADV — Advances + AllocateAdvance (disposable DB).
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

async function setup(owner: string) {
  const created = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: 'Advance Co', baseCurrencyCode: 'INR' });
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
      payload: { displayName: 'Cust' },
    });
  const supplier = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { displayName: 'Supp' },
    });

  // Fund cash for supplier advances / payments.
  await request(app)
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
        amount: '50000.00',
        currencyCode: 'INR',
        partyId: customer.body.data.resource.partyId,
      },
    });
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
        amount: '40000.00',
        currencyCode: 'INR',
        partyId: supplier.body.data.resource.partyId,
      },
    });

  return {
    companyId,
    momentId,
    customerId: customer.body.data.resource.partyId as string,
    supplierId: supplier.body.data.resource.partyId as string,
    arId: ar.body.data.obligationId as string,
    apId: ap.body.data.obligationId as string,
  };
}

describe('AMD-FIN-002 F-P34-ADV advances', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V119 advance tables; executable 38 includes advance commands', async () => {
    const t = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_name IN ('advance','advance_allocation')`
    );
    assert.equal(t.rows[0].n, 2);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 40);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('RecordCustomerAdvance'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('RecordSupplierAdvance'));
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('AllocateAdvance'));
  });

  it('customer/supplier advance; partial/full apply; over-allocation and tax path blocked', async () => {
    const owner = `adv-${randomUUID()}`;
    const { companyId, momentId, customerId, supplierId, arId, apId } = await setup(owner);

    const custAdv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordCustomerAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          partyId: customerId,
          amount: '20000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(custAdv.status, 200, JSON.stringify(custAdv.body));
    assert.equal(custAdv.body.data.postingTemplateId, 'JT_ADVANCE_IN');

    const partial = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          advanceId: custAdv.body.data.advanceId,
          currencyCode: 'INR',
          allocations: [{ obligationId: arId, amount: '8000.00' }],
        },
      });
    assert.equal(partial.status, 200, JSON.stringify(partial.body));
    assert.equal(partial.body.data.advanceStatus, 'PARTIAL');
    assert.equal(partial.body.data.postingTemplateId, 'JT_ADVANCE_APPLY_AR');

    const full = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          advanceId: custAdv.body.data.advanceId,
          currencyCode: 'INR',
          allocations: [{ obligationId: arId, amount: '12000.00' }],
        },
      });
    assert.equal(full.status, 200, JSON.stringify(full.body));
    assert.equal(full.body.data.advanceStatus, 'APPLIED');

    const over = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          advanceId: custAdv.body.data.advanceId,
          currencyCode: 'INR',
          allocations: [{ obligationId: arId, amount: '1.00' }],
        },
      });
    assert.ok(over.status === 400 || over.status === 409);

    const taxBlocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordCustomerAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          partyId: customerId,
          amount: '10.00',
          currencyCode: 'INR',
          taxTreatment: 'TAX_INCLUDED',
        },
      });
    assert.equal(taxBlocked.status, 400);
    assert.match(JSON.stringify(taxBlocked.body), /ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35/);

    const excess = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          advanceId: custAdv.body.data.advanceId,
          currencyCode: 'INR',
          allocations: [{ obligationId: arId, amount: '1.00' }],
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(excess.status, 400);
    assert.match(JSON.stringify(excess.body), /EXCESS_TO_ADVANCE_CONTRACT_MISSING/);

    const suppAdv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordSupplierAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          partyId: supplierId,
          amount: '15000.00',
          currencyCode: 'INR',
          paymentAccountCode: 'CASH',
        },
      });
    assert.equal(suppAdv.status, 200, JSON.stringify(suppAdv.body));
    assert.equal(suppAdv.body.data.postingTemplateId, 'JT_ADVANCE_OUT');

    const applyAp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          advanceId: suppAdv.body.data.advanceId,
          currencyCode: 'INR',
          allocations: [{ obligationId: apId, amount: '15000.00' }],
        },
      });
    assert.equal(applyAp.status, 200, JSON.stringify(applyAp.body));
    assert.equal(applyAp.body.data.postingTemplateId, 'JT_ADVANCE_APPLY_AP');
    assert.equal(applyAp.body.data.advanceStatus, 'APPLIED');
  });
});
