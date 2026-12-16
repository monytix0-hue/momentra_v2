/**
 * AMD-INT-001 / C5 — CorrectPhysicalMovement.
 * Reverse then replace one eligible movement atomically.
 * Enforces all dependency guards before any mutation; restores exact original FIFO
 * layers on eligible issue corrections; rolls back atomically on any failure.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertIsoCurrencyCode,
  normalizeStoredMoneyDecimal,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from './decimal';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { persistBalancedJournalEntry, type JournalLineInput } from './journal-foundation';
import { appendInventoryMovement, type InventoryMovementType } from './inventory-ledger';
import { consumeFifoLayers } from './fifo-allocation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import { postGrniReceipt } from './acquisition-commands';

const DOMAIN = 'BUSINESS';

const UNSAFE_TYPES = new Set([
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'IN_TRANSIT',
  'CUSTODY_DISPATCH',
  'CUSTODY_RECEIPT',
  'SALE_ISSUE',
  'PRODUCTION_CONSUME',
  'PRODUCTION_OUTPUT',
  'PACK_CONVERSION_OUT',
  'PACK_CONVERSION_IN',
  'REWORK',
  'RETURN_IN',
  'RETURN_OUT',
  'UNUSED_RETURN',
  'CORRECTION',
]);

const REPLACEABLE = new Set(['PURCHASE_RECEIPT', 'OPENING', 'ADJUSTMENT']);

export const P_PHYSICAL_CORRECTION_COMMANDS = ['CorrectPhysicalMovement'] as const;

export interface CorrectPhysicalMovementInput {
  companyId: string;
  movementId: string;
  reasonCode: string;
  replacementQuantity: string | number;
  replacementAmount?: string | number | null;
  currencyCode?: string | null;
  expectedSourceVersion?: number | null;
}

function negateQty(qty: string): string {
  const trimmed = qty.trim();
  if (trimmed.startsWith('-')) return trimmed.slice(1);
  return `-${trimmed}`;
}

function qtyToMicros(qty: string): bigint {
  const trimmed = qty.trim();
  const neg = trimmed.startsWith('-');
  const abs = neg ? trimmed.slice(1) : trimmed;
  const [w, f = ''] = abs.split('.');
  const micros = BigInt(w || '0') * 1_000_000n + BigInt(f.padEnd(6, '0').slice(0, 6));
  return neg ? -micros : micros;
}

export async function correctPhysicalMovementCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CorrectPhysicalMovementInput
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  if (!body.reasonCode?.trim()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Correction requires a reason.', 400, {
      reasonCode: 'CORRECTION_REASON_REQUIRED',
    });
  }

  // 1. Lock original movement row deterministically
  const mov = await client.query<{
    movement_id: string;
    company_id: string;
    moment_id: string;
    movement_type: string;
    product_id: string;
    location_id: string;
    quantity: string;
    uom_id: string;
    condition_code: string;
    valuation_status: string;
    source_document_type: string | null;
    source_document_id: string | null;
    business_effective_on: string;
  }>(
    `SELECT movement_id, company_id, moment_id, movement_type, product_id::text, location_id::text,
            quantity::text, uom_id::text, condition_code, valuation_status,
            source_document_type, source_document_id::text, business_effective_on::text
     FROM biz.inventory_movement
     WHERE movement_id = $1
     FOR UPDATE`,
    [body.movementId]
  );
  const original = mov.rows[0];
  if (!original || original.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Movement not found.', 404, {
      reasonCode: 'MOVEMENT_NOT_FOUND',
    });
  }

  const needsFinance = original.valuation_status === 'JOURNAL_BACKED';
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'CorrectPhysicalMovement',
    requiredPermissions: needsFinance ? ['PERM-INV-CORRECT', 'PERM-FIN-POST'] : ['PERM-INV-CORRECT'],
    resource: {
      companyId: body.companyId,
      momentId: original.moment_id,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  // 2. Movement type & unsafe dependency guard (transfers, returns, WIP, sales, custody, corrections)
  if (UNSAFE_TYPES.has(original.movement_type) || !REPLACEABLE.has(original.movement_type)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Movement has a dependency that cannot be corrected in place.',
      400,
      { reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY', movementType: original.movement_type }
    );
  }

  // 3. Duplicate reversal guard
  const existing = await client.query(
    `SELECT 1 FROM biz.physical_movement_correction WHERE original_movement_id = $1`,
    [original.movement_id]
  );
  if (existing.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Movement is already corrected.', 409, {
      reasonCode: 'ALREADY_CORRECTED',
    });
  }

  // 4. Child return / downstream movement references guard
  const childReturn = await client.query<{ movement_type: string }>(
    `SELECT movement_type FROM biz.inventory_movement
     WHERE company_id = $1 AND source_document_id = $2::uuid
       AND movement_type IN ('RETURN_IN', 'RETURN_OUT', 'TRANSFER_OUT', 'PRODUCTION_CONSUME')
     LIMIT 1`,
    [body.companyId, original.movement_id]
  );
  if (childReturn.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Downstream return/transfer/production movement blocks physical correction.',
      400,
      { reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY', childMovementType: childReturn.rows[0].movement_type }
    );
  }

  // 5. Lock cost layer (inbound) and balance row
  const layerRes = await client.query<{
    cost_layer_id: string;
    consumed_qty: string;
    original_qty: string;
    remaining_qty: string;
    unit_cost_base: string | null;
    currency_code: string | null;
    cost_status: string;
    source_transfer_id: string | null;
    return_of_cost_layer_id: string | null;
    version: number;
  }>(
    `SELECT cost_layer_id, consumed_qty::text, original_qty::text, remaining_qty::text,
            unit_cost_base::text, currency_code, cost_status,
            source_transfer_id::text, return_of_cost_layer_id::text, version
     FROM biz.cost_layer
     WHERE source_movement_id = $1
     FOR UPDATE`,
    [original.movement_id]
  );
  const layer = layerRes.rows[0] ?? null;

  const balRes = await client.query<{ on_hand_qty: string; reserved_qty: string; version: number }>(
    `SELECT on_hand_qty::text, reserved_qty::text, version
     FROM biz.inventory_balance
     WHERE company_id = $1 AND product_id = $2 AND location_id = $3
     FOR UPDATE`,
    [body.companyId, original.product_id, original.location_id]
  );
  const balance = balRes.rows[0] ?? null;

  // 6. Stale source version check (when caller supplies expectedSourceVersion)
  if (body.expectedSourceVersion != null) {
    const actualVersion = layer ? Number(layer.version) : balance ? Number(balance.version) : 1;
    if (Number(body.expectedSourceVersion) !== actualVersion) {
      throw new AppError(
        ErrorCode.VERSION_CONFLICT,
        `Stale source version: expected ${body.expectedSourceVersion}, actual ${actualVersion}.`,
        409,
        {
          reasonCode: 'STALE_SOURCE_VERSION',
          expectedSourceVersion: body.expectedSourceVersion,
          actualVersion,
        }
      );
    }
  }

  if (layer?.source_transfer_id) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Transfer-derived cost layer cannot be corrected in place.',
      400,
      { reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY', dependency: 'TRANSFER' }
    );
  }
  if (layer?.return_of_cost_layer_id) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Return-derived cost layer cannot be corrected in place.',
      400,
      { reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY', dependency: 'RETURN' }
    );
  }

  // 7. Downstream FIFO consumption guard
  if (layer && qtyToMicros(layer.consumed_qty) > 0n) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Later consumption makes this movement unsafe to reverse.',
      400,
      { reasonCode: 'BLOCKED_DOWNSTREAM_CONSUMPTION' }
    );
  }

  // 8. Validate replacement quantity & amount inputs BEFORE any mutation
  const replacementAbs = parseQuantityDecimal(body.replacementQuantity, { field: 'replacementQuantity' });
  const originalNegative = original.quantity.trim().startsWith('-');
  const replacementQty = originalNegative ? `-${replacementAbs}` : replacementAbs;

  // 9. Active reservation dependency guard (inbound receipts/openings/surplus)
  if (!originalNegative && balance) {
    const activeRes = await client.query<{ reserved_open: string }>(
      `SELECT COALESCE(SUM(quantity - consumed_qty - released_qty), 0)::text AS reserved_open
       FROM biz.stock_reservation
       WHERE company_id = $1 AND product_id = $2 AND location_id = $3
         AND status IN ('ACTIVE', 'RESERVED', 'PARTIALLY_CONSUMED')`,
      [body.companyId, original.product_id, original.location_id]
    );
    const openReserved = qtyToMicros(activeRes.rows[0]?.reserved_open ?? '0');
    const balReserved = qtyToMicros(balance.reserved_qty);
    const effectiveReserved = openReserved > balReserved ? openReserved : balReserved;
    if (effectiveReserved > 0n) {
      const onHand = qtyToMicros(balance.on_hand_qty);
      const origQ = qtyToMicros(original.quantity);
      const repQ = qtyToMicros(replacementAbs);
      if (onHand - origQ < effectiveReserved || onHand - origQ + repQ < effectiveReserved) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Active stock reservation depends on this receipt and blocks physical correction.',
          400,
          { reasonCode: 'BLOCKED_ACTIVE_RESERVATION' }
        );
      }
    }
  }

  // 10. Acquisition / Pending Receipt / GRNI / Price-Adjustment dependency guards
  const pendingClear = await client.query(
    `SELECT 1 FROM biz.journal_entry
     WHERE company_id = $1 AND source_document_type = 'PENDING_RECEIPT_CLEAR'
       AND source_command_id = $2
     LIMIT 1`,
    [body.companyId, `ReceiveGoods:${original.movement_id}:IBR`]
  );
  if (original.source_document_type === 'PENDING_RECEIPT_CLEAR' || pendingClear.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Receipt linked to an Inventory Pending Receipt recognition cannot be corrected in place.',
      400,
      { reasonCode: 'BLOCKED_PENDING_RECEIPT_DEPENDENCY' }
    );
  }
  const recs = await client.query<{
    recognition_id: string;
    recognition_kind: string;
    supplier_party_id: string;
    matched_qty: string;
    matched_amount: string;
    status: string;
  }>(
    `SELECT recognition_id::text, recognition_kind, supplier_party_id::text,
            matched_qty::text, matched_amount::text, status
     FROM biz.acquisition_recognition
     WHERE company_id = $1
       AND (
         source_movement_id = $2::uuid
         OR ($3::uuid IS NOT NULL AND cost_layer_id = $3::uuid)
         OR ($4::uuid IS NOT NULL AND recognition_id = $4::uuid)
       )
     FOR UPDATE`,
    [body.companyId, original.movement_id, layer?.cost_layer_id ?? null, original.source_document_id]
  );
  const recIds = recs.rows.map((r) => r.recognition_id);

  // Price-adjustment dependency guard
  const priceAdj = await client.query(
    `SELECT 1 FROM biz.acquisition_price_adjustment
     WHERE company_id = $1
       AND (source_movement_id = $2::uuid OR ($3::uuid[] IS NOT NULL AND recognition_id = ANY($3::uuid[])))
     LIMIT 1`,
    [body.companyId, original.movement_id, recIds.length > 0 ? recIds : null]
  );
  if (priceAdj.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Acquisition price adjustment dependency blocks physical correction.',
      400,
      { reasonCode: 'BLOCKED_PRICE_ADJUSTMENT_DEPENDENCY' }
    );
  }

  for (const r of recs.rows) {
    if (r.recognition_kind === 'PENDING_RECEIPT') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Pending receipt acquisition dependency blocks physical correction.',
        400,
        { reasonCode: 'BLOCKED_PENDING_RECEIPT_DEPENDENCY', recognitionId: r.recognition_id }
      );
    }
    if (
      qtyToMicros(r.matched_qty) > 0n ||
      Number(r.matched_amount) > 0 ||
      r.status === 'MATCHED' ||
      r.status === 'PARTIAL' ||
      r.status === 'PARTIALLY_MATCHED'
    ) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Matched or partially matched acquisition must be unmatched before physical correction.',
        400,
        { reasonCode: 'BLOCKED_MATCHED_ACQUISITION', recognitionId: r.recognition_id, status: r.status }
      );
    }
    if (r.status !== 'OPEN') {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Acquisition recognition is not in an open reversible state.',
        400,
        { reasonCode: 'BLOCKED_GRNI_DEPENDENCY', recognitionId: r.recognition_id, status: r.status }
      );
    }
  }

  // 11. Check reversible journals & supplier evidence BEFORE mutating
  const journals = await client.query<{ journal_entry_id: string }>(
    `SELECT journal_entry_id
     FROM biz.journal_entry
     WHERE company_id = $1 AND status = 'POSTED'
       AND reversal_of_journal_entry_id IS NULL
       AND (
         source_document_id = $2::uuid
         OR ($3::uuid IS NOT NULL AND source_document_id = $3::uuid)
       )
       AND NOT EXISTS (
         SELECT 1 FROM biz.journal_entry rev
         WHERE rev.reversal_of_journal_entry_id = biz.journal_entry.journal_entry_id
       )`,
    [body.companyId, original.movement_id, original.source_document_id]
  );
  if (needsFinance && journals.rows.length === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal-backed movement has no reversible journal.', 400, {
      reasonCode: 'BLOCKED_JOURNAL_DEPENDENCY',
    });
  }

  let supplierPartyId: string | null = null;
  if (!originalNegative && needsFinance && original.movement_type === 'PURCHASE_RECEIPT') {
    supplierPartyId = recs.rows[0]?.supplier_party_id ?? null;
    if (!supplierPartyId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Receipt correction lacks supplier evidence.', 400, {
        reasonCode: 'BLOCKED_GRNI_DEPENDENCY',
      });
    }
  }

  // For journal-backed inbound replacements, require explicit replacementAmount (issues derive FIFO cost automatically)
  let replacementAmount: string | null = null;
  let currencyCode: string | null = null;
  if (needsFinance) {
    currencyCode = assertIsoCurrencyCode(body.currencyCode ?? access.company.baseCurrencyCode);
    if (!originalNegative) {
      if (body.replacementAmount == null) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal-backed replacement requires an amount.', 400, {
          reasonCode: 'REPLACEMENT_AMOUNT_REQUIRED',
        });
      }
      replacementAmount = parseMoneyDecimal(body.replacementAmount, currencyCode, {
        allowZero: false,
        field: 'replacementAmount',
      });
    }
  }

  // 12. Eligible issue FIFO consumptions check (if original was a negative ADJUSTMENT issue)
  const restoredLayers: Array<{
    costLayerId: string;
    restoredQty: string;
    unitCostBase: string | null;
    restoredCostBase: string | null;
  }> = [];
  if (originalNegative) {
    const consumptions = await client.query<{
      cost_consumption_id: string;
      cost_layer_id: string;
      quantity: string;
      cost_base: string | null;
    }>(
      `SELECT cost_consumption_id, cost_layer_id::text, quantity::text, cost_base::text
       FROM biz.cost_consumption
       WHERE company_id = $1 AND movement_id = $2
       ORDER BY created_at ASC`,
      [body.companyId, original.movement_id]
    );
    for (const cc of consumptions.rows) {
      const upd = await client.query<{ unit_cost_base: string | null }>(
        `UPDATE biz.cost_layer
         SET remaining_qty = remaining_qty + $2::numeric,
             consumed_qty = GREATEST(0, consumed_qty - $2::numeric),
             updated_at = now(),
             updated_by_user_id = $3,
             version = version + 1
         WHERE cost_layer_id = $1 AND company_id = $4
         RETURNING unit_cost_base::text`,
        [cc.cost_layer_id, cc.quantity, ctx.userId, body.companyId]
      );
      restoredLayers.push({
        costLayerId: cc.cost_layer_id,
        restoredQty: cc.quantity,
        unitCostBase: upd.rows[0]?.unit_cost_base ?? null,
        restoredCostBase: cc.cost_base,
      });
    }
  }

  // 13. Append reversal movement
  const reverse = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: original.moment_id,
    movementType: 'CORRECTION',
    productId: original.product_id,
    locationId: original.location_id,
    quantity: negateQty(original.quantity),
    uomId: original.uom_id,
    conditionCode: original.condition_code as 'USABLE' | 'DAMAGED' | 'REJECTED',
    businessEffectiveOn: original.business_effective_on,
    actorUserId: ctx.userId,
    sourceDocumentType: 'PHYSICAL_CORRECTION',
    sourceDocumentId: original.movement_id,
    sourceLineId: randomUUID(),
    valuationStatus: original.valuation_status as
      | 'QUANTITY_ONLY'
      | 'UNKNOWN_COST'
      | 'KNOWN_COST_PENDING'
      | 'JOURNAL_BACKED',
    correctionOfMovementId: original.movement_id,
    idempotencyKey: `corr-rev:${original.movement_id}`,
  });

  if (layer) {
    await client.query(
      `UPDATE biz.cost_layer
       SET remaining_qty = 0, updated_at = now(), updated_by_user_id = $2, version = version + 1
       WHERE cost_layer_id = $1 AND consumed_qty = 0`,
      [layer.cost_layer_id, ctx.userId]
    );
  }

  // 14. Reverse original journals atomically
  const reversalIds: string[] = [];
  for (const je of journals.rows) {
    reversalIds.push(
      await reverseJournal(client, {
        companyId: body.companyId,
        journalEntryId: je.journal_entry_id,
        actorUserId: ctx.userId,
        reason: body.reasonCode,
      })
    );
  }

  await client.query(
    `UPDATE biz.acquisition_recognition
     SET status = 'CORRECTED', updated_at = now(), updated_by_user_id = $2, version = version + 1
     WHERE source_movement_id = $1 AND company_id = $3 AND status <> 'VOID'`,
    [original.movement_id, ctx.userId, body.companyId]
  );

  // 15. Append replacement movement (if this fails, PostgreSQL rolls back the entire transaction)
  const replacement = await appendInventoryMovement(client, {
    companyId: body.companyId,
    momentId: original.moment_id,
    movementType: original.movement_type as InventoryMovementType,
    productId: original.product_id,
    locationId: original.location_id,
    quantity: replacementQty,
    uomId: original.uom_id,
    conditionCode: original.condition_code as 'USABLE' | 'DAMAGED' | 'REJECTED',
    businessEffectiveOn: original.business_effective_on,
    actorUserId: ctx.userId,
    sourceDocumentType: 'PHYSICAL_CORRECTION_REPLACEMENT',
    sourceDocumentId: original.movement_id,
    sourceLineId: randomUUID(),
    valuationStatus: needsFinance
      ? 'JOURNAL_BACKED'
      : (original.valuation_status as 'QUANTITY_ONLY' | 'UNKNOWN_COST' | 'KNOWN_COST_PENDING'),
    idempotencyKey: `corr-rep:${original.movement_id}`,
  });

  let replacementJournalId: string | null = null;
  let replacementRecognitionId: string | null = null;
  if (!originalNegative) {
    const costLayerId = randomUUID();
    if (needsFinance && replacementAmount && currencyCode) {
      const unit = await client.query<{ unit_cost: string }>(
        `SELECT round(($1::numeric / $2::numeric), 4)::text AS unit_cost`,
        [replacementAmount, replacementAbs]
      );
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
         ) VALUES ($1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,$6::numeric,$7,'KNOWN',$8,now(),$9,$10,$10)`,
        [
          costLayerId,
          body.companyId,
          original.product_id,
          original.location_id,
          replacementAbs,
          unit.rows[0]!.unit_cost,
          currencyCode,
          replacement.movementId,
          Date.now(),
          ctx.userId,
        ]
      );
      if (original.movement_type === 'PURCHASE_RECEIPT' && supplierPartyId) {
        const grni = await postGrniReceipt(client, {
          companyId: body.companyId,
          momentId: original.moment_id,
          movementId: replacement.movementId,
          supplierPartyId,
          productId: original.product_id,
          uomId: original.uom_id,
          quantity: replacementAbs,
          amount: replacementAmount,
          currencyCode,
          businessEffectiveOn: original.business_effective_on,
          costLayerId,
          actorUserId: ctx.userId,
        });
        replacementJournalId = grni.journalEntryId;
        replacementRecognitionId = grni.recognitionId;
      } else {
        const creditAccount = original.movement_type === 'ADJUSTMENT' ? 'INVENTORY_GAIN' : 'EQUITY';
        await enableCompanyAccounts(client, {
          companyId: body.companyId,
          accountCodes: ['INVENTORY', creditAccount],
          actorUserId: ctx.userId,
        });
        await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
        await assertJournalAccountEligible(client, body.companyId, creditAccount);
        const posted = await persistBalancedJournalEntry(client, {
          companyId: body.companyId,
          momentId: original.moment_id,
          businessEffectiveOn: original.business_effective_on,
          baseCurrencyCode: currencyCode,
          sourceCommandId: `CorrectPhysicalMovement:${replacement.movementId}:REPLACE`,
          sourceDocumentType: 'PHYSICAL_CORRECTION_REPLACEMENT',
          sourceDocumentId: replacement.movementId,
          memo:
            creditAccount === 'INVENTORY_GAIN'
              ? 'Replacement inventory gain adjustment'
              : 'Replacement opening inventory',
          lines: [
            { accountCode: 'INVENTORY', debitBase: replacementAmount, creditBase: '0' },
            { accountCode: creditAccount, debitBase: '0', creditBase: replacementAmount },
          ],
          actorUserId: ctx.userId,
        });
        replacementJournalId = posted.journalEntryId;
      }
    } else {
      await client.query(
        `INSERT INTO biz.cost_layer (
           cost_layer_id, company_id, product_id, location_id, owner_kind,
           original_qty, remaining_qty, unit_cost_base, currency_code, cost_status,
           source_movement_id, received_at, fifo_seq, created_by_user_id, updated_by_user_id
         ) VALUES ($1,$2,$3,$4,'COMPANY',$5::numeric,$5::numeric,NULL,NULL,'UNKNOWN_COST',$6,now(),$7,$8,$8)`,
        [
          costLayerId,
          body.companyId,
          original.product_id,
          original.location_id,
          replacementAbs,
          replacement.movementId,
          Date.now(),
          ctx.userId,
        ]
      );
    }
  } else {
    // Eligible negative issue replacement: allocate FIFO cleanly and post INVENTORY_LOSS if journal-backed
    const fifo = await consumeFifoLayers(client, {
      companyId: body.companyId,
      productId: original.product_id,
      locationId: original.location_id,
      quantity: replacementAbs,
      movementId: replacement.movementId,
      actorUserId: ctx.userId,
      unknownCostAcknowledged: !needsFinance,
    });
    if (needsFinance) {
      if (!fifo.fullyCosted || !fifo.totalCostBase || !fifo.currencyCode) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Replacement issue lacks known FIFO cost.', 400, {
          reasonCode: 'UNKNOWN_COST_ADJUSTMENT_BLOCKED',
        });
      }
      await enableCompanyAccounts(client, {
        companyId: body.companyId,
        accountCodes: ['INVENTORY', 'INVENTORY_LOSS'],
        actorUserId: ctx.userId,
      });
      await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
      await assertJournalAccountEligible(client, body.companyId, 'INVENTORY_LOSS');
      const posted = await persistBalancedJournalEntry(client, {
        companyId: body.companyId,
        momentId: original.moment_id,
        businessEffectiveOn: original.business_effective_on,
        baseCurrencyCode: fifo.currencyCode,
        sourceCommandId: `CorrectPhysicalMovement:${replacement.movementId}:REPLACE_LOSS`,
        sourceDocumentType: 'PHYSICAL_CORRECTION_REPLACEMENT',
        sourceDocumentId: replacement.movementId,
        memo: `Replacement inventory loss (${body.reasonCode.trim()})`,
        lines: [
          { accountCode: 'INVENTORY_LOSS', debitBase: fifo.totalCostBase, creditBase: '0' },
          { accountCode: 'INVENTORY', debitBase: '0', creditBase: fifo.totalCostBase },
        ],
        actorUserId: ctx.userId,
      });
      replacementJournalId = posted.journalEntryId;
    }
  }

  const correctionId = randomUUID();
  await client.query(
    `INSERT INTO biz.physical_movement_correction (
       correction_id, company_id, original_movement_id, reverse_movement_id,
       replacement_movement_id, reason_code, status, journal_entry_id, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,$6,'POSTED',$7,$8)`,
    [
      correctionId,
      body.companyId,
      original.movement_id,
      reverse.movementId,
      replacement.movementId,
      body.reasonCode.trim(),
      replacementJournalId,
      ctx.userId,
    ]
  );

  const snapshot = {
    commandId: 'CorrectPhysicalMovement',
    correctionId,
    companyId: body.companyId,
    momentId: original.moment_id,
    originalMovementId: original.movement_id,
    reverseMovementId: reverse.movementId,
    replacementMovementId: replacement.movementId,
    reversalJournalIds: reversalIds,
    replacementJournalId,
    replacementRecognitionId,
    restoredLayers,
    reasonCode: body.reasonCode.trim(),
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'CorrectPhysicalMovement',
    companyId: body.companyId,
    momentId: original.moment_id,
    eventName: 'PhysicalMovementCorrected',
    domainCode: DOMAIN,
    aggregateType: 'PHYSICAL_MOVEMENT_CORRECTION',
    aggregateId: correctionId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CORRECT_PHYSICAL_MOVEMENT',
    auditResourceType: 'PHYSICAL_MOVEMENT_CORRECTION',
    auditResourceId: correctionId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}

async function reverseJournal(
  client: PoolClient,
  args: { companyId: string; journalEntryId: string; actorUserId: string; reason: string }
): Promise<string> {
  const entry = await client.query<{
    moment_id: string | null;
    business_effective_on: string;
    base_currency_code: string;
  }>(
    `SELECT moment_id::text, business_effective_on::text, base_currency_code
     FROM biz.journal_entry WHERE journal_entry_id = $1 AND company_id = $2`,
    [args.journalEntryId, args.companyId]
  );
  const header = entry.rows[0];
  if (!header) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Journal not found.', 404, {
      reasonCode: 'JOURNAL_NOT_FOUND',
    });
  }
  const baseCurrency = header.base_currency_code.trim();
  const lines = await client.query<{
    account_code: string;
    debit_base: string;
    credit_base: string;
    party_id: string | null;
  }>(
    `SELECT account_code, debit_base::text AS debit_base, credit_base::text AS credit_base, party_id::text
       FROM biz.journal_line WHERE journal_entry_id = $1`,
    [args.journalEntryId]
  );
  const reversing: JournalLineInput[] = lines.rows.map((l) => ({
    accountCode: l.account_code,
    debitBase: normalizeStoredMoneyDecimal(l.credit_base, baseCurrency, { allowZero: true, field: 'credit_base' }),
    creditBase: normalizeStoredMoneyDecimal(l.debit_base, baseCurrency, { allowZero: true, field: 'debit_base' }),
    partyId: l.party_id,
    lineMemo: `REVERSAL ${args.reason}`,
  }));
  const posted = await persistBalancedJournalEntry(client, {
    companyId: args.companyId,
    momentId: header.moment_id,
    businessEffectiveOn: header.business_effective_on,
    baseCurrencyCode: baseCurrency,
    sourceCommandId: `CorrectPhysicalMovement:${args.journalEntryId}:REV`,
    sourceDocumentType: 'PHYSICAL_CORRECTION_REVERSAL',
    sourceDocumentId: args.journalEntryId,
    reversalOfJournalEntryId: args.journalEntryId,
    memo: `Reverse ${args.journalEntryId}`,
    lines: reversing,
    actorUserId: args.actorUserId,
  });
  return posted.journalEntryId;
}
