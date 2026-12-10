/**
 * AMD-FIN-002 / F-P36 — Manual FX snapshot (disposable DB). No automatic FX.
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

describe('AMD-FIN-002 F-P36 FX snapshot', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('V121 fx_snapshot; commands 41; risk MEDIUM with eligible facts', async () => {
    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_name = 'fx_snapshot'`
    );
    assert.equal(tables.rows[0].n, 1);
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 41);
    assert.ok(P28_IMPLEMENTED_COMMANDS.includes('CaptureFxSnapshot'));

    const risk = classifyCommandRisk({
      commandId: 'CaptureFxSnapshot',
      companyId: randomUUID(),
      facts: { eligibleManualImmutableFxEvidence: true },
    });
    assert.equal(risk.status, 'CLASSIFIED');
    if (risk.status === 'CLASSIFIED') assert.equal(risk.evidence.result, 'MEDIUM');

    const missing = classifyCommandRisk({
      commandId: 'CaptureFxSnapshot',
      companyId: randomUUID(),
      facts: {},
    });
    assert.equal(missing.status, 'UNAVAILABLE');
  });

  it('captures immutable FX evidence; rejects identical pair and non-positive rate', async () => {
    const owner = `fx-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'FX Co', baseCurrencyCode: 'INR' });
    const companyId = created.body.data.companyId as string;

    const ok = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CaptureFxSnapshot',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          fromCurrency: 'USD',
          toCurrency: 'INR',
          rate: '83.25000000',
          source: 'RBI reference rate evidence 2026-12-10',
          effectiveAt: '2026-12-10T00:00:00.000Z',
        },
      });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.data.immutable, true);
    assert.equal(ok.body.data.automaticFx, false);
    assert.equal(ok.body.data.crossCurrencySettlement, false);
    assert.equal(ok.body.data.fromCurrency, 'USD');
    assert.equal(ok.body.data.toCurrency, 'INR');

    const row = await pool.query(
      `SELECT rate::text AS rate, source FROM biz.fx_snapshot WHERE fx_snapshot_id = $1`,
      [ok.body.data.fxSnapshotId]
    );
    assert.equal(row.rows.length, 1);
    assert.ok(Number(row.rows[0].rate) > 0);
    assert.equal(row.rows[0].source, 'RBI reference rate evidence 2026-12-10');

    const identical = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CaptureFxSnapshot',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          fromCurrency: 'USD',
          toCurrency: 'USD',
          rate: '1',
          source: 'invalid identical',
        },
      });
    assert.equal(identical.status, 400);

    const badRate = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CaptureFxSnapshot',
        schemaVersion: 'biz.v1',
        companyId,
        payload: {
          fromCurrency: 'USD',
          toCurrency: 'INR',
          rate: '0',
          source: 'invalid rate',
        },
      });
    assert.equal(badRate.status, 400);
  });
});
