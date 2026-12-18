/**
 * NXT-B06 — Manufacturing production inventory commands (V8.1 Phase 1).
 *
 * Uses existing inventory ledger movement types — no new schema:
 * - PRODUCTION_CONSUME / PRODUCTION_OUTPUT (stock production)
 * - CUSTODY_DISPATCH / CUSTODY_RECEIPT (job-work / customer-owned custody)
 *
 * A productionBatchId is a free-form SALE_INVOICE-style source document UUID
 * (no production_run table). Plans do not auto-consume; only these commands post stock.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { parseQuantityDecimal } from './decimal';
import { appendInventoryMovement } from './inventory-ledger';
import { consumeFifoLayers } from './fifo-allocation';
import {
  assertJournalAccountEligible,
  enableCompanyAccounts,
} from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';

const DOMAIN = 'BUSINESS';
export const JT_COGS_FIFO = 'JT_COGS_FIFO' as const;

export const P_PRODUCTION_COMMANDS = [
  'RecordMaterialConsumption',
  'RecordProductionOutput',
  'DispatchCustody',
  'ReceiveCustody',
] as const;

export type PProductionCommand = (typeof P_PRODUCTION_COMMANDS)[number];

export interface ProductionLineInput {
  productId: string;
  quantity: string | number;
  uomId: string;
}

export interface RecordMaterialConsumptionInput {
  companyId: string;
  momentId: string;
  locationId: string;
  lines: ProductionLineInput[];
  productionBatchId?: string | null;
  customerOrderId?: string | null;
  unknownCostAcknowledged?: boolean | null;
  businessEffectiveOn?: string | null;
  notes?: string | null;
}

export interface RecordProductionOutputInput {
  companyId: string;
  momentId: string;
  locationId: string;
  lines: ProductionLineInput[];
  productionBatchId?: string | null;
  customerOrderId?: string | null;
  businessEffectiveOn?: string | null;
  notes?: string | null;
}

export interface CustodyMovementInput {
  companyId: string;
  momentId: string;
  locationId: string;
  productId: string;
  quantity: string | number;
  uomId: string;
  /** Processor or customer party depending on ownershipMode. */
  partyId: string;
  ownershipMode: 'COMPANY_TO_PROCESSOR' | 'CUSTOMER_OWNED';
  productionBatchId?: string | null;
  unknownCostAcknowledged?: boolean | null;
  businessEffectiveOn?: string | null;
  notes?: string | null;
}

async function assertMfgActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  action: PProductionCommand,
  perms: readonly string[]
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
  if (moment.momentType !== 'MANUFACTURING') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Production inventory commands require a Manufacturing Moment.',
      400,
      { reasonCode: 'MANUFACTURING_MOMENT_REQUIRED' }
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
    requiredPermissions: [...perms],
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

async function assertActiveLocation(client: PoolClient, companyId: string, locationId: string) {
  const loc = await client.query<{ status: string }>(
    `SELECT status FROM biz.location WHERE location_id=$1 AND company_id=$2`,
    [locationId, companyId]
  );
  if (!loc.rows[0] || loc.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Location not eligible.', 404, {
      reasonCode: 'LOCATION_NOT_FOUND',
    });
  }
}

async function assertProduct(client: PoolClient, companyId: string, productId: string) {
  const r = await client.query(
    `SELECT 1 FROM biz.product WHERE product_id=$1 AND company_id=$2 AND status='ACTIVE'`,
    [productId, companyId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product is not eligible.', 400, {
      reasonCode: 'PRODUCT_NOT_ELIGIBLE',
      productId,
    });
  }
}

async function assertParty(client: PoolClient, companyId: string, partyId: string) {
  const r = await client.query(
    `SELECT party_kind, status FROM biz.party WHERE party_id=$1 AND company_id=$2`,
    [partyId, companyId]
  );
  if (!r.rows[0] || r.rows[0].status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Party is not eligible.', 400, {
      reasonCode: 'PARTY_NOT_ELIGIBLE',
    });
  }
  return r.rows[0].party_kind as string;
}

/**
 * Consume company-owned materials into a production batch (PRODUCTION_CONSUME).
 * Does not invent finished goods. FIFO COGS → WIP when fully costed.
 */
export async function recordMaterialConsumptionCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordMaterialConsumptionInput
): Promise<Record<string, unknown>> {
  await assertMfgActor(client, ctx, body.companyId, body.momentId, 'RecordMaterialConsumption', [
    'PERM-INV-MOVE',
  ]);
  if (!body.lines?.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Consumption requires at least one line.', 400, {
      reasonCode: 'CONSUMPTION_LINES_REQUIRED',
    });
  }
  await assertActiveLocation(client, body.companyId, body.locationId);
  const batchId = body.productionBatchId?.trim() || randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const movements: Array<{ movementId: string; productId: string; quantity: string }> = [];

  let lineIndex = 0;
  for (const line of body.lines) {
    await assertProduct(client, body.companyId, line.productId);
    const qty = parseQuantityDecimal(line.quantity, { field: 'lines.quantity' });
    if (Number(qty) <= 0) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Consumption quantity must be positive.', 400, {
        reasonCode: 'CONSUMPTION_QTY_INVALID',
      });
    }
    const sourceLineId = randomUUID();
    const moved = await appendInventoryMovement(client, {
      companyId: body.companyId,
      momentId: body.momentId,
      movementType: 'PRODUCTION_CONSUME',
      productId: line.productId,
      locationId: body.locationId,
      quantity: `-${qty}`,
      uomId: line.uomId,
      businessEffectiveOn: effectiveOn,
      actorUserId: ctx.userId,
      sourceDocumentType: 'PRODUCTION_BATCH',
      sourceDocumentId: batchId,
      sourceLineId,
      valuationStatus: 'KNOWN_COST_PENDING',
      idempotencyKey: `mfg-consume:${batchId}:${line.productId}:${lineIndex}`,
    });

    const fifo = await consumeFifoLayers(client, {
      companyId: body.companyId,
      productId: line.productId,
      locationId: body.locationId,
      quantity: qty,
      movementId: moved.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: body.unknownCostAcknowledged === true,
    });

    if (fifo.fullyCosted && fifo.totalCostBase && fifo.currencyCode) {
      await enableCompanyAccounts(client, {
        companyId: body.companyId,
        accountCodes: ['WIP', 'INVENTORY'],
        actorUserId: ctx.userId,
      });
      await assertJournalAccountEligible(client, body.companyId, 'WIP');
      await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
      await persistBalancedJournalEntry(client, {
        companyId: body.companyId,
        momentId: body.momentId,
        businessEffectiveOn: effectiveOn,
        baseCurrencyCode: fifo.currencyCode,
        sourceCommandId: `RecordMaterialConsumption:${moved.movementId}`,
        sourceDocumentType: 'PRODUCTION_BATCH',
        sourceDocumentId: batchId,
        memo: 'Material consumption → WIP',
        lines: [
          { accountCode: 'WIP', debitBase: fifo.totalCostBase, creditBase: '0', lineMemo: 'WIP material' },
          {
            accountCode: 'INVENTORY',
            debitBase: '0',
            creditBase: fifo.totalCostBase,
            lineMemo: 'Material relief',
          },
        ],
        actorUserId: ctx.userId,
        status: 'POSTED',
      });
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

    movements.push({ movementId: moved.movementId, productId: line.productId, quantity: qty });
    lineIndex += 1;
  }

  const snapshot = {
    commandId: 'RecordMaterialConsumption' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    productionBatchId: batchId,
    customerOrderId: body.customerOrderId ?? null,
    locationId: body.locationId,
    movements,
    postsInventory: true,
    postsFinancial: movements.length > 0,
    notes: body.notes ?? null,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordMaterialConsumption',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'MaterialConsumed',
    domainCode: DOMAIN,
    aggregateType: 'PRODUCTION_BATCH',
    aggregateId: batchId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_MATERIAL_CONSUMPTION',
    auditResourceType: 'PRODUCTION_BATCH',
    auditResourceId: batchId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}

/**
 * Accept finished (or semi-finished) output into company stock (PRODUCTION_OUTPUT).
 * Quantity-only valuation by default — does not invent standard cost.
 */
export async function recordProductionOutputCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordProductionOutputInput
): Promise<Record<string, unknown>> {
  await assertMfgActor(client, ctx, body.companyId, body.momentId, 'RecordProductionOutput', [
    'PERM-INV-MOVE',
  ]);
  if (!body.lines?.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Output requires at least one line.', 400, {
      reasonCode: 'OUTPUT_LINES_REQUIRED',
    });
  }
  await assertActiveLocation(client, body.companyId, body.locationId);
  const batchId = body.productionBatchId?.trim() || randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const movements: Array<{ movementId: string; productId: string; quantity: string }> = [];

  let lineIndex = 0;
  for (const line of body.lines) {
    await assertProduct(client, body.companyId, line.productId);
    const qty = parseQuantityDecimal(line.quantity, { field: 'lines.quantity' });
    if (Number(qty) <= 0) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Output quantity must be positive.', 400, {
        reasonCode: 'OUTPUT_QTY_INVALID',
      });
    }
    const sourceLineId = randomUUID();
    const moved = await appendInventoryMovement(client, {
      companyId: body.companyId,
      momentId: body.momentId,
      movementType: 'PRODUCTION_OUTPUT',
      productId: line.productId,
      locationId: body.locationId,
      quantity: qty,
      uomId: line.uomId,
      businessEffectiveOn: effectiveOn,
      actorUserId: ctx.userId,
      sourceDocumentType: 'PRODUCTION_BATCH',
      sourceDocumentId: batchId,
      sourceLineId,
      valuationStatus: 'QUANTITY_ONLY',
      // sourceLineId keeps partial outputs on the same batch from colliding.
      idempotencyKey: `mfg-output:${batchId}:${line.productId}:${sourceLineId}`,
    });
    // Quantity-only UNKNOWN layer — enables later SALE_ISSUE / consume without inventing cost.
    await client.query(
      `INSERT INTO biz.cost_layer (
         cost_layer_id, company_id, product_id, location_id, owner_kind,
         original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
         source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
         $6, now(), $7, $8, $8
       )`,
      [randomUUID(), body.companyId, line.productId, body.locationId, qty, moved.movementId, Date.now() + lineIndex, ctx.userId]
    );
    movements.push({ movementId: moved.movementId, productId: line.productId, quantity: qty });
    lineIndex += 1;
  }

  const snapshot = {
    commandId: 'RecordProductionOutput' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    productionBatchId: batchId,
    customerOrderId: body.customerOrderId ?? null,
    locationId: body.locationId,
    movements,
    postsInventory: true,
    postsFinancial: false,
    notes: body.notes ?? null,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordProductionOutput',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'ProductionOutputRecorded',
    domainCode: DOMAIN,
    aggregateType: 'PRODUCTION_BATCH',
    aggregateId: batchId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_PRODUCTION_OUTPUT',
    auditResourceType: 'PRODUCTION_BATCH',
    auditResourceId: batchId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}

/**
 * Outward custody: send company-owned materials to a processor, or acknowledge
 * customer-owned materials held at a location (does not transfer ownership).
 */
export async function dispatchCustodyCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CustodyMovementInput
): Promise<Record<string, unknown>> {
  await assertMfgActor(client, ctx, body.companyId, body.momentId, 'DispatchCustody', [
    'PERM-INV-MOVE',
  ]);
  await assertActiveLocation(client, body.companyId, body.locationId);
  await assertProduct(client, body.companyId, body.productId);
  await assertParty(client, body.companyId, body.partyId);
  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  if (Number(qty) <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Custody quantity must be positive.', 400, {
      reasonCode: 'CUSTODY_QTY_INVALID',
    });
  }
  const batchId = body.productionBatchId?.trim() || randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const sourceLineId = randomUUID();

  const isCustomerOwned = body.ownershipMode === 'CUSTOMER_OWNED';
  // Company→processor: issue company stock with processor as custodian.
  // Customer-owned dispatch: reduce customer-owned on-hand at location (already customer-owned).
  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'CUSTODY_DISPATCH',
    productId: body.productId,
    locationId: body.locationId,
    quantity: `-${qty}`,
    uomId: body.uomId,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    ownerKind: isCustomerOwned ? 'CUSTOMER' : 'COMPANY',
    ownerPartyId: isCustomerOwned ? body.partyId : null,
    custodianKind: isCustomerOwned ? 'CUSTOMER' : 'SUPPLIER',
    custodianPartyId: body.partyId,
    sourceDocumentType: isCustomerOwned ? 'CUSTOMER_JOB_WORK' : 'PROCESSOR_JOB_WORK',
    sourceDocumentId: batchId,
    sourceLineId,
    valuationStatus: 'QUANTITY_ONLY',
    idempotencyKey: `mfg-custody-out:${batchId}:${body.productId}:${sourceLineId}`,
  });

  if (!isCustomerOwned) {
    await consumeFifoLayers(client, {
      companyId: body.companyId,
      productId: body.productId,
      locationId: body.locationId,
      quantity: qty,
      movementId: moved.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: body.unknownCostAcknowledged === true,
    }).catch(async (err) => {
      // Quantity-only custody may lack layers when opening was UNKNOWN — require ack.
      throw err;
    });
  }

  const snapshot = {
    commandId: 'DispatchCustody' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    productionBatchId: batchId,
    ownershipMode: body.ownershipMode,
    partyId: body.partyId,
    movementId: moved.movementId,
    productId: body.productId,
    quantity: qty,
    locationId: body.locationId,
    postsInventory: true,
    postsFinancial: false,
    notes: body.notes ?? null,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'DispatchCustody',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'CustodyDispatched',
    domainCode: DOMAIN,
    aggregateType: 'CUSTODY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CUSTODY_DISPATCH',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}

/**
 * Inward custody: receive processed company materials back, or receive customer-owned
 * materials into custodial balance (never becomes company-owned).
 */
export async function receiveCustodyCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CustodyMovementInput
): Promise<Record<string, unknown>> {
  await assertMfgActor(client, ctx, body.companyId, body.momentId, 'ReceiveCustody', [
    'PERM-INV-MOVE',
  ]);
  await assertActiveLocation(client, body.companyId, body.locationId);
  await assertProduct(client, body.companyId, body.productId);
  await assertParty(client, body.companyId, body.partyId);
  const qty = parseQuantityDecimal(body.quantity, { field: 'quantity' });
  if (Number(qty) <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Custody quantity must be positive.', 400, {
      reasonCode: 'CUSTODY_QTY_INVALID',
    });
  }
  const batchId = body.productionBatchId?.trim() || randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const sourceLineId = randomUUID();
  const isCustomerOwned = body.ownershipMode === 'CUSTOMER_OWNED';

  const moved = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    movementType: 'CUSTODY_RECEIPT',
    productId: body.productId,
    locationId: body.locationId,
    quantity: qty,
    uomId: body.uomId,
    businessEffectiveOn: effectiveOn,
    actorUserId: ctx.userId,
    ownerKind: isCustomerOwned ? 'CUSTOMER' : 'COMPANY',
    ownerPartyId: isCustomerOwned ? body.partyId : null,
    custodianKind: 'COMPANY',
    custodianPartyId: null,
    sourceDocumentType: isCustomerOwned ? 'CUSTOMER_JOB_WORK' : 'PROCESSOR_JOB_WORK',
    sourceDocumentId: batchId,
    sourceLineId,
    valuationStatus: 'QUANTITY_ONLY',
    idempotencyKey: `mfg-custody-in:${batchId}:${body.productId}:${sourceLineId}`,
  });

  // Company-owned processor returns get UNKNOWN layers (no invented processing valuation).
  if (!isCustomerOwned) {
    await client.query(
      `INSERT INTO biz.cost_layer (
         cost_layer_id, company_id, product_id, location_id, owner_kind,
         original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
         source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',
         $6, now(), $7, $8, $8
       )`,
      [randomUUID(), body.companyId, body.productId, body.locationId, qty, moved.movementId, Date.now(), ctx.userId]
    );
  }

  const snapshot = {
    commandId: 'ReceiveCustody' as const,
    companyId: body.companyId,
    momentId: body.momentId,
    productionBatchId: batchId,
    ownershipMode: body.ownershipMode,
    partyId: body.partyId,
    movementId: moved.movementId,
    productId: body.productId,
    quantity: qty,
    locationId: body.locationId,
    postsInventory: true,
    postsFinancial: false,
    notes: body.notes ?? null,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ReceiveCustody',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'CustodyReceived',
    domainCode: DOMAIN,
    aggregateType: 'CUSTODY_MOVEMENT',
    aggregateId: moved.movementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CUSTODY_RECEIPT',
    auditResourceType: 'INVENTORY_MOVEMENT',
    auditResourceId: moved.movementId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}
