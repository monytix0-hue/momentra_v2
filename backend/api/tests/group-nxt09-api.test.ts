/**
 * NXT-09 Group reuse: V8.9 roles and specialist group-records.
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
    [userId, email, 'Group NXT-09']
  );
}

async function createMoment(uid: string, typeCode: string, title: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@nxt09.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `n9-moment-${randomUUID()}`)
    .send({
      domainCode: 'GROUP',
      momentTypeCode: typeCode,
      title,
      status: 'DRAFT',
      timezone: 'Asia/Kolkata',
      groupSetup: { budgetAmount: '0', budgetCurrencyCode: 'INR' },
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.momentId as string;
}

describe('Group NXT-09 reuse API', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('creates, lists, patches, and deletes a community activity record', async () => {
    const uid = `n9-comm-${randomUUID().slice(0, 8)}`;
    const momentId = await createMoment(uid, 'COMMUNITY_COORDINATION', 'Live Community');
    const listedEmpty = await request(app)
      .get(`/v1/group/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listedEmpty.status, 200, JSON.stringify(listedEmpty.body));
    assert.deepEqual(listedEmpty.body.data.items, []);

    const created = await request(app)
      .post(`/v1/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `n9-act-${randomUUID()}`)
      .send({
        kind: 'activities',
        title: 'Saturday session',
        status: 'Planned',
        payload: { venue: 'Saved venue' },
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const groupRecordId = created.body.data.groupRecordId as string;
    assert.ok(groupRecordId);

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/group-records?kind=activities`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.ok((listed.body.data.items as Array<{ title: string }>).some((row) => row.title === 'Saturday session'));

    const patched = await request(app)
      .patch(`/v1/moments/${momentId}/group-records/${groupRecordId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `n9-act-patch-${randomUUID()}`)
      .send({ status: 'Ready', payload: { venue: 'Updated venue' } });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    assert.equal(patched.body.data.status, 'Ready');

    const deleted = await request(app)
      .delete(`/v1/moments/${momentId}/group-records/${groupRecordId}`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `n9-act-del-${randomUUID()}`);
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
  });

  it('refuses unknown kinds, trip/wedding hosts, and non-members', async () => {
    const owner = `n9-own-${randomUUID().slice(0, 8)}`;
    const stranger = `n9-str-${randomUUID().slice(0, 8)}`;
    const communityId = await createMoment(owner, 'COMMUNITY_COORDINATION', 'Kind check');
    await ensureUser(userIdFor(stranger), `${stranger}@nxt09.local`);

    const unknown = await request(app)
      .post(`/v1/moments/${communityId}/group-records`)
      .set('X-Dev-Firebase-Uid', owner)
      .set('Idempotency-Key', `n9-bad-${randomUUID()}`)
      .send({ kind: 'ceremonies', title: 'Not a community kind' });
    assert.equal(unknown.status, 400, JSON.stringify(unknown.body));

    const tripId = await createMoment(owner, 'TRIP', 'Live Trip');
    const tripList = await request(app)
      .get(`/v1/group/moments/${tripId}/group-records`)
      .set('X-Dev-Firebase-Uid', owner);
    assert.equal(tripList.status, 400, JSON.stringify(tripList.body));

    const forbidden = await request(app)
      .get(`/v1/group/moments/${communityId}/group-records`)
      .set('X-Dev-Firebase-Uid', stranger);
    assert.equal(forbidden.status, 403, JSON.stringify(forbidden.body));
  });

  it('maps V8.9 labels, persists duties, and keeps role writes owner-only', async () => {
    const owner = `n9-role-${randomUUID().slice(0, 8)}`;
    const member = `n9-mem-${randomUUID().slice(0, 8)}`;
    const momentId = await createMoment(owner, 'FLATMATES', 'Live Living');
    await ensureUser(userIdFor(member), `${member}@nxt09.local`);
    await getPool().query(
      `INSERT INTO collaboration.moment_participant (moment_id, user_id, participant_role, status, joined_at)
       VALUES ($1, $2, 'CO_ORGANIZER', 'ACTIVE', now())`,
      [momentId, userIdFor(member)]
    );

    const people = await request(app)
      .get(`/v1/group/moments/${momentId}/participants`)
      .set('X-Dev-Firebase-Uid', owner);
    assert.equal(people.status, 200, JSON.stringify(people.body));
    const ownerRow = (people.body.data.participants as Array<{ roleCode: string; roleLabel: string }>).find(
      (row) => row.roleCode === 'ORGANIZER'
    );
    assert.equal(ownerRow?.roleLabel, 'Owner');
    const memberRow = (people.body.data.participants as Array<{ userId: string; participantId: string; roleLabel: string }>).find(
      (row) => row.userId === userIdFor(member)
    );
    assert.equal(memberRow?.roleLabel, 'Moderator');
    assert.ok(memberRow?.participantId);

    const denied = await request(app)
      .patch(`/v1/group/moments/${momentId}/participants/${memberRow!.participantId}`)
      .set('X-Dev-Firebase-Uid', member)
      .set('Idempotency-Key', `n9-role-deny-${randomUUID()}`)
      .send({ roleCode: 'MEMBER' });
    assert.equal(denied.status, 403, JSON.stringify(denied.body));

    const updated = await request(app)
      .patch(`/v1/group/moments/${momentId}/participants/${memberRow!.participantId}`)
      .set('X-Dev-Firebase-Uid', owner)
      .set('Idempotency-Key', `n9-role-ok-${randomUUID()}`)
      .send({ roleCode: 'MEMBER', duties: ['TREASURER'] });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.roleCode, 'PARTICIPANT');
    assert.deepEqual(updated.body.data.duties, ['TREASURER']);

    const viewer = await request(app)
      .patch(`/v1/group/moments/${momentId}/participants/${memberRow!.participantId}`)
      .set('X-Dev-Firebase-Uid', owner)
      .set('Idempotency-Key', `n9-role-view-${randomUUID()}`)
      .send({ roleCode: 'VIEWER' });
    assert.equal(viewer.status, 200, JSON.stringify(viewer.body));
    assert.equal(viewer.body.data.roleCode, 'OBSERVER');
    assert.deepEqual(viewer.body.data.duties, []);
  });

  it('lets a viewer add an RSVP and refuses editing an existing activity', async () => {
    const owner = `n9-view-${randomUUID().slice(0, 8)}`;
    const viewer = `n9-obs-${randomUUID().slice(0, 8)}`;
    const momentId = await createMoment(owner, 'COMMUNITY_COORDINATION', 'Viewer community');
    await ensureUser(userIdFor(viewer), `${viewer}@nxt09.local`);
    await getPool().query(
      `INSERT INTO collaboration.moment_participant (moment_id, user_id, participant_role, status, joined_at)
       VALUES ($1, $2, 'OBSERVER', 'ACTIVE', now())`,
      [momentId, userIdFor(viewer)]
    );
    const created = await request(app)
      .post(`/v1/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', owner)
      .set('Idempotency-Key', `n9-own-act-${randomUUID()}`)
      .send({ kind: 'activities', title: 'Open session' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const groupRecordId = created.body.data.groupRecordId as string;

    const rsvp = await request(app)
      .post(`/v1/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', viewer)
      .set('Idempotency-Key', `n9-rsvp-${randomUUID()}`)
      .send({ kind: 'rsvp', title: 'Going', payload: { activity: 'Open session' } });
    assert.equal(rsvp.status, 201, JSON.stringify(rsvp.body));

    const edit = await request(app)
      .patch(`/v1/moments/${momentId}/group-records/${groupRecordId}`)
      .set('X-Dev-Firebase-Uid', viewer)
      .set('Idempotency-Key', `n9-view-edit-${randomUUID()}`)
      .send({ title: 'Changed by viewer' });
    assert.equal(edit.status, 403, JSON.stringify(edit.body));
  });
});
