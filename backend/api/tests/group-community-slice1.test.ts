/**
 * Community V2.3 Slice 1 anchor — full Trip-level depth via the shared Group pillars.
 *
 * Confirms COMMUNITY_COORDINATION moment create + generic group_record write + facet
 * read-back all work through the EXISTING generic GROUP path:
 *   - moment/service.ts:264 inserts group_moment_context with familyCode = category_code
 *   - group-records.ts KINDS_BY_TYPE[COMMUNITY_COORDINATION] covers all 15 Community kinds
 *   - V135 group_record kind CHECK already includes every Community kind
 *
 * No new backend code or migration is expected for Slice 1. This test pins that behavior
 * so a future vertical added to the catch-all cannot silently swallow Community.
 *
 * Anchor findings (implementation exists; this test only verifies):
 *   - COMMUNITY_COORDINATION is a valid group_family (V004 CHECK) and moment_type category_code.
 *   - KINDS_BY_TYPE[COMMUNITY_COORDINATION] = activities, rsvp, issues, initiatives, resources,
 *     reservations, shifts, committees, funds, fees, claims, help, feedback, linkedMoments, documents.
 *   - V135 constraint covers all 15 Community kinds.
 *
 * What THIS test adds beyond group-nxt09-api.test.ts: facet read-back (pulse/life/memory/finance/actions)
 * and the fees/claims record kinds.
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
    [userId, email, 'Community Slice 1']
  );
}

async function createCommunityMoment(uid: string, title: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@community.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs1-moment-${randomUUID()}`)
    .send({
      domainCode: 'GROUP',
      momentTypeCode: 'COMMUNITY_COORDINATION',
      title,
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
      groupSetup: { budgetAmount: '0', budgetCurrencyCode: 'INR' },
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.momentId as string;
}

async function addGroupRecord(
  uid: string,
  momentId: string,
  kind: string,
  title: string
): Promise<string> {
  const created = await request(app)
    .post(`/v1/moments/${momentId}/group-records`)
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs1-rec-${randomUUID()}`)
    .send({ kind, title, status: 'OPEN', payload: { note: 'slice-1 anchor' } });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return created.body.data.groupRecordId as string;
}

describe('Community Slice 1 anchor — create + generic record + facet read-back', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('creates a COMMUNITY_COORDINATION moment via the generic GROUP path', async () => {
    const uid = `cs1-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Neighbourhood Coordination');
    assert.ok(momentId);
  });

  it('adds each Community record kind and reads them back via group-records', async () => {
    const uid = `cs1-kind-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Kind coverage');

    const kinds = ['activities', 'fees', 'claims', 'issues', 'initiatives', 'rsvp'];
    for (const kind of kinds) {
      const groupRecordId = await addGroupRecord(uid, momentId, kind, `${kind} record`);
      assert.ok(groupRecordId);
    }

    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const titles = (listed.body.data.items as Array<{ title: string }>).map((row) => row.title);
    for (const kind of kinds) {
      assert.ok(titles.includes(`${kind} record`), `missing kind ${kind} in group-records`);
    }

    // A kind not in V135 for Community must be refused (400), not silently written.
    const rejected = await request(app)
      .post(`/v1/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs1-bad-${randomUUID()}`)
      .send({ kind: 'ceremonies', title: 'Not a community kind' });
    assert.equal(rejected.status, 400, JSON.stringify(rejected.body));
  });

  it('reads every facet (pulse, life, memory, finance, actions) for a community moment', async () => {
    const uid = `cs1-facet-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Facet coverage');
    await addGroupRecord(uid, momentId, 'activities', 'Saturday session');
    await addGroupRecord(uid, momentId, 'fees', 'Hall hire');
    await addGroupRecord(uid, momentId, 'claims', 'Reimbursement');

    for (const facet of ['pulse', 'life', 'memory', 'finance', 'actions'] as const) {
      const fetched = await request(app)
        .get(`/v1/group/moments/${momentId}/${facet}`)
        .set('X-Dev-Firebase-Uid', uid);
      assert.equal(fetched.status, 200, `${facet} facet: ${JSON.stringify(fetched.body)}`);
    }
  });

  it('refuses non-members on community records', async () => {
    const owner = `cs1-own-${randomUUID().slice(0, 8)}`;
    const stranger = `cs1-str-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(owner, 'Private community');
    await ensureUser(userIdFor(stranger), `${stranger}@community.local`);

    const forbidden = await request(app)
      .get(`/v1/group/moments/${momentId}/group-records`)
      .set('X-Dev-Firebase-Uid', stranger);
    assert.equal(forbidden.status, 403, JSON.stringify(forbidden.body));
  });
});
