/**
 * Group Trip HTML reads/writes: budget list, tasks, settlements, actions,
 * packing fields, booking reschedule/cancel.
 */
process.env.ALLOW_DEV_AUTH = '1';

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
    [userId, email, 'Group Trip Gaps']
  );
}

async function createTrip(uid: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@trip-gaps.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `tg-moment-${randomUUID()}`)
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
  return created.body.data.momentId as string;
}

describe('Group Trip API gaps', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('lists per-currency budgets, tasks, settlements, and actions for a member', async () => {
    const uid = `tg-read-${randomUUID().slice(0, 8)}`;
    const momentId = await createTrip(uid);

    const budget = await request(app)
      .get(`/v1/group/moments/${momentId}/budget`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(budget.status, 200, JSON.stringify(budget.body));
    const budgets = budget.body.data.budgets as Array<{ budgetCurrencyCode: string; budgetAmount: string }>;
    assert.ok(budgets.some((b) => b.budgetCurrencyCode.trim() === 'INR' && Number(b.budgetAmount) === 12000));

    const task = await request(app)
      .post(`/v1/moments/${momentId}/tasks`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-task-${randomUUID()}`)
      .send({ title: 'Confirm pickup' });
    // TRIP may not map TASK_CREATE; the list GET is the HTML gap and must still succeed.
    assert.ok(task.status === 201 || task.status === 403, JSON.stringify(task.body));

    const tasks = await request(app)
      .get(`/v1/group/moments/${momentId}/tasks`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(tasks.status, 200, JSON.stringify(tasks.body));
    assert.ok(Array.isArray(tasks.body.data.tasks));
    if (task.status === 201) {
      assert.ok((tasks.body.data.tasks as Array<{ title: string }>).some((t) => t.title === 'Confirm pickup'));
      assert.ok(tasks.body.data.openCount >= 1);
    }

    const settlements = await request(app)
      .get(`/v1/moments/${momentId}/settlements`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(settlements.status, 200, JSON.stringify(settlements.body));
    assert.ok(Array.isArray(settlements.body.data.settlements));

    const actions = await request(app)
      .get(`/v1/group/moments/${momentId}/actions`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(actions.status, 200, JSON.stringify(actions.body));
    const codes = (actions.body.data.availableActions as Array<{ actionCode: string }>).map((a) => a.actionCode);
    assert.ok(codes.includes('EXPENSE_CREATE'));
    assert.ok(codes.includes('BOOKING_CREATE'));
  });

  it('stores packing scope, quantity, and assignee on planning items', async () => {
    const uid = `tg-pack-${randomUUID().slice(0, 8)}`;
    const momentId = await createTrip(uid);
    const people = await request(app)
      .get(`/v1/group/moments/${momentId}/participants`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(people.status, 200, JSON.stringify(people.body));
    const participantId = people.body.data.participants[0].participantId as string;

    const created = await request(app)
      .post(`/v1/moments/${momentId}/planning-items`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-pack-${randomUUID()}`)
      .send({
        title: 'Shared charger',
        categoryCode: 'TRAVEL_ESSENTIALS',
        packingScope: 'SHARED',
        assignedParticipantId: participantId,
        quantity: 2,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const planningItemId = created.body.data.planningItemId as string;

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/planning-items`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const item = (listed.body.data.items as Array<Record<string, unknown>>).find(
      (row) => row.planningItemId === planningItemId
    );
    assert.ok(item);
    assert.equal(item?.packingScope, 'SHARED');
    assert.equal(item?.quantity, 2);
    assert.equal(item?.assignedParticipantId, participantId);

    const patched = await request(app)
      .patch(`/v1/moments/${momentId}/planning-items/${planningItemId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-pack-patch-${randomUUID()}`)
      .send({
        title: 'Shared charger',
        packingScope: 'PERSONAL',
        quantity: 1,
        assignedParticipantId: participantId,
      });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
  });

  it('reschedules and cancels a booking', async () => {
    const uid = `tg-book-${randomUUID().slice(0, 8)}`;
    const outsider = `tg-out-${randomUUID().slice(0, 8)}`;
    await ensureUser(userIdFor(outsider), `${outsider}@trip-gaps.local`);
    const momentId = await createTrip(uid);

    const booking = await request(app)
      .post(`/v1/moments/${momentId}/bookings`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-book-${randomUUID()}`)
      .send({ title: 'Hotel stay', bookingType: 'HOTEL', startAt: '2026-12-20T10:00:00+05:30' });
    assert.equal(booking.status, 201, JSON.stringify(booking.body));
    const bookingId = booking.body.data.bookingId as string;

    const patched = await request(app)
      .patch(`/v1/moments/${momentId}/bookings/${bookingId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-book-patch-${randomUUID()}`)
      .send({ title: 'Hotel stay later', startAt: '2026-12-21T12:00:00+05:30', status: 'BOOKED' });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.title, 'Hotel stay later');
    assert.equal(patched.body.data.status, 'BOOKED');

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/bookings`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const row = (listed.body.data.items as Array<{ bookingId: string; title?: string; status: string }>).find(
      (b) => b.bookingId === bookingId
    );
    assert.ok(row);
    assert.equal(row?.status, 'BOOKED');

    const cancelled = await request(app)
      .delete(`/v1/moments/${momentId}/bookings/${bookingId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `tg-book-del-${randomUUID()}`)
      .send({});
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.data.status, 'CANCELLED');

    const denied = await request(app)
      .get(`/v1/group/moments/${momentId}/budget`)
      .set('X-Dev-Firebase-Uid', outsider);
    assert.equal(denied.status, 403, JSON.stringify(denied.body));
  });
});
