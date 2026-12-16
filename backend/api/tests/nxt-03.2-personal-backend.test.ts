/**
 * NXT-03.2 Personal backend acceptance: selected account, Activity, refund/void, isolation, budgets/bills, Business fail-closed.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = process.env.MOMENTRA_REQUIRE_TEST_DB ?? '1';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';
import { createPersonalLifeExpenseSchema } from '../src/modules/personal/life-expense';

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
    [userId, `${uid}@nxt032.local`, 'NXT-03.2 Test']
  );
  return userId;
}

async function createAccount(
  uid: string,
  accountName: string,
  accountType: 'BANK' | 'CASH' | 'CARD' = 'BANK'
): Promise<string> {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `nxt032-acct-${randomUUID()}` })
    .send({ accountType, accountName, currencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function postedSpend(userId: string, accountId: string): Promise<string> {
  const row = await getPool().query<{ spend: string }>(
    `SELECT COALESCE(SUM(amount), 0)::text AS spend
     FROM finance.expense
     WHERE created_by_user_id = $1
       AND financial_account_id = $2
       AND status = 'POSTED'
       AND COALESCE(economic_kind, 'EXPENSE') = 'EXPENSE'`,
    [userId, accountId]
  );
  return row.rows[0]?.spend ?? '0';
}

async function firstPersonalTypeCode(): Promise<string> {
  const types = await getPool().query<{ code: string }>(
    `SELECT code FROM core.moment_type WHERE domain_code = 'PERSONAL' AND status = 'ACTIVE' LIMIT 1`
  );
  assert.ok(types.rows[0], 'Need at least one PERSONAL moment type');
  return types.rows[0].code;
}

async function createPersonalMoment(uid: string): Promise<string> {
  const typeCode = await firstPersonalTypeCode();
  const res = await request(app)
    .post('/v1/moments')
    .set(auth(uid))
    .set('Idempotency-Key', `nxt032-moment-${randomUUID()}`)
    .send({
      domainCode: 'PERSONAL',
      momentTypeCode: typeCode,
      title: `NXT032 ${uid.slice(0, 8)}`,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.momentId as string;
}

describe('NXT-03.2 Personal backend acceptance', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('create schema requires financialAccountId and rejects omitted Cash default', () => {
    const omitted = createPersonalLifeExpenseSchema.safeParse({
      amount: '10.00',
      currencyCode: 'INR',
      lifeAreaCode: 'P1',
      lifeSubcategoryCode: 'P1.1',
    });
    assert.equal(omitted.success, false);
    const invalid = createPersonalLifeExpenseSchema.safeParse({
      amount: '10.00',
      currencyCode: 'INR',
      lifeAreaCode: 'P1',
      lifeSubcategoryCode: 'P1.1',
      financialAccountId: 'not-a-uuid',
    });
    assert.equal(invalid.success, false);
  });

  it('records expense against the selected second account and leaves the first unchanged', async () => {
    const uid = `nxt032-a-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const firstId = await createAccount(uid, `First ${uid.slice(-4)}`, 'CASH');
    const secondId = await createAccount(uid, `Second ${uid.slice(-4)}`, 'BANK');
    assert.notEqual(firstId, secondId);

    const firstBefore = await postedSpend(userId, firstId);
    const secondBefore = await postedSpend(userId, secondId);

    const key = `nxt032-exp-${randomUUID()}`;
    const body = {
      amount: '125.5000',
      currencyCode: 'INR',
      merchantName: 'NXT032 Selected',
      lifeAreaCode: 'P1',
      lifeSubcategoryCode: 'P1.1',
      financialAccountId: secondId,
      origin: 'QUICK_ADD',
    };
    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.financialAccountId, secondId);
    const expenseId = created.body.data.expenseId as string;

    const persisted = await getPool().query<{ financial_account_id: string }>(
      `SELECT financial_account_id FROM finance.expense WHERE expense_id = $1`,
      [expenseId]
    );
    assert.equal(persisted.rows[0]?.financial_account_id, secondId);

    const firstAfter = await postedSpend(userId, firstId);
    const secondAfter = await postedSpend(userId, secondId);
    assert.equal(Number(firstAfter), Number(firstBefore));
    assert.equal(Number(secondAfter), Number(secondBefore) + 125.5);

    const retry = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(retry.status, 201, JSON.stringify(retry.body));
    assert.equal(retry.body.data.expenseId, expenseId);
    const count = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense WHERE created_by_user_id = $1 AND merchant_name = 'NXT032 Selected'`,
      [userId]
    );
    assert.equal(count.rows[0]?.n, '1');
    assert.equal(Number(await postedSpend(userId, secondId)), Number(secondBefore) + 125.5);

    const activityRows = await getPool().query<{
      recent_activity_id: string;
      activity_code: string;
      occurred_at: Date;
      payload: { expenseId?: string; financialAccountId?: string };
    }>(
      `SELECT recent_activity_id, activity_code, occurred_at, activity_payload AS payload
       FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'expenseId' = $2`,
      [userId, expenseId]
    );
    assert.equal(activityRows.rowCount, 1);
    assert.equal(activityRows.rows[0]?.activity_code, 'EXPENSE_RECORDED');
    assert.equal(activityRows.rows[0]?.payload.financialAccountId, secondId);
    assert.ok(activityRows.rows[0]?.occurred_at);

    const activityGet = await request(app).get('/v1/personal/activity').set(auth(uid));
    assert.equal(activityGet.status, 200, JSON.stringify(activityGet.body));
    const item = (activityGet.body.data.items as Array<{
      recentActivityId?: string;
      activityPayload?: { expenseId?: string };
    }>).find((row) => row.activityPayload?.expenseId === expenseId);
    assert.ok(item, JSON.stringify(activityGet.body));
    assert.equal(item?.recentActivityId, activityRows.rows[0]?.recent_activity_id);

    const patched = await request(app)
      .patch(`/v1/personal/expenses/${expenseId}`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-patch-${randomUUID()}` })
      .send({
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.2',
        merchantName: 'NXT032 Corrected',
      });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.financialAccountId, secondId);
    const afterPatch = await getPool().query<{ financial_account_id: string; merchant_name: string }>(
      `SELECT financial_account_id, merchant_name FROM finance.expense WHERE expense_id = $1`,
      [expenseId]
    );
    assert.equal(afterPatch.rows[0]?.financial_account_id, secondId);
    assert.equal(afterPatch.rows[0]?.merchant_name, 'NXT032 Corrected');

    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-refund-${randomUUID()}` })
      .send({ amount: '25.5000' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));
    const refundId = refund.body.data.expenseId as string;
    const refundRow = await getPool().query<{ financial_account_id: string; economic_kind: string }>(
      `SELECT financial_account_id, economic_kind FROM finance.expense WHERE expense_id = $1`,
      [refundId]
    );
    assert.equal(refundRow.rows[0]?.financial_account_id, secondId);
    assert.equal(refundRow.rows[0]?.economic_kind, 'REFUND');

    const voided = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/void`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-void-${randomUUID()}` })
      .send({});
    assert.equal(voided.status, 200, JSON.stringify(voided.body));
    const voidRows = await getPool().query<{ expense_id: string; status: string }>(
      `SELECT expense_id, status FROM finance.expense WHERE expense_id = ANY($1::uuid[])`,
      [[expenseId, refundId]]
    );
    assert.ok(voidRows.rows.every((row) => row.status === 'VOIDED'));
    const activityAfterVoid = await request(app).get('/v1/personal/activity').set(auth(uid));
    const visible = (activityAfterVoid.body.data.items as Array<{ activityPayload?: { expenseId?: string } }>).some(
      (row) => row.activityPayload?.expenseId === expenseId || row.activityPayload?.expenseId === refundId
    );
    assert.equal(visible, false);
  });

  it('rejects missing, invalid, unauthorized, and cross-user accounts', async () => {
    const owner = `nxt032-own-${randomUUID().slice(0, 8)}`;
    const other = `nxt032-oth-${randomUUID().slice(0, 8)}`;
    await ensureUser(owner);
    await ensureUser(other);
    const ownerAccount = await createAccount(owner, `Owner ${owner.slice(-4)}`);
    const otherAccount = await createAccount(other, `Other ${other.slice(-4)}`);

    const omitted = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032-omit-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
      });
    assert.equal(omitted.status, 400, JSON.stringify(omitted.body));

    const invalid = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032-inv-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: 'not-a-uuid',
      });
    assert.equal(invalid.status, 400, JSON.stringify(invalid.body));

    const missing = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032-miss-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: randomUUID(),
      });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));

    const foreign = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032-for-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: otherAccount,
      });
    assert.equal(foreign.status, 404, JSON.stringify(foreign.body));

    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032-ok-${randomUUID()}` })
      .send({
        amount: '11.00',
        currencyCode: 'INR',
        merchantName: 'Owner only',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: ownerAccount,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;

    const otherGet = await request(app).get('/v1/personal/activity').set(auth(other));
    assert.equal(otherGet.status, 200);
    const leaked = (otherGet.body.data.items as Array<{ activityPayload?: { expenseId?: string } }>).some(
      (row) => row.activityPayload?.expenseId === expenseId
    );
    assert.equal(leaked, false);

    const otherVoid = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/void`)
      .set({ ...auth(other), 'Idempotency-Key': `nxt032-ovoid-${randomUUID()}` })
      .send({});
    assert.equal(otherVoid.status, 404, JSON.stringify(otherVoid.body));
  });

  it('creates and reads Personal budgets and bills, and mark-paid uses the selected account', async () => {
    const uid = `nxt032-bb-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const accountId = await createAccount(uid, `Bill ${uid.slice(-4)}`);
    const momentId = await createPersonalMoment(uid);

    const budget = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-bud-${randomUUID()}` })
      .send({
        name: 'NXT032 Food',
        amount: '1000.00',
        currencyCode: 'INR',
        periodStart: '2000-01-01',
        periodEnd: '2100-01-01',
      });
    assert.equal(budget.status, 201, JSON.stringify(budget.body));
    const budgetId = budget.body.data.budgetId as string;

    const expense = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-bdx-${randomUUID()}` })
      .send({
        amount: '80.00',
        currencyCode: 'INR',
        merchantName: 'BudgetSpend',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: accountId,
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));

    const gotBudget = await request(app).get(`/v1/personal/budgets/${budgetId}`).set(auth(uid));
    assert.equal(gotBudget.status, 200, JSON.stringify(gotBudget.body));
    assert.equal(Number(gotBudget.body.data.actualSpend), 80);

    const bill = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-bill-${randomUUID()}` })
      .send({
        momentId,
        title: 'Electricity',
        amount: '42.00',
        currencyCode: 'INR',
        financialAccountId: accountId,
      });
    assert.equal(bill.status, 201, JSON.stringify(bill.body));
    const billId = bill.body.data.billId as string;
    assert.equal(bill.body.data.financialAccountId, accountId);

    const unpaidNoAccountUid = `nxt032-na-${randomUUID().slice(0, 8)}`;
    await ensureUser(unpaidNoAccountUid);
    const unpaidMoment = await createPersonalMoment(unpaidNoAccountUid);
    const unpaid = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(unpaidNoAccountUid), 'Idempotency-Key': `nxt032-unpaid-${randomUUID()}` })
      .send({
        momentId: unpaidMoment,
        title: 'No account bill',
        amount: '9.00',
        currencyCode: 'INR',
      });
    assert.equal(unpaid.status, 201, JSON.stringify(unpaid.body));
    const unpaidPay = await request(app)
      .post(`/v1/personal/bills/${unpaid.body.data.billId}/mark-paid`)
      .set({ ...auth(unpaidNoAccountUid), 'Idempotency-Key': `nxt032-unpaid-pay-${randomUUID()}` })
      .send({});
    assert.equal(unpaidPay.status, 400, JSON.stringify(unpaidPay.body));

    const paid = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-pay1-${randomUUID()}` })
      .send({ financialAccountId: accountId });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    assert.equal(paid.body.data.status, 'PAID');
    const paymentExpenseId = paid.body.data.paymentExpenseId as string;
    const payment = await getPool().query<{ financial_account_id: string }>(
      `SELECT financial_account_id FROM finance.expense WHERE expense_id = $1`,
      [paymentExpenseId]
    );
    assert.equal(payment.rows[0]?.financial_account_id, accountId);

    const again = await request(app)
      .post(`/v1/personal/bills/${billId}/mark-paid`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-pay2-${randomUUID()}` })
      .send({ financialAccountId: accountId });
    assert.ok(again.status === 200 || again.status === 201, JSON.stringify(again.body));
    assert.equal(again.body.data.paymentExpenseId, paymentExpenseId);

    const other = `nxt032-bb2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const leak = await request(app).get(`/v1/personal/bills/${billId}`).set(auth(other));
    assert.equal(leak.status, 404, JSON.stringify(leak.body));
    assert.ok(userId);
  });

  it('keeps Business routes fail-closed', async () => {
    const uid = `nxt032-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const legacy = await request(app).get('/v1/business/companies').set(auth(uid));
    assert.equal(legacy.status, 501, JSON.stringify(legacy.body));
    assert.equal(legacy.body.code, 'BUSINESS_UNAVAILABLE');
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032-biz-${randomUUID()}` })
      .send({ command: 'NOOP' });
    assert.equal(biz.status, 501, JSON.stringify(biz.body));
  });
});
