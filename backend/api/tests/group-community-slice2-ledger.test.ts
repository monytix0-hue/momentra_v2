/**
 * Community V2.3 Slice 2 — money ledger (Fund / Fee / Claim / Contribution / Split).
 *
 * Pins the ledger-enforcement rules on top of the shared `collaboration.group_record`
 * table (V135 kinds funds/fees/claims) via the new V138 ledger columns:
 *   - split_strategy + split_allocation (minor-unit, Equal/Exact/Percentage/Shares)
 *   - source_contribution_id + reversed_record_id (reverse, never delete)
 *   - posted_at / reversed_at / minor_unit_amount / currency_code
 *
 * Rules pinned here (Review Focus #1, #2, #3):
 *   1. Unknown kind at insert → 400 (V135 CHECK), not a silent write.
 *   2. Pending→Posted contribution: outlay exceeding available funds refused (never negative).
 *   3. Claim reversal re-using an already-reversed claim → refused (idempotent guard).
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
    [userId, email, 'Community Slice 2 Ledger']
  );
}

async function createCommunityMoment(uid: string, title: string): Promise<string> {
  await ensureUser(userIdFor(uid), `${uid}@community-ledger.local`);
  const created = await request(app)
    .post('/v1/moments')
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs2-moment-${randomUUID()}`)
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

async function addGroupRecord(
  uid: string,
  momentId: string,
  kind: string,
  title: string,
  payload: Record<string, unknown> = {},
  status: string = 'OPEN'
): Promise<{ status: number; body: any }> {
  return request(app)
    .post(`/v1/moments/${momentId}/group-records`)
    .set('X-Dev-Firebase-Uid', uid)
    .set('Idempotency-Key', `cs2-rec-${randomUUID()}`)
    .send({ kind, title, status, payload });
}

describe('Community Slice 2 money ledger', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('records each Community money kind (funds/fees/claims) and refuses unknown kinds', async () => {
    const uid = `cs2-money-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Money kinds');

    const created = await addGroupRecord(uid, momentId, 'funds', 'Hall fund', {
      amount: '500.00',
      currencyCode: 'INR',
      minorUnitAmount: 50000,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));

    const fee = await addGroupRecord(uid, momentId, 'fees', 'Hall hire fee', {
      amount: '120.00',
      currencyCode: 'INR',
      minorUnitAmount: 12000,
      splitStrategy: 'EQUAL',
      splitAllocation: { participants: ['p1', 'p2'], amounts: [6000, 6000] },
    });
    assert.equal(fee.status, 201, JSON.stringify(fee.body));

    const claim = await addGroupRecord(uid, momentId, 'claims', 'Reimbursement', {
      amount: '45.00',
      currencyCode: 'INR',
      minorUnitAmount: 4500,
    });
    assert.equal(claim.status, 201, JSON.stringify(claim.body));

    const rejected = await addGroupRecord(uid, momentId, 'ceremonies', 'Not a money kind');
    assert.equal(rejected.status, 400, JSON.stringify(rejected.body));
  });

  it('refuses Pending→Posted contribution when available funds are insufficient', async () => {
    const uid = `cs2-fund-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Insufficient funds');

    // Seed a small fund (posted).
    const seed = await addGroupRecord(uid, momentId, 'funds', 'Community fund', {
      amount: '100.00',
      currencyCode: 'INR',
      minorUnitAmount: 10000,
    }, 'POSTED');
    assert.equal(seed.status, 201, JSON.stringify(seed.body));

    // An outlay larger than available must be refused (Pending→Posted guard).
    const outlay = await addGroupRecord(uid, momentId, 'fees', 'Big expense', {
      amount: '5000.00',
      currencyCode: 'INR',
      minorUnitAmount: 500000,
    }, 'POSTED');
    assert.equal(outlay.status, 400, JSON.stringify(outlay.body));
  });

  it('refuses reversing an already-reversed claim (reverse never delete)', async () => {
    const uid = `cs2-claim-${randomUUID().slice(0, 8)}`;
    const momentId = await createCommunityMoment(uid, 'Claim reversal');

    // Seed funds then post a claim.
    const seed = await addGroupRecord(uid, momentId, 'funds', 'Community fund', {
      amount: '100.00',
      currencyCode: 'INR',
      minorUnitAmount: 10000,
    }, 'POSTED');
    assert.equal(seed.status, 201, JSON.stringify(seed.body));

    const claim = await addGroupRecord(uid, momentId, 'claims', 'Reimbursable claim', {
      amount: '80.00',
      currencyCode: 'INR',
      minorUnitAmount: 8000,
    }, 'POSTED');
    assert.equal(claim.status, 201, JSON.stringify(claim.body));
    const claimId = claim.body.data.groupRecordId as string;

    // First reverse.
    const reversed = await request(app)
      .post(`/v1/moments/${momentId}/group-records/${claimId}/reverse`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs2-rev-${randomUUID()}`);
    assert.equal(reversed.status, 200, JSON.stringify(reversed.body));

    // Second reverse of the same claim must be refused (idempotent guard).
    const again = await request(app)
      .post(`/v1/moments/${momentId}/group-records/${claimId}/reverse`)
      .set('X-Dev-Firebase-Uid', uid)
      .set('Idempotency-Key', `cs2-rev2-${randomUUID()}`);
    assert.equal(again.status, 400, JSON.stringify(again.body));

    // The claim row must still exist (reversed, never deleted).
    const listed = await request(app)
      .get(`/v1/group/moments/${momentId}/group-records?kind=claims`)
      .set('X-Dev-Firebase-Uid', uid);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.ok(
      (listed.body.data.items as Array<{ groupRecordId: string }>).some(
        (r) => r.groupRecordId === claimId
      ),
      'reversed claim row must still exist'
    );
  });
});
