/**
 * AMD-FIN-002 / F-P35-TAX — Tax infrastructure (disposable DB). REL-STAT-01 OPEN.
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

describe('AMD-FIN-002 F-P35-TAX infrastructure', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V120 tax tables; commands 42; risk HIGH with facts; statutory review preserved', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_name LIKE 'tax_%'`
    );
    assert.ok(tables.rows[0].n >= 6);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 42);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('ConfigureTaxProfile'));

    const risk = classifyCommandRisk({
      commandId: 'ConfigureTaxProfile',
      companyId: randomUUID(),
      facts: { eligibleAuthorizedProfileConfiguration: true },
    });
    assert.equal(risk.status, 'CLASSIFIED');
    if (risk.status === 'CLASSIFIED') assert.equal(risk.evidence.result, 'HIGH');
  });

  it('configure India GST infra + incomplete classification; no ITC inference', async () => {
    const owner = `tax-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Tax Co', baseCurrencyCode: 'INR' });
    const companyId = created.body.data.companyId as string;

    const cfg = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureTaxProfile',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          jurisdictionCode: 'IN-GST',
          adapterCode: 'INDIA_GST',
          registrationNumber: '22AAAAA0000A1Z5',
          registrationEvidence: 'GSTIN certificate evidence ref',
        },
      });
    assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
    assert.equal(cfg.body.data.statutoryStatus, 'STATUTORY_REVIEW_REQUIRED');
    assert.equal(cfg.body.data.relStat01, 'OPEN');

    const resolve = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ResolveIncompleteTaxClassification',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          jurisdictionId: cfg.body.data.jurisdictionId,
          sourceDocumentType: 'MANUAL_EVIDENCE',
          sourceDocumentId: randomUUID(),
          treatment: 'NOT_RECORDED',
          amount: '100.00',
          currencyCode: 'INR',
          useSuspenseTaxClassification: true,
          unresolvedReason: 'Place-of-supply statutory rule under REL-STAT-01 review',
        },
      });
    assert.equal(resolve.status, 200, JSON.stringify(resolve.body));
    assert.equal(resolve.body.data.completenessStatus, 'INCOMPLETE');
    assert.equal(resolve.body.data.recoverabilityStatus, 'NOT_ESTABLISHED');
    assert.equal(resolve.body.data.suspenseTaxClassification, true);

    const badAdapter = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureTaxProfile',
        schemaVersion: 'biz.v1',
        companyId,
        payload: { jurisdictionCode: 'XX', adapterCode: 'FAKE' },
      });
    assert.equal(badAdapter.status, 400);
  });
});
