/**
 * AMD-INT-001 — Migration safety remediation (Req 4) & Money precision regression (Req 5).
 */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { closePool, getPool } from '../src/platform/database/pool';
import {
  APPROVED_TEST_DB_NAME,
  APPROVED_TEST_INSTANCE_ID,
  assertConnectedTestDatabaseIdentity,
  isExplicitTestTargetMode,
  resolveMigratorTarget,
} from '../src/platform/database/test-database-safety';
import { closeQueues } from '../src/platform/queue/outbox-queue';
import { closeRedis } from '../src/platform/redis/client';
import {
  allocateLargestRemainder,
  minorUnitsToMoney,
  moneyToMinorUnits,
  normalizeStoredMoneyDecimal,
  parseMoneyDecimal,
  parseQuantityDecimal,
  parseSignedMoneyDecimal,
} from '../src/modules/biz/decimal';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? APPROVED_TEST_INSTANCE_ID;

const pool = getPool();
const DISPOSABLE_URL = 'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
const FRDS_ROOT = path.resolve(__dirname, '../../../frds');

describe('AMD-INT-001 migration safety and money precision regression', () => {
  before(async () => {
    const client = await pool.connect();
    try {
      await assertConnectedTestDatabaseIdentity(client);
    } finally {
      client.release();
    }
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('migrator target resolution: explicit test URL takes precedence, .env/remote fallback prohibited, V103 forbidden', () => {
    // Explicit test URL wins even if DATABASE_URL points to a remote Supabase host
    const r1 = resolveMigratorTarget({
      MOMENTRA_REQUIRE_TEST_DB: '1',
      MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL,
      MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID,
      DATABASE_URL: 'postgresql://postgres:pw@db.prod.supabase.co:5432/postgres',
      DATABASE_URL_DIRECT: 'postgresql://postgres:pw@db.prod.supabase.co:5432/postgres',
    });
    assert.equal(r1.testMode, true);
    assert.equal(r1.dbUrl, DISPOSABLE_URL);

    // Explicit test URL without MOMENTRA_REQUIRE_TEST_DB still enters strict test mode (no .env override)
    assert.equal(
      isExplicitTestTargetMode({ MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL }),
      true
    );
    const r2 = resolveMigratorTarget({
      MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL,
      MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID,
      DATABASE_URL: 'postgresql://postgres:pw@db.prod.supabase.co:5432/postgres',
    });
    assert.equal(r2.testMode, true);
    assert.equal(r2.dbUrl, DISPOSABLE_URL);

    // Missing MOMENTRA_TEST_DATABASE_URL in test mode fails closed — never falls back to DATABASE_URL
    assert.throws(
      () =>
        resolveMigratorTarget({
          MOMENTRA_REQUIRE_TEST_DB: '1',
          MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID,
          DATABASE_URL: 'postgresql://postgres:pw@db.prod.supabase.co:5432/postgres',
        }),
      /MOMENTRA_TEST_DATABASE_URL/
    );

    // --test-db flag without test URL fails closed
    assert.throws(
      () =>
        resolveMigratorTarget(
          { DATABASE_URL: 'postgresql://postgres:pw@db.prod.supabase.co:5432/postgres' },
          ['--test-db']
        ),
      /MOMENTRA_TEST_DATABASE_URL/
    );

    // Missing or mismatched MOMENTRA_TEST_DB_INSTANCE_ID fails closed
    assert.throws(
      () =>
        resolveMigratorTarget({
          MOMENTRA_REQUIRE_TEST_DB: '1',
          MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL,
        }),
      /MOMENTRA_TEST_DB_INSTANCE_ID/
    );
    assert.throws(
      () =>
        resolveMigratorTarget({
          MOMENTRA_REQUIRE_TEST_DB: '1',
          MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL,
          MOMENTRA_TEST_DB_INSTANCE_ID: 'wrong-instance-id',
        }),
      /does not match approved disposable instance/
    );

    // Remote URLs rejected even in MOMENTRA_TEST_DATABASE_URL
    for (const remote of [
      'postgresql://momentra_test:pw@db.xyz.supabase.co:55432/momentra_wp_p21_test',
      'postgresql://momentra_test:pw@rds.amazonaws.com:55432/momentra_wp_p21_test',
      'postgresql://momentra_test:pw@ep-1.neon.tech:55432/momentra_wp_p21_test',
      'postgresql://momentra_test:pw@10.0.0.5:55432/momentra_wp_p21_test',
    ]) {
      assert.throws(
        () =>
          resolveMigratorTarget({
            MOMENTRA_REQUIRE_TEST_DB: '1',
            MOMENTRA_TEST_DATABASE_URL: remote,
            MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID,
          }),
        /Test database safety guard refused/
      );
    }

    // ALLOW_DESTRUCTIVE_V103=1 forbidden in both test and production modes
    assert.throws(
      () =>
        resolveMigratorTarget({
          MOMENTRA_REQUIRE_TEST_DB: '1',
          MOMENTRA_TEST_DATABASE_URL: DISPOSABLE_URL,
          MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID,
          ALLOW_DESTRUCTIVE_V103: '1',
        }),
      /V103 forbidden/
    );
    assert.throws(
      () =>
        resolveMigratorTarget({
          DATABASE_URL: 'postgresql://prod:pw@host:5432/db',
          ALLOW_DESTRUCTIVE_V103: '1',
        }),
      /V103 forbidden/
    );

    // Production behavior preserved when no test flags/env present
    const prod = resolveMigratorTarget({
      DATABASE_URL_DIRECT: 'postgresql://u:p@prod-host:5432/momentra',
      DATABASE_URL: 'postgresql://u:p@pooler:6543/momentra',
    });
    assert.equal(prod.testMode, false);
    assert.equal(prod.dbUrl, 'postgresql://u:p@prod-host:5432/momentra');
  });

  it('freshly migrated disposable DB: ledger order, V128 checksum, 20 accounts, FKs, constraints, indexes, rollback', async () => {
    const dbCheck = await pool.query<{ db: string }>('SELECT current_database() AS db');
    assert.equal(dbCheck.rows[0]!.db, APPROVED_TEST_DB_NAME);

    // Ledger matches V128 file checksum and excludes V103 & V030
    const v128Path = path.join(FRDS_ROOT, 'migrations/business/V128__biz_amd_int_001_shared_engine_accounts.sql');
    const expectedV128Hash = createHash('sha256').update(fs.readFileSync(v128Path, 'utf8')).digest('hex');
    const ledgerV128 = await pool.query<{ checksum: string }>(
      `SELECT checksum FROM public.momentra_migration_ledger WHERE migration_file = $1`,
      ['V128__biz_amd_int_001_shared_engine_accounts.sql']
    );
    assert.equal(ledgerV128.rows.length, 1);
    assert.equal(ledgerV128.rows[0]!.checksum, expectedV128Hash);

    const forbidden = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM public.momentra_migration_ledger
       WHERE migration_file ILIKE '%V103%' OR migration_file ILIKE '%V030%'`
    );
    assert.equal(forbidden.rows[0]!.n, '0');

    // Exact 20 system accounts and AMD-INT-001 classifications
    const accts = await pool.query<{ account_code: string; account_class: string; normal_balance: string }>(
      `SELECT account_code, account_class, normal_balance FROM biz.system_account ORDER BY account_code`
    );
    assert.equal(accts.rows.length, 20);
    const byCode = new Map(accts.rows.map((r) => [r.account_code, r]));
    assert.deepEqual(byCode.get('GRNI'), { account_code: 'GRNI', account_class: 'LIABILITY', normal_balance: 'CREDIT' });
    assert.deepEqual(byCode.get('INVENTORY_PENDING_RECEIPT'), { account_code: 'INVENTORY_PENDING_RECEIPT', account_class: 'ASSET', normal_balance: 'DEBIT' });
    assert.deepEqual(byCode.get('INVENTORY_LOSS'), { account_code: 'INVENTORY_LOSS', account_class: 'EXPENSE', normal_balance: 'DEBIT' });
    assert.deepEqual(byCode.get('INVENTORY_GAIN'), { account_code: 'INVENTORY_GAIN', account_class: 'REVENUE', normal_balance: 'CREDIT' });
    assert.deepEqual(byCode.get('EXPENSE_CLEARING'), { account_code: 'EXPENSE_CLEARING', account_class: 'ASSET', normal_balance: 'DEBIT' });

    // Constraints & FKs on V128 tables
    const constraints = await pool.query<{ conname: string }>(
      `SELECT c.conname FROM pg_constraint c
       JOIN pg_namespace n ON n.oid = c.connamespace
       WHERE n.nspname = 'biz'
         AND c.conname IN (
           'fk_acq_recog__company', 'ck_acq_recog_kind', 'ck_acq_recog_status',
           'uq_acq_match__recog_invoice_line', 'fk_acq_match__recog', 'fk_acq_match__company',
           'fk_acq_price_adj__company', 'fk_exp_alloc__company',
           'uq_phys_mov_corr__original', 'fk_phys_mov_corr__company'
         )`
    );
    assert.equal(constraints.rows.length, 10);

    // Indexes on V128 tables
    const indexes = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'biz'
       AND indexname IN ('ix_acq_recog__company_status', 'ix_exp_alloc__source_journal')`
    );
    assert.equal(indexes.rows.length, 2);

    // Transaction rollback proof: failing DDL + ledger insert leaves zero state
    const probeFile = `V999__rollback_probe_${randomUUID().slice(0, 8)}.sql`;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO public.momentra_migration_ledger (migration_file, checksum) VALUES ($1, 'probe')`,
        [probeFile]
      );
      let failed = false;
      try {
        await client.query(`CREATE TABLE biz.nonexistent_fk_fail (id UUID REFERENCES biz.does_not_exist(id))`);
      } catch {
        failed = true;
        await client.query('ROLLBACK');
      }
      assert.equal(failed, true);
    } finally {
      client.release();
    }
    const leaked = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM public.momentra_migration_ledger WHERE migration_file = $1`,
      [probeFile]
    );
    assert.equal(leaked.rows[0]!.n, '0');
  });

  it('money precision: INR 2dp, trailing zeros, 0dp JPY, 3dp KWD/BHD, excess nonzero rejected, signed & overflow', () => {
    // INR 2dp
    assert.equal(parseMoneyDecimal('200.00', 'INR'), '200.00');
    assert.equal(moneyToMinorUnits('200.00', 'INR'), 20000n);
    assert.equal(minorUnitsToMoney(20000n, 'INR'), '200.00');

    // Stored Postgres NUMERIC(19,4) trailing zeros normalized without rounding
    assert.equal(normalizeStoredMoneyDecimal('1000.0000', 'INR'), '1000');
    assert.equal(normalizeStoredMoneyDecimal('12.5000', 'INR'), '12.5');
    assert.equal(normalizeStoredMoneyDecimal('0.0000', 'INR', { allowZero: true }), '0');
    assert.equal(normalizeStoredMoneyDecimal('500.0000', 'JPY'), '500');
    assert.equal(normalizeStoredMoneyDecimal('10.1250', 'KWD'), '10.125');

    // Zero-decimal currency (JPY)
    assert.equal(parseMoneyDecimal('1500', 'JPY'), '1500');
    assert.equal(moneyToMinorUnits('1500', 'JPY'), 1500n);
    assert.equal(minorUnitsToMoney(1500n, 'JPY'), '1500');
    assert.throws(() => parseMoneyDecimal('1500.5', 'JPY'), /exceeds 0 decimal places/);
    assert.throws(() => normalizeStoredMoneyDecimal('1500.1000', 'JPY'), /exceeds 0 decimal places/);

    // Three-decimal currencies (KWD / BHD / OMR)
    assert.equal(parseMoneyDecimal('12.345', 'KWD'), '12.345');
    assert.equal(moneyToMinorUnits('12.345', 'KWD'), 12345n);
    assert.equal(minorUnitsToMoney(12345n, 'KWD'), '12.345');
    assert.equal(parseMoneyDecimal('0.001', 'BHD'), '0.001');
    assert.throws(() => parseMoneyDecimal('12.3456', 'KWD'), /exceeds 3 decimal places/);
    assert.throws(() => normalizeStoredMoneyDecimal('12.3451', 'KWD'), /exceeds 3 decimal places/);

    // Nonzero excess precision MUST be rejected (never silently rounded)
    assert.throws(() => parseMoneyDecimal('12.345', 'INR'), /exceeds 2 decimal places/);
    assert.throws(() => normalizeStoredMoneyDecimal('12.3450', 'INR'), /exceeds 2 decimal places/);
    assert.throws(() => normalizeStoredMoneyDecimal('100.0001', 'INR'), /exceeds 2 decimal places/);

    // Negative adjustments where explicitly authorized via parseSignedMoneyDecimal
    assert.equal(parseSignedMoneyDecimal('-25.50', 'INR'), '-25.50');
    assert.equal(moneyToMinorUnits('-25.50', 'INR', { allowNegative: true }), -2550n);
    assert.equal(minorUnitsToMoney(-2550n, 'INR'), '-25.50');
    assert.throws(() => parseMoneyDecimal('-25.50', 'INR'), /non-negative/);

    // Float rejection, overflow, invalid strings
    assert.throws(() => parseMoneyDecimal(12.34, 'INR'), /integer minor-unit counts or use a decimal string/);
    assert.throws(() => parseMoneyDecimal('1000000000000000.00', 'INR'), /overflows supported precision/);
    assert.throws(() => parseMoneyDecimal('NaN', 'INR'), /must be a decimal string/);
    assert.throws(() => parseMoneyDecimal('0.00', 'INR', { allowZero: false }), /must be positive/);
    assert.throws(() => parseQuantityDecimal(1.5), /decimal string/);
    assert.throws(() => parseQuantityDecimal('1.1234567'), /exceeds 6 decimal places/);
  });

  it('largest-remainder allocation: deterministic conservation, tie-break stability, partial allocations', () => {
    // 100.00 INR (10000 minor) split 1:1:1 with deterministic tie-break IDs
    const a1 = allocateLargestRemainder(10000n, [1n, 1n, 1n], {
      tieBreakIds: ['line-c', 'line-a', 'line-b'],
    });
    assert.deepEqual(a1, [3333n, 3334n, 3333n]);
    assert.equal(a1.reduce((x, y) => x + y, 0n), 10000n);

    // Exact same result on repeated calls (deterministic)
    const a2 = allocateLargestRemainder(10000n, [1n, 1n, 1n], {
      tieBreakIds: ['line-c', 'line-a', 'line-b'],
    });
    assert.deepEqual(a2, a1);

    // Partial allocation across uneven weights (3-decimal KWD: 1000 minor = 1.000 KWD across 3:7:11)
    const kwd = allocateLargestRemainder(1000n, [3n, 7n, 11n], {
      tieBreakIds: ['a', 'b', 'c'],
    });
    assert.equal(kwd.reduce((x, y) => x + y, 0n), 1000n);
    assert.deepEqual(kwd.map((m) => minorUnitsToMoney(m, 'KWD')), ['0.143', '0.333', '0.524']);
  });
});
