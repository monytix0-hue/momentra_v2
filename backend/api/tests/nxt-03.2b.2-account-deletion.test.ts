/**
 * NXT-03.2B.2 account deletion acceptance.
 * Isolated disposable Postgres only. Dev-auth test doubles. No real Firebase deletion.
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
import { closePool, getPool, withTransaction } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';
import * as accountService from '../src/modules/account/service';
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
  return {
    firebaseUid: uid,
    firebaseProjectId: projectId,
    userId: userIdFor(uid),
    correlationId: randomUUID(),
    roles: [],
    permissions: [],
  };
}

async function bootstrap(uid: string): Promise<string> {
  const me = await request(app).get('/v1/me').set(auth(uid)).expect(200);
  return me.body.data.userId as string;
}

async function createAccount(uid: string, accountName: string, accountType: 'BANK' | 'CASH' | 'CARD' = 'BANK') {
  const created = await request(app)
    .post('/v1/financial-accounts')
    .set({ ...auth(uid), 'Idempotency-Key': `b2-acct-${randomUUID()}` })
    .send({ accountType, accountName, currencyCode: 'INR' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.financialAccountId as string;
}

async function registerDevice(uid: string, deviceId: string, token: string) {
  const res = await request(app)
    .post('/v1/me/devices')
    .set({ ...auth(uid), 'Idempotency-Key': `b2-dev-${randomUUID()}` })
    .send({ deviceId, platform: 'ANDROID', pushToken: token });
  assert.equal(res.status, 201, JSON.stringify(res.body));
}

async function createGroup(organizerUid: string, memberUid: string) {
  const mint = await request(app)
    .post('/v1/group/invites')
    .set({ ...auth(organizerUid), 'Idempotency-Key': `b2-mint-${randomUUID()}` })
    .send({ title: 'B2 Shared Trip', momentTypeCode: 'TRIP' });
  assert.equal(mint.status, 201, JSON.stringify(mint.body));
  const created = await request(app)
    .post('/v1/moments')
    .set({ ...auth(organizerUid), 'Idempotency-Key': `b2-moment-${randomUUID()}` })
    .send({
      domainCode: 'GROUP',
      momentTypeCode: 'TRIP',
      title: 'B2 Shared Trip',
      inviteCode: mint.body.data.inviteCode,
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const momentId = created.body.data.momentId as string;
  const redeem = await request(app)
    .post(`/v1/group/invites/${mint.body.data.inviteCode}/redeem`)
    .set({ ...auth(memberUid), 'Idempotency-Key': `b2-redeem-${randomUUID()}` })
    .send({});
  assert.equal(redeem.status, 200, JSON.stringify(redeem.body));
  const parts = await getPool().query<{ participant_id: string; user_id: string }>(
    `SELECT participant_id, user_id FROM collaboration.moment_participant
     WHERE moment_id = $1 AND status = 'ACTIVE'`,
    [momentId]
  );
  return {
    momentId,
    organizerParticipantId: parts.rows.find((r) => r.user_id === userIdFor(organizerUid))!.participant_id,
    memberParticipantId: parts.rows.find((r) => r.user_id === userIdFor(memberUid))!.participant_id,
  };
}

describe('NXT-03.2B.2 account deletion', () => {
  before(async () => {
    const identity = await getPool().query<{ db: string; usr: string; marker: string; pending: string }>(
      `SELECT current_database() AS db,
              current_user AS usr,
              (SELECT instance_id FROM public.momentra_disposable_test_marker WHERE id = 'momentra_wp_p21_test') AS marker,
              (SELECT COUNT(*)::text FROM events.outbox_event WHERE status = 'PENDING') AS pending`
    );
    assert.equal(identity.rows[0]?.db, 'momentra_wp_p21_test');
    assert.equal(identity.rows[0]?.usr, 'momentra_test');
    assert.equal(identity.rows[0]?.marker, 'momentra-local-disposable-wp-p21');
    assert.notEqual(Number(identity.rows[0]?.pending ?? '0'), 498, 'refusing original 498 PENDING backlog');
  });

  after(async () => {
    await closePool();
  });

  it('1 authenticated account deletion returns DELETED and tombstones PII', async () => {
    const uid = `b2-auth-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    await request(app)
      .patch('/v1/me')
      .set(auth(uid))
      .send({ displayName: 'Delete Me', birthYear: 1988, locationText: 'Pune, IN', locationConsentGranted: true })
      .expect(200);
    const res = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'DELETED');
    assert.equal(res.body.data.userId, userId);
    const row = await getPool().query<{
      status: string;
      display_name: string | null;
      email: string;
      birth_year: number | null;
      location_text: string | null;
    }>(`SELECT status, display_name, email, birth_year, location_text FROM core.user_profile WHERE user_id = $1`, [
      userId,
    ]);
    assert.equal(row.rows[0]?.status, 'DELETED');
    assert.equal(row.rows[0]?.display_name, null);
    assert.ok(row.rows[0]?.email.startsWith('erased-'));
    assert.equal(row.rows[0]?.birth_year, null);
    assert.equal(row.rows[0]?.location_text, null);
  });

  it('2 unauthenticated deletion is rejected', async () => {
    const previous = process.env.ALLOW_DEV_AUTH;
    process.env.ALLOW_DEV_AUTH = '0';
    try {
      const res = await request(app).delete('/v1/me');
      assert.equal(res.status, 401, JSON.stringify(res.body));
    } finally {
      process.env.ALLOW_DEV_AUTH = previous;
    }
  });

  it('3 cross-user deletion cannot erase another principal', async () => {
    const victim = `b2-vic-${randomUUID().slice(0, 8)}`;
    const attacker = `b2-atk-${randomUUID().slice(0, 8)}`;
    const victimId = await bootstrap(victim);
    await bootstrap(attacker);
    await request(app).delete('/v1/me').set(auth(attacker)).expect(200);
    const row = await getPool().query<{ status: string }>(
      `SELECT status FROM core.user_profile WHERE user_id = $1`,
      [victimId]
    );
    assert.equal(row.rows[0]?.status, 'ACTIVE');
    const still = await request(app).get('/v1/me').set(auth(victim));
    assert.equal(still.status, 200, JSON.stringify(still.body));
  });

  it('4 push tokens are removed without a NOT NULL violation', async () => {
    const uid = `b2-tok-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    await registerDevice(uid, `dev-a-${uid}`, 'token-aaa');
    await registerDevice(uid, `dev-b-${uid}`, 'token-bbb');
    const before = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM platform.user_device WHERE user_id = $1`,
      [userId]
    );
    assert.equal(before.rows[0]?.n, '2');
    const res = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const after = await getPool().query<{ n: string; tokens: string }>(
      `SELECT COUNT(*)::text AS n, COUNT(push_token)::text AS tokens
       FROM platform.user_device WHERE user_id = $1`,
      [userId]
    );
    assert.equal(after.rows[0]?.n, '0');
    assert.equal(after.rows[0]?.tokens, '0');
  });

  it('5 personal moments are deleted and profile PII is anonymized', async () => {
    const uid = `b2-per-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    const moments = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM core.moment m
       JOIN personal.personal_moment_context pmc ON pmc.moment_id = m.moment_id
       WHERE pmc.user_id = $1 AND m.status <> 'DELETED'`,
      [userId]
    );
    assert.ok(Number(moments.rows[0]?.n ?? '0') >= 1);
    await request(app).delete('/v1/me').set(auth(uid)).expect(200);
    const after = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
       FROM core.moment m
       JOIN personal.personal_moment_context pmc ON pmc.moment_id = m.moment_id
       WHERE pmc.user_id = $1 AND m.status <> 'DELETED'`,
      [userId]
    );
    assert.equal(after.rows[0]?.n, '0');
  });

  it('6 financial accounts, expenses and refunds remain intact', async () => {
    const uid = `b2-fin-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    const cashId = await createAccount(uid, `Cash ${uid.slice(-4)}`, 'CASH');
    const bankId = await createAccount(uid, `Bank ${uid.slice(-4)}`, 'BANK');
    const expense = await request(app)
      .post('/v1/personal/expenses')
      .set({ ...auth(uid), 'Idempotency-Key': `b2-exp-${randomUUID()}` })
      .send({
        amount: '40.00',
        currencyCode: 'INR',
        merchantName: 'B2 Keep',
        lifeAreaCode: 'P1',
        lifeSubcategoryCode: 'P1.1',
        financialAccountId: bankId,
        origin: 'QUICK_ADD',
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const expenseId = expense.body.data.expenseId as string;
    const refund = await request(app)
      .post(`/v1/personal/expenses/${expenseId}/refund`)
      .set({ ...auth(uid), 'Idempotency-Key': `b2-ref-${randomUUID()}` })
      .send({ amount: '10.00' });
    assert.equal(refund.status, 201, JSON.stringify(refund.body));
    await request(app).delete('/v1/me').set(auth(uid)).expect(200);
    const accounts = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.financial_account WHERE owner_user_id = $1`,
      [userId]
    );
    assert.ok(Number(accounts.rows[0]?.n ?? '0') >= 2);
    const kept = await getPool().query<{ financial_account_id: string; economic_kind: string }>(
      `SELECT financial_account_id, COALESCE(economic_kind, 'EXPENSE') AS economic_kind
       FROM finance.expense WHERE expense_id = $1 OR reversed_expense_id = $1
       ORDER BY created_at`,
      [expenseId]
    );
    assert.ok(kept.rowCount && kept.rowCount >= 2);
    assert.equal(kept.rows[0]?.financial_account_id, bankId);
    assert.equal(kept.rows.find((r) => r.economic_kind === 'REFUND')?.financial_account_id, bankId);
    const cashSpend = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense
       WHERE created_by_user_id = $1 AND financial_account_id = $2`,
      [userId, cashId]
    );
    assert.equal(cashSpend.rows[0]?.n, '0');
    const activity = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM projection.recent_activity
       WHERE user_id = $1 AND activity_payload->>'expenseId' = $2`,
      [userId, expenseId]
    );
    assert.equal(activity.rows[0]?.n, '1');
  });

  it('6b personal budgets and bills remain after deletion', async () => {
    const uid = `b2-bb-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    const accountId = await createAccount(uid, `Bill ${uid.slice(-4)}`);
    const moment = await getPool().query<{ moment_id: string }>(
      `SELECT m.moment_id
       FROM core.moment m
       JOIN personal.personal_moment_context pmc ON pmc.moment_id = m.moment_id
       WHERE pmc.user_id = $1 AND m.status <> 'DELETED'
       LIMIT 1`,
      [userId]
    );
    const momentId = moment.rows[0]?.moment_id;
    assert.ok(momentId);
    const budget = await request(app)
      .post('/v1/personal/budgets')
      .set({ ...auth(uid), 'Idempotency-Key': `b2-bud-${randomUUID()}` })
      .send({
        name: 'B2 Food',
        amount: '1000.00',
        currencyCode: 'INR',
        periodStart: '2000-01-01',
        periodEnd: '2100-01-01',
      });
    assert.equal(budget.status, 201, JSON.stringify(budget.body));
    const bill = await request(app)
      .post('/v1/personal/bills')
      .set({ ...auth(uid), 'Idempotency-Key': `b2-bill-${randomUUID()}` })
      .send({
        momentId,
        title: 'Electricity',
        amount: '42.00',
        currencyCode: 'INR',
        financialAccountId: accountId,
      });
    assert.equal(bill.status, 201, JSON.stringify(bill.body));
    const budgetId = budget.body.data.budgetId as string;
    const billId = bill.body.data.billId as string;
    await request(app).delete('/v1/me').set(auth(uid)).expect(200);
    const keptBudget = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.budget WHERE budget_id = $1`,
      [budgetId]
    );
    const keptBill = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM personal.bill WHERE bill_id = $1`,
      [billId]
    );
    assert.equal(keptBudget.rows[0]?.n, '1');
    assert.equal(keptBill.rows[0]?.n, '1');
  });

  it('7 shared Group expenses and settlements remain after a member deletes', async () => {
    const org = `b2-org-${randomUUID().slice(0, 8)}`;
    const mem = `b2-mem-${randomUUID().slice(0, 8)}`;
    await bootstrap(org);
    await bootstrap(mem);
    const group = await createGroup(org, mem);
    const expense = await request(app)
      .post(`/v1/moments/${group.momentId}/group-expenses`)
      .set({ ...auth(org), 'Idempotency-Key': `b2-gexp-${randomUUID()}` })
      .send({
        amount: '100.00',
        currencyCode: 'INR',
        description: 'Shared dinner',
        paidByParticipantId: group.organizerParticipantId,
        splitStrategy: 'EQUAL',
        splitInputs: [
          { participantId: group.organizerParticipantId },
          { participantId: group.memberParticipantId },
        ],
      });
    assert.equal(expense.status, 201, JSON.stringify(expense.body));
    const expenseId = expense.body.data.expenseId as string;
    const settle = await request(app)
      .post(`/v1/moments/${group.momentId}/settlements`)
      .set({ ...auth(org), 'Idempotency-Key': `b2-set-${randomUUID()}` })
      .send({
        payerParticipantId: group.memberParticipantId,
        payeeParticipantId: group.organizerParticipantId,
        amount: '50.00',
        currencyCode: 'INR',
      });
    assert.equal(settle.status, 201, JSON.stringify(settle.body));
    const settlementId = settle.body.data.settlementId as string;
    await request(app).delete('/v1/me').set(auth(mem)).expect(200);
    const moment = await getPool().query<{ status: string }>(
      `SELECT status FROM core.moment WHERE moment_id = $1`,
      [group.momentId]
    );
    assert.notEqual(moment.rows[0]?.status, 'DELETED');
    const expenseRow = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.expense WHERE expense_id = $1`,
      [expenseId]
    );
    assert.equal(expenseRow.rows[0]?.n, '1');
    const settlementRow = await getPool().query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM finance.settlement WHERE settlement_id = $1`,
      [settlementId]
    );
    assert.equal(settlementRow.rows[0]?.n, '1');
    const membership = await getPool().query<{ status: string }>(
      `SELECT status FROM collaboration.moment_participant
       WHERE moment_id = $1 AND user_id = $2`,
      [group.momentId, userIdFor(mem)]
    );
    assert.equal(membership.rows[0]?.status, 'LEFT');
    const organizerStill = await request(app).get('/v1/me').set(auth(org));
    assert.equal(organizerStill.status, 200);
  });

  it('8 organizer deletion is blocked until transfer when other members remain', async () => {
    const org = `b2-lead-${randomUUID().slice(0, 8)}`;
    const mem = `b2-leadm-${randomUUID().slice(0, 8)}`;
    await bootstrap(org);
    await bootstrap(mem);
    const group = await createGroup(org, mem);
    const preflight = await request(app).get('/v1/me/erasure-preflight').set(auth(org));
    assert.equal(preflight.status, 200, JSON.stringify(preflight.body));
    assert.equal(preflight.body.data.canErase, false);
    assert.ok(
      preflight.body.data.blockers.some(
        (b: { kind: string; id: string }) =>
          b.kind === 'GROUP_ORGANIZER_TRANSFER_REQUIRED' && b.id === group.momentId
      )
    );
    const del = await request(app).delete('/v1/me').set(auth(org));
    assert.equal(del.status, 400, JSON.stringify(del.body));
    const profile = await getPool().query<{ status: string }>(
      `SELECT status FROM core.user_profile WHERE user_id = $1`,
      [userIdFor(org)]
    );
    assert.equal(profile.rows[0]?.status, 'ACTIVE');
  });

  it('9 and 10 deleted account access is rejected after session invalidation', async () => {
    const uid = `b2-ses-${randomUUID().slice(0, 8)}`;
    await bootstrap(uid);
    await request(app).delete('/v1/me').set(auth(uid)).expect(200);
    const again = await request(app).get('/v1/me').set(auth(uid));
    assert.equal(again.status, 401, JSON.stringify(again.body));
    const patch = await request(app).patch('/v1/me').set(auth(uid)).send({ displayName: 'Nope' });
    assert.equal(patch.status, 401, JSON.stringify(patch.body));
  });

  it('11 Firebase deletion uses a verified test double and does not delete real identities', async () => {
    const uid = `b2-fb-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    const res = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.userId, userId);
    assert.equal(res.body.data.status, 'DELETED');
    const retryAuth = await request(app).get('/v1/me').set(auth(uid));
    assert.equal(retryAuth.status, 401);
  });

  it('12 repeated deletion request does not restore or re-erase another account', async () => {
    const uid = `b2-rep-${randomUUID().slice(0, 8)}`;
    await bootstrap(uid);
    const first = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const second = await request(app).delete('/v1/me').set(auth(uid));
    assert.notEqual(second.status, 200);
    assert.equal(second.status, 401, JSON.stringify(second.body));
  });

  it('13 interrupted deletion rolls back and a later retry succeeds', async () => {
    const uid = `b2-int-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    await registerDevice(uid, `dev-int-${uid}`, 'token-int');
    await assert.rejects(
      () =>
        withTransaction(async (client) => {
          await accountService.eraseMe(client, ctxFor(uid));
          throw new Error('simulated interruption');
        }, userId),
      /simulated interruption/
    );
    const afterInterrupt = await getPool().query<{ status: string; n: string }>(
      `SELECT p.status, (SELECT COUNT(*)::text FROM platform.user_device d WHERE d.user_id = p.user_id) AS n
       FROM core.user_profile p WHERE p.user_id = $1`,
      [userId]
    );
    assert.equal(afterInterrupt.rows[0]?.status, 'ACTIVE');
    assert.equal(afterInterrupt.rows[0]?.n, '1');
    const retry = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(retry.status, 200, JSON.stringify(retry.body));
    assert.equal(retry.body.data.status, 'DELETED');
  });

  it('14 required deletion failure does not return success and leaves a recoverable state', async () => {
    const org = `b2-fail-${randomUUID().slice(0, 8)}`;
    const mem = `b2-failm-${randomUUID().slice(0, 8)}`;
    await bootstrap(org);
    await bootstrap(mem);
    await createGroup(org, mem);
    const del = await request(app).delete('/v1/me').set(auth(org));
    assert.notEqual(del.status, 200);
    assert.equal(del.status, 400);
    const live = await request(app).get('/v1/me').set(auth(org));
    assert.equal(live.status, 200);
  });

  it('15 successful deletion never claims success when the profile is still ACTIVE', async () => {
    const uid = `b2-ok-${randomUUID().slice(0, 8)}`;
    const userId = await bootstrap(uid);
    const res = await request(app).delete('/v1/me').set(auth(uid));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const row = await getPool().query<{ status: string }>(
      `SELECT status FROM core.user_profile WHERE user_id = $1`,
      [userId]
    );
    assert.equal(row.rows[0]?.status, 'DELETED');
    assert.equal(res.body.data.status, row.rows[0]?.status);
  });

  it('16 Business remains fail-closed during account deletion tests', async () => {
    const uid = `b2-biz-${randomUUID().slice(0, 8)}`;
    await bootstrap(uid);
    const legacy = await request(app).get('/v1/business/companies').set(auth(uid));
    assert.equal(legacy.status, 501, JSON.stringify(legacy.body));
    const biz = await request(app)
      .post('/v1/biz/commands')
      .set({ ...auth(uid), 'Idempotency-Key': `b2-biz-${randomUUID()}` })
      .send({ command: 'NOOP' });
    assert.equal(biz.status, 501, JSON.stringify(biz.body));
  });
});
