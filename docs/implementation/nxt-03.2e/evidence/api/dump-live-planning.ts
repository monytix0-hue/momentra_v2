/**
 * Isolated live-response dump for NXT-03.2E. Disposable Postgres only.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
delete process.env.REDIS_URL;

import { randomUUID } from 'crypto';
import { writeFileSync } from 'fs';
import path from 'path';
import request from 'supertest';
import { createApp } from '../../../../../backend/api/src/app';
import { closePool, getPool } from '../../../../../backend/api/src/platform/database/pool';
import { firebaseUserId } from '../../../../../backend/api/src/platform/auth/uuid';
import { config } from '../../../../../backend/api/src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';
const outDir = path.resolve(__dirname);

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

async function main() {
  const uid = `e-dump-${randomUUID().slice(0, 8)}`;
  const userId = firebaseUserId(projectId, uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt032e.local`, 'NXT-03.2E Dump']
  );

  const account = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `dump-acct-${randomUUID()}` })
    .send({ accountType: 'BANK', accountName: 'Dump Bank', currencyCode: 'INR' });

  const moment = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `dump-moment-${randomUUID()}`)
    .send({ domainCode: 'PERSONAL', momentTypeCode: 'FUTURE_GOAL', title: 'Dump future' });

  const budget = await request(app)
    .post('/v1/personal/budgets')
    .set({ ...auth(uid), 'Idempotency-Key': `dump-bud-${randomUUID()}` })
    .send({ name: 'Dump plan', amount: '1000.00', currencyCode: 'INR', periodStart: '2000-01-01', periodEnd: '2100-01-01' });

  const expense = await request(app)
    .post('/v1/personal/expenses')
    .set({ ...auth(uid), 'Idempotency-Key': `dump-exp-${randomUUID()}` })
    .send({
      amount: '80.00',
      currencyCode: 'INR',
      merchantName: 'DumpSpend',
      lifeAreaCode: 'P1',
      lifeSubcategoryCode: 'P1.1',
      financialAccountId: account.body.data.financialAccountId,
    });

  const refund = await request(app)
    .post(`/v1/personal/expenses/${expense.body.data.expenseId}/refund`)
    .set({ ...auth(uid), 'Idempotency-Key': `dump-ref-${randomUUID()}` })
    .send({ amount: '30.00' });

  const budgetAfter = await request(app).get(`/v1/personal/budgets/${budget.body.data.budgetId}`).set(auth(uid));
  const history = await request(app).get(`/v1/personal/budgets/${budget.body.data.budgetId}/history`).set(auth(uid));

  const bill = await request(app)
    .post('/v1/personal/bills')
    .set({ ...auth(uid), 'Idempotency-Key': `dump-bill-${randomUUID()}` })
    .send({
      momentId: moment.body.data.momentId,
      title: 'Dump power',
      amount: '42.00',
      currencyCode: 'INR',
      dueAt: new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString(),
      financialAccountId: account.body.data.financialAccountId,
    });

  const paid = await request(app)
    .post(`/v1/personal/bills/${bill.body.data.billId}/mark-paid`)
    .set({ ...auth(uid), 'Idempotency-Key': `dump-pay-${randomUUID()}` })
    .send({ financialAccountId: account.body.data.financialAccountId });

  const paidAgain = await request(app)
    .post(`/v1/personal/bills/${bill.body.data.billId}/mark-paid`)
    .set({ ...auth(uid), 'Idempotency-Key': `dump-pay2-${randomUUID()}` })
    .send({ financialAccountId: account.body.data.financialAccountId });

  const goal = await request(app)
    .post(`/v1/moments/${moment.body.data.momentId}/goals`)
    .set({ ...auth(uid), 'Idempotency-Key': `dump-goal-${randomUUID()}` })
    .send({ title: 'Dump goal', targetAmount: '100000.00', currencyCode: 'INR', targetAt: '2027-12-31T00:00:00.000Z' });

  const milestone = await request(app)
    .post(`/v1/moments/${moment.body.data.momentId}/milestones`)
    .set({ ...auth(uid), 'Idempotency-Key': `dump-ms-${randomUUID()}` })
    .send({ goalId: goal.body.data.goalId, title: 'Dump check-in', status: 'COMPLETED' });

  const goalAfter = await request(app).get(`/v1/personal/goals/${goal.body.data.goalId}`).set(auth(uid));
  const pulse = await request(app).get('/v1/personal/pulse').set(auth(uid));
  const activity = await request(app).get('/v1/personal/activity?limit=20').set(auth(uid));

  const db = {
    budget: (
      await getPool().query(
        `SELECT budget_id, name, amount::text, currency_code, status, version FROM finance.budget WHERE budget_id = $1`,
        [budget.body.data.budgetId]
      )
    ).rows,
    expenses: (
      await getPool().query(
        `SELECT expense_id, amount::text, economic_kind, status, origin, financial_account_id
         FROM finance.expense WHERE expense_id = ANY($1::uuid[])`,
        [[expense.body.data.expenseId, refund.body.data.expenseId, paid.body.data.paymentExpenseId]]
      )
    ).rows,
    bill: (
      await getPool().query(
        `SELECT bill_id, status, payment_expense_id, financial_account_id, last_paid_at
         FROM personal.bill WHERE bill_id = $1`,
        [bill.body.data.billId]
      )
    ).rows,
    paymentCount: (
      await getPool().query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM finance.expense WHERE expense_id = $1`,
        [paid.body.data.paymentExpenseId]
      )
    ).rows[0],
    goal: (
      await getPool().query(
        `SELECT goal_id, title, target_amount::text, currency_code, target_date::text, progress_percent::text, status
         FROM work.goal WHERE goal_id = $1`,
        [goal.body.data.goalId]
      )
    ).rows,
    milestone: (
      await getPool().query(
        `SELECT milestone_id, goal_id, status FROM work.milestone WHERE goal_id = $1`,
        [goal.body.data.goalId]
      )
    ).rows,
    activity: (
      await getPool().query(
        `SELECT activity_code, activity_payload FROM projection.recent_activity WHERE user_id = $1 ORDER BY occurred_at`,
        [userId]
      )
    ).rows,
  };

  const payload = {
    budgetCreate: { status: budget.status, body: budget.body },
    expense: { status: expense.status, body: expense.body },
    refund: { status: refund.status, body: refund.body },
    budgetAfterRefund: { status: budgetAfter.status, body: budgetAfter.body },
    budgetHistory: { status: history.status, body: history.body },
    billCreate: { status: bill.status, body: bill.body },
    billPaid: { status: paid.status, body: paid.body },
    billPaidAgain: { status: paidAgain.status, body: paidAgain.body },
    goalCreate: { status: goal.status, body: goal.body },
    milestone: { status: milestone.status, body: milestone.body },
    goalAfter: { status: goalAfter.status, body: goalAfter.body },
    pulse: { status: pulse.status, body: pulse.body },
    activity: { status: activity.status, body: activity.body },
    db,
  };

  writeFileSync(path.join(outDir, 'live-planning-responses.json'), JSON.stringify(payload, null, 2));
  await closePool();
}

main().catch(async (err) => {
  console.error(err);
  await closePool().catch(() => undefined);
  process.exit(1);
});
