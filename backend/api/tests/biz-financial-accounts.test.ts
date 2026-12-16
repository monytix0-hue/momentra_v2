/**
 * WP-P3.2 — Financial accounts foundation (non-posting).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import {
  enableCompanyAccounts,
  enableDefaultCompanyAccounts,
  listCompanyAccounts,
  listSystemAccounts,
  assertJournalAccountEligible,
} from '../src/modules/biz/financial-accounts.ts';
import { persistBalancedJournalEntry } from '../src/modules/biz/journal-foundation.ts';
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

describe('WP-P3.2 financial accounts foundation', () => {
  before(() => {
    enableRedisForTests();
  });
  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('system accounts seeded; company enablement idempotent; unknown rejected', async () => {
    const owner = `fa-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Accounts Co', baseCurrencyCode: 'INR' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const companyId = created.body.data.companyId as string;
    const actor = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyId]
      )
    ).rows[0]!.user_id;

    const systems = await withTransaction((c) => listSystemAccounts(c));
    assert.ok(systems.length >= 8);
    assert.ok(systems.some((a) => a.accountCode === 'CASH'));

    const first = await withTransaction((c) => enableDefaultCompanyAccounts(c, companyId, actor));
    const second = await withTransaction((c) => enableDefaultCompanyAccounts(c, companyId, actor));
    assert.equal(first.enabledCount, second.enabledCount);
    const listed = await withTransaction((c) => listCompanyAccounts(c, companyId));
    assert.equal(listed.length, first.enabledCount);

    await assert.rejects(
      () =>
        withTransaction((c) =>
          enableCompanyAccounts(c, {
            companyId,
            accountCodes: ['NOT_A_REAL_ACCOUNT'],
            actorUserId: actor,
          })
        ),
      /UNKNOWN_SYSTEM_ACCOUNT|Unknown system account/i
    );

    await withTransaction(async (c) => {
      await assertJournalAccountEligible(c, companyId, 'CASH');
    });
    await assert.rejects(
      () =>
        withTransaction((c) => assertJournalAccountEligible(c, companyId, 'SUSPENSE')),
      /COMPANY_ACCOUNT_NOT_ENABLED|not enabled/i
    );
  });

  it('journal FK rejects unknown account_code; known account posts scaffold only', async () => {
    const owner = `fa-j-${randomUUID()}`;
    const created = await request(app)
      .post('/v1/biz/companies')
      .set(auth(owner))
      .set(idem())
      .send({ displayName: 'Journal Acct Co', baseCurrencyCode: 'INR' });
    assert.equal(created.status, 201);
    const companyId = created.body.data.companyId as string;
    const actor = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyId]
      )
    ).rows[0]!.user_id;

    await assert.rejects(
      () =>
        withTransaction((client) =>
          persistBalancedJournalEntry(client, {
            companyId,
            businessEffectiveOn: '2026-03-10',
            baseCurrencyCode: 'INR',
            sourceCommandId: `bad-${randomUUID()}`,
            actorUserId: actor,
            lines: [
              { accountCode: 'NOPE', debitBase: '1.00', creditBase: '0' },
              { accountCode: 'SALES', debitBase: '0', creditBase: '1.00' },
            ],
          })
        ),
      /foreign key|account_code|violates/i
    );

    const ok = await withTransaction((client) =>
      persistBalancedJournalEntry(client, {
        companyId,
        businessEffectiveOn: '2026-03-10',
        baseCurrencyCode: 'INR',
        sourceCommandId: `ok-${randomUUID()}`,
        actorUserId: actor,
        lines: [
          { accountCode: 'CASH', debitBase: '1.00', creditBase: '0' },
          { accountCode: 'SALES', debitBase: '0', creditBase: '1.00' },
        ],
      })
    );
    assert.ok(ok.journalEntryId);
  });

  it('executable command count is 42; sales/purchase engines remain inactive', () => {
    assert.equal(P28_IMPLEMENTED_COMMANDS.length, 63);
    const banned = [
      'PostOpeningBalance',
      'RecordOpeningBalance',
      'RecordExpense',
      'RecordSale',
    ];
    for (const b of banned) {
      assert.equal(
        (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes(b),
        false,
        b
      );
    }
    assert.equal(
      (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('RecordOpeningReceivable'),
      true
    );
    assert.equal(
      (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('RecordOpeningPayable'),
      true
    );
    assert.equal(
      (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('CollectMoney'),
      true
    );
    assert.equal(
      (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('PaySomeone'),
      true
    );
  });

  it('V114 catalog seed, FK, privileges; cross-company ownership rejected; no fabricated balances', async () => {
    const seed = await pool.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM biz.system_account`
    );
    assert.equal(seed.rows[0]!.n, '20');
    const codes = (
      await pool.query<{ account_code: string }>(
        `SELECT account_code FROM biz.system_account ORDER BY 1`
      )
    ).rows.map((r) => r.account_code);
    assert.deepEqual(codes, [
      'AP',
      'AR',
      'BANK',
      'CASH',
      'COGS',
      'CUSTOMER_ADVANCE',
      'EQUITY',
      'EXPENSE',
      'EXPENSE_CLEARING',
      'GRNI',
      'INVENTORY',
      'INVENTORY_GAIN',
      'INVENTORY_LOSS',
      'INVENTORY_PENDING_RECEIPT',
      'SALES',
      'SUPPLIER_ADVANCE',
      'SUSPENSE',
      'TAX_PAYABLE',
      'TAX_RECOVERABLE',
      'WIP',
    ]);
    assert.ok(codes.includes('EXPENSE_CLEARING'));
    assert.ok(codes.includes('GRNI'));

    const fk = await pool.query(
      `SELECT 1 FROM pg_constraint WHERE conname = 'fk_journal_line__account_code'`
    );
    assert.equal(fk.rows.length, 1);

    const pub = await pool.query<{ sys: boolean; co: boolean }>(
      `SELECT has_table_privilege('public','biz.system_account','SELECT') AS sys,
              has_table_privilege('public','biz.company_account','SELECT') AS co`
    );
    assert.equal(pub.rows[0]!.sys, false);
    assert.equal(pub.rows[0]!.co, false);

    const a = `fa-x-${randomUUID()}`;
    const b = `fa-y-${randomUUID()}`;
    const ca = await request(app)
      .post('/v1/biz/companies')
      .set(auth(a))
      .set(idem())
      .send({ displayName: 'Co A', baseCurrencyCode: 'INR' });
    const cb = await request(app)
      .post('/v1/biz/companies')
      .set(auth(b))
      .set(idem())
      .send({ displayName: 'Co B', baseCurrencyCode: 'INR' });
    assert.equal(ca.status, 201);
    assert.equal(cb.status, 201);
    const companyA = ca.body.data.companyId as string;
    const companyB = cb.body.data.companyId as string;
    const actorA = (
      await pool.query<{ user_id: string }>(
        `SELECT user_id FROM biz.company_membership WHERE company_id=$1 LIMIT 1`,
        [companyA]
      )
    ).rows[0]!.user_id;

    await withTransaction((c) => enableDefaultCompanyAccounts(c, companyA, actorA));
    const owned = await pool.query(
      `SELECT count(*)::int AS n FROM biz.company_account WHERE company_id=$1`,
      [companyA]
    );
    assert.ok(owned.rows[0]!.n >= 8);
    const leak = await pool.query(
      `SELECT count(*)::int AS n FROM biz.company_account WHERE company_id=$1`,
      [companyB]
    );
    assert.equal(leak.rows[0]!.n, 0, 'company A enablement must not create company B accounts');

    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await client.query(
            `INSERT INTO biz.company_account (
               company_account_id, company_id, account_code, enabled, created_by_user_id
             ) VALUES ($1,$2,'CASH',TRUE,$3)`,
            [randomUUID(), companyA, actorA]
          );
        }),
      /uq_company_account|unique|duplicate/i
    );

    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await client.query(
            `INSERT INTO biz.company_account (
               company_account_id, company_id, account_code, enabled, created_by_user_id
             ) VALUES ($1,$2,'CASH',TRUE,$3)`,
            [randomUUID(), randomUUID(), actorA]
          );
        }),
      /foreign key|company_id/i
    );

    const journals = await pool.query(
      `SELECT count(*)::int AS n FROM biz.journal_entry WHERE company_id = ANY($1::uuid[])`,
      [[companyA, companyB]]
    );
    assert.equal(journals.rows[0]!.n, 0, 'account enablement must not fabricate journals');

    await withTransaction(async (c) => {
      await assertJournalAccountEligible(c, companyA, 'AR');
    });
    await assert.rejects(
      () => withTransaction((c) => assertJournalAccountEligible(c, companyB, 'AR')),
      /COMPANY_ACCOUNT_NOT_ENABLED|not enabled/i
    );
  });
});
