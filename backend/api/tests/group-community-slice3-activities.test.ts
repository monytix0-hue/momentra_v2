/**
 * Community V2.3 Slice 3 — activities + registration/RSVP + attendance.
 *
 * Pins the rules on dedicated series/occurrence/registration tables plus the
 * existing collaboration.attendance table:
 *   1. Series + occurrence create; occurrence carries capacity.
 *   2. RSVP capacity: up to capacity → CONFIRMED; beyond → WAITLISTED.
 *   3. Capacity reduced below accepted registrations → refused (400).
 *   4. Check-in requires Going RSVP: attendance ATTENDED without CONFIRMED RSVP → refused (400).
 *   5. One attendance per member per occurrence → duplicate refused (400).
 *   6. Cancellation closes registrations: cancelled occurrence → new RSVP refused (400).
 *
 * Review Focus (pinned to Task 6):
 *   - RSVP capacity below accepted registrations.
 *   - Occurrence moved after attendance exists (check-in requires Going).
 *   - Attendance one per member.
 *   - Check-in requires Going (CONFIRMED) RSVP.
 *   - Cancellation closes registrations.
 */

// Test-DB env must be set before any app/config import so config.database.url
// resolves to the disposable instance, not production.
process.env.ALLOW_DEV_AUTH = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID = 'momentra-local-disposable-wp-p21';
process.env.MOMENTRA_TEST_DATABASE_URL =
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
    [userId, email, 'Community Slice 3 Activities']
  );
}

async function createCommunityMoment(uid: string, title: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@community-activities.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs3-moment-${randomUUID()}`)
    .send({
      domainCode: 'GROUP',
      momentTypeCode: 'COMMUNITY_COORDINATION',
      title,
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
      groupSetup: { budgetAmount: '1000.00', budgetCurrencyCode: 'INR' },
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.momentId as string;
}

async function addParticipant(uid: string, momentId: string): Promise<string> {
  const userId = randomUUID();
  await ensureUser(userId, `${userId}@community-activities.local`);
  const r = await request(app)
    .post(`/v1/moments/${momentId}/participants`)
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs3-part-${randomUUID()}`)
    .send({ userId, roleCode: 'PARTICIPANT' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data.participantId as string;
}

describe('Community Slice 3 activities + RSVP + attendance', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('creates series + occurrence, RSVPs fill capacity then waitlist', async () => {
    const uid = `cs3-act-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Community hike');

    // Create a series.
    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-series-${randomUUID()}`)
      .send({
        title: 'Weekly community hike',
        schedule: 'Weekly',
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA',
      });
    assert.equal(series.status, 201, JSON.stringify(series.body));
    const seriesId = series.body.data.seriesId as string;

    // Create an occurrence with capacity 2.
    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-occ-${randomUUID()}`)
      .send({
        startsAt: '2027-01-10T09:00:00Z',
        endsAt: '2027-01-10T12:00:00Z',
        capacity: 2,
      });
    assert.equal(occurrence.status, 201, JSON.stringify(occurrence.body));
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    // Two RSVPs → CONFIRMED.
    const p1 = await addParticipant(uid, momentId);
    const r1 = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-rsvp1-${randomUUID()}`)
      .send({ participantId: p1 });
    assert.equal(r1.status, 201, JSON.stringify(r1.body));
    assert.equal(r1.body.data.status, 'CONFIRMED', JSON.stringify(r1.body));

    const p2 = await addParticipant(uid, momentId);
    const r2 = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-rsvp2-${randomUUID()}`)
      .send({ participantId: p2 });
    assert.equal(r2.status, 201, JSON.stringify(r2.body));
    assert.equal(r2.body.data.status, 'CONFIRMED', JSON.stringify(r2.body));

    // Third RSVP beyond capacity → WAITLISTED.
    const p3 = await addParticipant(uid, momentId);
    const r3 = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-rsvp3-${randomUUID()}`)
      .send({ participantId: p3 });
    assert.equal(r3.status, 201, JSON.stringify(r3.body));
    assert.equal(r3.body.data.status, 'WAITLISTED', JSON.stringify(r3.body));

    // List registrations: 2 confirmed + 1 waitlisted.
    const listed = await request(app)
      .get(`/v1/moments/${momentId}/occurrences/${occurrenceId}/registrations`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const items = listed.body.data.items as Array<{ status: string }>;
    const confirmed = items.filter((i) => i.status === 'CONFIRMED').length;
    const waitlisted = items.filter((i) => i.status === 'WAITLISTED').length;
    assert.equal(confirmed, 2, 'expected 2 confirmed');
    assert.equal(waitlisted, 1, 'expected 1 waitlisted');
    assert.equal(listed.body.data.waitlistCount, 1, 'expected waitlistCount 1');
  });

  it('refuses reducing capacity below accepted registrations', async () => {
    const uid = `cs3-cap-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Capacity limit');

    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cap-series-${randomUUID()}`)
      .send({ title: 'Demo', schedule: 'One-off', recurrenceRule: 'FREQ=ONCE' });
    const seriesId = series.body.data.seriesId as string;

    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cap-occ-${randomUUID()}`)
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T12:00:00Z', capacity: 3 });
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    // Fill all 3 slots.
    for (let i = 0; i < 3; i++) {
      const pid = await addParticipant(uid, momentId);
      const r = await request(app)
        .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
        .set('X-Dev-Firebase-Uid', uid)
        .set('Idempotency-Key', `cs3-cap-fill-${i}-${randomUUID()}`)
        .send({ participantId: pid });
      assert.equal(r.status, 201, JSON.stringify(r.body));
    }

    // Reduce capacity to 1 → below accepted (3) → refused.
    const reduced = await request(app)
      .patch(`/v1/moments/${momentId}/series/${seriesId}/occurrences/${occurrenceId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cap-reduce-${randomUUID()}`)
      .send({ capacity: 1 });
    assert.equal(reduced.status, 400, JSON.stringify(reduced.body));
  });

  it('refuses check-in attendance without Going (CONFIRMED) RSVP', async () => {
    const uid = `cs3-check-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Check-in gate');

    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-check-series-${randomUUID()}`)
      .send({ title: 'Demo', schedule: 'One-off', recurrenceRule: 'FREQ=ONCE' });
    const seriesId = series.body.data.seriesId as string;

    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-check-occ-${randomUUID()}`)
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T12:00:00Z', capacity: 3 });
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    // A participant registers but is waitlisted (not CONFIRMED) — simulate by not
    // having a CONFIRMED RSVP; attendance ATTENDED should be refused.
    const participantId = await addParticipant(uid, momentId);
    const attended = await request(app)
      .post(`/v1/moments/${momentId}/attendance`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-att-${randomUUID()}`)
      .send({ participantId, attendanceStatus: 'ATTENDED', note: 'checked in' });
    assert.equal(attended.status, 400, JSON.stringify(attended.body));
  });

  it('allows attendance ATTENDED when RSVP is CONFIRMED', async () => {
    const uid = `cs3-ok-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Going check-in');

    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-ok-series-${randomUUID()}`)
      .send({ title: 'Demo', schedule: 'One-off', recurrenceRule: 'FREQ=ONCE' });
    const seriesId = series.body.data.seriesId as string;

    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-ok-occ-${randomUUID()}`)
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T12:00:00Z', capacity: 3 });
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    const participantId = await addParticipant(uid, momentId);
    const rsvp = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-ok-rsvp-${randomUUID()}`)
      .send({ participantId });
    assert.equal(rsvp.status, 201, JSON.stringify(rsvp.body));
    assert.equal(rsvp.body.data.status, 'CONFIRMED', JSON.stringify(rsvp.body));

    const attended = await request(app)
      .post(`/v1/moments/${momentId}/attendance`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-ok-att-${randomUUID()}`)
      .send({ participantId, attendanceStatus: 'ATTENDED', note: 'checked in' });
    assert.equal(attended.status, 201, JSON.stringify(attended.body));
  });

  it('refuses duplicate attendance for same member per occurrence', async () => {
    const uid = `cs3-dup-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Duplicate attendance');

    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-dup-series-${randomUUID()}`)
      .send({ title: 'Demo', schedule: 'One-off', recurrenceRule: 'FREQ=ONCE' });
    const seriesId = series.body.data.seriesId as string;

    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-dup-occ-${randomUUID()}`)
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T12:00:00Z', capacity: 3 });
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    const participantId = await addParticipant(uid, momentId);
    const rsvp = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-dup-rsvp-${randomUUID()}`)
      .send({ participantId });
    assert.equal(rsvp.status, 201, JSON.stringify(rsvp.body));

    const a1 = await request(app)
      .post(`/v1/moments/${momentId}/attendance`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-dup-att1-${randomUUID()}`)
      .send({ participantId, attendanceStatus: 'ATTENDED' });
    assert.equal(a1.status, 201, JSON.stringify(a1.body));

    const a2 = await request(app)
      .post(`/v1/moments/${momentId}/attendance`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-dup-att2-${randomUUID()}`)
      .send({ participantId, attendanceStatus: 'ABSENT' });
    assert.equal(a2.status, 400, JSON.stringify(a2.body));
  });

  it('refuses new RSVP after occurrence is cancelled', async () => {
    const uid = `cs3-cx-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Cancelled occurrence');

    const series = await request(app)
      .post(`/v1/moments/${momentId}/series`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cx-series-${randomUUID()}`)
      .send({ title: 'Demo', schedule: 'One-off', recurrenceRule: 'FREQ=ONCE' });
    const seriesId = series.body.data.seriesId as string;

    const occurrence = await request(app)
      .post(`/v1/moments/${momentId}/series/${seriesId}/occurrences`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cx-occ-${randomUUID()}`)
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T12:00:00Z', capacity: 3 });
    const occurrenceId = occurrence.body.data.occurrenceId as string;

    // Cancel the occurrence.
    const cancelled = await request(app)
      .patch(`/v1/moments/${momentId}/series/${seriesId}/occurrences/${occurrenceId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cx-cancel-${randomUUID()}`)
      .send({ status: 'CANCELLED' });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));

    // New RSVP after cancellation → refused.
    const cxPid = await addParticipant(uid, momentId);
    const rsvp = await request(app)
      .post(`/v1/moments/${momentId}/occurrences/${occurrenceId}/rsvp`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs3-cx-rsvp-${randomUUID()}`)
      .send({ participantId: cxPid });
    assert.equal(rsvp.status, 400, JSON.stringify(rsvp.body));
  });
});
