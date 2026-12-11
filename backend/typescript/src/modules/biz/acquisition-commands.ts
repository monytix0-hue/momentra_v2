/**
 * AMD-INT-001 / C2 — Acquisition accounting.
 * GRNI liability on known receipt, IBR pending receipt, explicit GRNI match, direct acquire.
 * No price-variance account. No tax inference. No SUSPENSE.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertIsoCurrencyCode,
  minorUnitsForCurrency,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from './decimal';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { compareMoney } from './funding-integrity';
import { persistBalancedJournalEntry } from './journal-foundation';
import { appendInventoryMovement } from './inventory-ledger';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';

const DOMAIN = 'BUSINESS';

export const JT_GRNI_RECEIPT = 'JT_GRNI_RECEIPT' as const;
export const JT_GRNI_MATCH_INVOICE = 'JT_GRNI_MATCH_INVOICE' as const;
export const JT_IBR_RECOGNIZE = 'JT_IBR_RECOGNIZE' as const;
export const JT_IBR_RECEIVE = 'JT_IBR_RECEIVE' as const;
export const JT_ACQ_DIRECT = 'JT_ACQ_DIRECT' as const;

export const P_ACQUISITION_COMMANDS = ['RecordPurchase', 'LinkInvoiceToSourceLines'] as const;
export type PAcquisitionCommand = (typeof P_ACQUISITION_COMMANDS)[number];

export type RecordPurchaseMode = 'PENDING_RECEIPT' | 'MATCH_GRNI' | 'DIRECT_ACQUIRE';

export interface RecordPurchaseInput {
  companyId: string;
  momentId: string;
  mode: RecordPurchaseMode;
  partyId: string;
  productId?: string | null;
  uomId?: string | null;
  locationId?: string | null;
  quantity?: string | number | null;
  amount: string | number;
  currencyCode: string;
  recognitionId?: string | null;
  invoiceDocumentId?: string | null;
  invoiceLineId?: string | null;
  taxTreatment?: 'NOT_APPLICABLE' | 'NOT_RECORDED' | 'TAX_INCLUDED' | 'TAX_EXTRA' | null;
  businessEffectiveOn?: string | null;
}

export interface LinkInvoiceInput {
  companyId: string;
  momentId: string;
  recognitionId: string;
  invoiceDocumentId: string;
  invoiceLineId: string;
  matchedQty: string | number;
  matchedAmount: string | number;
  currencyCode: string;
  partyId: string;
  taxTreatment?: 'NOT_APPLICABLE' | 'NOT_RECORDED' | 'TAX_INCLUDED' | 'TAX_EXTRA' | null;
  businessEffectiveOn?: string | null;
}

function assertOperationalTax(
  taxTreatment: RecordPurchaseInput['taxTreatment']
): 'NOT_APPLICABLE' | 'NOT_RECORDED' {
  const t = taxTreatment ?? 'NOT_RECORDED';
  if (t === 'TAX_INCLUDED' || t === 'TAX_EXTRA') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Acquisition tax paths stay fail-closed while REL-STAT-01 is open.',
      400,
      { reasonCode: 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35', taxTreatment: t }
    );
  }
  if (t !== 'NOT_APPLICABLE' && t !== 'NOT_RECORDED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid taxTreatment.', 400, {
      reasonCode: 'INVALID_TAX_TREATMENT',
    });
  }
  return t;
}

async function assertFinanceActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  action: string
) {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const moment = await loadBusinessMoment(client, companyId, momentId, true);
  if (!moment || (moment.lifecycleStatus !== 'ACTIVE' && moment.lifecycleStatus !== 'REOPENED')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Moment must be active.', 400, {
      reasonCode: 'MOMENT_NOT_ACTIVE',
    });
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId,
      momentId,
      accessMode: moment.accessMode,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });
  return { company, moment };
}

async function assertSupplier(
  client: PoolClient,
  companyId: string,
  partyId: string
): Promise<void> {
  const r = await client.query<{ party_kind: string; status: string }>(
    `SELECT party_kind, status FROM biz.party WHERE party_id = $1 AND company_id = $2`,
    [partyId, companyId]
  );
  const row = r.rows[0];
  if (!row || row.status !== 'ACTIVE' || row.party_kind !== 'SUPPLIER') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Supplier party is not eligible.', 400, {
      reasonCode: 'SUPPLIER_NOT_ELIGIBLE',
    });
  }
}

async function assertProduct(
  client: PoolClient,
  companyId: string,
  productId: string
): Promise<void> {
  const r = await client.query(
    `SELECT 1 FROM biz.product WHERE product_id = $1 AND company_id = $2 AND status = 'ACTIVE'`,
    [productId, companyId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Product not found in company.', 404, {
      reasonCode: 'PRODUCT_NOT_FOUND',
    });
  }
}

async function proportionalAmount(
  client: PoolClient,
  remainingAmount: string,
  remainingQty: string,
  qty: string,
  currency: string
): Promise<string> {
  // Round to the currency's minor units (not 4dp storage scale) so the result is a valid money value.
  const r = await client.query<{ amt: string }>(
    `SELECT round(($1::numeric * $2::numeric) / NULLIF($3::numeric, 0), $4::int)::text AS amt`,
    [remainingAmount, qty, remainingQty, minorUnitsForCurrency(currency)]
  );
  if (!r.rows[0]?.amt) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Recognition has no remaining quantity.', 400, {
      reasonCode: 'RECOGNITION_EXHAUSTED',
    });
  }
  return parseMoneyDecimal(r.rows[0].amt, currency, { allowZero: false, field: 'amount' });
}

async function insertPayable(
  client: PoolClient,
  input: {
    companyId: string;
    momentId: string;
    partyId: string;
    currencyCode: string;
    amount: string;
    journalEntryId: string;
    sourceDocumentId: string;
    actorUserId: string;
  }
): Promise<string> {
  const obligationId = randomUUID();
  await client.query(
    `INSERT INTO biz.obligation (
       obligation_id, company_id, moment_id, obligation_kind, party_id, source_document_id,
       currency_code, original_amount, outstanding_amount, status, journal_entry_id,
       version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'PAYABLE',$4,$5,$6,$7::numeric,$7::numeric,'OPEN',$8,1,$9,$9
     )`,
    [
      obligationId,
      input.companyId,
      input.momentId,
      input.partyId,
      input.sourceDocumentId,
      input.currencyCode,
      input.amount,
      input.journalEntryId,
      input.actorUserId,
    ]
  );
  return obligationId;
}

export async function postGrniReceipt(
  client: PoolClient,
  input: {
    companyId: string;
    momentId: string;
    movementId: string;
    supplierPartyId: string;
    productId: string;
    uomId: string;
    quantity: string;
    amount: string;
    currencyCode: string;
    businessEffectiveOn: string;
    costLayerId: string;
    actorUserId: string;
  }
): Promise<{ journalEntryId: string; recognitionId: string; postingTemplateId: typeof JT_GRNI_RECEIPT }> {
  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: ['INVENTORY', 'GRNI'],
    actorUserId: input.actorUserId,
  });
  await assertJournalAccountEligible(client, input.companyId, 'INVENTORY');
  await assertJournalAccountEligible(client, input.companyId, 'GRNI');

  const recognitionId = randomUUID();
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    businessEffectiveOn: input.businessEffectiveOn,
    baseCurrencyCode: input.currencyCode,
    sourceCommandId: `ReceiveGoods:${input.movementId}:GRNI`,
    sourceDocumentType: 'PURCHASE_RECEIPT',
    sourceDocumentId: input.movementId,
    memo: `${JT_GRNI_RECEIPT} known-cost receipt`,
    lines: [
      { accountCode: 'INVENTORY', debitBase: input.amount, creditBase: '0', lineMemo: 'Receipt inventory' },
      {
        accountCode: 'GRNI',
        debitBase: '0',
        creditBase: input.amount,
        partyId: input.supplierPartyId,
        lineMemo: 'Goods received not invoiced',
      },
    ],
    actorUserId: input.actorUserId,
  });

  await client.query(
    `INSERT INTO biz.acquisition_recognition (
       recognition_id, company_id, moment_id, recognition_kind, supplier_party_id,
       product_id, uom_id, currency_code, recognized_qty, recognized_amount,
       matched_qty, matched_amount, remaining_qty, remaining_amount, status,
       source_movement_id, source_document_type, source_document_id,
       journal_entry_id, cost_layer_id, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'GRNI',$4,$5,$6,$7,$8::numeric,$9::numeric,0,0,$8::numeric,$9::numeric,'OPEN',
       $10,'PURCHASE_RECEIPT',$10,$11,$12,$13,$13
     )`,
    [
      recognitionId,
      input.companyId,
      input.momentId,
      input.supplierPartyId,
      input.productId,
      input.uomId,
      input.currencyCode,
      input.quantity,
      input.amount,
      input.movementId,
      journalEntryId,
      input.costLayerId,
      input.actorUserId,
    ]
  );

  return { journalEntryId, recognitionId, postingTemplateId: JT_GRNI_RECEIPT };
}

export async function receiveAgainstPendingRecognition(
  client: PoolClient,
  input: {
    companyId: string;
    momentId: string;
    movementId: string;
    recognitionId: string;
    productId: string;
    quantity: string;
    amount: string;
    currencyCode: string;
    businessEffectiveOn: string;
    actorUserId: string;
  }
): Promise<{ journalEntryId: string; postingTemplateId: typeof JT_IBR_RECEIVE }> {
  const rec = await client.query<{
    recognition_kind: string;
    product_id: string | null;
    currency_code: string;
    remaining_qty: string;
    remaining_amount: string;
    status: string;
    moment_id: string;
  }>(
    `SELECT recognition_kind, product_id::text, currency_code, remaining_qty::text,
            remaining_amount::text, status, moment_id::text
     FROM biz.acquisition_recognition
     WHERE recognition_id = $1 AND company_id = $2
     FOR UPDATE`,
    [input.recognitionId, input.companyId]
  );
  const row = rec.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Pending recognition not found.', 404, {
      reasonCode: 'RECOGNITION_NOT_FOUND',
    });
  }
  if (row.recognition_kind !== 'PENDING_RECEIPT' || (row.status !== 'OPEN' && row.status !== 'PARTIAL')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Recognition is not an open pending receipt.', 400, {
      reasonCode: 'RECOGNITION_NOT_PENDING',
    });
  }
  if (row.moment_id !== input.momentId || row.product_id !== input.productId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Pending receipt does not match this receipt.', 400, {
      reasonCode: 'RECOGNITION_MISMATCH',
    });
  }
  if (row.currency_code.trim() !== input.currencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Currency mismatch.', 400, {
      reasonCode: 'CURRENCY_MISMATCH',
    });
  }
  if (Number(input.quantity) > Number(row.remaining_qty) + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Receipt exceeds pending quantity.', 400, {
      reasonCode: 'PENDING_QTY_EXCEEDED',
    });
  }
  const expected = await proportionalAmount(
    client,
    row.remaining_amount,
    row.remaining_qty,
    input.quantity,
    input.currencyCode
  );
  if (compareMoney(input.amount, expected) !== 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Receipt amount does not match pending recognition. Price variance is blocked.',
      400,
      { reasonCode: 'PRICE_VARIANCE_BLOCKED', expectedAmount: expected, amount: input.amount }
    );
  }

  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: ['INVENTORY', 'INVENTORY_PENDING_RECEIPT'],
    actorUserId: input.actorUserId,
  });
  await assertJournalAccountEligible(client, input.companyId, 'INVENTORY');
  await assertJournalAccountEligible(client, input.companyId, 'INVENTORY_PENDING_RECEIPT');

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    businessEffectiveOn: input.businessEffectiveOn,
    baseCurrencyCode: input.currencyCode,
    sourceCommandId: `ReceiveGoods:${input.movementId}:IBR`,
    sourceDocumentType: 'PENDING_RECEIPT_CLEAR',
    sourceDocumentId: input.recognitionId,
    memo: `${JT_IBR_RECEIVE} clear pending receipt`,
    lines: [
      { accountCode: 'INVENTORY', debitBase: input.amount, creditBase: '0', lineMemo: 'Receipt from pending' },
      {
        accountCode: 'INVENTORY_PENDING_RECEIPT',
        debitBase: '0',
        creditBase: input.amount,
        lineMemo: 'Clear inventory pending receipt',
      },
    ],
    actorUserId: input.actorUserId,
  });

  const next = await client.query<{ rem_qty: string; rem_amt: string }>(
    `UPDATE biz.acquisition_recognition
     SET matched_qty = matched_qty + $2::numeric,
         matched_amount = matched_amount + $3::numeric,
         remaining_qty = remaining_qty - $2::numeric,
         remaining_amount = remaining_amount - $3::numeric,
         status = CASE
           WHEN remaining_qty - $2::numeric <= 0 THEN 'MATCHED'
           ELSE 'PARTIAL'
         END,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
     WHERE recognition_id = $1
     RETURNING remaining_qty::text AS rem_qty, remaining_amount::text AS rem_amt`,
    [input.recognitionId, input.quantity, input.amount, input.actorUserId]
  );
  if (!next.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Pending recognition update failed.', 409, {
      reasonCode: 'RECOGNITION_VERSION_CONFLICT',
    });
  }
  return { journalEntryId, postingTemplateId: JT_IBR_RECEIVE };
}

async function matchGrni(
  client: PoolClient,
  ctx: RequestContext,
  input: {
    companyId: string;
    momentId: string;
    recognitionId: string;
    invoiceDocumentId: string;
    invoiceLineId: string;
    matchedQty: string;
    matchedAmount: string;
    currencyCode: string;
    partyId: string;
    businessEffectiveOn: string;
    commandId: string;
  }
) {
  const rec = await client.query<{
    recognition_kind: string;
    supplier_party_id: string | null;
    currency_code: string;
    remaining_qty: string;
    remaining_amount: string;
    status: string;
    moment_id: string;
    product_id: string | null;
  }>(
    `SELECT recognition_kind, supplier_party_id::text, currency_code, remaining_qty::text,
            remaining_amount::text, status, moment_id::text, product_id::text
     FROM biz.acquisition_recognition
     WHERE recognition_id = $1 AND company_id = $2
     FOR UPDATE`,
    [input.recognitionId, input.companyId]
  );
  const row = rec.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'GRNI recognition not found.', 404, {
      reasonCode: 'RECOGNITION_NOT_FOUND',
    });
  }
  if (row.recognition_kind !== 'GRNI' || (row.status !== 'OPEN' && row.status !== 'PARTIAL')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Recognition is not an open GRNI layer.', 400, {
      reasonCode: 'RECOGNITION_NOT_GRNI',
    });
  }
  if (row.supplier_party_id !== input.partyId || row.moment_id !== input.momentId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Match supplier or moment mismatch.', 400, {
      reasonCode: 'RECOGNITION_MISMATCH',
    });
  }
  if (row.currency_code.trim() !== input.currencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Currency mismatch.', 400, {
      reasonCode: 'CURRENCY_MISMATCH',
    });
  }
  if (Number(input.matchedQty) > Number(row.remaining_qty) + 1e-9) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Match quantity exceeds remaining GRNI.', 400, {
      reasonCode: 'MATCH_QTY_EXCEEDED',
    });
  }
  const expected = await proportionalAmount(
    client,
    row.remaining_amount,
    row.remaining_qty,
    input.matchedQty,
    input.currencyCode
  );
  if (compareMoney(input.matchedAmount, expected) !== 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Invoice amount does not match GRNI layer. Price variance is blocked.',
      400,
      { reasonCode: 'PRICE_VARIANCE_BLOCKED', expectedAmount: expected, amount: input.matchedAmount }
    );
  }

  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: ['GRNI', 'AP'],
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, input.companyId, 'GRNI');
  await assertJournalAccountEligible(client, input.companyId, 'AP');

  const matchLineId = randomUUID();
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    businessEffectiveOn: input.businessEffectiveOn,
    baseCurrencyCode: input.currencyCode,
    sourceCommandId: `${input.commandId}:${matchLineId}`,
    sourceDocumentType: 'GRNI_MATCH',
    sourceDocumentId: matchLineId,
    memo: `${JT_GRNI_MATCH_INVOICE} explicit source-line match`,
    lines: [
      {
        accountCode: 'GRNI',
        debitBase: input.matchedAmount,
        creditBase: '0',
        partyId: input.partyId,
        lineMemo: 'Clear GRNI',
      },
      {
        accountCode: 'AP',
        debitBase: '0',
        creditBase: input.matchedAmount,
        partyId: input.partyId,
        lineMemo: 'Supplier invoice payable',
      },
    ],
    actorUserId: ctx.userId,
  });

  const obligationId = await insertPayable(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    partyId: input.partyId,
    currencyCode: input.currencyCode,
    amount: input.matchedAmount,
    journalEntryId,
    sourceDocumentId: matchLineId,
    actorUserId: ctx.userId,
  });

  await client.query(
    `INSERT INTO biz.acquisition_match_line (
       match_line_id, company_id, recognition_id, invoice_document_id, invoice_line_id,
       matched_qty, matched_amount, journal_entry_id, status, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6::numeric,$7::numeric,$8,'POSTED',$9)`,
    [
      matchLineId,
      input.companyId,
      input.recognitionId,
      input.invoiceDocumentId,
      input.invoiceLineId,
      input.matchedQty,
      input.matchedAmount,
      journalEntryId,
      ctx.userId,
    ]
  );

  await client.query(
    `UPDATE biz.acquisition_recognition
     SET matched_qty = matched_qty + $2::numeric,
         matched_amount = matched_amount + $3::numeric,
         remaining_qty = remaining_qty - $2::numeric,
         remaining_amount = remaining_amount - $3::numeric,
         status = CASE WHEN remaining_qty - $2::numeric <= 0 THEN 'MATCHED' ELSE 'PARTIAL' END,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
     WHERE recognition_id = $1`,
    [input.recognitionId, input.matchedQty, input.matchedAmount, ctx.userId]
  );

  return {
    matchLineId,
    journalEntryId,
    obligationId,
    postingTemplateId: JT_GRNI_MATCH_INVOICE,
    productId: row.product_id,
  };
}

async function recognizePending(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordPurchaseInput,
  amount: string,
  currencyCode: string,
  qty: string,
  effectiveOn: string
) {
  if (!body.productId || !body.uomId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Pending receipt requires product and UOM.', 400, {
      reasonCode: 'PENDING_RECEIPT_FIELDS_REQUIRED',
    });
  }
  await assertProduct(client, body.companyId, body.productId);
  await enableCompanyAccounts(client, {
    companyId: body.companyId,
    accountCodes: ['INVENTORY_PENDING_RECEIPT', 'AP'],
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, body.companyId, 'INVENTORY_PENDING_RECEIPT');
  await assertJournalAccountEligible(client, body.companyId, 'AP');

  const recognitionId = randomUUID();
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordPurchase:${recognitionId}:IBR`,
    sourceDocumentType: 'PENDING_RECEIPT',
    sourceDocumentId: recognitionId,
    memo: `${JT_IBR_RECOGNIZE} invoice before receipt`,
    lines: [
      {
        accountCode: 'INVENTORY_PENDING_RECEIPT',
        debitBase: amount,
        creditBase: '0',
        lineMemo: 'Inventory pending receipt',
      },
      {
        accountCode: 'AP',
        debitBase: '0',
        creditBase: amount,
        partyId: body.partyId,
        lineMemo: 'Supplier payable before receipt',
      },
    ],
    actorUserId: ctx.userId,
  });
  const obligationId = await insertPayable(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    partyId: body.partyId,
    currencyCode,
    amount,
    journalEntryId,
    sourceDocumentId: recognitionId,
    actorUserId: ctx.userId,
  });
  await client.query(
    `INSERT INTO biz.acquisition_recognition (
       recognition_id, company_id, moment_id, recognition_kind, supplier_party_id,
       product_id, uom_id, currency_code, recognized_qty, recognized_amount,
       matched_qty, matched_amount, remaining_qty, remaining_amount, status,
       source_document_type, source_document_id, journal_entry_id,
       created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'PENDING_RECEIPT',$4,$5,$6,$7,$8::numeric,$9::numeric,0,0,$8::numeric,$9::numeric,'OPEN',
       'PURCHASE_INVOICE',$1,$10,$11,$11
     )`,
    [
      recognitionId,
      body.companyId,
      body.momentId,
      body.partyId,
      body.productId,
      body.uomId,
      currencyCode,
      qty,
      amount,
      journalEntryId,
      ctx.userId,
    ]
  );
  return { recognitionId, journalEntryId, obligationId, postingTemplateId: JT_IBR_RECOGNIZE };
}

async function directAcquire(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordPurchaseInput,
  amount: string,
  currencyCode: string,
  qty: string,
  effectiveOn: string
) {
  if (!body.productId || !body.uomId || !body.locationId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Direct acquire requires product, UOM, and location.',
      400,
      { reasonCode: 'DIRECT_ACQUIRE_FIELDS_REQUIRED' }
    );
  }
  await assertProduct(client, body.companyId, body.productId);
  const loc = await client.query<{ status: string }>(
    `SELECT status FROM biz.location WHERE location_id = $1 AND company_id = $2`,
    [body.locationId, body.companyId]
  );
  if (!loc.rows[0] || loc.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not eligible.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }

  const sourceId = randomUUID();
  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'PURCHASE_RECEIPT',
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    sourceDocumentType: 'DIRECT_ACQUIRE',
    sourceDocumentId: sourceId,
    sourceLineId: sourceId,
    valuationStatus: 'JOURNAL_BACKED',
    idempotencyKey: `direct:${sourceId}`,
  });
  const unit = await client.query<{ unit_cost: string }>(
    `SELECT round(($1::numeric / $2::numeric), 4)::text AS unit_cost`,
    [amount, qty]
  );
  const costLayerId = randomUUID();
  await client.query(
    `INSERT INTO biz.cost_layer (
       cost_layer_id, company_id, product_id, location_id, owner_kind,
       original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
       source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,'KNOWN',$8,now(),$9,$10,$10
     )`,
    [
      costLayerId,
      body.companyId,
      body.productId,
      body.locationId,
      qty,
      unit.rows[0]!.unit_cost,
      currencyCode,
      moved.movementId,
      Date.now(),
      ctx.userId,
    ]
  );

  await enableCompanyAccounts(client, {
    companyId: body.companyId,
    accountCodes: ['INVENTORY', 'AP'],
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
  await assertJournalAccountEligible(client, body.companyId, 'AP');
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordPurchase:${sourceId}:DIRECT`,
    sourceDocumentType: 'DIRECT_ACQUIRE',
    sourceDocumentId: moved.movementId,
    memo: `${JT_ACQ_DIRECT} simultaneous acquire`,
    lines: [
      { accountCode: 'INVENTORY', debitBase: amount, creditBase: '0', lineMemo: 'Direct inventory' },
      {
        accountCode: 'AP',
        debitBase: '0',
        creditBase: amount,
        partyId: body.partyId,
        lineMemo: 'Direct supplier payable',
      },
    ],
    actorUserId: ctx.userId,
  });
  const obligationId = await insertPayable(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    partyId: body.partyId,
    currencyCode,
    amount,
    journalEntryId,
    sourceDocumentId: moved.movementId,
    actorUserId: ctx.userId,
  });
  return {
    movementId: moved.movementId,
    costLayerId,
    journalEntryId,
    obligationId,
    postingTemplateId: JT_ACQ_DIRECT,
  };
}

export async function recordPurchaseCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordPurchaseInput
): Promise<Record<string, unknown>> {
  await assertFinanceActor(client, ctx, body.companyId, body.momentId, 'RecordPurchase');
  assertOperationalTax(body.taxTreatment);
  await assertSupplier(client, body.companyId, body.partyId);
  const company = await loadCompany(client, body.companyId);
  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (!company || currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency acquisition is blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED',
    });
  }
  const amount = parseMoneyDecimal(body.amount, currencyCode, { allowZero: false, field: 'amount' });
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);

  if (body.mode === 'MATCH_GRNI') {
    if (!body.recognitionId || !body.invoiceDocumentId || !body.invoiceLineId || body.quantity == null) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'GRNI match requires recognition and invoice lines.', 400, {
        reasonCode: 'MATCH_FIELDS_REQUIRED',
      });
    }
    const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
    const matched = await matchGrni(client, ctx, {
      companyId: body.companyId,
      momentId: body.momentId,
      recognitionId: body.recognitionId,
      invoiceDocumentId: body.invoiceDocumentId,
      invoiceLineId: body.invoiceLineId,
      matchedQty: qty,
      matchedAmount: amount,
      currencyCode,
      partyId: body.partyId,
      businessEffectiveOn: effectiveOn,
      commandId: 'RecordPurchase',
    });
    const snapshot = {
      commandId: 'RecordPurchase',
      mode: 'MATCH_GRNI' as const,
      companyId: body.companyId,
      momentId: body.momentId,
      ...matched,
      postsFinancial: true,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'RecordPurchase',
      companyId: body.companyId,
      momentId: body.momentId,
      eventName: 'PurchaseRecorded',
      domainCode: DOMAIN,
      aggregateType: 'ACQUISITION_MATCH',
      aggregateId: matched.matchLineId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RECORD_PURCHASE',
      auditResourceType: 'ACQUISITION_MATCH',
      auditResourceId: matched.matchLineId,
      afterSnapshot: snapshot,
    });
    return { ...snapshot, domainEventId };
  }

  if (body.quantity == null) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quantity is required.', 400, {
      reasonCode: 'QUANTITY_REQUIRED',
    });
  }
  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });

  if (body.mode === 'PENDING_RECEIPT') {
    const pending = await recognizePending(client, ctx, body, amount, currencyCode, qty, effectiveOn);
    const snapshot = {
      commandId: 'RecordPurchase',
      mode: 'PENDING_RECEIPT' as const,
      companyId: body.companyId,
      momentId: body.momentId,
      ...pending,
      postsInventory: false,
      postsFinancial: true,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'RecordPurchase',
      companyId: body.companyId,
      momentId: body.momentId,
      eventName: 'PurchaseRecorded',
      domainCode: DOMAIN,
      aggregateType: 'ACQUISITION_RECOGNITION',
      aggregateId: pending.recognitionId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RECORD_PURCHASE',
      auditResourceType: 'ACQUISITION_RECOGNITION',
      auditResourceId: pending.recognitionId,
      afterSnapshot: snapshot,
    });
    return { ...snapshot, domainEventId };
  }

  const direct = await directAcquire(client, ctx, body, amount, currencyCode, qty, effectiveOn);
  const snapshot = {
    commandId: 'RecordPurchase',
    mode: 'DIRECT_ACQUIRE' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    ...direct,
    postsInventory: true,
    postsFinancial: true,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordPurchase',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'PurchaseRecorded',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: direct.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORD_PURCHASE',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: direct.movementId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}

export async function linkInvoiceToSourceLinesCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: LinkInvoiceInput
): Promise<Record<string, unknown>> {
  await assertFinanceActor(client, ctx, body.companyId, body.momentId, 'LinkInvoiceToSourceLines');
  assertOperationalTax(body.taxTreatment);
  await assertSupplier(client, body.companyId, body.partyId);
  const company = await loadCompany(client, body.companyId);
  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (!company || currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency match is blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED',
    });
  }
  const qty = parseQuantityDecimal(body.matchedQty, { field: 'matchedQty' });
  const amount = parseMoneyDecimal(body.matchedAmount, currencyCode, {
    allowZero: false,
    field: 'matchedAmount',
  });
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const matched = await matchGrni(client, ctx, {
    companyId: body.companyId,
    momentId: body.momentId,
    recognitionId: body.recognitionId,
    invoiceDocumentId: body.invoiceDocumentId,
    invoiceLineId: body.invoiceLineId,
    matchedQty: qty,
    matchedAmount: amount,
    currencyCode,
    partyId: body.partyId,
    businessEffectiveOn: effectiveOn,
    commandId: 'LinkInvoiceToSourceLines',
  });
  const snapshot = {
    commandId: 'LinkInvoiceToSourceLines',
    companyId: body.companyId,
    momentId: body.momentId,
    ...matched,
    postsFinancial: true,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'LinkInvoiceToSourceLines',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'InvoiceSourceLinesLinked',
    domainCode: DOMAIN,
    aggregateType: 'ACQUISITION_MATCH',
    aggregateId: matched.matchLineId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_LINK_INVOICE_SOURCE_LINES',
    auditResourceType: 'ACQUISITION_MATCH',
    auditResourceId: matched.matchLineId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}
