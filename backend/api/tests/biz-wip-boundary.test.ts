/**
 * AMD-INV-001 / INV-I — P4 shared WIP/custody boundary (no P7 activation).
 */
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { closePool, getPool } from '../src/platform/database/pool.ts';
import { classifyCommand } from '../src/modules/biz/command-registry.ts';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';

const pool = getPool();

describe('INV-I WIP / P7 boundary', () => {
  after(async () => {
    await closePool().catch(() => undefined);
  });

  it('INVENTORY+WIP+EXPENSE_CLEARING system accounts are seeded', async () => {
    const sa = await pool.query<{ account_code: string }>(
      `SELECT account_code FROM biz.system_account
       WHERE account_code IN ('WIP','INVENTORY','EXPENSE_CLEARING')
       ORDER BY 1`
    );
    assert.deepEqual(
      sa.rows.map((r) => r.account_code),
      ['EXPENSE_CLEARING', 'INVENTORY', 'WIP']
    );
  });

  it('P7 production workflow commands remain unavailable', () => {
    for (const c of [
      'StartProduction',
      'RecordProductionOutput',
      'ApproveOrReleaseProductionPlan',
      'GiveJobWork',
      'TakeJobWork',
    ]) {
      const state = classifyCommand(c).state;
      assert.ok(
        state === 'UNSUPPORTED' || state === 'APPROVAL_BOUND_FAIL_CLOSED',
        `${c}=${state}`
      );
    }
  });

  it('custody movement types exist in inventory_movement check constraint', async () => {
    const ck = await pool.query<{ check_clause: string }>(
      `SELECT pg_get_constraintdef(oid) AS check_clause
       FROM pg_constraint
       WHERE conrelid = 'biz.inventory_movement'::regclass
         AND contype = 'c'
         AND conname = 'ck_inv_move__movement_type'`
    );
    const clause = ck.rows[0]?.check_clause ?? '';
    assert.match(clause, /CUSTODY_DISPATCH/);
    assert.match(clause, /CUSTODY_RECEIPT/);
    assert.match(clause, /PRODUCTION_CONSUME/);
    assert.match(clause, /PRODUCTION_OUTPUT/);
  });
});
