/**
 * NXT-03.2F native-path planning acceptance.
 * Isolated disposable Postgres only. ALLOW_DEV_AUTH is for this suite, not the device API.
 * Outbox lookup is event-specific. Business remains fail-closed.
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
    [userId, `${uid}@nxt032f.local`, 'NXT-03.2F Test']
  );
  return userId;
}

async function createAccount(uid: string, accountName: string, accountType = 'BANK', currencyCode = 'INR'): Promise<string> {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `f-acct-${randomUUID()}` })
    .send({ accountType, accountName, currencyCode });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function createPersonalMoment(uid: string, momentTypeCode: string): Promise<string> {
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `f-moment-${randomUUID()}`)
    .send({
      domainCode: 'PERSONAL',
      momentTypeCode,
      title: `NXT032F ${uid.slice(0, 8)}`,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

async function outboxForDomainEvent(domainEventId: string) {
  return getPool().query<{ outbox_event_id: string; status: string }>(
    `SELECT outbox_event_id, status
     FROM events.outbox_event
     WHERE domain_event_id = $1
     ORDER BY created_at ASC
     LIMIT 1`,
    [domainEventId]
  );
}

describe('NXT-03.2F native planning acceptance', () => {
  before(async () => {
    const identity = await getPool().query<{ current_database: string; current_user: string; marker: string }>(
      `SELECT current_database(), current_user,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker`
    );
    assert.equal(identity.rows[0]?.current_database, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.current_user, 'momentra_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
    const unauthorized = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM public.momentra_migration_ledger
       WHERE migration_file LIKE 'V131%' OR migration_file LIKE 'V132%' OR migration_file LIKE 'V133%' OR migration_file LIKE 'V134%'`
    );
    assert.equal(unauthorized.rows[0]?.n, '0');
  });

  after(async () => {
    await closePool();
  });

  it('honors the selected bank account and does not substitute Primary Cash', async () => {
    const uid = `f-acct-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const cashId = await createAccount(uid, `Cash ${uid.slice(-4)}`, 'CASH');
    const bankId = await createAccount(uid, `Bank ${uid.slice(-4)}`, 'BANK');
    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `f-exp-${randomUUID()}` })
      .send({
        amount: '42.00',
        currencyCode: 'INR',
        merchantName: 'SelectedBank',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: bankId,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.financialAccountId, bankId);
    assert.notEqual(created.body.data.financialAccountId, cashId);

    const row = await getPool().query<{ financial_account_id: string; source_event_id: string }>(
      `SELECT e.financial_account_id, a.source_event_id
       FROM finance.expense e
       JOIN projection.recent_activity a
         ON a.activity_payload->>'expenseId' = e.expense_id::text
       WHERE e.expense_id = $1 AND e.created_by_user_id = $2`,
      [created.body.data.expenseId, userId]
    );
    assert.equal(row.rows[0]?.financial_account_id, bankId);
    const outbox = await outboxForDomainEvent(row.rows[0]!.source_event_id);
    assert.equal(outbox.rowCount, 1);

    const missing = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `f-exp-miss-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        merchantName: 'NoAccount',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
      });
    assert.equal(missing.status, 400, JSON.stringify(missing.body));
  });

  it('keeps INR budget remaining distinct from unavailable, refunds and voids, and ignores USD spend', async () => {
    const uid = `f-bud-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const accountId = await createAccount(uid, `Budget ${uid.slice(-4)}`);
    const usdAccount = await createAccount(uid, `Usd ${uid.slice(-4)}`, 'BANK', 'USD');
    const created = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-c-${randomUUID()}` })
      .send({ name: 'INR plan', amount: '1000.00', currencyCode: 'INR', periodStart: '2000-01-01', periodEnd: '2100-01-01' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(Number(created.body.data.remainingAmount), 1000);
    const budgetId = created.body.data.budgetId as string;

    const expense = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-x-${randomUUID()}` })
      .send({
        amount: '80.00',
        currencyCode: 'INR',
        merchantName: 'BudgetSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const afterSpend = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterSpend.body.data.actualSpend), 80);
    assert.equal(Number(afterSpend.body.data.remainingAmount), 920);

    const refund = await request(app)
      .post(`/v1/personal/expenses/${expense.body.data.expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-r-${randomUUID()}` })
      .send({ amount: '30.00' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));
    const afterRefund = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterRefund.body.data.remainingAmount), 950);

    const usd = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-u-${randomUUID()}` })
      .send({
        amount: '9.00',
        currencyCode: 'USD',
        merchantName: 'UsdSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: usdAccount,
      });
    assert.equal(usd.status, 201, JSON.stringify(usd.body));
    const afterUsd = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterUsd.body.data.remainingAmount), 950);

    const voidTarget = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-v-${randomUUID()}` })
      .send({
        amount: '20.00',
        currencyCode: 'INR',
        merchantName: 'VoidMe',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    const voided = await request(app)
      .post(`/v1/personal/expenses/${voidTarget.body.data.expenseId}/void`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-void-${randomUUID()}` })
      .send({});
    assert.ok(voided.status === 200 || voided.status === 201, JSON.stringify(voided.body));
    const afterVoid = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(Number(afterVoid.body.data.remainingAmount), 950);

    const patched = await request(app)
      .patch(`/v1/personal/budgets/${budgetId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-p-${randomUUID()}` })
      .send({ name: 'INR plan edited', amount: '1100.00' });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    const archived = await request(app)
      .patch(`/v1/personal/budgets/${budgetId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bud-a-${randomUUID()}` })
      .send({ status: 'ARCHIVED' });
    assert.equal(archived.status, 200, JSON.stringify(archived.body));
  });

  it('creates one unpaid bill, recovers mark-paid failure, and pays once under retry', async () => {
    const uid = `f-bill-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const accountId = await createAccount(uid, `Bill ${uid.slice(-4)}`);
    const momentId = await createPersonalMoment(uid, 'LIFE_RHYTHM');
    const dueAt = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
    const created = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `f-bill-c-${randomUUID()}` })
      .send({ momentId, title: 'Power', amount: '42.00', currencyCode: 'INR', dueAt });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const billId = created.body.data.billId as string;
    assert.equal(created.body.data.status, 'ACTIVE');
    assert.equal(Number(created.body.data.amount), 42);

    const patched = await request(app)
      .patch(`/v1/personal/bills/${billId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bill-p-${randomUUID()}` })
      .send({ title: 'Power edited', amount: '45.00' });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));

    const failedPay = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-bill-bad-${randomUUID()}` })
      .send({});
    assert.equal(failedPay.status, 400, JSON.stringify(failedPay.body));
    const stillUnpaid = await request(app).get(`/v1/personal/bills/${billId}`).set(auth(uid));
    assert.notEqual(stillUnpaid.body.data.status, 'PAID');

    const payKey = `f-bill-pay-${randomUUID()}`;
    const paid = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': payKey })
      .send({ financialAccountId: accountId });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    assert.equal(paid.body.data.status, 'PAID');
    assert.ok(paid.body.data.paymentExpenseId);
    const replay = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': payKey })
      .send({ financialAccountId: accountId });
    assert.ok(replay.status === 200 || replay.status === 201, JSON.stringify(replay.body));
    const concurrent = await Promise.all([
      request(app)
        .post(`/v1/personal/bills/${billId}/mark-paid`)
        .set({ ...auth(uid), 'Idempotency-Key': `f-bill-c1-${randomUUID()}` })
        .send({ financialAccountId: accountId }),
      request(app)
        .post(`/v1/personal/bills/${billId}/mark-paid`)
        .set({ ...auth(uid), 'Idempotency-Key': `f-bill-c2-${randomUUID()}` })
        .send({ financialAccountId: accountId }),
    ]);
    for (const res of concurrent) {
      assert.ok(res.status === 200 || res.status === 201, JSON.stringify(res.body));
      assert.equal(res.body.data.paymentExpenseId, paid.body.data.paymentExpenseId);
    }
    const expenses = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM finance.expense
       WHERE created_by_user_id = $1
         AND origin = 'BILL_PAYMENT'`,
      [userId]
    );
    assert.equal(expenses.rows[0]?.n, '1');
    const billCount = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM personal.bill WHERE user_id = $1`,
      [userId]
    );
    assert.equal(billCount.rows[0]?.n, '1');
  });

  it('creates a FUTURE goal with milestone progress and keeps check-in informational', async () => {
    const uid = `f-goal-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const lifeId = await createPersonalMoment(uid, 'LIFE_RHYTHM');
    const futureId = await createPersonalMoment(uid, 'FUTURE_GOAL');
    const rejected = await request(app)
      .post(`/v1/moments/${lifeId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-goal-life-${randomUUID()}` })
      .send({ title: 'Life goal', targetAmount: '100.00', currencyCode: 'INR' });
    assert.notEqual(rejected.status, 201, JSON.stringify(rejected.body));

    const created = await request(app)
      .post(`/v1/moments/${futureId}/goals`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-goal-c-${randomUUID()}` })
      .send({ title: 'Native goal', targetAmount: '200.00', currencyCode: 'INR', targetAt: '2027-12-31T00:00:00.000Z' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const goalId = created.body.data.goalId as string;

    const milestone = await request(app)
      .post(`/v1/moments/${futureId}/milestones`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-ms-${randomUUID()}` })
      .send({ goalId, title: 'Check-in', status: 'COMPLETED' });
    assert.equal(milestone.status, 201, JSON.stringify(milestone.body));
    const after = await request(app).get(`/v1/personal/goals/${goalId}`).set(auth(uid));
    assert.equal(after.status, 200, JSON.stringify(after.body));
    assert.ok(Number(after.body.data.progressPercent) > 0);

    const activity = await request(app).get('/v1/personal/activity?limit=50').set(auth(uid));
    const milestoneRows = (activity.body.data.items as Array<{ activityCode: string }>).filter(
      (item) => item.activityCode === 'MILESTONE_RECORDED'
    );
    assert.ok(milestoneRows.length >= 1, JSON.stringify(activity.body));

    const patched = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-goal-p-${randomUUID()}` })
      .send({ title: 'Native goal edited' });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    const archived = await request(app)
      .patch(`/v1/personal/goals/${goalId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `f-goal-a-${randomUUID()}` })
      .send({ status: 'ARCHIVED' });
    assert.equal(archived.status, 200, JSON.stringify(archived.body));

    const movements = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM finance.financial_movement fm
       JOIN finance.financial_account a ON a.financial_account_id = fm.financial_account_id
       WHERE a.owner_user_id = $1`,
      [userIdFor(uid)]
    );
    assert.equal(movements.rows[0]?.n, '0');
  });

  it('rejects deleted identities and isolates planning ownership while Business stays fail-closed', async () => {
    const uid = `f-del-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    await request(app).get('/v1/me').set(auth(uid)).expect(200);
    const deleted = await request(app)
      .delete('/v1/me')
      .set({ ...auth(uid), 'Idempotency-Key': `f-del-${randomUUID()}` })
      .send({});
    assert.ok(deleted.status === 200 || deleted.status === 204, JSON.stringify(deleted.body));
    const blockedBudgets = await request(app).get('/v1/personal/budgets').set(auth(uid));
    assert.equal(blockedBudgets.status, 401, JSON.stringify(blockedBudgets.body));
    const blockedBills = await request(app).get('/v1/personal/bills').set(auth(uid));
    assert.equal(blockedBills.status, 401, JSON.stringify(blockedBills.body));
    const blockedGoals = await request(app).get('/v1/personal/goals').set(auth(uid));
    assert.equal(blockedGoals.status, 401, JSON.stringify(blockedGoals.body));
    const tombstone = await getPool().query<{ status: string }>(
      `SELECT status FROM core.user_profile WHERE user_id = $1`,
      [userId]
    );
    assert.equal(tombstone.rows[0]?.status, 'DELETED');

    const owner = `f-own-${randomUUID().slice(0, 8)}`;
    const other = `f-oth-${randomUUID().slice(0, 8)}`;
    await ensureUser(owner);
    await ensureUser(other);
    const created = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(owner), 'Idempotency-Key': `f-own-b-${randomUUID()}` })
      .send({ name: 'Owner plan', amount: '50.00', currencyCode: 'INR' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const leak = await request(app).get(`/v1/personal/budgets/${created.body.data.budgetId}`).set(auth(other));
    assert.equal(leak.status, 404, JSON.stringify(leak.body));

    const live = `f-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(live);
    const legacy = await request(app).get('/v1/business/companies').set(auth(live));
    assert.equal(legacy.status, 501, JSON.stringify(legacy.body));
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(live), 'Idempotency-Key': `f-biz-${randomUUID()}` })
      .send({ command: 'NOOP' });
    assert.equal(biz.status, 501, JSON.stringify(biz.body));

    const previous = process.env.ALLOW_DEV_AUTH;
    process.env.ALLOW_DEV_AUTH = '0';
    try {
      const unauth = await request(app).get('/v1/personal/budgets');
      assert.equal(unauth.status, 401, JSON.stringify(unauth.body));
    } finally {
      process.env.ALLOW_DEV_AUTH = previous;
    }
  });
});
