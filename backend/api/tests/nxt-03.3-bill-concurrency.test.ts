/**
 * NXT-03.3 concurrent mark-paid on the same unpaid bill.
 * Isolated disposable Postgres only. Independent Idempotency-Keys.
 * Does not touch the original protected backlog DB.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = process.env.MOMENTRA_REQUIRE_TEST_DB ?? '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
delete process.env.REDIS_URL;

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

async function ensureUser(uid: string): Promise<string> {
  const userId = firebaseUserId(projectId, uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt033.local`, 'NXT-03.3 Concurrent']
  );
  return userId;
}

async function createAccount(uid: string): Promise<string> {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `n33-acct-${randomUUID()}` })
    .send({ accountType: 'BANK', accountName: `N33 ${uid.slice(-4)}`, currencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function createPersonalMoment(uid: string): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `n33-moment-${randomUUID()}`)
    .send({
      domainCode: 'PERSONAL',
      momentTypeCode: 'LIFE_RHYTHM',
      title: `NXT033 ${uid.slice(0, 8)}`,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

describe('NXT-03.3 bill concurrent mark-paid', () => {
  before(async () => {
    const identity = await getPool().query<{ current_database: string; current_user: string; marker: string }>(
      `SELECT current_database(), current_user,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker`
    );
    assert.equal(identity.rows[0]?.current_database, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.current_user, 'momentra_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
  });

  after(async () => {
    await closePool();
  });

  it('simultaneous mark-paid on unpaid bill creates one POSTED BILL_PAYMENT', async () => {
    const uid = `n33-bill-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const accountId = await createAccount(uid);
    const momentId = await createPersonalMoment(uid);
    const dueAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const created = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `n33-bill-c-${randomUUID()}` })
      .send({ momentId, title: 'Concurrent unpaid', amount: '77.00', currencyCode: 'INR', dueAt });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const billId = created.body.data.billId as string;
    assert.equal(created.body.data.status, 'ACTIVE');

    const [a, b] = await Promise.all([
      request(app)
        .post(`/v1/personal/bills/${billId}/mark-paid`)
        .set({ ...auth(uid), 'Idempotency-Key': `n33-pay-A-${randomUUID()}` })
        .send({ financialAccountId: accountId }),
      request(app)
        .post(`/v1/personal/bills/${billId}/mark-paid`)
        .set({ ...auth(uid), 'Idempotency-Key': `n33-pay-B-${randomUUID()}` })
        .send({ financialAccountId: accountId }),
    ]);

    for (const res of [a, b]) {
      assert.ok(
        res.status === 200 || res.status === 201 || res.status === 409,
        JSON.stringify({ status: res.status, body: res.body })
      );
      if (res.status === 200 || res.status === 201) {
        assert.equal(res.body.data.status, 'PAID');
        assert.ok(res.body.data.paymentExpenseId);
        assert.equal(res.body.data.financialAccountId, accountId);
      }
    }

    const winners = [a, b].filter((r) => r.status === 200 || r.status === 201);
    assert.ok(winners.length >= 1, 'at least one mark-paid must succeed');
    const paymentExpenseIds = new Set(
      winners.map((r) => r.body.data.paymentExpenseId as string).filter(Boolean)
    );
    assert.equal(paymentExpenseIds.size, 1, `expected one payment expense id, got ${[...paymentExpenseIds]}`);

    const bill = await request(app).get(`/v1/personal/bills/${billId}`).set(auth(uid));
    assert.equal(bill.status, 200, JSON.stringify(bill.body));
    assert.equal(bill.body.data.status, 'PAID');
    assert.equal(bill.body.data.paymentExpenseId, [...paymentExpenseIds][0]);
    assert.equal(bill.body.data.financialAccountId, accountId);

    const expenseCounts = await getPool().query<{ status: string; n: string }>(
      `SELECT status, COUNT(*)::text AS n
       FROM finance.expense
       WHERE created_by_user_id = $1
         AND origin = 'BILL_PAYMENT'
       GROUP BY status`,
      [userId]
    );
    const byStatus = Object.fromEntries(expenseCounts.rows.map((r) => [r.status, r.n]));
    assert.equal(byStatus.POSTED, '1', `expected one POSTED BILL_PAYMENT, got ${JSON.stringify(byStatus)}`);
    assert.equal(byStatus.VOIDED, undefined, `voided orphans must not exist: ${JSON.stringify(byStatus)}`);
    assert.equal(
      expenseCounts.rows.reduce((sum, r) => sum + Number(r.n), 0),
      1,
      `exactly one BILL_PAYMENT expense row of any status; got ${JSON.stringify(byStatus)}`
    );

    const billRows = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM personal.bill WHERE user_id = $1`,
      [userId]
    );
    assert.equal(billRows.rows[0]?.n, '1');

    const paymentExpenseId = [...paymentExpenseIds][0]!;
    const accountLedger = await getPool().query<{ n: string; financial_account_id: string }>(
      `SELECT financial_account_id, COUNT(*)::text AS n
       FROM finance.expense
       WHERE expense_id = $1
       GROUP BY financial_account_id`,
      [paymentExpenseId]
    );
    assert.equal(accountLedger.rows[0]?.n, '1');
    assert.equal(accountLedger.rows[0]?.financial_account_id, accountId);

    const activityRows = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM projection.recent_activity
       WHERE user_id = $1
         AND activity_payload->>'expenseId' = $2`,
      [userId, paymentExpenseId]
    );
    assert.equal(activityRows.rows[0]?.n, '1', 'exactly one Activity outcome for the payment expense');

    const uncertainRetry = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `n33-retry-${randomUUID()}` })
      .send({ financialAccountId: accountId });
    assert.ok(
      uncertainRetry.status === 200 || uncertainRetry.status === 201,
      JSON.stringify(uncertainRetry.body)
    );
    assert.equal(uncertainRetry.body.data.paymentExpenseId, paymentExpenseId);

    const afterRetry = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM finance.expense
       WHERE created_by_user_id = $1
         AND origin = 'BILL_PAYMENT'`,
      [userId]
    );
    assert.equal(afterRetry.rows[0]?.n, '1');
  });
});
