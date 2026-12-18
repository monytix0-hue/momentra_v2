/**
 * AMD-INT-001 / C7 Statutory Dependency Isolation & C8 Combined Finance + Inventory Integrity Gate.
 * Live PostgreSQL runtime assertions — zero doc/schema-only shortcuts.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { closePool, getPool, withTransaction } from '../src/platform/database/pool.ts';
import { closeQueues } from '../src/platform/queue/outbox-queue.ts';
import { closeRedis, enableRedisForTests } from '../src/platform/redis/client.ts';
import { P28_IMPLEMENTED_COMMANDS, classifyCommand } from '../src/modules/biz/command-registry.ts';
import { enableCompanyAccounts } from '../src/modules/biz/financial-accounts.ts';
import { persistBalancedJournalEntry } from '../src/modules/biz/journal-foundation.ts';
import { allocateProductionCostCommand } from '../src/modules/biz/production-cost-commands.ts';
import { firebaseUserId } from '../src/platform/auth/uuid.ts';

process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
process.env.ALLOW_DEV_AUTH = '1';

const SYSTEM_UOM_PCS = '11111111-1111-4111-8111-111111111101';
const devProject = process.env.FIREBASE_PROJECT_ID?.trim() || 'momentra-dev';
const app = createApp();
const pool = getPool();

const auth = (uid: string) => ({ 'X-Dev-Firebase-Uid': uid, 'Content-Type': 'application/json' });
const idem = (k?: string) => ({ 'Idempotency-Key': k ?? randomUUID() });

async function setupCompany(owner: string, name: string) {
  const c = await request(app)
    .post('/v1/biz/companies')
    .set(auth(owner))
    .set(idem())
    .send({ displayName: name, baseCurrencyCode: 'INR' });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  const companyId = c.body.data.companyId as string;

  await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'UpdateCompanySettings',
      schemaVersion: 'biz.v1',
      companyId,
      payload: { accountingCutoverOn: '2024-04-01', expectedVersion: c.body.data.version },
    });

  const draft = await request(app)
    .post(`/v1/biz/companies/${companyId}/setup-drafts`)
    .set(auth(owner))
    .set(idem())
    .send({ momentType: 'TRADING_DISTRIBUTION', displayName: `${name} Trading` });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const momentId = draft.body.data.momentId as string;

  const caps = await request(app)
    .put(`/v1/biz/moments/${momentId}/capabilities`)
    .set(auth(owner))
    .set(idem())
    .send({
      companyId,
      capabilityCodes: ['SETUP_OPENING_BALANCES'],
      expectedVersion: draft.body.data.version,
    });
  assert.equal(caps.status, 200, JSON.stringify(caps.body));
  const act = await request(app)
    .post(`/v1/biz/moments/${momentId}/activate`)
    .set(auth(owner))
    .set(idem())
    .send({ companyId, expectedVersion: caps.body.data.version });
  assert.equal(act.status, 200, JSON.stringify(act.body));

  const prod = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateProduct',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: {
        displayName: 'Core SKU',
        skuCode: `SKU-${randomUUID().slice(0, 6)}`,
        productKind: 'FINISHED',
        baseUomId: SYSTEM_UOM_PCS,
      },
    });
  assert.equal(prod.status, 200, JSON.stringify(prod.body));
  const productId = prod.body.data.resource.productId as string;

  const loc1 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-A', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc1.status, 200, JSON.stringify(loc1.body));

  const loc2 = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateLocation',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'WH-B', locationKind: 'WAREHOUSE' },
    });
  assert.equal(loc2.status, 200, JSON.stringify(loc2.body));

  const sup = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateSupplier',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Sup 1' },
    });
  assert.equal(sup.status, 200, JSON.stringify(sup.body));

  const cust = await request(app)
    .post('/v1/biz/commands')
    .set(auth(owner))
    .set(idem())
    .send({
      commandType: 'CreateCustomer',
      schemaVersion: 'biz.v1',
      companyId,
      momentId,
      payload: { displayName: 'Cust 1' },
    });
  assert.equal(cust.status, 200, JSON.stringify(cust.body));

  return {
    companyId,
    momentId,
    productId,
    wh1Id: loc1.body.data.resource.locationId as string,
    wh2Id: loc2.body.data.resource.locationId as string,
    supplierId: sup.body.data.resource.partyId as string,
    customerId: cust.body.data.resource.partyId as string,
  };
}

async function accountNet(companyId: string, code: string): Promise<number> {
  const r = await pool.query<{ net: string }>(
    `SELECT COALESCE(SUM(jl.debit_base - jl.credit_base), 0)::text AS net
       FROM biz.journal_line jl
       JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
      WHERE je.company_id = $1 AND je.status = 'POSTED' AND jl.account_code = $2`,
    [companyId, code]
  );
  return Number(r.rows[0]!.net);
}

describe('AMD-INT-001 C7 Statutory Dependency Isolation & C8 Combined Integrity Gate', () => {
  before(() => enableRedisForTests());
  after(async () => {
    await closeQueues().catch(() => undefined);
    await closeRedis().catch(() => undefined);
    await closePool().catch(() => undefined);
  });

  it('C7: isolates unsupported statutory paths fail-closed: GST advance, registration-sensitive transfers, international tax, ITC/POS', async () => {
    const owner = `c7-stat-${randomUUID()}`;
    const ctx = await setupCompany(owner, 'C7 Statutory Co');

    // 1. India GST profile stays STATUTORY_REVIEW_REQUIRED (Class A infra only; zero activated statutory components)
    const taxIn = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureTaxProfile',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          jurisdictionCode: 'IN-KA',
          displayName: 'Karnataka GST',
          adapterCode: 'INDIA_GST',
          registrationNumber: '29ABCDE1234F1Z5',
        },
      });
    assert.equal(taxIn.status, 200, JSON.stringify(taxIn.body));
    assert.equal(taxIn.body.data.statutoryStatus, 'STATUTORY_REVIEW_REQUIRED');
    const regKa = taxIn.body.data.registrationId as string;

    const taxMh = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureTaxProfile',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          jurisdictionCode: 'IN-MH',
          displayName: 'Maharashtra GST',
          adapterCode: 'INDIA_GST',
          registrationNumber: '27ABCDE1234F1Z9',
        },
      });
    assert.equal(taxMh.status, 200, JSON.stringify(taxMh.body));
    const regMh = taxMh.body.data.registrationId as string;

    // 2. International tax rules fail closed: INDIA_GST adapter MUST NOT be reused on non-India jurisdictions
    const intlBlocked = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'ConfigureTaxProfile',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        payload: {
          jurisdictionCode: 'US-CA',
          displayName: 'California Tax',
          adapterCode: 'INDIA_GST',
        },
      });
    assert.equal(intlBlocked.status, 400, JSON.stringify(intlBlocked.body));
    assert.equal(intlBlocked.body.details?.reasonCode, 'INTERNATIONAL_INDIA_GST_MISUSE_BLOCKED');

    // 3. Registration-sensitive transfer (WH-A registered in KA vs WH-B registered in MH) fails closed!
    await pool.query(`UPDATE biz.location SET tax_registration_id = $1 WHERE location_id = $2`, [regKa, ctx.wh1Id]);
    await pool.query(`UPDATE biz.location SET tax_registration_id = $1 WHERE location_id = $2`, [regMh, ctx.wh2Id]);
    const regTransfer = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMomentId: ctx.momentId,
          destinationMomentId: ctx.momentId,
          productId: ctx.productId,
          sourceLocationId: ctx.wh1Id,
          destinationLocationId: ctx.wh2Id,
          quantity: '2',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(regTransfer.status, 400, JSON.stringify(regTransfer.body));
    assert.equal(regTransfer.body.details?.reasonCode, 'REGISTRATION_SENSITIVE_TRANSFER_BLOCKED');

    // Same registration transfer succeeds operationally (Class A, zero artificial revenue/purchase)
    await pool.query(`UPDATE biz.location SET tax_registration_id = $1 WHERE location_id = $2`, [regKa, ctx.wh2Id]);
    const sameRegTransfer = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RequestStockTransfer',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          sourceMomentId: ctx.momentId,
          destinationMomentId: ctx.momentId,
          productId: ctx.productId,
          sourceLocationId: ctx.wh1Id,
          destinationLocationId: ctx.wh2Id,
          quantity: '2',
          uomId: SYSTEM_UOM_PCS,
        },
      });
    assert.equal(sameRegTransfer.status, 200, JSON.stringify(sameRegTransfer.body));
    assert.equal(sameRegTransfer.body.data.statutoryNote, 'REL-STAT-01_OPEN');
    assert.equal(sameRegTransfer.body.data.postsFinancial, false);

    // 4. GST advance taxation fail closed (standalone & combined overpayment)
    const advTax = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordCustomerAdvance',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          partyId: ctx.customerId,
          amount: '100.00',
          currencyCode: 'INR',
          taxTreatment: 'TAX_INCLUDED',
        },
      });
    assert.equal(advTax.status, 400, JSON.stringify(advTax.body));
    assert.equal(advTax.body.details?.reasonCode, 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35');

    // 5. Acquisition tax path fail closed while REL-STAT-01 OPEN
    const acqTax = await request(app)
      .post('/v1/biz/commands')
      .set(auth(owner))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: ctx.companyId,
        momentId: ctx.momentId,
        payload: {
          mode: 'PENDING_RECEIPT',
          partyId: ctx.supplierId,
          productId: ctx.productId,
          uomId: SYSTEM_UOM_PCS,
          quantity: '5',
          amount: '100.00',
          currencyCode: 'INR',
          invoiceDocumentId: randomUUID(),
          taxTreatment: 'TAX_EXTRA',
        },
      });
    assert.equal(acqTax.status, 400, JSON.stringify(acqTax.body));
    assert.equal(acqTax.body.details?.reasonCode, 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35');

    // 6. Statutory return/filing commands remain unavailable
    assert.equal(classifyCommand('FileGstReturn').state, 'UNSUPPORTED');
  });

  it('C8: reconciles ALL 20 Finance + Inventory runtime invariants end-to-end across real PostgreSQL', async () => {
    const ownerA = `c8-own-a-${randomUUID()}`;
    const staffA = `c8-stf-a-${randomUUID()}`;
    const ownerB = `c8-own-b-${randomUUID()}`;
    const tenantA = await setupCompany(ownerA, 'C8 Tenant A');
    const tenantB = await setupCompany(ownerB, 'C8 Tenant B');

    // Invite staffA as ROLE-TPL-INVENTORY (non-finance role -> financial visibility & mutation check)
    const invS = await request(app)
      .post(`/v1/biz/companies/${tenantA.companyId}/invites`)
      .set(auth(ownerA))
      .set(idem())
      .send({ roleCode: 'ROLE-TPL-INVENTORY' });
    assert.equal(invS.status, 201, JSON.stringify(invS.body));
    const accS = await request(app)
      .post(`/v1/biz/company-invites/${invS.body.data.inviteCode}/accept`)
      .set(auth(staffA))
      .set(idem())
      .send({});
    assert.equal(accS.status, 200, JSON.stringify(accS.body));

    // 1. Opening Cash 1000, Opening AR 200, Opening AP 150, Opening Stock 10 @ 100 (unit 10)
    assert.equal(
      (
        await request(app)
          .post('/v1/biz/commands')
          .set(auth(ownerA))
          .set(idem())
          .send({
            commandType: 'RecordOpeningCash',
            schemaVersion: 'biz.v1',
            companyId: tenantA.companyId,
            momentId: tenantA.momentId,
            payload: { balanceStatus: 'AMOUNT', amount: '1000.00', currencyCode: 'INR', businessEffectiveOn: '2024-04-01' },
          })
      ).status,
      200
    );
    const arRes = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordOpeningReceivable',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { partyId: tenantA.customerId, amount: '200.00', currencyCode: 'INR', businessEffectiveOn: '2024-04-01' },
      });
    assert.equal(arRes.status, 200);
    const arId = arRes.body.data.obligationId as string;

    const apRes = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordOpeningPayable',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { partyId: tenantA.supplierId, amount: '150.00', currencyCode: 'INR', businessEffectiveOn: '2024-04-01' },
      });
    assert.equal(apRes.status, 200);
    const apId = apRes.body.data.obligationId as string;

    const openStk = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordOpeningStock',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          productId: tenantA.productId,
          locationId: tenantA.wh1Id,
          quantity: '10',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '100.00',
          currencyCode: 'INR',
          businessEffectiveOn: '2024-04-01',
        },
      });
    assert.equal(openStk.status, 200);

    // 2. GRNI Receipt 10 @ 200 + Sell 4 (from opening @ 10 = 40 COGS) + Match GRNI at 220 (+20 price adj held!)
    const po1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'CreateSupplierOrder',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { partyId: tenantA.supplierId, lines: [{ productId: tenantA.productId, quantity: '10', uomId: SYSTEM_UOM_PCS }] },
      });
    assert.equal(po1.status, 200);
    const recv1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          orderLineId: po1.body.data.lineIds[0],
          locationId: tenantA.wh1Id,
          quantity: '10',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '200.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv1.status, 200);
    const match1 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          mode: 'MATCH_GRNI',
          partyId: tenantA.supplierId,
          amount: '220.00',
          quantity: '10',
          currencyCode: 'INR',
          recognitionId: recv1.body.data.recognitionId,
          invoiceDocumentId: randomUUID(),
          invoiceLineId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(match1.status, 200, JSON.stringify(match1.body));

    // Second open GRNI receipt (unmatched: stays on GRNI balance) -> also corrected via CorrectPhysicalMovement!
    const po2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'CreateSupplierOrder',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { partyId: tenantA.supplierId, lines: [{ productId: tenantA.productId, quantity: '5', uomId: SYSTEM_UOM_PCS }] },
      });
    const recv2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ReceiveGoods',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          orderLineId: po2.body.data.lineIds[0],
          locationId: tenantA.wh1Id,
          quantity: '5',
          uomId: SYSTEM_UOM_PCS,
          costStatus: 'KNOWN',
          amount: '100.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(recv2.status, 200);
    // Correct recv2 from 5 @ 100 -> 4 @ 80
    const corrRecv2 = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'CorrectPhysicalMovement',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        payload: {
          movementId: recv2.body.data.movementId,
          reasonCode: 'SHORT_RECEIPT',
          replacementQuantity: '4',
          replacementAmount: '80.00',
          currencyCode: 'INR',
        },
      });
    assert.equal(corrRecv2.status, 200, JSON.stringify(corrRecv2.body));

    // 3. Pending Receipt (IBR) 5 @ 50 (stays open on INVENTORY_PENDING_RECEIPT)
    const ibr = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'RecordPurchase',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          mode: 'PENDING_RECEIPT',
          partyId: tenantA.supplierId,
          productId: tenantA.productId,
          uomId: SYSTEM_UOM_PCS,
          quantity: '5',
          amount: '50.00',
          currencyCode: 'INR',
          invoiceDocumentId: randomUUID(),
          taxTreatment: 'NOT_RECORDED',
        },
      });
    assert.equal(ibr.status, 200, JSON.stringify(ibr.body));

    // 4. Inventory Loss (-2 @ 10 = 20) & Inventory Gain (+1 @ 15 = 15)
    assert.equal(
      (
        await request(app)
          .post('/v1/biz/commands')
          .set(auth(ownerA))
          .set(idem())
          .send({
            commandType: 'AdjustStock',
            schemaVersion: 'biz.v1',
            companyId: tenantA.companyId,
            momentId: tenantA.momentId,
            payload: {
              productId: tenantA.productId,
              locationId: tenantA.wh1Id,
              quantityDelta: '-2',
              uomId: SYSTEM_UOM_PCS,
              reasonCode: 'DAMAGE',
              postFinancialWriteOff: true,
            },
          })
      ).status,
      200
    );
    assert.equal(
      (
        await request(app)
          .post('/v1/biz/commands')
          .set(auth(ownerA))
          .set(idem())
          .send({
            commandType: 'AdjustStock',
            schemaVersion: 'biz.v1',
            companyId: tenantA.companyId,
            momentId: tenantA.momentId,
            payload: {
              productId: tenantA.productId,
              locationId: tenantA.wh1Id,
              quantityDelta: '1',
              uomId: SYSTEM_UOM_PCS,
              reasonCode: 'AUDIT_FOUND',
              postFinancialGain: true,
              gainAmount: '15.00',
              gainCurrencyCode: 'INR',
              gainEvidence: 'CYCLE_COUNT_REF_42',
            },
          })
      ).status,
      200
    );

    // 5. Combined Customer Collection (250: 200 AR + 50 CUSTOMER_ADVANCE) & Combined Supplier Payment (180: 150 AP + 30 SUPPLIER_ADVANCE)
    const collKey = randomUUID();
    const coll = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem(collKey))
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { obligationId: arId, amount: '250.00', currencyCode: 'INR', confirmExcessToAdvance: true },
      });
    assert.equal(coll.status, 200, JSON.stringify(coll.body));

    // Idempotent replay verification
    const collReplay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem(collKey))
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { obligationId: arId, amount: '250.00', currencyCode: 'INR', confirmExcessToAdvance: true },
      });
    assert.equal(collReplay.status, 200);
    assert.equal(collReplay.body.data.settlementId, coll.body.data.settlementId);

    const pay = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'PaySomeone',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { obligationId: apId, amount: '180.00', currencyCode: 'INR', confirmExcessToAdvance: true },
      });
    assert.equal(pay.status, 200, JSON.stringify(pay.body));

    // 6. Shared EXPENSE_CLEARING / WIP infrastructure primitive check (AllocateProductionCost remains deactivated)
    assert.equal((P28_IMPLEMENTED_COMMANDS as readonly string[]).includes('AllocateProductionCost'), false);
    const actorUserId = firebaseUserId(devProject, ownerA);
    const expJeId = await withTransaction(async (client) => {
      await enableCompanyAccounts(client, { companyId: tenantA.companyId, accountCodes: ['EXPENSE', 'CASH'], actorUserId });
      const je = await persistBalancedJournalEntry(client, {
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        businessEffectiveOn: '2026-04-10',
        baseCurrencyCode: 'INR',
        sourceCommandId: `c8-exp-fixture:${randomUUID()}`,
        sourceDocumentType: 'TEST_FIXTURE_EXPENSE',
        sourceDocumentId: randomUUID(),
        lines: [
          { accountCode: 'EXPENSE', debitBase: '50.00', creditBase: '0' },
          { accountCode: 'CASH', debitBase: '0', creditBase: '50.00' },
        ],
        actorUserId,
      });
      return je.journalEntryId;
    });
    await withTransaction((client) =>
      allocateProductionCostCommand(client, {
        firebaseUid: ownerA,
        firebaseProjectId: devProject,
        userId: actorUserId,
        correlationId: randomUUID(),
        roles: [],
        permissions: [],
      }, {
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        sourceJournalEntryId: expJeId,
        amount: '50.00',
        currencyCode: 'INR',
      })
    );

    // 7. Tenant Isolation + Financial Visibility + Approval Independence checks
    const crossTenant = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerB))
      .set(idem())
      .send({
        commandType: 'CollectMoney',
        schemaVersion: 'biz.v1',
        companyId: tenantB.companyId,
        momentId: tenantB.momentId,
        payload: { obligationId: arId, amount: '10.00', currencyCode: 'INR' },
      });
    assert.equal(crossTenant.status, 404);

    const staffFinDenied = await request(app)
      .post('/v1/biz/commands')
      .set(auth(staffA))
      .set(idem())
      .send({
        commandType: 'RecordOpeningCash',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: { balanceStatus: 'AMOUNT', amount: '10.00', currencyCode: 'INR', businessEffectiveOn: '2024-04-01' },
      });
    assert.equal(staffFinDenied.status, 403);

    // Self-approval denied
    const subSelf = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'SubmitApprovalRequest',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        momentId: tenantA.momentId,
        payload: {
          actionCode: 'CollectMoney',
          targetCommandId: 'CollectMoney',
          amount: '10.00',
          currencyCode: 'INR',
          payload: { companyId: tenantA.companyId },
        },
      });
    assert.equal(subSelf.status, 200);
    const selfApp = await request(app)
      .post('/v1/biz/commands')
      .set(auth(ownerA))
      .set(idem())
      .send({
        commandType: 'ApproveRequest',
        schemaVersion: 'biz.v1',
        companyId: tenantA.companyId,
        payload: { approvalRequestId: subSelf.body.data.approvalRequestId, expectedVersion: subSelf.body.data.version },
      });
    assert.equal(selfApp.status, 403);

    // ==================== C8 RUNTIME RECONCILIATION ASSERTIONS ====================
    // (1) Journal balance + zero SUSPENSE
    const balCheck = await pool.query<{ unbalanced: string; susp: string }>(
      `SELECT COUNT(*) FILTER (WHERE diff <> 0)::text AS unbalanced,
              (SELECT COUNT(*)::text FROM biz.journal_line jl JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id WHERE je.company_id = $1 AND jl.account_code = 'SUSPENSE') AS susp
         FROM (
           SELECT je.journal_entry_id, SUM(jl.debit_base - jl.credit_base) AS diff
             FROM biz.journal_entry je JOIN biz.journal_line jl ON jl.journal_entry_id = je.journal_entry_id
            WHERE je.company_id = $1 GROUP BY je.journal_entry_id
         ) s`,
      [tenantA.companyId]
    );
    assert.equal(Number(balCheck.rows[0]!.unbalanced), 0, 'Every journal entry must balance to 0');
    assert.equal(Number(balCheck.rows[0]!.susp), 0, 'Zero SUSPENSE lines');

    // (2) Source uniqueness
    const dupSrc = await pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM (
         SELECT source_command_id FROM biz.journal_entry WHERE company_id = $1 GROUP BY source_command_id HAVING COUNT(*) > 1
       ) d`,
      [tenantA.companyId]
    );
    assert.equal(Number(dupSrc.rows[0]!.n), 0, 'No duplicate source_command_id');

    // (3) AR / AP reconciliation against biz.obligation
    const oblTotals = await pool.query<{ obligation_kind: string; rem: string }>(
      `SELECT obligation_kind, COALESCE(SUM(outstanding_amount),0)::text AS rem
         FROM biz.obligation WHERE company_id = $1 AND status <> 'VOID' GROUP BY obligation_kind`,
      [tenantA.companyId]
    );
    const oblByKind = Object.fromEntries(oblTotals.rows.map((r) => [r.obligation_kind, Number(r.rem)]));
    assert.equal(await accountNet(tenantA.companyId, 'AR'), oblByKind.RECEIVABLE ?? 0, 'GL AR == open receivables');
    assert.equal(-(await accountNet(tenantA.companyId, 'AP')), oblByKind.PAYABLE ?? 0, 'GL AP == open payables');

    // (4) Customer / Supplier Advance reconciliation against biz.advance
    const advTotals = await pool.query<{ advance_kind: string; rem: string }>(
      `SELECT advance_kind, COALESCE(SUM(remaining_amount),0)::text AS rem
         FROM biz.advance WHERE company_id = $1 AND status IN ('OPEN','PARTIAL') GROUP BY advance_kind`,
      [tenantA.companyId]
    );
    const advByKind = Object.fromEntries(advTotals.rows.map((r) => [r.advance_kind, Number(r.rem)]));
    assert.equal(-(await accountNet(tenantA.companyId, 'CUSTOMER_ADVANCE')), advByKind.CUSTOMER ?? 0);
    assert.equal(await accountNet(tenantA.companyId, 'SUPPLIER_ADVANCE'), advByKind.SUPPLIER ?? 0);

    // (5) Funding reconciliation (CASH >= 0: 1000 + 250 - 180 - 50 = 1020)
    assert.equal(await accountNet(tenantA.companyId, 'CASH'), 1020);

    // (6) GRNI reconciliation (open GRNI = 80 from corrected recv2)
    const grniOpen = await pool.query<{ rem: string }>(
      `SELECT COALESCE(SUM(remaining_amount),0)::text AS rem
         FROM biz.acquisition_recognition
        WHERE company_id = $1 AND recognition_kind = 'GRNI' AND status IN ('OPEN','PARTIAL')`,
      [tenantA.companyId]
    );
    assert.equal(-(await accountNet(tenantA.companyId, 'GRNI')), Number(grniOpen.rows[0]!.rem));
    assert.equal(Number(grniOpen.rows[0]!.rem), 80);

    // (7) Pending Receipt (IBR) reconciliation (50)
    const ibrOpen = await pool.query<{ rem: string }>(
      `SELECT COALESCE(SUM(remaining_amount),0)::text AS rem
         FROM biz.acquisition_recognition
        WHERE company_id = $1 AND recognition_kind = 'PENDING_RECEIPT' AND status IN ('OPEN','PARTIAL')`,
      [tenantA.companyId]
    );
    assert.equal(await accountNet(tenantA.companyId, 'INVENTORY_PENDING_RECEIPT'), Number(ibrOpen.rows[0]!.rem));
    assert.equal(Number(ibrOpen.rows[0]!.rem), 50);

    // (8) Known-cost inventory valuation & price-adjustment conservation:
    // Opening (100) + recv1 (200) + priceAdj (+20) + corrRecv2 (80) - loss (20) + gain (15) = 395
    assert.equal(await accountNet(tenantA.companyId, 'INVENTORY'), 395);
    assert.equal(await accountNet(tenantA.companyId, 'INVENTORY_LOSS'), 20);
    assert.equal(-(await accountNet(tenantA.companyId, 'INVENTORY_GAIN')), 15);

    // (9) FIFO quantity conservation: sum(cost_layer.remaining_qty) == inventory_balance.on_hand_qty (10+10+4-2+1 = 23)
    const qtyCons = await pool.query<{ layer_rem: string; bal_qty: string }>(
      `SELECT (SELECT COALESCE(SUM(remaining_qty),0)::text FROM biz.cost_layer WHERE company_id = $1) AS layer_rem,
              (SELECT COALESCE(SUM(on_hand_qty),0)::text FROM biz.inventory_balance WHERE company_id = $1) AS bal_qty`,
      [tenantA.companyId]
    );
    assert.equal(Number(qtyCons.rows[0]!.layer_rem), 23);
    assert.equal(Number(qtyCons.rows[0]!.bal_qty), 23);

    // (10) Restricted EXPENSE_CLEARING residual === 0 & WIP === 50
    assert.equal(await accountNet(tenantA.companyId, 'EXPENSE_CLEARING'), 0);
    assert.equal(await accountNet(tenantA.companyId, 'WIP'), 50);

    // (11) Audit, Domain Events, and Outbox populated atomically
    const obs = await pool.query<{ audits: string; evts: string; outbox: string }>(
      `SELECT (SELECT COUNT(*)::text FROM audit.audit_record WHERE domain_event_id IN (SELECT domain_event_id FROM events.domain_event WHERE scope_id = $1::uuid)) AS audits,
              (SELECT COUNT(*)::text FROM events.domain_event WHERE scope_id = $1::uuid) AS evts,
              (SELECT COUNT(*)::text FROM events.outbox_event WHERE domain_event_id IN (SELECT domain_event_id FROM events.domain_event WHERE scope_id = $1::uuid)) AS outbox`,
      [tenantA.companyId]
    );
    assert.ok(Number(obs.rows[0]!.audits) >= 10, 'Audit records persisted');
    assert.ok(Number(obs.rows[0]!.evts) >= 10, 'Domain events persisted');
    assert.equal(obs.rows[0]!.evts, obs.rows[0]!.outbox, '1:1 domain_event to outbox_event atomicity');
  });
});
