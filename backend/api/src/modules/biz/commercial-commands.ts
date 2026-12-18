/**
 * NXT-B04 / B05.1 — RecordSale / RecordExpense (minimum authoritative handlers).
 *
 * Templates: JT_SALE_ACCRUAL (AR / SALES[+TAX] or SUSPENSE), JT_EXPENSE (EXPENSE / CASH|BANK|AP).
 * Optional physical handover on itemized RecordSale posts SALE_ISSUE once, linked to SALE_INVOICE
 * (no customer order / order-line dispatch). Quick Sale amount-only never invents stock.
 * Uses existing biz.obligation + biz.journal_entry + inventory ledger — no new schema.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertIsoCurrencyCode,
  moneyToMinorUnits,
  minorUnitsToMoney,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from './decimal';
import {
  assertCompanyAccountOwned,
  assertJournalAccountEligible,
  enableCompanyAccounts,
  lockCompanyAccountForUpdate,
} from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import { appendInventoryMovement } from './inventory-ledger';
import { consumeFifoLayers } from './fifo-allocation';

export const JT_COGS_FIFO = 'JT_COGS_FIFO' as const;

export const P_COMMERCIAL_COMMANDS = ['RecordSale', 'RecordExpense'] as const;
export type PCommercialCommand = (typeof P_COMMERCIAL_COMMANDS)[number];

const DOMAIN = 'BUSINESS';
export const JT_SALE_ACCRUAL = 'JT_SALE_ACCRUAL' as const;
export const JT_EXPENSE = 'JT_EXPENSE' as const;

export type CommercialTaxTreatment =
  | 'NOT_APPLICABLE'
  | 'NOT_RECORDED'
  | 'TAX_INCLUDED'
  | 'TAX_EXTRA';

export interface CommercialItemLineInput {
  productId: string;
  productLabel?: string | null;
  quantity: string | number;
  uomId?: string | null;
  uomLabel?: string | null;
  unitPrice: string | number;
  discountAmount?: string | number | null;
  lineTotal?: string | number | null;
}

export interface RecordSaleInput {
  companyId: string;
  momentId: string;
  partyId: string;
  amount: string | number;
  currencyCode: string;
  taxTreatment?: CommercialTaxTreatment | null;
  /** Required when taxTreatment is TAX_INCLUDED or TAX_EXTRA — authoritative tax amount, not client-invented rate. */
  taxAmount?: string | number | null;
  productId?: string | null;
  quantity?: string | number | null;
  uomId?: string | null;
  /** Optional itemized lines persisted in the domain event / audit payload (no new table required). */
  lines?: CommercialItemLineInput[] | null;
  /** Optional immediate collection against this sale (does not repost revenue). */
  amountReceivedNow?: string | number | null;
  settlementCompanyAccountId?: string | null;
  /**
   * When true, itemized lines issue SALE_ISSUE against locationId in the same transaction,
   * sourced to this SALE_INVOICE (no order-line dispatch).
   */
  physicalHandover?: boolean | null;
  /** Required when physicalHandover is true. */
  locationId?: string | null;
  unknownCostAcknowledged?: boolean | null;
  notes?: string | null;
  businessEffectiveOn?: string | null;
  ownerUserId?: string;
  actorUserId?: string;
}

export interface RecordExpenseInput {
  companyId: string;
  momentId: string;
  amount: string | number;
  currencyCode: string;
  /** CASH/BANK settlement account, or omit when creating a payable. */
  companyAccountId?: string | null;
  partyId?: string | null;
  categoryCode?: string | null;
  subcategoryCode?: string | null;
  description?: string | null;
  notes?: string | null;
  businessEffectiveOn?: string | null;
  ownerUserId?: string;
  actorUserId?: string;
}

async function assertCommercialActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  action: PCommercialCommand,
  requiredPermissions: readonly string[]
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
  if (action === 'RecordSale' && moment.momentType === 'OWN_BUSINESS_CAMPAIGN') {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'RecordSale is forbidden for Own Business Campaign.',
      403,
      { reasonCode: 'OWN_CAMPAIGN_SALE_FORBIDDEN' }
    );
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: [...requiredPermissions],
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

async function assertCustomerParty(client: PoolClient, companyId: string, partyId: string) {
  const r = await client.query<{ party_kind: string; status: string }>(
    `SELECT party_kind, status FROM biz.party WHERE party_id = $1 AND company_id = $2`,
    [partyId, companyId]
  );
  const row = r.rows[0];
  if (!row || row.status !== 'ACTIVE' || row.party_kind !== 'CUSTOMER') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Customer party is not eligible.', 400, {
      reasonCode: 'CUSTOMER_NOT_ELIGIBLE',
    });
  }
}

async function assertPartyInCompany(client: PoolClient, companyId: string, partyId: string) {
  const r = await client.query(`SELECT 1 FROM biz.party WHERE party_id = $1 AND company_id = $2 AND status = 'ACTIVE'`, [
    partyId,
    companyId,
  ]);
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Party is not eligible for this company.', 400, {
      reasonCode: 'PARTY_NOT_ELIGIBLE',
    });
  }
}

async function assertProductInCompany(client: PoolClient, companyId: string, productId: string) {
  const r = await client.query(
    `SELECT 1 FROM biz.product WHERE product_id = $1 AND company_id = $2 AND status = 'ACTIVE'`,
    [productId, companyId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product is not eligible for this company.', 400, {
      reasonCode: 'PRODUCT_NOT_ELIGIBLE',
      productId,
    });
  }
}

function taxComplete(treatment: CommercialTaxTreatment): boolean {
  return treatment === 'TAX_INCLUDED' || treatment === 'TAX_EXTRA';
}

async function assertActiveLocation(
  client: PoolClient,
  companyId: string,
  locationId: string
): Promise<void> {
  const loc = await client.query<{ company_id: string; status: string }>(
    `SELECT company_id, status FROM biz.location WHERE location_id = $1`,
    [locationId]
  );
  if (!loc.rows[0] || loc.rows[0].company_id !== companyId || loc.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not eligible.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }
}

async function resolveProductUom(
  client: PoolClient,
  companyId: string,
  productId: string,
  uomId: string | null | undefined
): Promise<string> {
  if (uomId) return uomId;
  const r = await client.query<{ base_uom_id: string }>(
    `SELECT base_uom_id::text FROM biz.product WHERE product_id = $1 AND company_id = $2 AND status = 'ACTIVE'`,
    [productId, companyId]
  );
  if (!r.rows[0]?.base_uom_id) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product UOM is required for stock issue.', 400, {
      reasonCode: 'UOM_REQUIRED_FOR_HANDOVER',
      productId,
    });
  }
  return r.rows[0].base_uom_id;
}

/**
 * Issue company-owned stock for an itemized SALE_INVOICE handover.
 * Reuses appendInventoryMovement + FIFO COGS — does not create orders or order lines.
 */
async function issueStockForSaleHandover(
  client: PoolClient,
  ctx: RequestContext,
  input: {
    companyId: string;
    momentId: string;
    saleDocumentId: string;
    locationId: string;
    businessEffectiveOn: string;
    unknownCostAcknowledged?: boolean;
    lines: Array<{ productId: string; quantity: string; uomId: string | null }>;
  }
): Promise<
  Array<{
    movementId: string;
    productId: string;
    quantity: string;
    journalEntryId: string | null;
    fullyCosted: boolean;
  }>
> {
  await assertActiveLocation(client, input.companyId, input.locationId);
  const issued: Array<{
    movementId: string;
    productId: string;
    quantity: string;
    journalEntryId: string | null;
    fullyCosted: boolean;
  }> = [];

  let lineIndex = 0;
  for (const line of input.lines) {
    const qty = parseQuantityDecimal(line.quantity, { field: 'lines.quantity' });
    if (Number(qty) <= 0) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Handover line quantity must be positive.', 400, {
        reasonCode: 'HANDOVER_QTY_INVALID',
      });
    }
    const uomId = await resolveProductUom(client, input.companyId, line.productId, line.uomId);
    const sourceLineId = randomUUID();
    const moved = await appendInventoryMovement(client, {
      companyId: input.companyId,
      momentId: input.momentId,
      movementType: 'SALE_ISSUE',
      productId: line.productId,
      locationId: input.locationId,
      quantity: `-${qty}`,
      uomId,
      businessEffectiveOn: input.businessEffectiveOn,
      actorUserId: ctx.userId,
      sourceDocumentType: 'SALE_INVOICE',
      sourceDocumentId: input.saleDocumentId,
      sourceLineId,
      valuationStatus: 'KNOWN_COST_PENDING',
      idempotencyKey: `sale-issue:${input.saleDocumentId}:${line.productId}:${lineIndex}`,
    });

    const fifo = await consumeFifoLayers(client, {
      companyId: input.companyId,
      productId: line.productId,
      locationId: input.locationId,
      quantity: qty,
      movementId: moved.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: input.unknownCostAcknowledged === true,
    });

    let journalEntryId: string | null = null;
    if (fifo.fullyCosted && fifo.totalCostBase && fifo.currencyCode) {
      await enableCompanyAccounts(client, {
        companyId: input.companyId,
        accountCodes: ['COGS', 'INVENTORY'],
        actorUserId: ctx.userId,
      });
      await assertJournalAccountEligible(client, input.companyId, 'COGS');
      await assertJournalAccountEligible(client, input.companyId, 'INVENTORY');
      const journal = await persistBalancedJournalEntry(client, {
        companyId: input.companyId,
        momentId: input.momentId,
        businessEffectiveOn: input.businessEffectiveOn,
        baseCurrencyCode: fifo.currencyCode,
        sourceCommandId: `RecordSale:${input.saleDocumentId}:SALE_ISSUE:${moved.movementId}`,
        sourceDocumentType: 'SALE_INVOICE',
        sourceDocumentId: input.saleDocumentId,
        memo: `${JT_COGS_FIFO} sale handover`,
        lines: [
          { accountCode: 'COGS', debitBase: fifo.totalCostBase, creditBase: '0', lineMemo: 'COGS FIFO' },
          {
            accountCode: 'INVENTORY',
            debitBase: '0',
            creditBase: fifo.totalCostBase,
            lineMemo: 'Inventory relief',
          },
        ],
        actorUserId: ctx.userId,
        status: 'POSTED',
      });
      journalEntryId = journal.journalEntryId;
      await client.query(
        `UPDATE biz.inventory_movement SET valuation_status='JOURNAL_BACKED' WHERE movement_id=$1`,
        [moved.movementId]
      );
    } else if (fifo.hasUnknownCost) {
      await client.query(
        `UPDATE biz.inventory_movement SET valuation_status='UNKNOWN_COST' WHERE movement_id=$1`,
        [moved.movementId]
      );
    }

    issued.push({
      movementId: moved.movementId,
      productId: line.productId,
      quantity: qty,
      journalEntryId,
      fullyCosted: fifo.fullyCosted,
    });
    lineIndex += 1;
  }

  return issued;
}

/**
 * RecordSale — posts JT_SALE_ACCRUAL, opens AR obligation. Optional amountReceivedNow settles AR only.
 * Optional physicalHandover issues SALE_ISSUE once for itemized lines (same TX, SALE_INVOICE lineage).
 */
export async function recordSaleCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordSaleInput
): Promise<Record<string, unknown>> {
  const physicalHandover = body.physicalHandover === true;
  const salePerms = physicalHandover
    ? (['PERM-COMM-SALE-WRITE', 'PERM-FIN-POST', 'PERM-INV-MOVE'] as const)
    : (['PERM-COMM-SALE-WRITE', 'PERM-FIN-POST'] as const);
  await assertCommercialActor(client, ctx, body.companyId, body.momentId, 'RecordSale', salePerms);
  await assertCustomerParty(client, body.companyId, body.partyId);

  const company = await loadCompany(client, body.companyId);
  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (!company || currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency sale is blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED',
    });
  }

  const gross = parseMoneyDecimal(body.amount, currencyCode, { allowZero: false, field: 'amount' });
  const treatment = (body.taxTreatment ?? 'NOT_RECORDED') as CommercialTaxTreatment;
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);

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
      await assertProductInCompany(client, body.companyId, line.productId);
      const qty = parseQuantityDecimal(line.quantity, { field: 'lines.quantity' });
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
        quantity: qty,
        uomId: line.uomId ?? null,
        uomLabel: line.uomLabel ?? null,
        unitPrice,
        discountAmount,
        lineTotal,
      });
    }
  } else if (body.productId) {
    await assertProductInCompany(client, body.companyId, body.productId);
  }
  const primaryProductId = body.productId ?? normalizedLines?.[0]?.productId ?? null;
  const primaryQuantity = body.quantity ?? normalizedLines?.[0]?.quantity ?? null;
  const primaryUomId = body.uomId ?? normalizedLines?.[0]?.uomId ?? null;

  let handoverLines: Array<{ productId: string; quantity: string; uomId: string | null }> | null =
    null;
  if (physicalHandover) {
    if (!body.locationId) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'physicalHandover requires locationId.',
        400,
        { reasonCode: 'HANDOVER_LOCATION_REQUIRED' }
      );
    }
    handoverLines =
      normalizedLines && normalizedLines.length > 0
        ? normalizedLines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            uomId: l.uomId,
          }))
        : primaryProductId && primaryQuantity
          ? [
              {
                productId: primaryProductId,
                quantity: String(primaryQuantity),
                uomId: primaryUomId,
              },
            ]
          : null;
    if (!handoverLines || handoverLines.length === 0) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'physicalHandover requires itemized product quantities; amount-only Quick Sale cannot invent stock.',
        400,
        { reasonCode: 'HANDOVER_REQUIRES_ITEMIZATION' }
      );
    }
  }

  const saleDocumentId = randomUUID();
  const obligationId = randomUUID();
  const sourceCommandId = `RecordSale:${saleDocumentId}`;

  let taxAmount = '0';
  let netAmount = gross;
  const complete = taxComplete(treatment);
  if (complete) {
    if (body.taxAmount == null || body.taxAmount === '') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'taxAmount is required when taxTreatment is TAX_INCLUDED or TAX_EXTRA.',
        400,
        { reasonCode: 'TAX_AMOUNT_REQUIRED' }
      );
    }
    taxAmount = parseMoneyDecimal(body.taxAmount, currencyCode, { allowZero: true, field: 'taxAmount' });
    const grossMinor = moneyToMinorUnits(gross, currencyCode);
    const taxMinor = moneyToMinorUnits(taxAmount, currencyCode);
    if (taxMinor < 0n || taxMinor > grossMinor) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'taxAmount must be within gross amount.', 400, {
        reasonCode: 'TAX_AMOUNT_OUT_OF_RANGE',
      });
    }
    netAmount = minorUnitsToMoney(grossMinor - taxMinor, currencyCode);
  }

  await enableCompanyAccounts(client, {
    companyId: body.companyId,
    accountCodes: complete
      ? (['AR', 'SALES', 'TAX_PAYABLE'] as const)
      : (['AR', 'SUSPENSE'] as const),
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, body.companyId, 'AR');
  if (complete) {
    await assertJournalAccountEligible(client, body.companyId, 'SALES');
    await assertJournalAccountEligible(client, body.companyId, 'TAX_PAYABLE');
  } else {
    await assertJournalAccountEligible(client, body.companyId, 'SUSPENSE');
  }

  const lines: Array<{
    accountCode: string;
    debitBase: string;
    creditBase: string;
    partyId?: string;
    lineMemo: string;
  }> = [
    {
      accountCode: 'AR',
      debitBase: gross,
      creditBase: '0',
      partyId: body.partyId,
      lineMemo: complete ? 'Sale accrual AR' : 'Sale accrual AR (tax incomplete)',
    },
  ];
  if (complete) {
    const salesCredit =
      moneyToMinorUnits(taxAmount, currencyCode) > 0n ? netAmount : gross;
    lines.push({
      accountCode: 'SALES',
      debitBase: '0',
      creditBase: salesCredit,
      lineMemo: 'Sale revenue',
    });
    if (moneyToMinorUnits(taxAmount, currencyCode) > 0n) {
      lines.push({
        accountCode: 'TAX_PAYABLE',
        debitBase: '0',
        creditBase: taxAmount,
        lineMemo: 'Sale tax payable',
      });
    }
  } else {
    lines.push({
      accountCode: 'SUSPENSE',
      debitBase: '0',
      creditBase: gross,
      lineMemo: 'Tax classification suspense — amount preserved',
    });
  }

  await client.query(
    `INSERT INTO biz.obligation (
       obligation_id, company_id, moment_id, obligation_kind, party_id, source_document_id,
       currency_code, original_amount, outstanding_amount, status, journal_entry_id,
       version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'RECEIVABLE',$4,$5,$6,$7::numeric,$7::numeric,'OPEN',NULL,1,$8,$8
     )`,
    [
      obligationId,
      body.companyId,
      body.momentId,
      body.partyId,
      saleDocumentId,
      currencyCode,
      gross,
      ctx.userId,
    ]
  );

  // Settlement eligibility (DEC-FIN-SETTLE-ELIG-01) requires journal.source_document_id
  // === obligation_id. Sale document remains on obligation.source_document_id + event aggregate.
  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId,
    sourceDocumentType: 'SALE_INVOICE',
    sourceDocumentId: obligationId,
    memo: `${JT_SALE_ACCRUAL} RecordSale`,
    lines,
    actorUserId: ctx.userId,
    status: 'POSTED',
  });

  await client.query(
    `UPDATE biz.obligation
     SET journal_entry_id = $2, updated_at = now(), updated_by_user_id = $3
     WHERE obligation_id = $1`,
    [obligationId, journalEntryId, ctx.userId]
  );

  let amountReceivedNow = '0';
  let settlementJournalEntryId: string | null = null;
  let outstanding = gross;

  if (body.amountReceivedNow != null && body.amountReceivedNow !== '') {
    amountReceivedNow = parseMoneyDecimal(body.amountReceivedNow, currencyCode, {
      allowZero: true,
      field: 'amountReceivedNow',
    });
    const receivedMinor = moneyToMinorUnits(amountReceivedNow, currencyCode);
    const grossMinor = moneyToMinorUnits(gross, currencyCode);
    if (receivedMinor < 0n || receivedMinor > grossMinor) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'amountReceivedNow must be within sale amount.', 400, {
        reasonCode: 'RECEIVED_OUT_OF_RANGE',
      });
    }
    if (receivedMinor > 0n) {
      if (!body.settlementCompanyAccountId) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'settlementCompanyAccountId is required when amountReceivedNow > 0.',
          400,
          { reasonCode: 'SETTLEMENT_ACCOUNT_REQUIRED' }
        );
      }
      const acct = await assertCompanyAccountOwned(client, {
        companyId: body.companyId,
        companyAccountId: body.settlementCompanyAccountId,
        requireEnabled: true,
      });
      if (acct.accountCode !== 'CASH' && acct.accountCode !== 'BANK') {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement account must be CASH or BANK.', 400, {
          reasonCode: 'SETTLEMENT_ACCOUNT_CLASS',
        });
      }
      await enableCompanyAccounts(client, {
        companyId: body.companyId,
        accountCodes: [acct.accountCode, 'AR'],
        actorUserId: ctx.userId,
      });
      await lockCompanyAccountForUpdate(client, body.settlementCompanyAccountId);
      const settleCmd = `RecordSale:${saleDocumentId}:COLLECTION`;
      const settled = await persistBalancedJournalEntry(client, {
        companyId: body.companyId,
        momentId: body.momentId,
        businessEffectiveOn: effectiveOn,
        baseCurrencyCode: currencyCode,
        sourceCommandId: settleCmd,
        sourceDocumentType: 'COLLECTION',
        sourceDocumentId: obligationId,
        memo: 'JT_COLLECTION immediate sale receipt (settlement only)',
        lines: [
          {
            accountCode: acct.accountCode,
            debitBase: amountReceivedNow,
            creditBase: '0',
            lineMemo: 'Cash/bank receipt',
          },
          {
            accountCode: 'AR',
            debitBase: '0',
            creditBase: amountReceivedNow,
            partyId: body.partyId,
            lineMemo: 'AR settlement — no revenue repost',
          },
        ],
        actorUserId: ctx.userId,
        status: 'POSTED',
      });
      settlementJournalEntryId = settled.journalEntryId;
      outstanding = minorUnitsToMoney(grossMinor - receivedMinor, currencyCode);
      const status = receivedMinor === grossMinor ? 'SETTLED' : 'PARTIAL';
      await client.query(
        `UPDATE biz.obligation
         SET outstanding_amount = $2::numeric,
             status = $3,
             updated_at = now(),
             updated_by_user_id = $4
         WHERE obligation_id = $1`,
        [obligationId, outstanding, status, ctx.userId]
      );
    }
  }

  let inventoryIssues: Array<{
    movementId: string;
    productId: string;
    quantity: string;
    journalEntryId: string | null;
    fullyCosted: boolean;
  }> = [];
  if (physicalHandover && handoverLines && body.locationId) {
    inventoryIssues = await issueStockForSaleHandover(client, ctx, {
      companyId: body.companyId,
      momentId: body.momentId,
      saleDocumentId,
      locationId: body.locationId,
      businessEffectiveOn: effectiveOn,
      unknownCostAcknowledged: body.unknownCostAcknowledged === true,
      lines: handoverLines,
    });
  }

  const snapshot = {
    commandId: 'RecordSale' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    saleDocumentId,
    obligationId,
    partyId: body.partyId,
    productId: primaryProductId,
    quantity: primaryQuantity,
    uomId: primaryUomId,
    lines: normalizedLines,
    lineCount: normalizedLines?.length ?? (primaryProductId ? 1 : 0),
    currencyCode,
    grossAmount: gross,
    netAmount: complete ? netAmount : null,
    taxAmount: complete ? taxAmount : null,
    taxTreatment: treatment,
    taxComplete: complete,
    amountReceivedNow,
    outstandingAmount: outstanding,
    journalEntryId,
    settlementJournalEntryId,
    postingTemplateId: JT_SALE_ACCRUAL,
    postsFinancial: true,
    postsInventory: inventoryIssues.length > 0,
    physicalHandover,
    locationId: physicalHandover ? body.locationId ?? null : null,
    inventoryIssues,
    notes: body.notes ?? null,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordSale',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'SaleRecorded',
    domainCode: DOMAIN,
    aggregateType: 'SALE_INVOICE',
    aggregateId: saleDocumentId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORD_SALE',
    auditResourceType: 'SALE_INVOICE',
    auditResourceId: saleDocumentId,
    afterSnapshot: snapshot,
  });

  return { ...snapshot, domainEventId };
}

/**
 * RecordExpense — JT_EXPENSE. Settles via CASH/BANK account or opens AP when partyId given without cash account.
 * No GST rate fields.
 */
export async function recordExpenseCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordExpenseInput
): Promise<Record<string, unknown>> {
  await assertCommercialActor(client, ctx, body.companyId, body.momentId, 'RecordExpense', [
    'PERM-COMM-EXPENSE-WRITE',
    'PERM-FIN-POST',
  ]);

  const company = await loadCompany(client, body.companyId);
  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (!company || currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency expense is blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED',
    });
  }

  const amount = parseMoneyDecimal(body.amount, currencyCode, { allowZero: false, field: 'amount' });
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const expenseDocumentId = randomUUID();
  const sourceCommandId = `RecordExpense:${expenseDocumentId}`;

  const hasCash = Boolean(body.companyAccountId);
  const hasParty = Boolean(body.partyId);
  if (!hasCash && !hasParty) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Provide companyAccountId (cash/bank) or partyId (payable).',
      400,
      { reasonCode: 'EXPENSE_SETTLEMENT_REQUIRED' }
    );
  }
  if (hasParty) {
    await assertPartyInCompany(client, body.companyId, body.partyId!);
  }

  let creditAccountCode: string;
  let companyAccountId: string | null = null;
  let obligationId: string | null = null;

  if (hasCash) {
    const acct = await assertCompanyAccountOwned(client, {
      companyId: body.companyId,
      companyAccountId: body.companyAccountId!,
      requireEnabled: true,
    });
    if (acct.accountCode !== 'CASH' && acct.accountCode !== 'BANK') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Expense settlement account must be CASH or BANK.', 400, {
        reasonCode: 'EXPENSE_ACCOUNT_CLASS',
      });
    }
    creditAccountCode = acct.accountCode;
    companyAccountId = body.companyAccountId!;
    await enableCompanyAccounts(client, {
      companyId: body.companyId,
      accountCodes: ['EXPENSE', creditAccountCode],
      actorUserId: ctx.userId,
    });
    await lockCompanyAccountForUpdate(client, companyAccountId);
  } else {
    creditAccountCode = 'AP';
    await enableCompanyAccounts(client, {
      companyId: body.companyId,
      accountCodes: ['EXPENSE', 'AP'],
      actorUserId: ctx.userId,
    });
    obligationId = randomUUID();
    await client.query(
      `INSERT INTO biz.obligation (
         obligation_id, company_id, moment_id, obligation_kind, party_id, source_document_id,
         currency_code, original_amount, outstanding_amount, status, journal_entry_id,
         version, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,'PAYABLE',$4,$5,$6,$7::numeric,$7::numeric,'OPEN',NULL,1,$8,$8
       )`,
      [
        obligationId,
        body.companyId,
        body.momentId,
        body.partyId,
        expenseDocumentId,
        currencyCode,
        amount,
        ctx.userId,
      ]
    );
  }

  await assertJournalAccountEligible(client, body.companyId, 'EXPENSE');
  await assertJournalAccountEligible(client, body.companyId, creditAccountCode);

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId,
    sourceDocumentType: 'OPERATING_EXPENSE',
    sourceDocumentId: expenseDocumentId,
    memo: `${JT_EXPENSE} RecordExpense`,
    lines: [
      {
        accountCode: 'EXPENSE',
        debitBase: amount,
        creditBase: '0',
        lineMemo: body.description?.trim() || 'Operating expense',
      },
      {
        accountCode: creditAccountCode,
        debitBase: '0',
        creditBase: amount,
        partyId: hasCash ? undefined : body.partyId ?? undefined,
        lineMemo: hasCash ? 'Expense paid' : 'Expense payable',
      },
    ],
    actorUserId: ctx.userId,
    status: 'POSTED',
  });

  if (obligationId) {
    await client.query(
      `UPDATE biz.obligation
       SET journal_entry_id = $2, updated_at = now(), updated_by_user_id = $3
       WHERE obligation_id = $1`,
      [obligationId, journalEntryId, ctx.userId]
    );
  }

  const snapshot = {
    commandId: 'RecordExpense' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    expenseDocumentId,
    obligationId,
    partyId: body.partyId ?? null,
    companyAccountId,
    creditAccountCode,
    currencyCode,
    amount,
    categoryCode: body.categoryCode ?? null,
    subcategoryCode: body.subcategoryCode ?? null,
    description: body.description ?? null,
    journalEntryId,
    postingTemplateId: JT_EXPENSE,
    postsFinancial: true,
    postsInventory: false,
    gstFieldsAccepted: false,
    notes: body.notes ?? null,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordExpense',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'ExpenseRecorded',
    domainCode: DOMAIN,
    aggregateType: 'OPERATING_EXPENSE',
    aggregateId: expenseDocumentId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORD_EXPENSE',
    auditResourceType: 'OPERATING_EXPENSE',
    auditResourceId: expenseDocumentId,
    afterSnapshot: snapshot,
  });

  return { ...snapshot, domainEventId };
}
