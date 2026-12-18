/**
 * Trip Quick Add expense fields: category, subcategory, date, payment, note.
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = process.env.MOMENTRA_REQUIRE_TEST_DB ?? '1';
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
import { closePool, getPool } from '../src/platform/database/pool';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { config } from '../src/platform/config';

const app = createApp();
const projectId = config.firebase.projectId || 'momentra-dev';

function userIdFor(uid: string): string {
  return firebaseUserId(projectId, uid);
}

async function ensureUser(userId: string, email: string): Promise<void> {
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, email, 'Group Trip QA']
  );
}

async function createTrip(uid: string): Promise<{ momentId: string; participantId: string }> {
  await ensureUser(userIdFor(uid), `${uid}@trip-qa.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `tqa-moment-${randomUUID()}`)
    .send({
      domainCode: 'GROUP',
      momentTypeCode: 'TRIP',
      title: 'Live Trip',
      groupSetup: {
        budgetAmount: '12000',
        budgetCurrencyCode: 'INR',
        destinationText: 'Saved destination',
      },
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const momentId = created.body.data.momentId as string;
  const people = await request(app)
    .get(`/v1/group/moments/${momentId}/participants`)
    .set('X-Dev-Firebase-Uid', uid);
  assert.equal(people.status, 200, JSON.stringify(people.body));
  const participantId = people.body.data.participants[0].participantId as string;
  return { momentId, participantId };
}

describe('Group Trip Quick Add expense fields', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('stores FOOD / TRIP_LUNCH, chosen effectiveAt, payment, and note', async () => {
    const uid = `tqa-ok-${randomUUID().slice(0, 8)}`;
    const { momentId, participantId } = await createTrip(uid);
    const effectiveAt = '2026-12-17T09:30:00+05:30';

    const created = await request(app)
      .post(`/v1/moments/${momentId}/group-expenses`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tqa-exp-${randomUUID()}`)
      .send({
        amount: '850.00',
        currencyCode: 'INR',
        description: 'Lunch',
        paidByParticipantId: participantId,
        splitStrategy: 'EQUAL',
        splitInputs: [{ participantId }],
        categoryCode: 'FOOD',
        subcategoryCode: 'TRIP_LUNCH',
        effectiveAt,
        paymentMethodCode: 'CASH',
        note: 'Shared lunch',
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/group-expenses`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const row = (listed.body.data.items as Array<Record<string, unknown>>).find(
      (item) => item.expenseId === created.body.data.expenseId
    );
    assert.ok(row, JSON.stringify(listed.body));
    assert.equal(row?.categoryCode, 'FOOD');
    assert.equal(row?.subcategoryCode, 'TRIP_LUNCH');
    assert.equal(String(row?.effectiveAt).startsWith('2026-12-17'), true);
    assert.equal(row?.paymentMethodCode, 'CASH');
    assert.equal(row?.note, 'Shared lunch');
  });

  it('rejects an unknown trip category', async () => {
    const uid = `tqa-bad-${randomUUID().slice(0, 8)}`;
    const { momentId, participantId } = await createTrip(uid);

    const created = await request(app)
      .post(`/v1/moments/${momentId}/group-expenses`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tqa-bad-${randomUUID()}`)
      .send({
        amount: '10.00',
        currencyCode: 'INR',
        paidByParticipantId: participantId,
        splitStrategy: 'EQUAL',
        splitInputs: [{ participantId }],
        categoryCode: 'NOT_A_TRIP_CATEGORY',
        subcategoryCode: 'TRIP_LUNCH',
      });
    assert.equal(created.status, 400, JSON.stringify(created.body));
  });
});
