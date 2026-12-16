/**
 * AMD-INT-001 / C4 — AllocateProductionCost dependency disposition (Classification B)
 * & shared EXPENSE_CLEARING / WIP allocation infrastructure primitive verification.
 *
 * IMPORTANT: AllocateProductionCost remains DEACTIVATED in the public command registry
 * (not operationally ready; P7 Manufacturing + RecordExpense deferred).
 * These tests verify:
 * 1. AllocateProductionCost remains deactivated (501 BIZ_OPERATION_UNAVAILABLE) at /v1/biz/commands.
 * 2. EXPENSE_CLEARING is strictly restricted to JT_PRODUCTION_COST lifecycle (no unrestricted posting).
 * 3. The shared infrastructure primitive (allocateProductionCostCommand) satisfies DEC-INT-EXP-CLEAR-01
 *    using test-only fixture journals: zero EXPENSE_CLEARING residual, partial + full allocation,
 *    over-allocation / duplicate capitalization rejection, concurrent lock serialization, cross-company
 *    and currency mismatch rejection.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { assertConnectedTestDatabaseIdentity } from '../src/platform/database/test-database-safety.ts';
import { firebaseUserId } from '../src/platform/auth/uuid.ts';
import { P28_IMPLEMENTED_COMMANDS, classifyCommand } from '../src/modules/biz/command-registry.ts';
import { enableCompanyAccounts } from '../src/modules/biz/financial-accounts.ts';
import { persistBalancedJournalEntry } from '../src/modules/biz/journal-foundation.ts';
import { allocateProductionCostCommand } from '../src/modules/biz/production-cost-commands.ts';

process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';

const app = createApp();
const pool = getPool();
const devProject = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
const auth = (uid: string) => ({ 'X-Dev-Firebase-Uid': uid });
const idem = () => ({ 'Idempotency-Key': randomUUID() });

function reqCtx(uid: string) {
  return {
    firebaseUid: uid,
    firebaseProjectId: devProject,
    userId: firebaseUserId(devProject, uid),
    correlationId: randomUUID(),
    roles: [],
    permissions: [],
  };
}

async function setupCompanyAndMoment(ownerUid: string) {
  const cRes = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: `C4-${randomUUID().slice(0, 8)}`, baseCurrencyCode: 'INR' });
  assert.equal(cRes.status, 201, JSON.stringify(cRes.body));
  const companyId = cRes.body.data.companyId as string;

  const dRes = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      momentType: 'MANUFACTURING',
      displayName: 'C4 Plant',
      operatingModel: 'MAKE_TO_STOCK',
    });
  assert.equal(dRes.status, 201, JSON.stringify(dRes.body));
  const momentId = dRes.body.data.momentId as string;
  const capRes = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_GUIDED'],
      expectedVersion: dRes.body.data.version,
    });
  assert.equal(capRes.status, 200, JSON.stringify(capRes.body));
  const actRes = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(ownerUid))
    .set(idem())
    .send({ companyId, expectedVersion: capRes.body.data.version });
  assert.equal(actRes.status, 200, JSON.stringify(actRes.body));
  return { companyId, momentId };
}

/** Test-only fixture: inserts a balanced EXPENSE journal directly into DB to exercise shared clearing primitive. */
async function insertTestExpenseFixture(
  companyId: string,
  momentId: string,
  ownerUid: string,
  amount: string
): Promise<string> {
  const actorUserId = firebaseUserId(devProject, ownerUid);
  return withTransaction(async (client) => {
    await enableCompanyAccounts(client, {
      companyId,
      accountCodes: ['EXPENSE', 'CASH'],
      actorUserId,
    });
    const res = await persistBalancedJournalEntry(client, {
      companyId,
      momentId,
      businessEffectiveOn: '2026-04-10',
      baseCurrencyCode: 'INR',
      sourceCommandId: `test-fixture-expense:${randomUUID()}`,
      sourceDocumentType: 'TEST_FIXTURE_EXPENSE',
      sourceDocumentId: randomUUID(),
      memo: 'Test fixture posted expense for C4 primitive verification',
      lines: [
        { accountCode: 'EXPENSE', debitBase: amount, creditBase: '0' },
        { accountCode: 'CASH', debitBase: '0', creditBase: amount },
      ],
      actorUserId,
    });
    return res.journalEntryId;
  });
}

describe('AMD-INT-001 C4 AllocateProductionCost dependency & shared clearing primitive', () => {
  before(async () => {
    await assertConnectedTestDatabaseIdentity(pool);
    enableRedisForTests();
  });

  after(async () => {
    await closeQueues();
    await closeRedis();
    await closePool();
  });

  it('AllocateProductionCost remains deactivated at command registry and HTTP gateway (Classification B)', async () => {
    assert.ok(
      !(P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('AllocateProductionCost'),
      'AllocateProductionCost must remain excluded from P28_IMPLEMENTED_COMMANDS'
    );
    assert.equal(classifyCommand('AllocateProductionCost').state, 'UNSUPPORTED');

    const owner = `c4-deact-${randomUUID()}`;
    const { companyId, momentId } = await setupCompanyAndMoment(owner);
    const res = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateProductionCost',
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {
          sourceJournalEntryId: randomUUID(),
          amount: '50.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(res.body.details?.reasonCode, 'UNSUPPORTED_COMMAND');
  });

  it('EXPENSE_CLEARING rejects unrestricted journal postings outside JT_PRODUCTION_COST', async () => {
    const owner = `c4-restr-${randomUUID()}`;
    const { companyId, momentId } = await setupCompanyAndMoment(owner);
    const actorUserId = firebaseUserId(devProject, owner);

    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await enableCompanyAccounts(client, {
            companyId,
            accountCodes: ['EXPENSE_CLEARING', 'CASH'],
            actorUserId,
          });
          await persistBalancedJournalEntry(client, {
            companyId,
            momentId,
            businessEffectiveOn: '2026-04-10',
            baseCurrencyCode: 'INR',
            sourceCommandId: `illegal-clearing:${randomUUID()}`,
            sourceDocumentType: 'ARBITRARY_POST',
            sourceDocumentId: randomUUID(),
            lines: [
              { accountCode: 'EXPENSE_CLEARING', debitBase: '100.00', creditBase: '0' },
              { accountCode: 'CASH', debitBase: '0', creditBase: '100.00' },
            ],
            actorUserId,
          });
        }),
      (err: unknown) => {
        const e = err as { details?: { reasonCode?: string } };
        assert.equal(e.details?.reasonCode, 'EXPENSE_CLEARING_RESTRICTED');
        return true;
      }
    );
  });

  it('shared clearing primitive enforces atomic zero-residual clearing, over-allocation block, and concurrency', async () => {
    const owner = `c4-prim-${randomUUID()}`;
    const { companyId, momentId } = await setupCompanyAndMoment(owner);
    const otherOwner = `c4-other-${randomUUID()}`;
    const other = await setupCompanyAndMoment(otherOwner);
    const expenseJeId = await insertTestExpenseFixture(companyId, momentId, owner, '100.00');

    // Partial allocation 1: 40.00
    const r1 = await withTransaction((client) =>
      allocateProductionCostCommand(client, reqCtx(owner), {
        companyId,
        momentId,
        sourceJournalEntryId: expenseJeId,
        amount: '40.00',
        currencyCode: 'INR',
      })
    );
    assert.equal(r1.clearingResidual, '0');
    assert.equal(Number(r1.remainingAllocatableAmount), 60);

    // Cross-company rejection
    await assert.rejects(
      () =>
        withTransaction((client) =>
          allocateProductionCostCommand(client, reqCtx(otherOwner), {
            companyId: other.companyId,
            momentId: other.momentId,
            sourceJournalEntryId: expenseJeId,
            amount: '10.00',
            currencyCode: 'INR',
          })
        ),
      (err: unknown) => {
        assert.equal((err as { details?: { reasonCode?: string } }).details?.reasonCode, 'SOURCE_EXPENSE_NOT_FOUND');
        return true;
      }
    );

    // Currency mismatch rejection
    await assert.rejects(
      () =>
        withTransaction((client) =>
          allocateProductionCostCommand(client, reqCtx(owner), {
            companyId,
            momentId,
            sourceJournalEntryId: expenseJeId,
            amount: '10.00',
            currencyCode: 'USD',
          })
        ),
      (err: unknown) => {
        assert.equal((err as { details?: { reasonCode?: string } }).details?.reasonCode, 'CURRENCY_MISMATCH');
        return true;
      }
    );

    // Concurrent allocations of 40.00 + 40.00 against remaining 60.00: exactly ONE succeeds, ONE fails!
    const [cA, cB] = await Promise.allSettled([
      withTransaction((client) =>
        allocateProductionCostCommand(client, reqCtx(owner), {
          companyId,
          momentId,
          sourceJournalEntryId: expenseJeId,
          amount: '40.00',
          currencyCode: 'INR',
        })
      ),
      withTransaction((client) =>
        allocateProductionCostCommand(client, reqCtx(owner), {
          companyId,
          momentId,
          sourceJournalEntryId: expenseJeId,
          amount: '40.00',
          currencyCode: 'INR',
        })
      ),
    ]);
    const fulfilled = [cA, cB].filter((x) => x.status === 'fulfilled');
    const rejected = [cA, cB].filter((x) => x.status === 'rejected');
    assert.equal(fulfilled.length, 1, 'exactly one concurrent allocation must succeed');
    assert.equal(rejected.length, 1, 'second concurrent allocation must be rejected');
    assert.equal(
      ((rejected[0] as PromiseRejectedResult).reason as { details?: { reasonCode?: string } }).details?.reasonCode,
      'ALLOCATION_EXCEEDS_REMAINING'
    );

    // Remaining 20.00 succeeds; then any further allocation fails
    await withTransaction((client) =>
      allocateProductionCostCommand(client, reqCtx(owner), {
        companyId,
        momentId,
        sourceJournalEntryId: expenseJeId,
        amount: '20.00',
        currencyCode: 'INR',
      })
    );
    await assert.rejects(
      () =>
        withTransaction((client) =>
          allocateProductionCostCommand(client, reqCtx(owner), {
            companyId,
            momentId,
            sourceJournalEntryId: expenseJeId,
            amount: '0.01',
            currencyCode: 'INR',
          })
        ),
      (err: unknown) => {
        assert.equal((err as { details?: { reasonCode?: string } }).details?.reasonCode, 'ALLOCATION_EXCEEDS_REMAINING');
        return true;
      }
    );

    // Verify exact final ledger: EXPENSE_CLEARING = 0, WIP = +100, EXPENSE = 0, CASH = -100
    const nets = await pool.query<{ account_code: string; net: string }>(
      `SELECT jl.account_code, COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
         FROM biz.journal_line jl
         JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
        WHERE je.company_id = $1 AND je.status = 'POSTED'
        GROUP BY jl.account_code`,
      [companyId]
    );
    const byCode = Object.fromEntries(nets.rows.map((r) => [r.account_code, Number(r.net)]));
    assert.equal(byCode.EXPENSE_CLEARING, 0);
    assert.equal(byCode.WIP, 100);
    assert.equal(byCode.EXPENSE, 0);
    assert.equal(byCode.CASH, -100);
  });
});
