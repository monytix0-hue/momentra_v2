/**
 * WP-P2.6 — Shared master data foundation (disposable DB only).
 *
 * Executable acceptance subset:
 * - AT-CMD-CreateProduct / UpdateProduct / CreateMaterial
 * - AT-CMD-CreateCategory / CreateSubcategory
 * - AT-CMD-CreateCustomer / CreateSupplier (multi-role)
 * - AT-CMD-CreateLocation / CreateChannel / CreateUnitConversion
 * - AT-QRY-searchProducts / searchCategories / searchParties / searchLocations / listUoms
 * - SKU uniqueness, idempotency, cross-company rejection, posting isolation
 */
process.env.ALLOW_DEV_AUTH = '1';
process.env.BIZ_V1_RUNTIME_ENABLED = '1';
process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.MOMENTRA_TEST_DATABASE_URL =
  process.env.MOMENTRA_TEST_DATABASE_URL ??
  'postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test';
process.env.MOMENTRA_TEST_DB_INSTANCE_ID =
  process.env.MOMENTRA_TEST_DB_INSTANCE_ID ?? 'momentra-local-disposable-wp-p21';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app';
import { BIZ_WORK_PACKAGE } from '../src/modules/biz/module';
import { firebaseUserId } from '../src/platform/auth/uuid';
import { closePool, getPool } from '../src/platform/database/pool';
import { closeQueues } from '../src/platform/queue/outbox-queue';
import { closeRedis } from '../src/platform/redis/client';
import {
  assertConnectedTestDatabaseIdentity,
  assertTestDatabaseSafe,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

const app = createApp();
const pool = getPool();
const DEV_PROJECT = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';

const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
const SYSTEM_UOM_KG = '11111111-1111-4111-8111-111111111102';

function auth(uid: string) {
  return { 'X-Dev-Firebase-Uid': uid };
}
function idem(key?: string) {
  return { 'Idempotency-Key': key ?? `idem-${randomUUID()}` };
}
function userIdFor(firebaseUid: string): string {
  return firebaseUserId(DEV_PROJECT, firebaseUid);
}

async function createCompany(ownerUid: string, name = 'Master Co') {
  const res = await request(app)
    .post('/v1/biz/companies')
    .set(auth(ownerUid))
    .set(idem())
    .send({ displayName: name });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data as { companyId: string; membershipId: string; roleCode: string };
}

async function createActiveMoment(ownerUid: string, companyId: string) {
  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      momentType: 'TRADING_DISTRIBUTION',
      displayName: 'Trading Desk',
      operatingModel: 'BUY_RESELL',
    });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const momentId = draft.body.data.momentId as string;
  const version = draft.body.data.version as number;

  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(ownerUid))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_GUIDED', 'SETUP_CAPABILITY_MULTISELECT'],
      expectedVersion: version,
    });
  assert.equal(caps.status, 200, JSON.stringify(caps.body));

  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(ownerUid))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, JSON.stringify(act.body));
  return { momentId, version: act.body.data.version as number };
}

async function execCommand(
  ownerUid: string,
  body: Record<string, unknown>,
  idemKey?: string
) {
  return request(app)
    .post('/v1/biz/commands')
    .set(auth(ownerUid))
    .set(idem(idemKey))
    .send(body);
}

describe('WP-P2.6 Shared master data', () => {
  before(async () => {
    assert.equal(isTestDatabaseModeRequested(), true);
    assertTestDatabaseSafe(resolveTestDatabaseUrl());
    await assertConnectedTestDatabaseIdentity(pool);
    const tables = await pool.query(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'biz'
         AND tablename IN ('product','party','category','location','channel','unit_of_measure','unit_conversion')
       ORDER BY 1`
    );
    assert.equal(tables.rowCount, 7, 'V109 master tables required');
  });

  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('foundation advertises WP-P2.9 command infrastructure with master commands', async () => {
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    const res = await request(app).get('/v1/biz/foundation');
    assert.equal(res.status, 200);
    assert.equal(res.body.workPackage, 'AMD-D12-001');
    assert.equal(res.body.status, 'D12_JOURNAL_SCAFFOLDING');
    assert.ok(res.body.operationalCommands.includes('CreateProduct'));
    assert.ok(res.body.operationalCommands.includes('CreateCustomer'));
    assert.equal(res.body.financialEndpointsRegistered, 0);
    assert.equal(res.body.inventoryEndpointsRegistered, 0);
  });

  it('AT-CMD-CreateProduct authorized + lists via searchProducts; no stock side effects', async () => {
    const owner = `p26-prod-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const created = await execCommand(owner, {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Widget A',
        skuCode: `SKU-${randomUUID().slice(0, 8)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
        defaultPrice: '99.50',
        defaultCurrencyCode: 'INR',
        hsnSacCode: '12345678',
      },
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    assert.equal(created.body.data.commandId, 'CreateProduct');
    assert.equal(created.body.data.status, 'COMMITTED');
    assert.equal(created.body.data.postsFinancial, false);
    assert.equal(created.body.data.postsInventory, false);
    const productId = created.body.data.resource.productId as string;

    const inv = await pool.query(
      `SELECT COUNT(*)::int AS n FROM information_schema.tables
       WHERE table_schema = 'biz' AND table_name IN ('inventory_balance','stock_balance','cost_layer')`
    );
    // Tables may exist from architecture later — assert no rows keyed to this product if present
    for (const t of ['inventory_balance', 'stock_balance', 'cost_layer', 'obligation']) {
      const exists = await pool.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema='biz' AND table_name=$1`,
        [t]
      );
      if (exists.rowCount) {
        const c = await pool.query(
          `SELECT COUNT(*)::int AS n FROM biz.${t} WHERE company_id = $1`,
          [companyId]
        );
        assert.equal(c.rows[0].n, 0, `unexpected ${t} rows after product create`);
      }
    }
    void inv;

    const search = await request(app)
      .get(`/v1/biz/moments/${momentId}/products`)
      .query({ companyId, q: 'Widget' })
      .set(auth(owner));
    assert.equal(search.status, 200, JSON.stringify(search.body));
    assert.ok(search.body.data.items.some((i: { productId: string }) => i.productId === productId));
    assert.ok(search.body.data.totalCount >= 1);
  });

  it('AT-CMD duplicate SKU rejection + idempotent CreateProduct retry', async () => {
    const owner = `p26-sku-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const sku = `DUP-${randomUUID().slice(0, 8)}`;
    const key = `idem-sku-${randomUUID()}`;
    const payload = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Dup Widget',
        skuCode: sku,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const first = await execCommand(owner, payload, key);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const replay = await execCommand(owner, payload, key);
    assert.equal(replay.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.resource.productId, first.body.data.resource.productId);

    const dup = await execCommand(owner, {
      ...payload,
      payload: { ...payload.payload, displayName: 'Other name' },
    });
    assert.equal(dup.status, 409, JSON.stringify(dup.body));
  });

  it('AT-CMD category hierarchy + cross-company parent rejection', async () => {
    const ownerA = `p26-cat-a-${randomUUID()}`;
    const ownerB = `p26-cat-b-${randomUUID()}`;
    const coA = await createCompany(ownerA, 'Cat A');
    const coB = await createCompany(ownerB, 'Cat B');
    const mA = await createActiveMoment(ownerA, coA.companyId);

    const cat = await execCommand(ownerA, {
      commandType: 'CreateCategory',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: { displayName: 'Goods' },
    });
    assert.equal(cat.status, 200, JSON.stringify(cat.body));
    const categoryId = cat.body.data.resource.categoryId as string;

    const sub = await execCommand(ownerA, {
      commandType: 'CreateSubcategory',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: { displayName: 'Widgets', parentCategoryId: categoryId },
    });
    assert.equal(sub.status, 200, JSON.stringify(sub.body));

    const deep = await execCommand(ownerA, {
      commandType: 'CreateSubcategory',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: {
        displayName: 'Too Deep',
        parentCategoryId: sub.body.data.resource.categoryId,
      },
    });
    assert.equal(deep.status, 400, JSON.stringify(deep.body));

    const cross = await execCommand(ownerB, {
      commandType: 'CreateSubcategory',
      schemaVersion: 'biz.v1',
      companyId: coB.companyId,
      payload: { displayName: 'Steal', parentCategoryId: categoryId },
    });
    assert.ok([400, 404].includes(cross.status), JSON.stringify(cross.body));
  });

  it('AT-CMD CreateCustomer/CreateSupplier multi-role + duplicate role rejection', async () => {
    const owner = `p26-party-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const customer = await execCommand(owner, {
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Acme Traders',
        contact: { phone: '+919999999999', email: 'a@example.com' },
        taxIds: { gstin: '29AAAAA0000A1Z5' },
      },
    });
    assert.equal(customer.status, 200, JSON.stringify(customer.body));
    const partyId = customer.body.data.resource.partyId as string;

    const supplierRole = await execCommand(owner, {
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Acme Traders', existingPartyId: partyId },
    });
    assert.equal(supplierRole.status, 200, JSON.stringify(supplierRole.body));
    assert.deepEqual(supplierRole.body.data.resource.additionalRoles, ['SUPPLIER']);

    const dupRole = await execCommand(owner, {
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Acme Traders', existingPartyId: partyId },
    });
    assert.equal(dupRole.status, 409, JSON.stringify(dupRole.body));

    const parties = await request(app)
      .get(`/v1/biz/moments/${momentId}/parties`)
      .query({ companyId, role: 'SUPPLIER' })
      .set(auth(owner));
    assert.equal(parties.status, 200);
    assert.ok(parties.body.data.items.some((p: { partyId: string }) => p.partyId === partyId));

    const oblig = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema='biz' AND table_name='obligation'`
    );
    if (oblig.rowCount) {
      const n = await pool.query(
        `SELECT COUNT(*)::int AS n FROM biz.obligation WHERE company_id = $1`,
        [companyId]
      );
      assert.equal(n.rows[0].n, 0, 'party create must not create receivables/payables');
    }
  });

  it('AT-CMD CreateLocation + invalid kind + listUoms system catalogue', async () => {
    const owner = `p26-loc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const bad = await execCommand(owner, {
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'X', locationKind: 'MOON_BASE' },
    });
    assert.equal(bad.status, 400);

    const loc = await execCommand(owner, {
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Main Warehouse',
        locationKind: 'WAREHOUSE',
        address: { countryCode: 'IN', stateCode: 'KA' },
      },
    });
    assert.equal(loc.status, 200, JSON.stringify(loc.body));
    assert.equal(loc.body.data.postsInventory, false);

    const bal = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema='biz' AND table_name='inventory_balance'`
    );
    if (bal.rowCount) {
      const n = await pool.query(
        `SELECT COUNT(*)::int AS n FROM biz.inventory_balance WHERE company_id = $1`,
        [companyId]
      );
      assert.equal(n.rows[0].n, 0);
    }

    const uoms = await request(app)
      .get(`/v1/biz/companies/${companyId}/uoms`)
      .set(auth(owner));
    assert.equal(uoms.status, 200, JSON.stringify(uoms.body));
    assert.ok(uoms.body.data.items.some((u: { code: string }) => u.code === 'PCS'));
    assert.ok(uoms.body.data.items.some((u: { code: string }) => u.code === 'KG'));
  });

  it('AT-CMD CreateUnitConversion + CreateChannel + UpdateProduct archive', async () => {
    const owner = `p26-misc-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const SYSTEM_UOM_G = '11111111-1111-4111-8111-111111111103';

    const badDim = await execCommand(owner, {
      commandType: 'CreateUnitConversion',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        fromUomId: SYSTEM_UOM_KG,
        toUomId: SYSTEM_UOM_PCS,
        factor: '1.00000000',
        effectiveFrom: '2026-01-01',
      },
    });
    assert.equal(badDim.status, 400, JSON.stringify(badDim.body));

    const conv = await execCommand(owner, {
      commandType: 'CreateUnitConversion',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        fromUomId: SYSTEM_UOM_KG,
        toUomId: SYSTEM_UOM_G,
        factor: '1000',
        effectiveFrom: '2026-01-01',
      },
    });
    assert.equal(conv.status, 200, JSON.stringify(conv.body));

    const dupConv = await execCommand(owner, {
      commandType: 'CreateUnitConversion',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        fromUomId: SYSTEM_UOM_KG,
        toUomId: SYSTEM_UOM_G,
        factor: '1000',
        effectiveFrom: '2026-01-01',
      },
    });
    assert.equal(dupConv.status, 409, JSON.stringify(dupConv.body));

    const ch = await execCommand(owner, {
      commandType: 'CreateChannel',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Walk-in' },
    });
    assert.equal(ch.status, 200, JSON.stringify(ch.body));

    const prod = await execCommand(owner, {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Archive Me',
        skuCode: `ARC-${randomUUID().slice(0, 8)}`,
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
    assert.equal(prod.status, 200);
    const productId = prod.body.data.resource.productId as string;
    const version = prod.body.data.version as number;

    const stale = await execCommand(owner, {
      commandType: 'UpdateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      expectedSourceVersion: version + 5,
      payload: { productId, status: 'ARCHIVED' },
    });
    assert.equal(stale.status, 409, JSON.stringify(stale.body));

    const arch = await execCommand(owner, {
      commandType: 'UpdateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      expectedSourceVersion: version,
      payload: { productId, status: 'ARCHIVED' },
    });
    assert.equal(arch.status, 200, JSON.stringify(arch.body));
    assert.equal(arch.body.data.resource.status, 'ARCHIVED');

    const eligible = await request(app)
      .get(`/v1/biz/moments/${momentId}/products`)
      .query({ companyId })
      .set(auth(owner));
    assert.equal(eligible.status, 200);
    assert.ok(
      !eligible.body.data.items.some((i: { productId: string }) => i.productId === productId),
      'archived products excluded from eligible selection'
    );
  });

  it('AT-SEC cross-company product/party rejection + unauthorized create', async () => {
    const ownerA = `p26-x-a-${randomUUID()}`;
    const ownerB = `p26-x-b-${randomUUID()}`;
    const coA = await createCompany(ownerA, 'X-A');
    const coB = await createCompany(ownerB, 'X-B');
    const mA = await createActiveMoment(ownerA, coA.companyId);

    const cat = await execCommand(ownerA, {
      commandType: 'CreateCategory',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: { displayName: 'Private Cat' },
    });
    const categoryId = cat.body.data.resource.categoryId as string;

    const steal = await execCommand(ownerB, {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId: coB.companyId,
      payload: {
        displayName: 'Stolen',
        baseUomId: SYSTEM_UOM_PCS,
        categoryId,
      },
    });
    assert.equal(steal.status, 400, JSON.stringify(steal.body));

    const outsider = `p26-out-${randomUUID()}`;
    // Ensure outsider user exists in auth path without company membership
    const denied = await execCommand(outsider, {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId: coA.companyId,
      momentId: mA.momentId,
      payload: { displayName: 'Nope', baseUomId: SYSTEM_UOM_PCS },
    });
    assert.ok([403, 404].includes(denied.status), JSON.stringify(denied.body));

    const leak = await request(app)
      .get(`/v1/biz/moments/${mA.momentId}/products`)
      .query({ companyId: coA.companyId })
      .set(auth(ownerB));
    assert.ok([403, 404].includes(leak.status), JSON.stringify(leak.body));
  });

  it('AT-CMD CreateMaterial + actor spoof rejection + audit/outbox persisted', async () => {
    const owner = `p26-mat-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const spoof = await execCommand(owner, {
      commandType: 'CreateMaterial',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      actorUserId: randomUUID(),
      payload: { displayName: 'Steel', baseUomId: SYSTEM_UOM_KG },
    });
    assert.equal(spoof.status, 403);

    const mat = await execCommand(owner, {
      commandType: 'CreateMaterial',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Steel Rod', skuCode: `MAT-${randomUUID().slice(0, 8)}`, baseUomId: SYSTEM_UOM_KG },
    });
    assert.equal(mat.status, 200, JSON.stringify(mat.body));
    assert.equal(mat.body.data.resource.productKind, 'MATERIAL');
    const productId = mat.body.data.resource.productId as string;

    const events = await pool.query(
      `SELECT event_name FROM events.domain_event
       WHERE aggregate_id = $1 AND event_name IN ('MaterialUpserted', 'ProductUpserted')`,
      [productId]
    );
    assert.ok(events.rowCount && events.rowCount >= 1);
    assert.equal(events.rows[0]!.event_name, 'MaterialUpserted');

    const outbox = await pool.query(
      `SELECT 1 FROM events.outbox_event o
       JOIN events.domain_event e ON e.domain_event_id = o.domain_event_id
       WHERE e.aggregate_id = $1`,
      [productId]
    );
    assert.ok(outbox.rowCount && outbox.rowCount >= 1);

    const audit = await pool.query(
      `SELECT 1 FROM audit.audit_record
       WHERE resource_id = $1 AND action_code IN ('BIZ_MATERIAL_CREATE', 'BIZ_PRODUCT_CREATE')`,
      [productId]
    );
    assert.ok(audit.rowCount && audit.rowCount >= 1);
  });

  it('V109 migration is repeatable on disposable catalog', async () => {
    const fs = await import('node:fs/promises');
    const sql = await fs.readFile(
      '/mnt/Coding/momentra/frds/migrations/business/V109__biz_master_data_foundation.sql',
      'utf8'
    );
    await pool.query(sql);
    const uoms = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.unit_of_measure WHERE company_id IS NULL`
    );
    assert.ok(uoms.rows[0].n >= 9);
  });

  it('AT-SEC command gateway rejects unknown and future finance/inventory commands', async () => {
    const owner = `p26-gw-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    for (const commandType of [
      'RecordSale',
      'RecordPurchase',
      'CreateBomRecipe',
      'StartProduction',
      'CreateMachine',
      'NotARealCommand',
    ]) {
      const res = await execCommand(owner, {
        commandType,
        schemaVersion: 'biz.v1',
        companyId,
        momentId,
        payload: {},
      });
      assert.equal(res.status, 400, `${commandType}: ${JSON.stringify(res.body)}`);
      assert.match(JSON.stringify(res.body), /not registered for WP-P2\.6|Unsupported|VALIDATION/i);
    }
  });

  it('AT-CMD concurrent duplicate SKU creation — only one succeeds', async () => {
    const owner = `p26-race-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);
    const sku = `RACE-${randomUUID().slice(0, 8)}`;
    const payload = {
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Race Widget',
        skuCode: sku,
        baseUomId: SYSTEM_UOM_PCS,
      },
    };
    const [a, b] = await Promise.all([execCommand(owner, payload), execCommand(owner, payload)]);
    const statuses = [a.status, b.status].sort();
    assert.deepEqual(statuses, [200, 409], JSON.stringify({ a: a.body, b: b.body }));
    const count = await pool.query(
      `SELECT COUNT(*)::int AS n FROM biz.product WHERE company_id = $1 AND lower(sku_code) = lower($2)`,
      [companyId, sku]
    );
    assert.equal(count.rows[0].n, 1);
  });

  it('AT-SEC revoked membership denies master search (authz freshness)', async () => {
    const owner = `p26-rev-o-${randomUUID()}`;
    const member = `p26-rev-m-${randomUUID()}`;
    const { companyId } = await createCompany(owner);
    const { momentId } = await createActiveMoment(owner, companyId);

    const invite = await request(app)
      .post(`/v1/biz/companies/${companyId}/invites`)
      .set(auth(owner))
      .set(idem())
      .send({ roleCode: 'MEMBER' });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));

    const accept = await request(app)
      .post(`/v1/biz/company-invites/${invite.body.data.inviteCode}/accept`)
      .set(auth(member))
      .set(idem())
      .send({});
    assert.equal(accept.status, 200, JSON.stringify(accept.body));

    const members = await request(app)
      .get(`/v1/biz/companies/${companyId}/memberships`)
      .set(auth(owner));
    const memberRow = members.body.data.items.find(
      (m: { roleCode: string; status: string }) =>
        m.roleCode !== 'ROLE-TPL-OWNER' && m.status === 'ACTIVE'
    );
    assert.ok(memberRow, JSON.stringify(members.body));

    const ok = await request(app)
      .get(`/v1/biz/moments/${momentId}/products`)
      .query({ companyId })
      .set(auth(member));
    assert.equal(ok.status, 200, JSON.stringify(ok.body));

    const revoke = await request(app)
      .post(`/v1/biz/companies/${companyId}/access/revoke`)
      .set(auth(owner))
      .set(idem())
      .send({ membershipId: memberRow.membershipId });
    assert.equal(revoke.status, 200, JSON.stringify(revoke.body));

    const denied = await request(app)
      .get(`/v1/biz/moments/${momentId}/products`)
      .query({ companyId })
      .set(auth(member));
    assert.ok([403, 404].includes(denied.status), JSON.stringify(denied.body));
  });
});
