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

async function ensureUser(userId: string, email: string, displayName = 'Member Role Test'): Promise<void> {
  await getPool().query(
    `INSERT INTO core.user_profile (user_id, email, display_name, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name`,
    [userId, email, displayName]
  );
}

describe('Company member role update', () => {
  before(async () => {
    await getPool().query('SELECT 1');
  });

  after(async () => {
    await closePool();
  });

  it('owner changes active member Operations → Finance; member and OWNER row forbidden', async () => {
    const ownerUid = `mr-own-${randomUUID().slice(0, 8)}`;
    const memberUid = `mr-mem-${randomUUID().slice(0, 8)}`;
    const outsiderUid = `mr-out-${randomUUID().slice(0, 8)}`;
    await ensureUser(userIdFor(ownerUid), `${ownerUid}@role.local`, 'Owner');
    await ensureUser(userIdFor(memberUid), `${memberUid}@role.local`, 'Member');
    await ensureUser(userIdFor(outsiderUid), `${outsiderUid}@role.local`, 'Outsider');

    const company = await request(app)
      .post('/v1/companies')
      .set('X-Dev-Firebase-Uid', ownerUid)
      .set('Idempotency-Key', `co-${randomUUID()}`)
      .send({ displayName: `Role Co ${randomUUID().slice(0, 6)}`, legalName: 'Role Co Legal' });

    if (company.status === 501) return;
    assert.equal(company.status, 201, JSON.stringify(company.body));
    const companyId = company.body.data.companyId ?? company.body.data.company_id;
    assert.ok(companyId);

    const mint = await request(app)
      .post('/v1/company/invites')
      .set('X-Dev-Firebase-Uid', ownerUid)
      .set('Idempotency-Key', `mint-${randomUUID()}`)
      .send({ companyId, membershipType: 'MEMBER', operatingRole: 'OPERATIONS_LEAD' });
    assert.equal(mint.status, 201, JSON.stringify(mint.body));

    const redeem = await request(app)
      .post(`/v1/company/invites/${mint.body.data.inviteCode}/redeem`)
      .set('X-Dev-Firebase-Uid', memberUid)
      .set('Idempotency-Key', `redeem-${randomUUID()}`)
      .send({});
    assert.ok([200, 201].includes(redeem.status), JSON.stringify(redeem.body));

    const members = await request(app)
      .get(`/v1/companies/${companyId}/members`)
      .set('X-Dev-Firebase-Uid', ownerUid);
    assert.equal(members.status, 200, JSON.stringify(members.body));
    const list = members.body.data.members as Array<{
      membershipId: string;
      membershipType: string;
      operatingRole: string | null;
      isSelf: boolean;
      userId: string;
    }>;
    const ownerRow = list.find((m) => m.membershipType === 'OWNER');
    const memberRow = list.find((m) => m.userId === userIdFor(memberUid));
    assert.ok(ownerRow, 'owner membership present');
    assert.ok(memberRow, 'member membership present');
    assert.equal(memberRow.operatingRole, 'OPERATIONS_LEAD');
    assert.equal(memberRow.membershipType, 'MEMBER');

    // Forbidden while target is still MEMBER (not ADMIN via FINANCE/APPROVER).
    const memberForbidden = await request(app)
      .patch(`/v1/companies/${companyId}/members/${memberRow.membershipId}`)
      .set('X-Dev-Firebase-Uid', memberUid)
      .set('Idempotency-Key', `role-m-${randomUUID()}`)
      .send({ operatingRole: 'CONTRIBUTOR' });
    assert.equal(memberForbidden.status, 403, JSON.stringify(memberForbidden.body));

    const outsiderForbidden = await request(app)
      .patch(`/v1/companies/${companyId}/members/${memberRow.membershipId}`)
      .set('X-Dev-Firebase-Uid', outsiderUid)
      .set('Idempotency-Key', `role-o-${randomUUID()}`)
      .send({ operatingRole: 'CONTRIBUTOR' });
    assert.ok([403, 404].includes(outsiderForbidden.status), JSON.stringify(outsiderForbidden.body));

    const ownerProtected = await request(app)
      .patch(`/v1/companies/${companyId}/members/${ownerRow.membershipId}`)
      .set('X-Dev-Firebase-Uid', ownerUid)
      .set('Idempotency-Key', `role-own-${randomUUID()}`)
      .send({ operatingRole: 'FINANCE' });
    assert.equal(ownerProtected.status, 400, JSON.stringify(ownerProtected.body));

    const patch = await request(app)
      .patch(`/v1/companies/${companyId}/members/${memberRow.membershipId}`)
      .set('X-Dev-Firebase-Uid', ownerUid)
      .set('Idempotency-Key', `role-${randomUUID()}`)
      .send({ operatingRole: 'FINANCE' });
    assert.equal(patch.status, 200, JSON.stringify(patch.body));
    assert.equal(patch.body.data.operatingRole, 'FINANCE');
    assert.equal(patch.body.data.membershipType, 'ADMIN');

    const after = await request(app)
      .get(`/v1/companies/${companyId}/members`)
      .set('X-Dev-Firebase-Uid', ownerUid);
    assert.equal(after.status, 200, JSON.stringify(after.body));
    const updated = (after.body.data.members as typeof list).find(
      (m) => m.membershipId === memberRow.membershipId
    );
    assert.ok(updated);
    assert.equal(updated.operatingRole, 'FINANCE');
    assert.equal(updated.membershipType, 'ADMIN');
  });
});
