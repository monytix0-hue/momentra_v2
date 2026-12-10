/**
 * AMD-INV-001 — RecordOpeningStock.
 * UNKNOWN: quantity incompleteness. KNOWN company-owned: JT_OPENING_STOCK + cost_layer atomic.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { requireAccountingCutoverOn } from './accounting-cutover';
import { recordBizCommandSideEffects } from './events';
import { appendInventoryMovement } from './inventory-ledger';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';

const DOMAIN = 'BUSINESS';
export const JT_OPENING_STOCK = 'JT_OPENING_STOCK' as const;
const OPENING_CLASSIFICATION = 'OPENING_BALANCE' as const;

export const P42_OPENING_STOCK_COMMANDS = ['RecordOpeningStock'] as const;

export interface RecordOpeningStockInput {
  companyId: string;
  momentId: string;
  productId: string;
  locationId: string;
  quantity: string | number;
  uomId: string;
  costStatus: 'UNKNOWN' | 'KNOWN' | 'ZERO';
  amount?: string | number | null;
  currencyCode?: string | null;
  ownerKind?: 'COMPANY' | 'CUSTOMER' | 'SUPPLIER' | 'OTHER';
  ownerPartyId?: string | null;
  conditionCode?: 'USABLE' | 'DAMAGED' | 'REJECTED';
  businessEffectiveOn?: string | null;
  memo?: string | null;
  idempotencyKey?: string | null;
}

function qtyPositive(q: string): boolean {
  const n = Number(q);
  return Number.isFinite(n) && n > 0;
}

export async function recordOpeningStockCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningStockInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  const cap = await client.query<{ enabled: boolean }>(
    `SELECT enabled FROM biz.moment_capability
     WHERE company_id = $1 AND moment_id = $2 AND capability_code = 'SETUP_OPENING_BALANCES'`,
    [body.companyId, body.momentId]
  );
  if (!cap.rows[0]?.enabled) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'SETUP_OPENING_BALANCES is not enabled on this Moment.',
      400,
      { reasonCode: 'CAPABILITY_NOT_AVAILABLE', capabilityCode: 'SETUP_OPENING_BALANCES' }
    );
  }

  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'RecordOpeningStock',
    requiredPermissions: ['PERM-INV-MOVE'],
    resource: {
      companyId: body.companyId,
      momentId: body.momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const cutoverOn = await requireAccountingCutoverOn(client, body.companyId);
  const qty = String(body.quantity);
  if (!qtyPositive(qty)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Opening quantity must be positive.', 400, {
      reasonCode: 'INVALID_OPENING_QUANTITY',
    });
  }

  const product = await client.query<{ product_id: string; company_id: string; status: string; base_uom_id: string }>(
    `SELECT product_id, company_id, status, base_uom_id::text
     FROM biz.product WHERE product_id = $1`,
    [body.productId]
  );
  const prod = product.rows[0];
  if (!prod || prod.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Product not found in company.', 404, {
      reasonCode: 'PRODUCT_NOT_FOUND',
    });
  }
  if (prod.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product is not active.', 400, {
      reasonCode: 'PRODUCT_INACTIVE',
    });
  }

  const loc = await client.query<{ location_id: string; company_id: string; status: string }>(
    `SELECT location_id, company_id, status FROM biz.location WHERE location_id = $1`,
    [body.locationId]
  );
  const location = loc.rows[0];
  if (!location || location.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not found in company.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }
  if (location.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Location is not active.', 400, {
      reasonCode: 'LOCATION_INACTIVE',
    });
  }

  if (body.uomId !== prod.base_uom_id) {
    // Compatible conversion required — for INV-B require canonical base UOM only.
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Opening stock requires product base UOM (conversion path deferred).',
      400,
      { reasonCode: 'UOM_MUST_MATCH_PRODUCT_BASE' }
    );
  }

  const ownerKind = body.ownerKind ?? 'COMPANY';
  if (ownerKind !== 'COMPANY') {
    // Third-party custody opening: quantity only, never company asset/equity.
    if (body.costStatus === 'KNOWN') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Custody opening cannot create company inventory valuation.',
        400,
        { reasonCode: 'CUSTODY_NO_COMPANY_ASSET' }
      );
    }
  }

  if (body.costStatus === 'ZERO') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Zero-value opening journal/layer contract incomplete; path blocked.',
      400,
      { reasonCode: 'ZERO_VALUE_OPENING_BLOCKED' }
    );
  }

  const openingSourceId = randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? cutoverOn;
  const idem =
    body.idempotencyKey ??
    `opening:${body.companyId}:${body.productId}:${body.locationId}:${ownerKind}:${body.costStatus}:${qty}:${effectiveOn}`;

  const isKnown = body.costStatus === 'KNOWN' && ownerKind === 'COMPANY';
  if (body.costStatus === 'KNOWN' && !isKnown) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Known-cost opening requires company ownership.',
      400,
      { reasonCode: 'KNOWN_COST_REQUIRES_COMPANY_OWNERSHIP' }
    );
  }

  let inventoryValue: string | null = null;
  let currencyCode: string | null = null;
  if (isKnown) {
    currencyCode = assertIsoCurrencyCode(
      body.currencyCode ?? access.company.baseCurrencyCode
    );
    if (body.amount == null) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Known-cost opening requires amount.', 400, {
        reasonCode: 'OPENING_AMOUNT_REQUIRED',
      });
    }
    inventoryValue = parseMoneyDecimal(body.amount, currencyCode, {
      allowZero: false,
      field: 'amount',
    });
    await enableCompanyAccounts(client, {
      companyId: body.companyId,
      accountCodes: ['INVENTORY', 'EQUITY'],
      actorUserId: ctx.userId,
    });
    await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
    await assertJournalAccountEligible(client, body.companyId, 'EQUITY');
  }

  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'OPENING',
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    ownerKind,
    ownerPartyId: body.ownerPartyId ?? null,
    conditionCode: body.conditionCode ?? 'USABLE',
    sourceDocumentType: 'OPENING_STOCK',
    sourceDocumentId: openingSourceId,
    sourceLineId: openingSourceId,
    valuationStatus: isKnown ? 'JOURNAL_BACKED' : 'UNKNOWN_COST',
    idempotencyKey: idem,
  });

  let costLayerId: string | null = null;
  let journalEntryId: string | null = null;
  let postingTemplateId: string | null = null;

  // Company-owned openings persist a cost_layer (KNOWN with journal, or UNKNOWN_COST without value).
  if (ownerKind === 'COMPANY') {
    costLayerId = randomUUID();
    const fifoSeq = Date.now();
    if (isKnown && inventoryValue && currencyCode) {
      const unit = await client.query<{ unit_cost: string }>(
        `SELECT round(($1::numeric / $2::numeric), 4)::text AS unit_cost`,
        [inventoryValue, qty]
      );
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,'KNOWN',
           $8, now(), $9, $10, $10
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
          fifoSeq,
          ctx.userId,
        ]
      );

      const lines = [
        {
          accountCode: 'INVENTORY',
          debitBase: inventoryValue,
          creditBase: '0',
          lineMemo: 'Opening inventory',
        },
        {
          accountCode: 'EQUITY',
          debitBase: '0',
          creditBase: inventoryValue,
          lineMemo: 'Opening balance equity offset',
        },
      ];
      const journal = await persistBalancedJournalEntry(client, {
        companyId: body.companyId,
        momentId: body.momentId,
        businessEffectiveOn: cutoverOn,
        baseCurrencyCode: currencyCode,
        sourceCommandId: `RecordOpeningStock:${openingSourceId}`,
        sourceDocumentType: 'OPENING_STOCK',
        sourceDocumentId: openingSourceId,
        memo: `${JT_OPENING_STOCK} opening`,
        lines,
        actorUserId: ctx.userId,
        status: 'POSTED',
      });
      journalEntryId = journal.journalEntryId;
      postingTemplateId = JT_OPENING_STOCK;
    } else {
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
         ) VALUES (
           $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
           $6, now(), $7, $8, $8
         )`,
        [
          costLayerId,
          body.companyId,
          body.productId,
          body.locationId,
          qty,
          moved.movementId,
          fifoSeq,
          ctx.userId,
        ]
      );
    }
  }

  const snapshot = {
    openingSourceId,
    movementId: moved.movementId,
    balanceId: moved.balanceId,
    costLayerId,
    journalEntryId,
    postingTemplateId,
    companyId: body.companyId,
    momentId: body.momentId,
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    costStatus: isKnown ? ('KNOWN' as const) : ('UNKNOWN' as const),
    valuationStatus: isKnown ? ('JOURNAL_BACKED' as const) : ('UNKNOWN_COST' as const),
    journalPosting: isKnown ? ('JT_OPENING_STOCK' as const) : ('NONE' as const),
    openingClassification: isKnown ? OPENING_CLASSIFICATION : null,
    amount: inventoryValue,
    currencyCode,
    onHandQty: moved.onHandQty,
    availableQty: moved.availableQty,
    accountingCutoverOn: cutoverOn,
    businessEffectiveOn: effectiveOn,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordOpeningStock',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'OpeningStockRecorded',
    domainCode: DOMAIN,
    aggregateType: 'INVENTORY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORD_OPENING_STOCK',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });

  return {
    commandId: 'RecordOpeningStock',
    ...snapshot,
    domainEventId,
    postsFinancial: isKnown,
    postsInventory: true,
  };
}
