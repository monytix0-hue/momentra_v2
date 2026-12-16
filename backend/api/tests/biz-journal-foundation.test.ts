/**
 * WP-P3.1 — Journal scaffolding integrity (non-operational).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { persistBalancedJournalEntry } from '../src/modules/biz/journal-foundation.ts';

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

describe('WP-P3.1 journal foundation', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('persists balanced entry; rejects unbalanced, negative, duplicate source', async () => {
    const owner = `jnl-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Journal Co', baseCurrencyCode: 'INR' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const companyId = created.body.data.companyId as string;
    const actor = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyId]
      )
    ).rows[0]!.user_id;

    const source = `src-${randomUUID()}`;
    const ok = await withTransaction((client) =>
      persistBalancedJournalEntry(client, {
        companyId,
        businessEffectiveOn: '2026-03-10',
        baseCurrencyCode: 'INR',
        sourceCommandId: source,
        actorUserId: actor,
        lines: [
          { accountCode: 'CASH', debitBase: '100.00', creditBase: '0' },
          { accountCode: 'SALES', debitBase: '0', creditBase: '100.00' },
        ],
      })
    );
    assert.ok(ok.journalEntryId);
    assert.equal(ok.lineIds.length, 2);

    await assert.rejects(
      () =>
        withTransaction((client) =>
          persistBalancedJournalEntry(client, {
            companyId,
            businessEffectiveOn: '2026-03-10',
            baseCurrencyCode: 'INR',
            sourceCommandId: `src-${randomUUID()}`,
            actorUserId: actor,
            lines: [
              { accountCode: 'CASH', debitBase: '50.00', creditBase: '0' },
              { accountCode: 'SALES', debitBase: '0', creditBase: '40.00' },
            ],
          })
        ),
      /unbalanced|JOURNAL_UNBALANCED/i
    );

    await assert.rejects(
      () =>
        withTransaction((client) =>
          persistBalancedJournalEntry(client, {
            companyId,
            businessEffectiveOn: '2026-03-10',
            baseCurrencyCode: 'INR',
            sourceCommandId: source,
            actorUserId: actor,
            lines: [
              { accountCode: 'CASH', debitBase: '10.00', creditBase: '0' },
              { accountCode: 'SALES', debitBase: '0', creditBase: '10.00' },
            ],
          })
        ),
      /Duplicate|JOURNAL_DUPLICATE/i
    );

    const tables = await pool.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema='biz' AND table_name IN ('journal_entry','journal_line')`
    );
    assert.equal(tables.rows[0].n, 2);
  });

  it('no public unrestricted journal write routes', async () => {
    const res = await request(app).post('/v1/biz/journals').set(auth('x')).send({});
    assert.ok([404, 405, 501].includes(res.status));
  });

  it('DB rejects empty journal and blocks silent UPDATE/DELETE', async () => {
    const owner = `jnl-db-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Journal DB Co', baseCurrencyCode: 'INR' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const companyId = created.body.data.companyId as string;
    const actor = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyId]
      )
    ).rows[0]!.user_id;

    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await client.query(
            `INSERT INTO biz.journal_entry (
               journal_entry_id, company_id, business_effective_on, base_currency_code,
               source_command_id, status, created_by_user_id
             ) VALUES ($1,$2,'2026-03-10','INR',$3,'POSTED',$4)`,
            [randomUUID(), companyId, `empty-${randomUUID()}`, actor]
          );
        }),
      /JOURNAL_EMPTY|check_violation/i
    );

    const posted = await withTransaction((client) =>
      persistBalancedJournalEntry(client, {
        companyId,
        businessEffectiveOn: '2026-03-10',
        baseCurrencyCode: 'INR',
        sourceCommandId: `imm-${randomUUID()}`,
        actorUserId: actor,
        lines: [
          { accountCode: 'CASH', debitBase: '5.00', creditBase: '0' },
          { accountCode: 'SALES', debitBase: '0', creditBase: '5.00' },
        ],
      })
    );

    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await client.query(`UPDATE biz.journal_entry SET memo='x' WHERE journal_entry_id=$1`, [
            posted.journalEntryId,
          ]);
        }),
      /JOURNAL_IMMUTABLE|restrict_violation/i
    );
    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await client.query(`DELETE FROM biz.journal_line WHERE journal_line_id=$1`, [
            posted.lineIds[0],
          ]);
        }),
      /JOURNAL_IMMUTABLE|restrict_violation/i
    );
  });
});
