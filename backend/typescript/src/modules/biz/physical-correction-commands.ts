/**
 * AMD-INT-001 / C5 — CorrectPhysicalMovement.
 * Reverse then replace one eligible movement. Blocks unsafe downstream dependencies.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode, parseMoneyDecimal, parseQuantityDecimal } from './decimal';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { persistBalancedJournalEntry, type JournalLineInput } from './journal-foundation';
import { appendInventoryMovement, type InventoryMovementType } from './inventory-ledger';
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
}

function negateQty(qty: string): string {
  if (qty.startsWith('-')) return qty.slice(1);
  return `-${qty}`;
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
    source_document_id: string | null;
    business_effective_on: string;
  }>(
    `SELECT movement_id, company_id, moment_id, movement_type, product_id::text, location_id::text,
            quantity::text, uom_id::text, condition_code, valuation_status,
            source_document_id::text, business_effective_on::text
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

  if (UNSAFE_TYPES.has(original.movement_type) || !REPLACEABLE.has(original.movement_type)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Movement has a dependency that cannot be corrected in place.',
      400,
      { reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY', movementType: original.movement_type }
    );
  }

  const existing = await client.query(
    `SELECT 1 FROM biz.physical_movement_correction WHERE original_movement_id = $1`,
    [original.movement_id]
  );
  if (existing.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Movement is already corrected.', 409, {
      reasonCode: 'ALREADY_CORRECTED',
    });
  }

  const layer = await client.query<{
    cost_layer_id: string;
    consumed_qty: string;
    original_qty: string;
    unit_cost_base: string | null;
    currency_code: string | null;
    cost_status: string;
  }>(
    `SELECT cost_layer_id, consumed_qty::text, original_qty::text, unit_cost_base::text,
            currency_code, cost_status
     FROM biz.cost_layer
     WHERE source_movement_id = $1
     FOR UPDATE`,
    [original.movement_id]
  );
  if (layer.rows[0] && Number(layer.rows[0].consumed_qty) > 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Later consumption makes this movement unsafe to reverse.',
      400,
      { reasonCode: 'BLOCKED_DOWNSTREAM_CONSUMPTION' }
    );
  }

  const matched = await client.query(
    `SELECT 1 FROM biz.acquisition_recognition
     WHERE source_movement_id = $1 AND company_id = $2
       AND (matched_qty > 0 OR matched_amount > 0 OR status = 'MATCHED')`,
    [original.movement_id, body.companyId]
  );
  if (matched.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Matched acquisition must be unmatched before physical correction.',
      400,
      { reasonCode: 'BLOCKED_MATCHED_ACQUISITION' }
    );
  }

  const replacementAbs = parseQuantityDecimal(body.replacementQuantity, { field: 'replacementQuantity' });
  const originalNegative = original.quantity.startsWith('-');
  const replacementQty = originalNegative ? `-${replacementAbs}` : replacementAbs;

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
    valuationStatus: original.valuation_status as 'QUANTITY_ONLY' | 'UNKNOWN_COST' | 'KNOWN_COST_PENDING' | 'JOURNAL_BACKED',
    correctionOfMovementId: original.movement_id,
    idempotencyKey: `corr-rev:${original.movement_id}`,
  });

  if (layer.rows[0]) {
    await client.query(
      `UPDATE biz.cost_layer
       SET remaining_qty = 0, updated_at = now(), updated_by_user_id = $2, version = version + 1
       WHERE cost_layer_id = $1 AND consumed_qty = 0`,
      [layer.rows[0].cost_layer_id, ctx.userId]
    );
  }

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
  if (needsFinance && reversalIds.length === 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal-backed movement has no reversible journal.', 400, {
      reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY',
    });
  }

  await client.query(
    `UPDATE biz.acquisition_recognition
     SET status = 'CORRECTED', updated_at = now(), updated_by_user_id = $2, version = version + 1
     WHERE source_movement_id = $1 AND company_id = $3 AND status <> 'VOID'`,
    [original.movement_id, ctx.userId, body.companyId]
  );

  let replacementAmount: string | null = null;
  let currencyCode: string | null = null;
  if (needsFinance) {
    currencyCode = assertIsoCurrencyCode(body.currencyCode ?? access.company.baseCurrencyCode);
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
    valuationStatus: needsFinance ? 'JOURNAL_BACKED' : (original.valuation_status as 'UNKNOWN_COST'),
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
      if (original.movement_type === 'PURCHASE_RECEIPT') {
        const supplier = await client.query<{ supplier_party_id: string }>(
          `SELECT supplier_party_id::text FROM biz.acquisition_recognition
           WHERE source_movement_id = $1 AND company_id = $2
           ORDER BY created_at DESC LIMIT 1`,
          [original.movement_id, body.companyId]
        );
        const partyId = supplier.rows[0]?.supplier_party_id;
        if (!partyId) {
          throw new AppError(ErrorCode.VALIDATION_FAILED, 'Receipt correction lacks supplier evidence.', 400, {
            reasonCode: 'BLOCKED_UNSAFE_DEPENDENCY',
          });
        }
        const grni = await postGrniReceipt(client, {
          companyId: body.companyId,
          momentId: original.moment_id,
          movementId: replacement.movementId,
          supplierPartyId: partyId,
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
        await enableCompanyAccounts(client, {
          companyId: body.companyId,
          accountCodes: ['INVENTORY', 'EQUITY'],
          actorUserId: ctx.userId,
        });
        await assertJournalAccountEligible(client, body.companyId, 'INVENTORY');
        await assertJournalAccountEligible(client, body.companyId, 'EQUITY');
        const posted = await persistBalancedJournalEntry(client, {
          companyId: body.companyId,
          momentId: original.moment_id,
          businessEffectiveOn: original.business_effective_on,
          baseCurrencyCode: currencyCode,
          sourceCommandId: `CorrectPhysicalMovement:${replacement.movementId}:REPLACE`,
          sourceDocumentType: 'PHYSICAL_CORRECTION_REPLACEMENT',
          sourceDocumentId: replacement.movementId,
          memo: 'Replacement opening inventory',
          lines: [
            { accountCode: 'INVENTORY', debitBase: replacementAmount, creditBase: '0' },
            { accountCode: 'EQUITY', debitBase: '0', creditBase: replacementAmount },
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
  const lines = await client.query<{
    account_code: string;
    debit_base: string;
    credit_base: string;
    party_id: string | null;
  }>(
    // trim_scale: stored NUMERIC(19,4) -> exact value at minimal scale (e.g. 1000.0000 -> 1000).
    `SELECT account_code, trim_scale(debit_base)::text, trim_scale(credit_base)::text, party_id::text
       FROM biz.journal_line WHERE journal_entry_id = $1`,
    [args.journalEntryId]
  );
  const reversing: JournalLineInput[] = lines.rows.map((l) => ({
    accountCode: l.account_code,
    debitBase: l.credit_base,
    creditBase: l.debit_base,
    partyId: l.party_id,
    lineMemo: `REVERSAL ${args.reason}`,
  }));
  const posted = await persistBalancedJournalEntry(client, {
    companyId: args.companyId,
    momentId: header.moment_id,
    businessEffectiveOn: header.business_effective_on,
    baseCurrencyCode: header.base_currency_code.trim(),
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
