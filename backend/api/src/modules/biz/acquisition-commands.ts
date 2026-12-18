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
  allocateLargestRemainder,
  assertIsoCurrencyCode,
  minorUnitsForCurrency,
  minorUnitsToMoney,
  moneyToMinorUnits,
  normalizeStoredMoneyDecimal,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from './decimal';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { compareMoney } from './funding-integrity';
import { persistBalancedJournalEntry, type JournalLineInput } from './journal-foundation';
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
export const JT_ACQ_PRICE_ADJ_HELD = 'JT_ACQ_PRICE_ADJ_HELD' as const;
export const JT_ACQ_PRICE_ADJ_ISSUED = 'JT_ACQ_PRICE_ADJ_ISSUED' as const;

export const P_ACQUISITION_COMMANDS = ['RecordPurchase', 'LinkInvoiceToSourceLines'] as const;
export type PAcquisitionCommand = (typeof P_ACQUISITION_COMMANDS)[number];

export type RecordPurchaseMode = 'PENDING_RECEIPT' | 'MATCH_GRNI' | 'DIRECT_ACQUIRE';

export interface PurchaseItemLineInput {
  productId: string;
  productLabel?: string | null;
  quantity: string | number;
  uomId?: string | null;
  uomLabel?: string | null;
  unitPrice: string | number;
  discountAmount?: string | number | null;
  lineTotal?: string | number | null;
}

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
  lines?: PurchaseItemLineInput[] | null;
  notes?: string | null;
  businessEffectiveOn?: string | null;
  allowPriceAdjustment?: boolean | null;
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
  allowPriceAdjustment?: boolean | null;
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

function qtyToMicroUnits(raw: string): bigint {
  const s = raw.trim();
  const neg = s.startsWith('-');
  const u = neg ? s.slice(1) : s;
  const [w, f = ''] = u.split('.');
  const frac6 = (f + '000000').slice(0, 6);
  const v = BigInt(w + frac6);
  return neg ? -v : v;
}

async function proportionalAmount(
  client: PoolClient,
  remainingAmount: string,
  remainingQty: string,
  qty: string,
  currency: string
): Promise<string> {
  const remQ = qtyToMicroUnits(remainingQty);
  const takeQ = qtyToMicroUnits(qty);
  if (remQ <= 0n || takeQ <= 0n) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Recognition has no remaining quantity.', 400, {
      reasonCode: 'RECOGNITION_EXHAUSTED',
    });
  }
  // Exact full-remaining match: preserve exact stored value with zero rounding drift.
  if (takeQ === remQ) {
    return normalizeStoredMoneyDecimal(remainingAmount, currency, {
      allowZero: false,
      field: 'amount',
    });
  }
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

type PriceAdjDestination = 'INVENTORY' | 'COGS' | 'WIP' | 'INVENTORY_LOSS';

interface LineageBucket {
  id: string;
  destination: PriceAdjDestination;
  qtyMicro: bigint;
}

async function assertAccountingPeriodOpenForPriceAdj(
  client: PoolClient,
  companyId: string,
  businessEffectiveOn: string,
  issuedEffectiveDates: readonly string[]
): Promise<void> {
  const r = await client.query<{
    accounting_cutover_on: string | null;
    cost_period_closed_on: string | null;
  }>(
    `SELECT accounting_cutover_on::text AS accounting_cutover_on,
            cost_period_closed_on::text AS cost_period_closed_on
     FROM biz.company WHERE company_id = $1`,
    [companyId]
  );
  const cutover = r.rows[0]?.accounting_cutover_on ?? null;
  const closedOn = r.rows[0]?.cost_period_closed_on ?? null;
  if (cutover && businessEffectiveOn < cutover) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Price adjustment effective date precedes company accounting cutover.',
      400,
      { reasonCode: 'ACCOUNTING_PERIOD_RESTRICTED', businessEffectiveOn, accountingCutoverOn: cutover }
    );
  }
  if (closedOn && businessEffectiveOn <= closedOn) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Price adjustment effective date falls in a closed accounting cost period.',
      400,
      { reasonCode: 'ACCOUNTING_PERIOD_CLOSED', businessEffectiveOn, costPeriodClosedOn: closedOn }
    );
  }
  if (closedOn) {
    for (const d of issuedEffectiveDates) {
      if (d <= closedOn) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Issued stock belongs to a closed cost period; prior-period cost adjustment is blocked.',
          400,
          { reasonCode: 'CLOSED_PERIOD_ISSUED_PRICE_ADJ_BLOCKED', issuedEffectiveOn: d, costPeriodClosedOn: closedOn }
        );
      }
    }
  }
}

async function resolveCostLayerLineage(
  client: PoolClient,
  companyId: string,
  rootLayerId: string,
  currencyCode: string
): Promise<{
  buckets: LineageBucket[];
  heldValueMinor: bigint;
  issuedEffectiveDates: string[];
}> {
  const scale = minorUnitsForCurrency(currencyCode);
  const visited = new Set<string>();
  const queue: string[] = [rootLayerId];
  const buckets: LineageBucket[] = [];
  const issuedEffectiveDates: string[] = [];
  let heldValueMinor = 0n;

  while (queue.length > 0) {
    const layerId = queue.shift()!;
    if (visited.has(layerId)) continue;
    visited.add(layerId);

    const lr = await client.query<{
      cost_layer_id: string;
      product_id: string;
      remaining_qty: string;
      unit_cost_base: string | null;
      currency_code: string | null;
      cost_status: string;
      remaining_val: string | null;
    }>(
      `SELECT cost_layer_id::text, product_id::text, remaining_qty::text, unit_cost_base::text,
              currency_code, cost_status,
              CASE WHEN unit_cost_base IS NOT NULL
                   THEN round(remaining_qty * unit_cost_base, $3::int)::text
                   ELSE NULL END AS remaining_val
       FROM biz.cost_layer
       WHERE cost_layer_id = $1 AND company_id = $2
       FOR UPDATE`,
      [layerId, companyId, scale]
    );
    const layer = lr.rows[0];
    if (!layer || layer.cost_status !== 'KNOWN' || !layer.unit_cost_base || !layer.currency_code) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Unknown-cost layer cannot receive a financial price adjustment.',
        400,
        { reasonCode: 'UNKNOWN_COST_PRICE_ADJ_BLOCKED', costLayerId: layerId }
      );
    }

    const remMicro = qtyToMicroUnits(layer.remaining_qty);
    if (remMicro > 0n) {
      buckets.push({
        id: `HELD:${layer.cost_layer_id}`,
        destination: 'INVENTORY',
        qtyMicro: remMicro,
      });
      if (layer.remaining_val) {
        heldValueMinor += moneyToMinorUnits(layer.remaining_val, currencyCode, { allowZero: true });
      }
    }

    // Check customer returns referencing this layer (restored into child return layers)
    const retLayers = await client.query<{
      cost_layer_id: string;
      original_qty: string;
    }>(
      `SELECT cost_layer_id::text, original_qty::text
       FROM biz.cost_layer
       WHERE company_id = $1 AND return_of_cost_layer_id = $2
       ORDER BY created_at ASC, cost_layer_id ASC`,
      [companyId, layer.cost_layer_id]
    );
    let returnedFromSaleMicro = 0n;
    for (const rl of retLayers.rows) {
      returnedFromSaleMicro += qtyToMicroUnits(rl.original_qty);
      if (!visited.has(rl.cost_layer_id)) {
        queue.push(rl.cost_layer_id);
      }
    }

    // Inspect all FIFO consumptions of this layer
    const cons = await client.query<{
      cost_consumption_id: string;
      movement_id: string;
      quantity: string;
      cost_base: string | null;
      movement_type: string;
      source_document_type: string | null;
      source_document_id: string | null;
      business_effective_on: string;
    }>(
      `SELECT cc.cost_consumption_id::text, cc.movement_id::text, cc.quantity::text, cc.cost_base::text,
              m.movement_type, m.source_document_type, m.source_document_id::text,
              m.business_effective_on::text AS business_effective_on
       FROM biz.cost_consumption cc
       JOIN biz.inventory_movement m ON m.movement_id = cc.movement_id
       WHERE cc.company_id = $1 AND cc.cost_layer_id = $2
       ORDER BY cc.created_at ASC, cc.cost_consumption_id ASC`,
      [companyId, layer.cost_layer_id]
    );

    for (const c of cons.rows) {
      const qMicro = qtyToMicroUnits(c.quantity);
      if (qMicro <= 0n) continue;

      if (c.movement_type === 'SALE_ISSUE') {
        let netSaleMicro = qMicro;
        if (returnedFromSaleMicro > 0n) {
          const offset = returnedFromSaleMicro < netSaleMicro ? returnedFromSaleMicro : netSaleMicro;
          netSaleMicro -= offset;
          returnedFromSaleMicro -= offset;
        }
        if (netSaleMicro > 0n) {
          buckets.push({
            id: `COGS:${c.cost_consumption_id}`,
            destination: 'COGS',
            qtyMicro: netSaleMicro,
          });
          issuedEffectiveDates.push(c.business_effective_on);
        }
        continue;
      }

      if (c.movement_type === 'TRANSFER_OUT') {
        const xferLayers = c.source_document_id
          ? await client.query<{ cost_layer_id: string }>(
              `SELECT cost_layer_id::text
               FROM biz.cost_layer
               WHERE company_id = $1 AND product_id = $2 AND source_transfer_id = $3
               ORDER BY created_at ASC, cost_layer_id ASC`,
              [companyId, layer.product_id, c.source_document_id]
            )
          : { rows: [] };
        if (xferLayers.rows.length > 0) {
          for (const xl of xferLayers.rows) {
            if (!visited.has(xl.cost_layer_id)) {
              queue.push(xl.cost_layer_id);
            }
          }
        } else {
          // Transfer dispatched and still in transit — company-owned inventory
          buckets.push({
            id: `INTRANSIT:${c.cost_consumption_id}`,
            destination: 'INVENTORY',
            qtyMicro: qMicro,
          });
          if (c.cost_base) {
            const norm = normalizeStoredMoneyDecimal(c.cost_base, currencyCode, { allowZero: true });
            heldValueMinor += moneyToMinorUnits(norm, currencyCode, { allowZero: true });
          }
        }
        continue;
      }

      if (
        c.movement_type === 'PRODUCTION_ISSUE' ||
        c.movement_type === 'WIP_ISSUE' ||
        c.source_document_type === 'PRODUCTION_ISSUE' ||
        c.source_document_type === 'WIP_ISSUE' ||
        c.source_document_type === 'PRODUCTION_ORDER'
      ) {
        buckets.push({
          id: `WIP:${c.cost_consumption_id}`,
          destination: 'WIP',
          qtyMicro: qMicro,
        });
        issuedEffectiveDates.push(c.business_effective_on);
        continue;
      }

      if (c.movement_type === 'RETURN_OUT') {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Supplier-returned stock blocks automatic price adjustment; supplier credit/debit note alignment required.',
          400,
          { reasonCode: 'PRICE_ADJ_SUPPLIER_RETURN_BLOCKED', movementId: c.movement_id }
        );
      }

      if (c.movement_type === 'ADJUSTMENT') {
        const lossJe = await client.query<{ journal_entry_id: string }>(
          `SELECT je.journal_entry_id::text
           FROM biz.journal_entry je
           JOIN biz.journal_line jl ON jl.journal_entry_id = je.journal_entry_id
           WHERE je.company_id = $1
             AND je.source_document_type = 'STOCK_ADJUSTMENT'
             AND je.source_document_id = $2
             AND je.status = 'POSTED'
             AND jl.account_code = 'INVENTORY_LOSS'
           LIMIT 1`,
          [companyId, c.movement_id]
        );
        if (lossJe.rows.length > 0) {
          buckets.push({
            id: `LOSS:${c.cost_consumption_id}`,
            destination: 'INVENTORY_LOSS',
            qtyMicro: qMicro,
          });
          issuedEffectiveDates.push(c.business_effective_on);
          continue;
        }
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Non-financial inventory adjustment has no authorized price-adjustment destination.',
          400,
          { reasonCode: 'PRICE_ADJ_UNRESOLVED_DESTINATION', movementId: c.movement_id }
        );
      }

      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        `Unsupported downstream movement type (${c.movement_type}) for price adjustment.`,
        400,
        { reasonCode: 'PRICE_ADJ_UNRESOLVED_DESTINATION', movementType: c.movement_type }
      );
    }
  }

  if (buckets.length === 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'No authorized lineage buckets resolved for price adjustment.',
      400,
      { reasonCode: 'PRICE_ADJ_UNRESOLVED_DESTINATION' }
    );
  }
  return { buckets, heldValueMinor, issuedEffectiveDates };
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
    /** Commercial lineage (invoice/recognition/movement). Distinct from journal.source_document_id. */
    sourceDocumentId: string;
    actorUserId: string;
    /** When set, must match the accrual journal's source_document_id (DEC-FIN-SETTLE-ELIG-01). */
    obligationId?: string;
  }
): Promise<string> {
  const obligationId = input.obligationId ?? randomUUID();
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
    allowPriceAdjustment?: boolean | null;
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
    cost_layer_id: string | null;
    source_movement_id: string | null;
  }>(
    `SELECT recognition_kind, supplier_party_id::text, currency_code, remaining_qty::text,
            remaining_amount::text, status, moment_id::text, product_id::text,
            cost_layer_id::text, source_movement_id::text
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
  if (qtyToMicroUnits(input.matchedQty) > qtyToMicroUnits(row.remaining_qty)) {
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
  const expectedMinor = moneyToMinorUnits(expected, input.currencyCode);
  const matchedMinor = moneyToMinorUnits(input.matchedAmount, input.currencyCode);
  const diffMinor = matchedMinor - expectedMinor;

  if (diffMinor !== 0n && input.allowPriceAdjustment === false) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Invoice amount does not match GRNI layer and caller disallowed price adjustment.',
      400,
      { reasonCode: 'PRICE_VARIANCE_BLOCKED', expectedAmount: expected, amount: input.matchedAmount }
    );
  }

  // DEC-INT-PRICE-VAR-01: resolve lineage & validate accounting period before posting anything.
  let priceAdjPlan: {
    diffMinor: bigint;
    heldMinor: bigint;
    cogsMinor: bigint;
    wipMinor: bigint;
    lossMinor: bigint;
    issuedDestination: string | null;
    templates: string[];
  } | null = null;

  if (diffMinor !== 0n) {
    if (!row.cost_layer_id) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Unknown-cost or unlayered receipt cannot receive a price adjustment.',
        400,
        { reasonCode: 'UNKNOWN_COST_PRICE_ADJ_BLOCKED' }
      );
    }
    const lineage = await resolveCostLayerLineage(
      client,
      input.companyId,
      row.cost_layer_id,
      input.currencyCode
    );
    await assertAccountingPeriodOpenForPriceAdj(
      client,
      input.companyId,
      input.businessEffectiveOn,
      lineage.issuedEffectiveDates
    );

    const absDiffMinor = diffMinor < 0n ? -diffMinor : diffMinor;
    const shares = allocateLargestRemainder(
      absDiffMinor,
      lineage.buckets.map((b) => b.qtyMicro),
      { tieBreakIds: lineage.buckets.map((b) => b.id) }
    );

    let heldMinor = 0n;
    let cogsMinor = 0n;
    let wipMinor = 0n;
    let lossMinor = 0n;
    for (let i = 0; i < lineage.buckets.length; i++) {
      const dest = lineage.buckets[i]!.destination;
      const s = shares[i]!;
      if (dest === 'INVENTORY') heldMinor += s;
      else if (dest === 'COGS') cogsMinor += s;
      else if (dest === 'WIP') wipMinor += s;
      else if (dest === 'INVENTORY_LOSS') lossMinor += s;
    }

    if (diffMinor < 0n && heldMinor > lineage.heldValueMinor) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Negative price adjustment exceeds remaining held inventory valuation.',
        400,
        {
          reasonCode: 'NEGATIVE_INVENTORY_VALUATION_BLOCKED',
          heldAdjustment: minorUnitsToMoney(heldMinor, input.currencyCode),
          heldValuation: minorUnitsToMoney(lineage.heldValueMinor, input.currencyCode),
        }
      );
    }

    const issuedDestParts: string[] = [];
    if (cogsMinor > 0n) issuedDestParts.push('COGS');
    if (wipMinor > 0n) issuedDestParts.push('WIP');
    if (lossMinor > 0n) issuedDestParts.push('INVENTORY_LOSS');
    const templates: string[] = [];
    if (heldMinor > 0n) templates.push(JT_ACQ_PRICE_ADJ_HELD);
    if (cogsMinor > 0n || wipMinor > 0n || lossMinor > 0n) templates.push(JT_ACQ_PRICE_ADJ_ISSUED);

    priceAdjPlan = {
      diffMinor,
      heldMinor,
      cogsMinor,
      wipMinor,
      lossMinor,
      issuedDestination: issuedDestParts.length ? issuedDestParts.join('+') : null,
      templates,
    };
  }

  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: ['GRNI', 'AP'],
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, input.companyId, 'GRNI');
  await assertJournalAccountEligible(client, input.companyId, 'AP');

  const matchLineId = randomUUID();
  const obligationId = randomUUID();
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    businessEffectiveOn: input.businessEffectiveOn,
    baseCurrencyCode: input.currencyCode,
    sourceCommandId: `${input.commandId}:${matchLineId}`,
    sourceDocumentType: 'GRNI_MATCH',
    sourceDocumentId: obligationId,
    memo: `${JT_GRNI_MATCH_INVOICE} explicit source-line match`,
    lines: [
      {
        accountCode: 'GRNI',
        debitBase: expected,
        creditBase: '0',
        partyId: input.partyId,
        lineMemo: 'Clear GRNI',
      },
      {
        accountCode: 'AP',
        debitBase: '0',
        creditBase: expected,
        partyId: input.partyId,
        lineMemo: 'Supplier invoice payable (GRNI base)',
      },
    ],
    actorUserId: ctx.userId,
  });

  let priceAdjustmentId: string | null = null;
  let priceAdjustmentJournalEntryId: string | null = null;
  let priceAdjustmentSummary: Record<string, unknown> | null = null;

  if (priceAdjPlan) {
    const absDiff = minorUnitsToMoney(
      priceAdjPlan.diffMinor < 0n ? -priceAdjPlan.diffMinor : priceAdjPlan.diffMinor,
      input.currencyCode
    );
    const positive = priceAdjPlan.diffMinor > 0n;
    const neededAccounts: string[] = ['AP'];
    if (priceAdjPlan.heldMinor > 0n) neededAccounts.push('INVENTORY');
    if (priceAdjPlan.cogsMinor > 0n) neededAccounts.push('COGS');
    if (priceAdjPlan.wipMinor > 0n) neededAccounts.push('WIP');
    if (priceAdjPlan.lossMinor > 0n) neededAccounts.push('INVENTORY_LOSS');

    await enableCompanyAccounts(client, {
      companyId: input.companyId,
      accountCodes: neededAccounts,
      actorUserId: ctx.userId,
    });
    for (const code of neededAccounts) {
      await assertJournalAccountEligible(client, input.companyId, code);
    }

    const adjLines: JournalLineInput[] = [];
    const pushDest = (accountCode: PriceAdjDestination, amtMinor: bigint, memo: string) => {
      if (amtMinor <= 0n) return;
      const amt = minorUnitsToMoney(amtMinor, input.currencyCode);
      adjLines.push({
        accountCode,
        debitBase: positive ? amt : '0',
        creditBase: positive ? '0' : amt,
        lineMemo: memo,
      });
    };
    pushDest('INVENTORY', priceAdjPlan.heldMinor, 'Acquisition price adjustment (held inventory)');
    pushDest('COGS', priceAdjPlan.cogsMinor, 'Acquisition price adjustment (issued COGS)');
    pushDest('WIP', priceAdjPlan.wipMinor, 'Acquisition price adjustment (issued WIP)');
    pushDest('INVENTORY_LOSS', priceAdjPlan.lossMinor, 'Acquisition price adjustment (written-off loss)');
    adjLines.push({
      accountCode: 'AP',
      debitBase: positive ? '0' : absDiff,
      creditBase: positive ? absDiff : '0',
      partyId: input.partyId,
      lineMemo: positive ? 'Supplier invoice price increase' : 'Supplier invoice price reduction',
    });

    priceAdjustmentId = randomUUID();
    const adjJournal = await persistBalancedJournalEntry(client, {
      companyId: input.companyId,
      momentId: input.momentId,
      businessEffectiveOn: input.businessEffectiveOn,
      baseCurrencyCode: input.currencyCode,
      sourceCommandId: `${input.commandId}:${matchLineId}:PRICE_ADJ`,
      sourceDocumentType: 'ACQUISITION_PRICE_ADJUSTMENT',
      sourceDocumentId: priceAdjustmentId,
      memo: `${priceAdjPlan.templates.join('+')} source-linked price adjustment`,
      lines: adjLines,
      actorUserId: ctx.userId,
    });
    priceAdjustmentJournalEntryId = adjJournal.journalEntryId;

    const sign = positive ? 1n : -1n;
    const signedDiff = minorUnitsToMoney(priceAdjPlan.diffMinor, input.currencyCode);
    const signedHeld = minorUnitsToMoney(sign * priceAdjPlan.heldMinor, input.currencyCode);
    const signedIssued = minorUnitsToMoney(sign * priceAdjPlan.cogsMinor, input.currencyCode);
    const signedOther = minorUnitsToMoney(
      sign * (priceAdjPlan.wipMinor + priceAdjPlan.lossMinor),
      input.currencyCode
    );

    await client.query(
      `INSERT INTO biz.acquisition_price_adjustment (
         price_adjustment_id, company_id, recognition_id, invoice_document_id, source_movement_id,
         original_amount, final_amount, difference_amount, held_amount, issued_amount, other_amount,
         issued_destination, journal_entry_id, status, created_by_user_id
       ) VALUES (
         $1,$2,$3,$4,$5,$6::numeric,$7::numeric,$8::numeric,$9::numeric,$10::numeric,$11::numeric,
         $12,$13,'POSTED',$14
       )`,
      [
        priceAdjustmentId,
        input.companyId,
        input.recognitionId,
        input.invoiceDocumentId,
        row.source_movement_id,
        expected,
        input.matchedAmount,
        signedDiff,
        signedHeld,
        signedIssued,
        signedOther,
        priceAdjPlan.issuedDestination,
        priceAdjustmentJournalEntryId,
        ctx.userId,
      ]
    );

    priceAdjustmentSummary = {
      priceAdjustmentId,
      journalEntryId: priceAdjustmentJournalEntryId,
      originalAmount: expected,
      finalAmount: input.matchedAmount,
      differenceAmount: signedDiff,
      heldAmount: signedHeld,
      issuedAmount: signedIssued,
      wipAmount: minorUnitsToMoney(sign * priceAdjPlan.wipMinor, input.currencyCode),
      lossAmount: minorUnitsToMoney(sign * priceAdjPlan.lossMinor, input.currencyCode),
      issuedDestination: priceAdjPlan.issuedDestination,
      templates: priceAdjPlan.templates,
    };
  }

  await insertPayable(client, {
    companyId: input.companyId,
    momentId: input.momentId,
    partyId: input.partyId,
    currencyCode: input.currencyCode,
    amount: input.matchedAmount,
    journalEntryId,
    sourceDocumentId: matchLineId,
    actorUserId: ctx.userId,
    obligationId,
  });

  try {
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
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === '23505') {
      throw new AppError(
        ErrorCode.VERSION_CONFLICT,
        'Invoice line is already matched to this recognition.',
        409,
        { reasonCode: 'DUPLICATE_INVOICE_LINE_MATCH' }
      );
    }
    throw err;
  }

  // Clear the GRNI layer by the exact GRNI base value (expected), NOT the adjusted invoice total.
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
    [input.recognitionId, input.matchedQty, expected, ctx.userId]
  );

  return {
    matchLineId,
    journalEntryId,
    obligationId,
    postingTemplateId: JT_GRNI_MATCH_INVOICE,
    productId: row.product_id,
    priceAdjustment: priceAdjustmentSummary,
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
  const obligationId = randomUUID();
  // Settlement eligibility requires journal.source_document_id === obligation_id.
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordPurchase:${recognitionId}:IBR`,
    sourceDocumentType: 'PENDING_RECEIPT',
    sourceDocumentId: obligationId,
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
  await insertPayable(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    partyId: body.partyId,
    currencyCode,
    amount,
    journalEntryId,
    sourceDocumentId: recognitionId,
    actorUserId: ctx.userId,
    obligationId,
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
  const obligationId = randomUUID();
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordPurchase:${sourceId}:DIRECT`,
    sourceDocumentType: 'DIRECT_ACQUIRE',
    sourceDocumentId: obligationId,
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
  await insertPayable(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    partyId: body.partyId,
    currencyCode,
    amount,
    journalEntryId,
    sourceDocumentId: moved.movementId,
    actorUserId: ctx.userId,
    obligationId,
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
  const taxTreatment = body.taxTreatment ?? 'NOT_RECORDED';

  let normalizedLines: Array<{
    productId: string;
    productLabel: string | null;
    quantity: string;
    uomId: string | null;
    uomLabel: string | null;
    unitPrice: string;
    discountAmount: string;
    lineTotal: string | null;
  }> | null = null;
  if (body.lines && body.lines.length > 0) {
    normalizedLines = [];
    for (const line of body.lines) {
      await assertProduct(client, body.companyId, line.productId);
      const lQty = parseQuantityDecimal(line.quantity, { field: 'lines.quantity' });
      const unitPrice = parseMoneyDecimal(line.unitPrice, currencyCode, {
        allowZero: true,
        field: 'lines.unitPrice',
      });
      const discountAmount =
        line.discountAmount != null && line.discountAmount !== ''
          ? parseMoneyDecimal(line.discountAmount, currencyCode, {
              allowZero: true,
              field: 'lines.discountAmount',
            })
          : '0';
      const lineTotal =
        line.lineTotal != null && line.lineTotal !== ''
          ? parseMoneyDecimal(line.lineTotal, currencyCode, {
              allowZero: true,
              field: 'lines.lineTotal',
            })
          : null;
      normalizedLines.push({
        productId: line.productId,
        productLabel: line.productLabel ?? null,
        quantity: lQty,
        uomId: line.uomId ?? null,
        uomLabel: line.uomLabel ?? null,
        unitPrice,
        discountAmount,
        lineTotal,
      });
    }
  }
  const effectiveBody: RecordPurchaseInput =
    normalizedLines && normalizedLines.length > 0
      ? {
          ...body,
          productId: body.productId ?? normalizedLines[0]!.productId,
          uomId: body.uomId ?? normalizedLines[0]!.uomId,
          quantity: body.quantity ?? normalizedLines[0]!.quantity,
        }
      : body;

  if (effectiveBody.mode === 'MATCH_GRNI') {
    if (
      !effectiveBody.recognitionId ||
      !effectiveBody.invoiceDocumentId ||
      !effectiveBody.invoiceLineId ||
      effectiveBody.quantity == null
    ) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'GRNI match requires recognition and invoice lines.', 400, {
        reasonCode: 'MATCH_FIELDS_REQUIRED',
      });
    }
    const qty = parseQuantityDecimal(effectiveBody.quantity, { field: 'quantity' });
    const matched = await matchGrni(client, ctx, {
      companyId: effectiveBody.companyId,
      momentId: effectiveBody.momentId,
      recognitionId: effectiveBody.recognitionId,
      invoiceDocumentId: effectiveBody.invoiceDocumentId,
      invoiceLineId: effectiveBody.invoiceLineId,
      matchedQty: qty,
      matchedAmount: amount,
      currencyCode,
      partyId: effectiveBody.partyId,
      businessEffectiveOn: effectiveOn,
      commandId: 'RecordPurchase',
      allowPriceAdjustment: effectiveBody.allowPriceAdjustment ?? true,
    });
    const snapshot = {
      commandId: 'RecordPurchase',
      mode: 'MATCH_GRNI' as const,
      companyId: effectiveBody.companyId,
      momentId: effectiveBody.momentId,
      partyId: effectiveBody.partyId,
      currencyCode,
      grossAmount: amount,
      taxTreatment,
      lines: normalizedLines,
      lineCount: normalizedLines?.length ?? 1,
      notes: effectiveBody.notes ?? null,
      ...matched,
      postsFinancial: true,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'RecordPurchase',
      companyId: effectiveBody.companyId,
      momentId: effectiveBody.momentId,
      eventName: 'PurchaseRecorded',
      domainCode: DOMAIN,
      aggregateType: 'ACQUISITION_MATCH',
      aggregateId: matched.matchLineId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: effectiveBody.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RECORD_PURCHASE',
      auditResourceType: 'ACQUISITION_MATCH',
      auditResourceId: matched.matchLineId,
      afterSnapshot: snapshot,
    });
    return { ...snapshot, domainEventId };
  }

  if (effectiveBody.quantity == null) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quantity is required.', 400, {
      reasonCode: 'QUANTITY_REQUIRED',
    });
  }
  const qty = parseQuantityDecimal(effectiveBody.quantity, { field: 'quantity' });

  if (effectiveBody.mode === 'PENDING_RECEIPT') {
    const pending = await recognizePending(client, ctx, effectiveBody, amount, currencyCode, qty, effectiveOn);
    const snapshot = {
      commandId: 'RecordPurchase',
      mode: 'PENDING_RECEIPT' as const,
      companyId: effectiveBody.companyId,
      momentId: effectiveBody.momentId,
      partyId: effectiveBody.partyId,
      currencyCode,
      grossAmount: amount,
      taxTreatment,
      lines: normalizedLines,
      lineCount: normalizedLines?.length ?? 1,
      notes: effectiveBody.notes ?? null,
      ...pending,
      postsInventory: false,
      postsFinancial: true,
    };
    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'RecordPurchase',
      companyId: effectiveBody.companyId,
      momentId: effectiveBody.momentId,
      eventName: 'PurchaseRecorded',
      domainCode: DOMAIN,
      aggregateType: 'ACQUISITION_RECOGNITION',
      aggregateId: pending.recognitionId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: effectiveBody.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_RECORD_PURCHASE',
      auditResourceType: 'ACQUISITION_RECOGNITION',
      auditResourceId: pending.recognitionId,
      afterSnapshot: snapshot,
    });
    return { ...snapshot, domainEventId };
  }

  const direct = await directAcquire(client, ctx, effectiveBody, amount, currencyCode, qty, effectiveOn);
  const snapshot = {
    commandId: 'RecordPurchase',
    mode: 'DIRECT_ACQUIRE' as const,
    companyId: effectiveBody.companyId,
    momentId: effectiveBody.momentId,
    partyId: effectiveBody.partyId,
    currencyCode,
    grossAmount: amount,
    taxTreatment,
    lines: normalizedLines,
    lineCount: normalizedLines?.length ?? 1,
    notes: effectiveBody.notes ?? null,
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
    allowPriceAdjustment: body.allowPriceAdjustment ?? true,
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
