/**
 * WP-P2.2 — Additive biz schema / tenant foundation acceptance (disposable DB only).
 *
 * Canonical IDs exercised:
 * - DB-ATC-001 tenant composite FK
 * - DB-ATC-003 NUMERIC money (no float on foundation)
 * - DB-ATC-020 / DB-ATC-LEG-001 legacy preservation + V103 absent
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it, before, after } from 'node:test';
import { Pool, type PoolClient } from 'pg';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

function requireDisposablePool(): Pool {
  assert.equal(isTestDatabaseModeRequested(), true, 'MOMENTRA_REQUIRE_TEST_DB=1 required');
  const url = resolveTestDatabaseUrl();
  assertTestDatabaseSafe(url);
  return new Pool({ connectionString: url });
}

describe('WP-P2.2 biz database foundation', () => {
  let pool: Pool;
  let client: PoolClient;

  before(async () => {
    pool = requireDisposablePool();
    client = await pool.connect();
    await assertConnectedTestDatabaseIdentity(client);
  });

  after(async () => {
    client?.release();
    await pool?.end();
  });

  it('DB-ATC-020 / DB-ATC-LEG-001: legacy business schema present; V103 not applied; biz exists', async () => {
    const biz = await client.query(
      `SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'biz') AS ok`
    );
    assert.equal(biz.rows[0].ok, true);

    const legacy = await client.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
       WHERE table_schema = 'business' AND table_type = 'BASE TABLE'`
    );
    assert.ok(legacy.rows[0].n >= 1, 'legacy business.* tables must remain');

    const v103 = await client.query(
      `SELECT count(*)::int AS n FROM public.momentra_migration_ledger
       WHERE migration_file LIKE 'V103%'`
    );
    assert.equal(v103.rows[0].n, 0);

    const applied = await client.query(
      `SELECT migration_file FROM public.momentra_migration_ledger
       WHERE migration_file IN (
         'V106__biz_schema_foundation.sql',
         'V107__biz_tenant_foundation_tables.sql'
       )
       ORDER BY 1`
    );
    assert.deepEqual(
      applied.rows.map((r) => r.migration_file),
      ['V106__biz_schema_foundation.sql', 'V107__biz_tenant_foundation_tables.sql']
    );
  });

  it('assigned M2 tables/columns exist (7 tables; M3+ may add more)', async () => {
    const tables = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_type = 'BASE TABLE'
       ORDER BY 1`
    );
    const names = new Set(tables.rows.map((r) => r.table_name));
    for (const required of [
      'approval_threshold_rule',
      'business_moment',
      'company',
      'company_invite',
      'company_membership',
      'moment_capability',
      'moment_grant',
    ]) {
      assert.ok(names.has(required), `missing M2 table ${required}`);
    }
  });

  it('DB-ATC-003: foundation money column is NUMERIC (not float)', async () => {
    const col = await client.query(
      `SELECT data_type, numeric_precision, numeric_scale
       FROM information_schema.columns
       WHERE table_schema = 'biz'
         AND table_name = 'approval_threshold_rule'
         AND column_name = 'threshold_amount'`
    );
    assert.equal(col.rows[0].data_type, 'numeric');
    assert.equal(Number(col.rows[0].numeric_precision), 19);
    assert.equal(Number(col.rows[0].numeric_scale), 4);
  });

  it('null versus zero preserved for threshold_amount', async () => {
    const companyId = randomUUID();
    await client.query(`INSERT INTO biz.company (company_id, display_name) VALUES ($1, 'null-zero')`, [
      companyId,
    ]);
    const ruleId = randomUUID();
    await client.query(
      `INSERT INTO biz.approval_threshold_rule
         (rule_id, company_id, action_code, currency_code, threshold_amount, effective_from)
       VALUES ($1, $2, 'TEST', 'INR', NULL, CURRENT_DATE)`,
      [ruleId, companyId]
    );
    const row = await client.query(
      `SELECT threshold_amount IS NULL AS is_null FROM biz.approval_threshold_rule WHERE rule_id = $1`,
      [ruleId]
    );
    assert.equal(row.rows[0].is_null, true);
    await client.query(`DELETE FROM biz.approval_threshold_rule WHERE rule_id = $1`, [ruleId]);
    await client.query(`DELETE FROM biz.company WHERE company_id = $1`, [companyId]);
  });

  it('company-scoped uniqueness and invalid status rejection', async () => {
    const companyId = randomUUID();
    const userId = randomUUID();
    await client.query(`INSERT INTO biz.company (company_id, display_name) VALUES ($1, 'uniq')`, [
      companyId,
    ]);
    await client.query(
      `INSERT INTO biz.company_membership
         (membership_id, company_id, user_id, role_code)
       VALUES ($1, $2, $3, 'OWNER')`,
      [randomUUID(), companyId, userId]
    );
    await assert.rejects(
      () =>
        client.query(
          `INSERT INTO biz.company_membership
             (membership_id, company_id, user_id, role_code)
           VALUES ($1, $2, $3, 'OWNER')`,
          [randomUUID(), companyId, userId]
        ),
      /unique|duplicate/i
    );
    await assert.rejects(
      () =>
        client.query(`UPDATE biz.company SET status = 'NOPE' WHERE company_id = $1`, [companyId]),
      /ck_company__status|check constraint/i
    );
    await client.query(`DELETE FROM biz.company_membership WHERE company_id = $1`, [companyId]);
    await client.query(`DELETE FROM biz.company WHERE company_id = $1`, [companyId]);
  });

  it('DB-ATC-001: composite tenant FK rejects cross-company moment child', async () => {
    const companyA = randomUUID();
    const companyB = randomUUID();
    const momentId = randomUUID();
    await client.query(`INSERT INTO biz.company (company_id, display_name) VALUES ($1, 'A'), ($2, 'B')`, [
      companyA,
      companyB,
    ]);
    await client.query(
      `INSERT INTO biz.business_moment (moment_id, company_id, moment_type, display_name)
       VALUES ($1, $2, 'RETAIL_STORE', 'm')`,
      [momentId, companyA]
    );
    await assert.rejects(
      () =>
        client.query(
          `INSERT INTO biz.moment_capability
             (moment_capability_id, company_id, moment_id, capability_code)
           VALUES ($1, $2, $3, 'CAP')`,
          [randomUUID(), companyB, momentId]
        ),
      /foreign key|fk_moment_capability/i
    );
    await client.query(`DELETE FROM biz.business_moment WHERE moment_id = $1`, [momentId]);
    await client.query(`DELETE FROM biz.company WHERE company_id = ANY($1::uuid[])`, [
      [companyA, companyB],
    ]);
  });

  it('transaction rollback leaves no foundation rows', async () => {
    const companyId = randomUUID();
    await client.query('BEGIN');
    await client.query(`INSERT INTO biz.company (company_id, display_name) VALUES ($1, 'rollback')`, [
      companyId,
    ]);
    await client.query('ROLLBACK');
    const row = await client.query(`SELECT 1 FROM biz.company WHERE company_id = $1`, [companyId]);
    assert.equal(row.rowCount, 0);
  });

  it('PUBLIC has no USAGE on biz schema', async () => {
    const priv = await client.query(
      `SELECT has_schema_privilege('public', 'biz', 'USAGE') AS ok`
    );
    assert.equal(priv.rows[0].ok, false);
  });
});
