/**
 * NXT-03.2E Personal budgets, bills and goals acceptance.
 * Isolated disposable Postgres only. No real notifications. No original backlog.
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

function userIdFor(uid: string): string {
  return firebaseUserId(projectId, uid);
}

async function ensureUser(uid: string): Promise<string> {
  const userId = userIdFor(uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt032e.local`, 'NXT-03.2E Test']
  );
  return userId;
}

async function createAccount(uid: string, accountName: string): Promise<string> {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `e-acct-${randomUUID()}` })
    .send({ accountType: 'BANK', accountName, currencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function createPersonalMoment(uid: string, momentTypeCode = 'FUTURE_GOAL'): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `e-moment-${randomUUID()}`)
    .send({
      domainCode: 'PERSONAL',
      momentTypeCode,
      title: `NXT032E ${uid.slice(0, 8)}`,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

describe('NXT-03.2E Personal financial planning acceptance', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('creates, reads, edits and archives a budget from persisted expense, refund and void rows', async () => {
    const uid = `e-bud-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const accountId = await createAccount(uid, `Budget ${uid.slice(-4)}`);

    const created = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(uid), 'Idempotency-Key': `e-bud-c-${randomUUID()}` })
      .send({
        name: 'Food plan',
        amount: '1000.00',
        currencyCode: 'INR',
        periodStart: '2000-01-01',
        periodEnd: '2100-01-01',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const budgetId = created.body.data.budgetId as string;
    assert.equal(Number(created.body.data.actualSpend), 0);
    assert.equal(Number(created.body.data.remainingAmount), 1000);
    assert.equal(created.body.data.overspent, false);

    const expense = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `e-exp-${randomUUID()}` })
      .send({
        amount: '80.00',
        currencyCode: 'INR',
        merchantName: 'BudgetSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const expenseId = expense.body.data.expenseId as string;

    const afterSpend = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(afterSpend.status, 200, JSON.stringify(afterSpend.body));
    assert.equal(Number(afterSpend.body.data.actualSpend), 80);
    assert.equal(Number(afterSpend.body.data.remainingAmount), 920);

    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-ref-${randomUUID()}` })
      .send({ amount: '30.00' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));

    const afterRefund = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterRefund.body.data.actualSpend), 50);
    assert.equal(Number(afterRefund.body.data.remainingAmount), 950);

    const second = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `e-exp2-${randomUUID()}` })
      .send({
        amount: '20.00',
        currencyCode: 'INR',
        merchantName: 'VoidMe',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    assert.equal(second.status, 201, JSON.stringify(second.body));
    const voided = await request(app)
      .post(`/v1/personal/expenses/${second.body.data.expenseId}/void`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-void-${randomUUID()}` })
      .send({});
    assert.ok(voided.status === 200 || voided.status === 201, JSON.stringify(voided.body));

    const afterVoid = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterVoid.body.data.actualSpend), 50);

    const usd = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `e-usd-${randomUUID()}` })
      .send({
        amount: '9.00',
        currencyCode: 'USD',
        merchantName: 'UsdSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: await request(app)
          .post('/v1/financial-accounts')
          .set({ ...auth(uid), 'Idempotency-Key': `e-usd-acct-${randomUUID()}` })
          .send({ accountType: 'BANK', accountName: `USD ${uid.slice(-4)}`, currencyCode: 'USD' })
          .then((res) => {
            assert.equal(res.status, 201, JSON.stringify(res.body));
            return res.body.data.financialAccountId as string;
          }),
      });
    assert.equal(usd.status, 201, JSON.stringify(usd.body));
    const afterUsd = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterUsd.body.data.actualSpend), 50);

    const patched = await request(app)
      .patch(`/v1/personal/budgets/${budgetId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bud-p-${randomUUID()}` })
      .send({ amount: '1200.00', name: 'Food plan edited', expectedVersion: afterUsd.body.data.version });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.name, 'Food plan edited');
    assert.equal(Number(patched.body.data.amount), 1200);

    const history = await request(app).get(`/v1/personal/budgets/${budgetId}/history`).set(auth(uid));
    assert.equal(history.status, 200, JSON.stringify(history.body));
    assert.ok(Array.isArray(history.body.data));
    assert.ok(history.body.data.length >= 2);

    const archived = await request(app)
      .patch(`/v1/personal/budgets/${budgetId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bud-a-${randomUUID()}` })
      .send({ status: 'ARCHIVED' });
    assert.equal(archived.status, 200, JSON.stringify(archived.body));
    assert.equal(archived.body.data.status, 'ARCHIVED');

    const other = `e-bud2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const leak = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(other));
    assert.equal(leak.status, 404, JSON.stringify(leak.body));
  });

  it('creates, edits, cancels and pays bills without duplicating the payment expense', async () => {
    const uid = `e-bill-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const accountId = await createAccount(uid, `Bill ${uid.slice(-4)}`);
    const momentId = await createPersonalMoment(uid);
    const yesterday = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
    const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();

    const upcoming = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-u-${randomUUID()}` })
      .send({
        momentId,
        title: 'Upcoming power',
        amount: '42.00',
        currencyCode: 'INR',
        dueAt: tomorrow,
        financialAccountId: accountId,
      });
    assert.equal(upcoming.status, 201, JSON.stringify(upcoming.body));
    assert.equal(upcoming.body.data.upcoming, true);
    assert.equal(upcoming.body.data.overdue, false);

    const overdue = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-o-${randomUUID()}` })
      .send({
        momentId,
        title: 'Overdue water',
        amount: '15.00',
        currencyCode: 'INR',
        dueAt: yesterday,
      });
    assert.equal(overdue.status, 201, JSON.stringify(overdue.body));
    assert.equal(overdue.body.data.overdue, true);

    const edited = await request(app)
      .patch(`/v1/personal/bills/${upcoming.body.data.billId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-p-${randomUUID()}` })
      .send({ title: 'Upcoming power edited', expectedVersion: upcoming.body.data.version });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.title, 'Upcoming power edited');

    const unpaidPay = await request(app)
      .post(`/v1/personal/bills/${overdue.body.data.billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-na-${randomUUID()}` })
      .send({});
    assert.equal(unpaidPay.status, 400, JSON.stringify(unpaidPay.body));

    const paid = await request(app)
      .post(`/v1/personal/bills/${upcoming.body.data.billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-pay1-${randomUUID()}` })
      .send({ financialAccountId: accountId });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    assert.equal(paid.body.data.status, 'PAID');
    const paymentExpenseId = paid.body.data.paymentExpenseId as string;
    assert.equal(paid.body.data.paymentHistory.length, 1);
    const expense = await getPool().query<{ financial_account_id: string; origin: string }>(
      `SELECT financial_account_id, origin FROM finance.expense WHERE expense_id = $1`,
      [paymentExpenseId]
    );
    assert.equal(expense.rows[0]?.financial_account_id, accountId);
    assert.equal(expense.rows[0]?.origin, 'BILL_PAYMENT');

    const again = await request(app)
      .post(`/v1/personal/bills/${upcoming.body.data.billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-pay2-${randomUUID()}` })
      .send({ financialAccountId: accountId });
    assert.ok(again.status === 200 || again.status === 201, JSON.stringify(again.body));
    assert.equal(again.body.data.paymentExpenseId, paymentExpenseId);
    const payments = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense WHERE expense_id = $1 OR note = $2`,
      [paymentExpenseId, `Bill payment ${upcoming.body.data.billId}`]
    );
    assert.equal(payments.rows[0]?.n, '1');

    const cancelled = await request(app)
      .patch(`/v1/personal/bills/${overdue.body.data.billId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-bill-c-${randomUUID()}` })
      .send({ status: 'CANCELLED' });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.data.status, 'CANCELLED');

    const other = `e-bill2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const leak = await request(app).get(`/v1/personal/bills/${upcoming.body.data.billId}`).set(auth(other));
    assert.equal(leak.status, 404, JSON.stringify(leak.body));
  });

  it('creates, reads, edits and archives a Personal goal with milestone progress', async () => {
    const uid = `e-goal-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const momentId = await createPersonalMoment(uid);

    const created = await request(app)
      .post(`/v1/moments/${momentId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-goal-c-${randomUUID()}` })
      .send({
        title: 'Emergency fund',
        description: 'Informational target only',
        targetAt: '2027-12-31T00:00:00.000Z',
        targetAmount: '100000.00',
        currencyCode: 'INR',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const goalId = created.body.data.goalId as string;

    const listed = await request(app).get('/v1/personal/goals').set(auth(uid));
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const row = (listed.body.data as Array<{ goalId: string }>).find((item) => item.goalId === goalId);
    assert.ok(row, JSON.stringify(listed.body));

    const got = await request(app).get(`/v1/personal/goals/${goalId}`).set(auth(uid));
    assert.equal(got.status, 200, JSON.stringify(got.body));
    assert.equal(got.body.data.targetAmount, '100000.0000');
    assert.equal(got.body.data.currencyCode, 'INR');
    assert.equal(got.body.data.contributionKind, 'INFORMATIONAL_CHECKIN');
    assert.equal(Number(got.body.data.progressPercent), 0);

    const milestone = await request(app)
      .post(`/v1/moments/${momentId}/milestones`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-ms-${randomUUID()}` })
      .send({ goalId, title: 'First check-in', status: 'COMPLETED' });
    assert.equal(milestone.status, 201, JSON.stringify(milestone.body));

    const activity = await request(app).get('/v1/personal/activity?limit=50').set(auth(uid));
    assert.equal(activity.status, 200, JSON.stringify(activity.body));
    const milestoneRows = (activity.body.data.items as Array<{ activityCode: string; activityPayload?: { milestoneId?: string } }>).filter(
      (item) => item.activityCode === 'MILESTONE_RECORDED'
    );
    assert.ok(milestoneRows.length >= 1, JSON.stringify(activity.body));

    const progressed = await request(app).get(`/v1/personal/goals/${goalId}`).set(auth(uid));
    assert.equal(Number(progressed.body.data.progressPercent), 100);
    assert.equal(progressed.body.data.completedMilestoneCount, 1);

    const edited = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-goal-p-${randomUUID()}` })
      .send({ title: 'Emergency fund edited', expectedVersion: progressed.body.data.version });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.title, 'Emergency fund edited');

    const completed = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-goal-done-${randomUUID()}` })
      .send({ status: 'COMPLETED' });
    assert.equal(completed.status, 200, JSON.stringify(completed.body));
    assert.equal(completed.body.data.status, 'COMPLETED');
    assert.equal(Number(completed.body.data.progressPercent), 100);

    const archived = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-goal-a-${randomUUID()}` })
      .send({ status: 'ARCHIVED' });
    assert.equal(archived.status, 200, JSON.stringify(archived.body));
    assert.equal(archived.body.data.status, 'ARCHIVED');

    const other = `e-goal2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const leak = await request(app).get(`/v1/personal/goals/${goalId}`).set(auth(other));
    assert.equal(leak.status, 404, JSON.stringify(leak.body));
  });

  it('attaches persisted planning records to Personal Pulse and keeps Activity authoritative', async () => {
    const uid = `e-pulse-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const accountId = await createAccount(uid, `Pulse ${uid.slice(-4)}`);
    const momentId = await createPersonalMoment(uid);

    const budget = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(uid), 'Idempotency-Key': `e-pulse-b-${randomUUID()}` })
      .send({ name: 'Pulse plan', amount: '500.00', currencyCode: 'INR' });
    assert.equal(budget.status, 201, JSON.stringify(budget.body));

    const bill = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `e-pulse-bill-${randomUUID()}` })
      .send({ momentId, title: 'Pulse bill', amount: '12.00', currencyCode: 'INR', financialAccountId: accountId });
    assert.equal(bill.status, 201, JSON.stringify(bill.body));

    const goal = await request(app)
      .post(`/v1/moments/${momentId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `e-pulse-g-${randomUUID()}` })
      .send({ title: 'Pulse goal', targetAmount: '200.00', currencyCode: 'INR' });
    assert.equal(goal.status, 201, JSON.stringify(goal.body));

    const pulse = await request(app).get('/v1/personal/pulse').set(auth(uid));
    assert.equal(pulse.status, 200, JSON.stringify(pulse.body));
    const payload = pulse.body.data.widgetPayload as {
      planningBudgets?: Array<{ budgetId: string }>;
      planningBills?: Array<{ billId: string }>;
      planningGoals?: Array<{ goalId: string }>;
    };
    assert.ok(payload.planningBudgets?.some((row) => row.budgetId === budget.body.data.budgetId));
    assert.ok(payload.planningBills?.some((row) => row.billId === bill.body.data.billId));
    assert.ok(payload.planningGoals?.some((row) => row.goalId === goal.body.data.goalId));

    const expense = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `e-pulse-x-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        merchantName: 'PulseSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const activity = await request(app).get('/v1/personal/activity?limit=20').set(auth(uid));
    const expenseRows = (activity.body.data.items as Array<{ activityCode: string; activityPayload?: { expenseId?: string } }>).filter(
      (item) => item.activityPayload?.expenseId === expense.body.data.expenseId
    );
    assert.equal(expenseRows.length, 1);
  });

  it('rejects planning writes for a deleted account and keeps Business fail-closed', async () => {
    const uid = `e-del-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    await request(app).get('/v1/me').set(auth(uid)).expect(200);
    const deleted = await request(app)
      .delete('/v1/me')
      .set({ ...auth(uid), 'Idempotency-Key': `e-del-${randomUUID()}` })
      .send({});
    assert.ok(deleted.status === 200 || deleted.status === 204, JSON.stringify(deleted.body));

    const blocked = await request(app).get('/v1/personal/budgets').set(auth(uid));
    assert.equal(blocked.status, 401, JSON.stringify(blocked.body));

    const tombstone = await getPool().query<{ status: string }>(
      `SELECT status FROM core.user_profile WHERE user_id = $1`,
      [userId]
    );
    assert.equal(tombstone.rows[0]?.status, 'DELETED');

    const live = `e-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(live);
    const legacy = await request(app).get('/v1/business/companies').set(auth(live));
    assert.equal(legacy.status, 501, JSON.stringify(legacy.body));
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(live), 'Idempotency-Key': `e-biz-${randomUUID()}` })
      .send({ command: 'NOOP' });
    assert.equal(biz.status, 501, JSON.stringify(biz.body));
  });
});
