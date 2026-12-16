/**
 * NXT-03.2A Personal expense/refund financial-account association.
 * Disposable local PostgreSQL only. Does not start workers or drain outbox.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';
import { parseDatabaseUrlIdentity } from '../src/platform/database/test-database-safety';
import { AppError, ErrorCode } from '../src/platform/errors/errors';
import { resolveUserAccount } from '../src/modules/finance/financial-account';
import type { RequestContext } from '../src/platform/request-context/context';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid, 'X-Firebase-Project-Id': projectId };
}

function userIdFor(uid: string): string {
  return firebaseUserId(projectId, uid);
}

function ctxFor(uid: string): RequestContext {
  const userId = userIdFor(uid);
  return {
    firebaseUid: uid,
    firebaseProjectId: projectId,
    userId,
    correlationId: randomUUID(),
    roles: [],
    permissions: [],
  };
}

async function ensureUser(uid: string): Promise<string> {
  const userId = userIdFor(uid);
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, `${uid}@nxt032a.local`, 'NXT-03.2A Test']
  );
  return userId;
}

async function createAccount(
  uid: string,
  accountName: string,
  currencyCode = 'INR',
  accountType: 'BANK' | 'CASH' | 'CARD' = 'BANK'
): Promise<string> {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-acct-${randomUUID()}` })
    .send({ accountType, accountName, currencyCode });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function postedByKind(userId: string, accountId: string, kind: 'EXPENSE' | 'REFUND'): Promise<number> {
  const row = await getPool().query<{ spend: string }>(
    `SELECT COALESCE(SUM(amount), 0)::text AS spend
     FROM finance.expense
     WHERE created_by_user_id = $1
       AND financial_account_id = $2
       AND status = 'POSTED'
       AND COALESCE(economic_kind, 'EXPENSE') = $3`,
    [userId, accountId, kind]
  );
  return Number(row.rows[0]?.spend ?? '0');
}

async function cashAccountCount(userId: string): Promise<number> {
  const row = await getPool().query<{ n: string }>(
    `SELECT COUNT(*)::text AS n
     FROM finance.financial_account
     WHERE owner_user_id = $1 AND account_type = 'CASH' AND status = 'ACTIVE'`,
    [userId]
  );
  return Number(row.rows[0]?.n ?? '0');
}

async function expenseCount(userId: string): Promise<number> {
  const row = await getPool().query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM finance.expense WHERE created_by_user_id = $1`,
    [userId]
  );
  return Number(row.rows[0]?.n ?? '0');
}

function expenseBody(accountId: string, extra: Record<string, unknown> = {}) {
  return {
    amount: '40.00',
    currencyCode: 'INR',
    merchantName: 'NXT032A',
    lifeAreaCode: 'P1',
    lifeSubcategoryCode: 'P1.1',
    financialAccountId: accountId,
    origin: 'QUICK_ADD',
    ...extra,
  };
}

async function pulseInr(uid: string): Promise<number> {
  const pulse = await request(app).get('/v1/personal/pulse').set(auth(uid));
  assert.equal(pulse.status, 200, JSON.stringify(pulse.body));
  const spend = pulse.body.data?.widgetPayload?.spendByCurrency?.INR;
  return spend == null ? 0 : Number(spend);
}

describe('NXT-03.2A Personal account association', () => {
  before(async () => {
    const identity = parseDatabaseUrlIdentity(config.database.url);
    assert.equal(identity.host === '127.0.0.1' || identity.host === 'localhost', true);
    assert.equal(identity.port, 55432);
    assert.equal(identity.database, 'momentra_wp_p21_test');
    assert.equal(identity.user, 'momentra_test');
    const live = await getPool().query<{ db: string; marker: string }>(
      `SELECT current_database() AS db,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker`
    );
    assert.equal(live.rows[0]?.db, 'momentra_wp_p21_test');
    assert.equal(live.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
  });

  after(async () => {
    await closePool();
  });

  it('rejects an explicitly blank selected account instead of substituting Primary Cash', async () => {
    const uid = `nxt032a-blank-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const cashBefore = await cashAccountCount(userId);
    await assert.rejects(
      () => withTransaction((client) => resolveUserAccount(client, ctxFor(uid), 'INR', ''), userId),
      (err: unknown) => err instanceof AppError && err.code === ErrorCode.VALIDATION_FAILED && err.httpStatus === 400
    );
    await assert.rejects(
      () => withTransaction((client) => resolveUserAccount(client, ctxFor(uid), 'INR', '   '), userId),
      (err: unknown) => err instanceof AppError && err.code === ErrorCode.VALIDATION_FAILED && err.httpStatus === 400
    );
    assert.equal(await cashAccountCount(userId), cashBefore);
  });

  it('omitted financialAccountId stays fail-closed and does not create Primary Cash', async () => {
    const uid = `nxt032a-omit-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const cashBefore = await cashAccountCount(userId);
    const expensesBefore = await expenseCount(userId);
    const omitted = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-omit-${randomUUID()}` })
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
      });
    assert.equal(omitted.status, 400, JSON.stringify(omitted.body));
    assert.equal(await cashAccountCount(userId), cashBefore);
    assert.equal(await expenseCount(userId), expensesBefore);
  });

  it('posts the selected second account, updates Pulse, and leaves the first account unchanged', async () => {
    const uid = `nxt032a-sel-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const firstId = await createAccount(uid, `Cash ${uid.slice(-4)}`, 'INR', 'CASH');
    const secondId = await createAccount(uid, `Bank ${uid.slice(-4)}`, 'INR', 'BANK');
    const firstBefore = await postedByKind(userId, firstId, 'EXPENSE');
    const pulseBefore = await pulseInr(uid);

    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-exp-${randomUUID()}` })
      .send(expenseBody(secondId, { amount: '125.5000', merchantName: 'NXT032A Selected' }));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.financialAccountId, secondId);

    const persisted = await getPool().query<{ financial_account_id: string }>(
      `SELECT financial_account_id FROM finance.expense WHERE expense_id = $1`,
      [created.body.data.expenseId]
    );
    assert.equal(persisted.rows[0]?.financial_account_id, secondId);
    assert.equal(await postedByKind(userId, firstId, 'EXPENSE'), firstBefore);
    assert.equal(await postedByKind(userId, secondId, 'EXPENSE'), 125.5);
    assert.equal(await pulseInr(uid), pulseBefore + 125.5);

    const audit = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM audit.audit_record
       WHERE actor_user_id = $1 AND action_code = 'EXPENSE_CREATE' AND resource_id = $2`,
      [userId, created.body.data.expenseId]
    );
    assert.equal(audit.rows[0]?.n, '1');
  });

  it('rejects unknown, cross-user, inactive, and wrong-currency selected accounts without Cash substitution', async () => {
    const owner = `nxt032a-own-${randomUUID().slice(0, 8)}`;
    const other = `nxt032a-oth-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(owner);
    await ensureUser(other);
    const ownerAccount = await createAccount(owner, `Owner ${owner.slice(-4)}`);
    const otherAccount = await createAccount(other, `Other ${other.slice(-4)}`);
    const usdAccount = await createAccount(owner, `USD ${owner.slice(-4)}`, 'USD');
    const inactiveId = await createAccount(owner, `Inactive ${owner.slice(-4)}`);
    await getPool().query(`UPDATE finance.financial_account SET status = 'INACTIVE' WHERE financial_account_id = $1`, [
      inactiveId,
    ]);
    const cashBefore = await cashAccountCount(userId);
    const expensesBefore = await expenseCount(userId);

    const cases = [
      { id: randomUUID(), status: 404 },
      { id: otherAccount, status: 404 },
      { id: inactiveId, status: 404 },
      { id: usdAccount, status: 400 },
    ];
    for (const row of cases) {
      const res = await request(app)
        .post('/v1/personal/expenses')
        .set({ ...auth(owner), 'Idempotency-Key': `nxt032a-rej-${randomUUID()}` })
        .send(expenseBody(row.id, { merchantName: `Reject ${row.id.slice(0, 8)}` }));
      assert.equal(res.status, row.status, JSON.stringify(res.body));
    }

    const invalid = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(owner), 'Idempotency-Key': `nxt032a-inv-${randomUUID()}` })
      .send(expenseBody('not-a-uuid'));
    assert.equal(invalid.status, 400, JSON.stringify(invalid.body));

    assert.equal(await cashAccountCount(userId), cashBefore);
    assert.equal(await expenseCount(userId), expensesBefore);
    assert.ok(ownerAccount);
  });

  it('replays create idempotently and rejects a reused key with a different body', async () => {
    const uid = `nxt032a-idem-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const accountId = await createAccount(uid, `Idem ${uid.slice(-4)}`);
    const key = `nxt032a-idem-${randomUUID()}`;
    const body = expenseBody(accountId, { amount: '18.00', merchantName: 'NXT032A Idem' });

    const first = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    const replay = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send(body);
    assert.equal(replay.status, 201, JSON.stringify(replay.body));
    assert.equal(replay.body.data.expenseId, first.body.data.expenseId);
    assert.equal(await postedByKind(userId, accountId, 'EXPENSE'), 18);

    const conflict = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send({ ...body, amount: '19.00' });
    assert.equal(conflict.status, 409, JSON.stringify(conflict.body));
    assert.equal(conflict.body.code, 'IDEMPOTENCY_CONFLICT');

    const other = `nxt032a-idem2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const stolen = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(other), 'Idempotency-Key': key })
      .send(body);
    assert.equal(stolen.status, 403, JSON.stringify(stolen.body));
  });

  it('refunds the original account, reverses Pulse, and replays refund idempotently', async () => {
    const uid = `nxt032a-ref-${randomUUID().slice(0, 8)}`;
    const userId = await ensureUser(uid);
    const cashId = await createAccount(uid, `RefundCash ${uid.slice(-4)}`, 'INR', 'CASH');
    const bankId = await createAccount(uid, `RefundBank ${uid.slice(-4)}`, 'INR', 'BANK');
    const created = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-refexp-${randomUUID()}` })
      .send(expenseBody(bankId, { amount: '80.00', merchantName: 'NXT032A Refund' }));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const expenseId = created.body.data.expenseId as string;
    const pulseAfterExpense = await pulseInr(uid);

    const other = `nxt032a-ref2-${randomUUID().slice(0, 8)}`;
    await ensureUser(other);
    const foreignRefund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(other), 'Idempotency-Key': `nxt032a-fref-${randomUUID()}` })
      .send({ amount: '10.00' });
    assert.equal(foreignRefund.status, 404, JSON.stringify(foreignRefund.body));

    const key = `nxt032a-refund-${randomUUID()}`;
    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send({ amount: '30.00' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));
    const refundId = refund.body.data.expenseId as string;
    const refundRow = await getPool().query<{ financial_account_id: string; economic_kind: string }>(
      `SELECT financial_account_id, economic_kind FROM finance.expense WHERE expense_id = $1`,
      [refundId]
    );
    assert.equal(refundRow.rows[0]?.financial_account_id, bankId);
    assert.equal(refundRow.rows[0]?.economic_kind, 'REFUND');
    assert.equal(await postedByKind(userId, cashId, 'REFUND'), 0);
    assert.equal(await postedByKind(userId, bankId, 'REFUND'), 30);
    assert.equal(await pulseInr(uid), pulseAfterExpense - 30);

    const replay = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': key })
      .send({ amount: '30.00' });
    assert.equal(replay.status, 201, JSON.stringify(replay.body));
    assert.equal(replay.body.data.expenseId, refundId);
    const refundCount = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM finance.expense
       WHERE reversed_expense_id = $1 AND economic_kind = 'REFUND' AND status = 'POSTED'`,
      [expenseId]
    );
    assert.equal(refundCount.rows[0]?.n, '1');
    assert.equal(await pulseInr(uid), pulseAfterExpense - 30);

    await getPool().query(`UPDATE finance.financial_account SET status = 'CLOSED' WHERE financial_account_id = $1`, [
      bankId,
    ]);
    const closedRefund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-closed-${randomUUID()}` })
      .send({ amount: '10.00' });
    assert.equal(closedRefund.status, 404, JSON.stringify(closedRefund.body));
    const afterClosed = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM finance.expense
       WHERE reversed_expense_id = $1 AND economic_kind = 'REFUND' AND status = 'POSTED'`,
      [expenseId]
    );
    assert.equal(afterClosed.rows[0]?.n, '1');
    assert.equal(await postedByKind(userId, cashId, 'REFUND'), 0);
  });

  it('keeps Business routes fail-closed', async () => {
    const uid = `nxt032a-biz-${randomUUID().slice(0, 8)}`;
    await ensureUser(uid);
    const legacy = await request(app).get('/v1/business/companies').set(auth(uid));
    assert.equal(legacy.status, 501, JSON.stringify(legacy.body));
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(uid), 'Idempotency-Key': `nxt032a-biz-${randomUUID()}` })
      .send({ command: 'NOOP' });
    assert.equal(biz.status, 501, JSON.stringify(biz.body));
  });
});
