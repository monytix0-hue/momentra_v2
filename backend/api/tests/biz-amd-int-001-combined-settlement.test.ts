/**
 * AMD-INT-001 / C6 — Combined Settlement and Advance (DEC-FIN-OVERPAY-01)
 * Mandatory Real-PostgreSQL Acceptance Suite covering all 27 required scenarios.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { executeApprovedCommand } from '../src/modules/biz/approved-execution.ts';
import { firebaseUserId } from '../src/platform/auth/uuid.ts';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.ALLOW_DEV_AUTH = '1';

const devProject = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
const app = createApp();
const pool = getPool();

const auth = (uid: string) => ({ 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' });
const idem = (k?: string) => ({ 'Idempotency-Key': k ?? randomUUID() });

async function setupFinanceEnv(owner: string, openingCash = '5000.00') {
  const c = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: `C6-${randomUUID().slice(0, 6)}`, baseCurrencyCode: 'INR' });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  const companyId = c.body.data.companyId as string;

  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: c.body.data.version },
    });

  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName: 'C6 Trading' });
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

  // Record opening cash so PaySomeone has verified funding
  const oc = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningCash',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        balanceStatus: 'AMOUNT',
        amount: openingCash,
        currencyCode: 'INR',
        businessEffectiveOn: '2024-04-01',
      },
    });
  assert.equal(oc.status, 200, JSON.stringify(oc.body));

  const cust1 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Cust A' },
    });
  assert.equal(cust1.status, 200, JSON.stringify(cust1.body));

  const cust2 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Cust B' },
    });
  assert.equal(cust2.status, 200, JSON.stringify(cust2.body));

  const sup1 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Sup A' },
    });
  assert.equal(sup1.status, 200, JSON.stringify(sup1.body));

  const sup2 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Sup B' },
    });
  assert.equal(sup2.status, 200, JSON.stringify(sup2.body));

  return {
    companyId,
    momentId,
    customer1Id: cust1.body.data.resource.partyId as string,
    customer2Id: cust2.body.data.resource.partyId as string,
    supplier1Id: sup1.body.data.resource.partyId as string,
    supplier2Id: sup2.body.data.resource.partyId as string,
  };
}

async function createReceivable(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupFinanceEnv>>,
  partyId: string,
  amount: string
) {
  const r = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningReceivable',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        partyId,
        amount,
        currencyCode: 'INR',
        businessEffectiveOn: '2024-04-01',
      },
    });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.data.obligationId as string;
}

async function createPayable(
  owner: string,
  ctx: Awaited<ReturnType<typeof setupFinanceEnv>>,
  partyId: string,
  amount: string
) {
  const r = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'RecordOpeningPayable',
      schemaVersion: 'biz.v1',
      companyId: ctx.companyId,
      momentId: ctx.momentId,
      payload: {
        partyId,
        amount,
        currencyCode: 'INR',
        businessEffectiveOn: '2024-04-01',
      },
    });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.data.obligationId as string;
}

async function accountNet(companyId: string, code: string): Promise<number> {
  const r = await pool.query<{ net: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
      WHERE je.company_id = $1 AND je.status = 'POSTED' AND jl.account_code = $2`,
    [companyId, code]
  );
  return Number(r.rows[0]!.net);
}

async function assertBalancedAndClean(companyId: string) {
  const r = await pool.query<{ diff: string; susp: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS diff,
            COUNT(*) FILTER (WHERE jl.account_code = 'SUSPENSE')::text AS susp
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
      WHERE je.company_id = $1`,
    [companyId]
  );
  assert.equal(Number(r.rows[0]!.diff), 0, 'All journals must balance exactly');
  assert.equal(Number(r.rows[0]!.susp), 0, 'SUSPENSE must never be used');
}

describe('AMD-INT-001 C6 DEC-FIN-OVERPAY-01 combined settlement and advance (27 scenarios)', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('exact settlement, customer & supplier overpayments, missing confirmation, and idempotent retry', async () => {
    const owner = `c6-basic-${randomUUID()}`;
    const ctx = await setupFinanceEnv(owner, '2000.00');
    const ar1 = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    const ar2 = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    const ap1 = await createPayable(owner, ctx, ctx.supplier1Id, '150.00');

    // Exact settlement without advance
    const exact = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: ar1, amount: '100.00', currencyCode: 'INR' },
      });
    assert.equal(exact.status, 200, JSON.stringify(exact.body));
    assert.equal(exact.body.data.advanceId, null);
    assert.equal(exact.body.data.excessAmount, '0');
    assert.equal(exact.body.data.obligationStatus, 'SETTLED');

    // Missing confirmation on overpayment MUST reject (never silently default to true)
    const unconf1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: ar2, amount: '140.00', currencyCode: 'INR' },
      });
    assert.equal(unconf1.status, 400, JSON.stringify(unconf1.body));
    assert.equal(unconf1.body.details?.reasonCode, 'OVER_SETTLEMENT');

    const unconf2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: ar2, amount: '140.00', currencyCode: 'INR', confirmExcessToAdvance: false },
      });
    assert.equal(unconf2.status, 400, JSON.stringify(unconf2.body));
    assert.equal(unconf2.body.details?.reasonCode, 'OVER_SETTLEMENT');

    // Customer overpayment with explicit confirmation -> Dr CASH 140, Cr AR 100, Cr CUSTOMER_ADVANCE 40 + idempotent retry
    const retryKey = randomUUID();
    const custOver = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(retryKey))
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: ar2,
          amount: '140.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(custOver.status, 200, JSON.stringify(custOver.body));
    assert.equal(custOver.body.data.allocatedAmount, '100.00');
    assert.equal(custOver.body.data.excessAmount, '40.00');
    assert.ok(custOver.body.data.advanceId);
    assert.equal(custOver.body.data.newRevenue, '0');
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -40);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 0);
    assert.equal(await accountNet(ctx.companyId, 'SALES'), 0);

    // Lost-response idempotent retry returns exact same settlement & advance without duplicate rows
    const retry = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem(retryKey))
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: ar2,
          amount: '140.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(retry.status, 200, JSON.stringify(retry.body));
    assert.equal(retry.body.data.settlementId, custOver.body.data.settlementId);
    assert.equal(retry.body.data.advanceId, custOver.body.data.advanceId);
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -40);

    // Supplier overpayment with explicit confirmation -> Dr AP 150, Dr SUPPLIER_ADVANCE 50, Cr CASH 200
    const supOver = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: ap1,
          amount: '200.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(supOver.status, 200, JSON.stringify(supOver.body));
    assert.equal(supOver.body.data.allocatedAmount, '150.00');
    assert.equal(supOver.body.data.excessAmount, '50.00');
    assert.ok(supOver.body.data.advanceId);
    assert.equal(supOver.body.data.newExpense, '0');
    assert.equal(await accountNet(ctx.companyId, 'SUPPLIER_ADVANCE'), 50);
    assert.equal(await accountNet(ctx.companyId, 'AP'), 0);
    assert.equal(await accountNet(ctx.companyId, 'EXPENSE'), 0);
    // Cash = 2000 (open) + 100 (exact) + 140 (cust overpay) - 200 (sup overpay) = 2040
    assert.equal(await accountNet(ctx.companyId, 'CASH'), 2040);
    await assertBalancedAndClean(ctx.companyId);
  });

  it('multiple obligations, partial + full settlement, advance remainder, exact decimal rounding, and allocation validation', async () => {
    const owner = `c6-multi-${randomUUID()}`;
    const ctx = await setupFinanceEnv(owner, '5000.00');
    const otherOwner = `c6-other-${randomUUID()}`;
    const other = await setupFinanceEnv(otherOwner, '1000.00');

    const ar1 = await createReceivable(owner, ctx, ctx.customer1Id, '33.33');
    const ar2 = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    const arOtherParty = await createReceivable(owner, ctx, ctx.customer2Id, '50.00');
    const arOtherCompany = await createReceivable(otherOwner, other, other.customer1Id, '50.00');

    // Invalid allocation: neither obligationId nor allocations
    const inv1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { amount: '50.00', currencyCode: 'INR' },
      });
    assert.equal(inv1.status, 400, JSON.stringify(inv1.body));

    // Duplicate obligationId rejected
    const dup = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '20.00',
          currencyCode: 'INR',
          allocations: [
            { obligationId: ar1, amount: '10.00' },
            { obligationId: ar1, amount: '10.00' },
          ],
        },
      });
    assert.equal(dup.status, 400, JSON.stringify(dup.body));
    assert.equal(dup.body.details?.reasonCode, 'DUPLICATE_OBLIGATION_ALLOCATION');

    // Cross-party rejection
    const xParty = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '50.00',
          currencyCode: 'INR',
          allocations: [
            { obligationId: ar1, amount: '20.00' },
            { obligationId: arOtherParty, amount: '30.00' },
          ],
        },
      });
    assert.equal(xParty.status, 400, JSON.stringify(xParty.body));
    assert.equal(xParty.body.details?.reasonCode, 'CROSS_PARTY_ALLOCATION_BLOCKED');

    // Cross-company rejection
    const xCo = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '50.00',
          currencyCode: 'INR',
          allocations: [{ obligationId: arOtherCompany, amount: '50.00' }],
        },
      });
    assert.equal(xCo.status, 404, JSON.stringify(xCo.body));

    // Currency mismatch rejection
    const xCur = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: ar1, amount: '10.00', currencyCode: 'USD' },
      });
    assert.equal(xCur.status, 400, JSON.stringify(xCur.body));
    assert.equal(xCur.body.details?.reasonCode, 'CROSS_CURRENCY_SETTLEMENT_BLOCKED');

    // Over-allocation on single line rejected
    const overLine = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '50.00',
          currencyCode: 'INR',
          allocations: [{ obligationId: ar1, amount: '40.00' }],
        },
      });
    assert.equal(overLine.status, 400, JSON.stringify(overLine.body));
    assert.equal(overLine.body.details?.reasonCode, 'OVER_ALLOCATION');

    // Sum of allocations > total amount rejected
    const overSum = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '50.00',
          currencyCode: 'INR',
          allocations: [
            { obligationId: ar1, amount: '33.33' },
            { obligationId: ar2, amount: '30.00' },
          ],
        },
      });
    assert.equal(overSum.status, 400, JSON.stringify(overSum.body));
    assert.equal(overSum.body.details?.reasonCode, 'ALLOCATION_EXCEEDS_TOTAL');

    // Tax-dependent & inferred-exempt overpayment paths fail closed
    for (const taxTreatment of ['TAX_INCLUDED', 'TAX_EXTRA', 'EXEMPT', 'STATUTORY_GST']) {
      const txBlk = await request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'CollectMoney',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: {
            amount: '150.00',
            currencyCode: 'INR',
            confirmExcessToAdvance: true,
            taxTreatment,
            allocations: [
              { obligationId: ar1, amount: '33.33' },
              { obligationId: ar2, amount: '66.67' },
            ],
          },
        });
      assert.equal(txBlk.status, 400, `${taxTreatment}: ${JSON.stringify(txBlk.body)}`);
      assert.equal(txBlk.body.details?.reasonCode, 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35');
    }

    // Valid multi-obligation settlement: ar1 FULL (33.33 -> SETTLED), ar2 PARTIAL (66.67 -> PARTIAL 33.33), excess 12.34 -> CUSTOMER_ADVANCE!
    const multi = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '112.34',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
          allocations: [
            { obligationId: ar1, amount: '33.33' },
            { obligationId: ar2, amount: '66.67' },
          ],
        },
      });
    assert.equal(multi.status, 200, JSON.stringify(multi.body));
    assert.equal(multi.body.data.allocatedAmount, '100.00');
    assert.equal(multi.body.data.excessAmount, '12.34');
    assert.equal(multi.body.data.allocations.length, 2);
    const byObl = Object.fromEntries(
      multi.body.data.allocations.map((a: { obligationId: string; status: string; outstandingAmount: string }) => [
        a.obligationId,
        a,
      ])
    );
    assert.equal(byObl[ar1].status, 'SETTLED');
    assert.equal(Number(byObl[ar1].outstandingAmount), 0);
    assert.equal(byObl[ar2].status, 'PARTIAL');
    assert.equal(Number(byObl[ar2].outstandingAmount), 33.33);
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -12.34);
    await assertBalancedAndClean(ctx.companyId);
  });

  it('insufficient funding, concurrent funding, concurrent settlement, and concurrent advance allocation', async () => {
    const owner = `c6-conc-${randomUUID()}`;
    const ctx = await setupFinanceEnv(owner, '300.00');
    const ap1 = await createPayable(owner, ctx, ctx.supplier1Id, '150.00');
    const ap2 = await createPayable(owner, ctx, ctx.supplier2Id, '150.00');
    const ar1 = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    const ar2 = await createReceivable(owner, ctx, ctx.customer1Id, '80.00');

    // Insufficient funding: trying to pay 350 with only 300 cash fails closed (no overdraft)
    const noFund = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: ap1,
          amount: '350.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(noFund.status, 400, JSON.stringify(noFund.body));
    assert.equal(noFund.body.details?.reasonCode, 'NEGATIVE_CASH_BALANCE_FORBIDDEN');

    // Concurrent funding race: two 200.00 payments (150 AP + 50 advance) racing for 300.00 cash -> exactly ONE wins!
    const [fA, fB] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'PaySomeone',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: { obligationId: ap1, amount: '200.00', currencyCode: 'INR', confirmExcessToAdvance: true },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'PaySomeone',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: { obligationId: ap2, amount: '200.00', currencyCode: 'INR', confirmExcessToAdvance: true },
        }),
    ]);
    assert.deepEqual([fA.status, fB.status].sort(), [200, 400], JSON.stringify([fA.body, fB.body]));
    const failedFund = fA.status === 400 ? fA : fB;
    assert.equal(failedFund.body.details?.reasonCode, 'NEGATIVE_CASH_BALANCE_FORBIDDEN');

    // Concurrent settlement race on same ar1 (100.00) with 150.00 confirmed overpay -> exactly ONE wins!
    const [sA, sB] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'CollectMoney',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: { obligationId: ar1, amount: '150.00', currencyCode: 'INR', confirmExcessToAdvance: true },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'CollectMoney',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: { obligationId: ar1, amount: '150.00', currencyCode: 'INR', confirmExcessToAdvance: true },
        }),
    ]);
    assert.deepEqual([sA.status, sB.status].sort(), [200, 400], JSON.stringify([sA.body, sB.body]));
    const winningSett = sA.status === 200 ? sA : sB;
    const advanceId = winningSett.body.data.advanceId as string;
    assert.ok(advanceId);

    // Concurrent advance allocation race: two 40.00 allocations against 50.00 advance on ar2 -> exactly ONE wins!
    const [aA, aB] = await Promise.all([
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'AllocateAdvance',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: {
            advanceId,
            currencyCode: 'INR',
            allocations: [{ obligationId: ar2, amount: '40.00' }],
          },
        }),
      request(app)
        .post('/v1/biz/commands')
        .set(auth(owner))
        .set(idem())
        .send({
          commandType: 'AllocateAdvance',
          schemaVersion: 'biz.v1',
          companyId: ctx.companyId,
          momentId: ctx.momentId,
          payload: {
            advanceId,
            currencyCode: 'INR',
            allocations: [{ obligationId: ar2, amount: '40.00' }],
          },
        }),
    ]);
    assert.deepEqual([aA.status, aB.status].sort(), [200, 400], JSON.stringify([aA.body, aB.body]));
    await assertBalancedAndClean(ctx.companyId);
  });

  it('component approval, whole-command approval, missing risk evidence, and stale approval', async () => {
    const owner = `c6-ap-own-${randomUUID()}`;
    const admin = `c6-ap-adm-${randomUUID()}`;
    const ctx = await setupFinanceEnv(owner, '5000.00');

    const inv = await request(app)
      .post(`/v1/biz/companies/${ctx.companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'ADMIN' });
    assert.equal(inv.status, 201, JSON.stringify(inv.body));
    const acc = await request(app)
      .post(`/v1/biz/company-invites/${inv.body.data.inviteCode}/accept`)
      .set(auth(admin))
      .set(idem())
      .send({});
    assert.equal(acc.status, 200, JSON.stringify(acc.body));

    // Configure component D-12 policy on RecordCustomerAdvance >= 30.00 (even though CollectMoney has NO policy!)
    const compPol = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'RecordCustomerAdvance',
          currencyCode: 'INR',
          thresholdAmount: '30.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(compPol.status, 200, JSON.stringify(compPol.body));

    const arComp = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    // Exact 100.00 collection has no advance component -> succeeds immediately!
    const exactOk = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: arComp, amount: '50.00', currencyCode: 'INR' },
      });
    assert.equal(exactOk.status, 200, JSON.stringify(exactOk.body));

    // Combined 90.00 (50 AR + 40 advance >= 30 threshold) triggers component approval!
    const compGated = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: arComp, amount: '90.00', currencyCode: 'INR', confirmExcessToAdvance: true },
      });
    assert.equal(compGated.status, 403, JSON.stringify(compGated.body));
    assert.equal(compGated.body.code, 'APPROVAL_REQUIRED');

    // Client-supplied riskClass rejected (no client-authoritative risk!)
    const clientRisk = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: arComp,
          amount: '90.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
          riskClass: 'LOW',
        },
      });
    assert.equal(clientRisk.status, 400, JSON.stringify(clientRisk.body));

    // Whole-command approval policy on CollectMoney MEDIUM risk -> triggers ONLY for combined overpay (MEDIUM), not exact (LOW)!
    const wholePol = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureApprovalPolicy',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'CollectMoney',
          riskClass: 'MEDIUM',
          currencyCode: 'INR',
          thresholdAmount: '10.00',
          requiresApproval: true,
          effectiveFrom: '2020-01-01',
        },
      });
    assert.equal(wholePol.status, 200, JSON.stringify(wholePol.body));

    // Missing risk evidence (non-existent obligation under active risk policy) fails closed!
    const missingEv = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: randomUUID(), amount: '90.00', currencyCode: 'INR', confirmExcessToAdvance: true },
      });
    assert.equal(missingEv.status, 403, JSON.stringify(missingEv.body));

    // Submit approval -> independent approve -> executeApprovedCommand posts combined settlement + advance!
    const sub = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'CollectMoney',
          targetCommandId: 'CollectMoney',
          amount: '90.00',
          currencyCode: 'INR',
          payload: {
            companyId: ctx.companyId,
            momentId: ctx.momentId,
            obligationId: arComp,
            amount: '90.00',
            currencyCode: 'INR',
            confirmExcessToAdvance: true,
          },
        },
      });
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    const appr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { approvalRequestId: sub.body.data.approvalRequestId, expectedVersion: sub.body.data.version },
      });
    assert.equal(appr.status, 200, JSON.stringify(appr.body));

    const execRes = await withTransaction((client) =>
      executeApprovedCommand(
        client,
        {
          firebaseUid: admin,
          firebaseProjectId: devProject,
          userId: firebaseUserId(devProject, admin),
          correlationId: randomUUID(),
          roles: [],
          permissions: [],
        },
        { companyId: ctx.companyId, approvalRequestId: sub.body.data.approvalRequestId }
      )
    );
    assert.equal(execRes.status, 'COMMITTED', JSON.stringify(execRes));
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -40);

    // Stale approval: submit for arStale, settle arStale directly before executing approval -> executeApprovedCommand fails closed!
    const arStale = await createReceivable(owner, ctx, ctx.customer1Id, '60.00');
    const subStale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          actionCode: 'CollectMoney',
          targetCommandId: 'CollectMoney',
          amount: '80.00',
          currencyCode: 'INR',
          payload: {
            companyId: ctx.companyId,
            momentId: ctx.momentId,
            obligationId: arStale,
            amount: '80.00',
            currencyCode: 'INR',
            confirmExcessToAdvance: true,
          },
        },
      });
    assert.equal(subStale.status, 200, JSON.stringify(subStale.body));
    const apprStale = await request(app)
      .post('/v1/biz/commands')
      .set(auth(admin))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: { approvalRequestId: subStale.body.data.approvalRequestId, expectedVersion: subStale.body.data.version },
      });
    assert.equal(apprStale.status, 200, JSON.stringify(apprStale.body));

    // Settle arStale (exact LOW risk, no approval required!) so arStale is already SETTLED
    const preSettle = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: { obligationId: arStale, amount: '60.00', currencyCode: 'INR' },
      });
    assert.equal(preSettle.status, 200, JSON.stringify(preSettle.body));

    await assert.rejects(() =>
      withTransaction((client) =>
        executeApprovedCommand(
          client,
          {
            firebaseUid: admin,
            firebaseProjectId: devProject,
            userId: firebaseUserId(devProject, admin),
            correlationId: randomUUID(),
            roles: [],
            permissions: [],
          },
          { companyId: ctx.companyId, approvalRequestId: subStale.body.data.approvalRequestId }
        )
      )
    );
    await assertBalancedAndClean(ctx.companyId);
  });

  it('combined correction reverses settlement + unallocated advance atomically; downstream advance dependency blocks reversal', async () => {
    const owner = `c6-corr-${randomUUID()}`;
    const ctx = await setupFinanceEnv(owner, '5000.00');
    const ar1 = await createReceivable(owner, ctx, ctx.customer1Id, '100.00');
    const ar2 = await createReceivable(owner, ctx, ctx.customer1Id, '50.00');
    const ar3 = await createReceivable(owner, ctx, ctx.customer1Id, '80.00');

    // Combined multi-obligation settlement + 30.00 advance
    const comb1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          amount: '180.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
          allocations: [
            { obligationId: ar1, amount: '100.00' },
            { obligationId: ar2, amount: '50.00' },
          ],
        },
      });
    assert.equal(comb1.status, 200, JSON.stringify(comb1.body));
    const adv1Id = comb1.body.data.advanceId as string;
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -30);

    // Reverse unallocated combined settlement -> restores BOTH ar1 (100) & ar2 (50) and marks advance REVERSED (0)!
    const rev1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: comb1.body.data.settlementId,
          reason: 'CHEQUE_BOUNCED',
        },
      });
    assert.equal(rev1.status, 200, JSON.stringify(rev1.body));
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), 0);
    assert.equal(await accountNet(ctx.companyId, 'AR'), 230); // 100 + 50 + 80
    const adv1Row = await pool.query<{ status: string; remaining_amount: string }>(
      `SELECT status, remaining_amount::text FROM biz.advance WHERE advance_id = $1`,
      [adv1Id]
    );
    assert.equal(adv1Row.rows[0]!.status, 'REVERSED');
    assert.equal(Number(adv1Row.rows[0]!.remaining_amount), 0);

    // Now post a second combined settlement + 40.00 advance, allocate 15.00 of that advance to ar3 -> reversal MUST FAIL!
    const comb2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          obligationId: ar1,
          amount: '140.00',
          currencyCode: 'INR',
          confirmExcessToAdvance: true,
        },
      });
    assert.equal(comb2.status, 200, JSON.stringify(comb2.body));
    const adv2Id = comb2.body.data.advanceId as string;

    const alloc = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'AllocateAdvance',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          advanceId: adv2Id,
          currencyCode: 'INR',
          allocations: [{ obligationId: ar3, amount: '15.00' }],
        },
      });
    assert.equal(alloc.status, 200, JSON.stringify(alloc.body));

    // Reversal blocked because downstream advance allocation exists!
    const blkRev = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'CorrectOrReversePostedRecord',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          targetType: 'SETTLEMENT',
          targetId: comb2.body.data.settlementId,
          reason: 'TRY_WITH_DOWNSTREAM_ADV',
        },
      });
    assert.equal(blkRev.status, 400, JSON.stringify(blkRev.body));
    assert.equal(blkRev.body.details?.reasonCode, 'DOWNSTREAM_ADVANCE_DEPENDENCY');
    // Settlement & advance remain unchanged
    assert.equal(await accountNet(ctx.companyId, 'CUSTOMER_ADVANCE'), -25); // 40 - 15
    await assertBalancedAndClean(ctx.companyId);
  });
});
