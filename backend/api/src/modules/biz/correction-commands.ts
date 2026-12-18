/**
 * AMD-FIN-002 / F-P37 — CorrectOrReversePostedRecord (finance-only, append-only).
 * Inventory-dependent corrections remain blocked until P4.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { parseMoneyDecimal } from './decimal';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import type { CorrectOrReversePostedRecordInput } from './schemas';

export const P37_CORRECTION_COMMANDS = ['CorrectOrReversePostedRecord'] as const;
export type P37CorrectionCommand = (typeof P37_CORRECTION_COMMANDS)[number];

const DOMAIN = 'BUSINESS';

function addMoney(a: string, b: string): string {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const neg = v.startsWith('-');
    const raw = neg ? v.slice(1) : v;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const sum = toInt(a) + toInt(b);
  const neg = sum < 0n;
  const abs = neg ? -sum : sum;
  const s = abs.toString().padStart(scale + 1, '0');
  const out = `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg ? `-${out}` : out;
}

/** Strip trailing fractional zeros from Postgres numeric::text (e.g. 20000.0000 → 20000.00). */
function normalizeDbMoney(raw: string, currencyCode: string): string {
  const trimmed = raw.trim();
  if (!trimmed.includes('.')) {
    return parseMoneyDecimal(trimmed, currencyCode, { allowZero: true, field: 'amount' });
  }
  const [whole, frac = ''] = trimmed.split('.');
  const stripped = frac.replace(/0+$/, '');
  const compact = stripped.length ? `${whole}.${stripped}` : whole;
  return parseMoneyDecimal(compact, currencyCode, { allowZero: true, field: 'amount' });
}

function compareMoney(a: string, b: string): number {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const neg = v.startsWith('-');
    const raw = neg ? v.slice(1) : v;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const d = toInt(a) - toInt(b);
  return d === 0n ? 0 : d > 0n ? 1 : -1;
}

async function reverseJournalEntry(
  client: PoolClient,
  ctx: RequestContext,
  args: {
    companyId: string;
    originalJournalEntryId: string;
    correctionId: string;
    reason: string;
  }
): Promise<string> {
  const existing = await client.query<{ correction_id: string }>(
    `SELECT correction_id FROM biz.correction_record
     WHERE company_id = $1 AND original_journal_entry_id = $2`,
    [args.companyId, args.originalJournalEntryId]
  );
  if (existing.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Journal entry already reversed.', 409, {
      reasonCode: 'DUPLICATE_REVERSAL',
      correctionId: existing.rows[0].correction_id,
    });
  }

  const je = await client.query<{
    journal_entry_id: string;
    company_id: string;
    moment_id: string | null;
    business_effective_on: string;
    base_currency_code: string;
    status: string;
    source_document_type: string | null;
  }>(
    `SELECT journal_entry_id, company_id, moment_id::text, business_effective_on::text,
            base_currency_code, status, source_document_type
     FROM biz.journal_entry
     WHERE journal_entry_id = $1
     FOR UPDATE`,
    [args.originalJournalEntryId]
  );
  const entry = je.rows[0];
  if (!entry || entry.company_id !== args.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Journal entry not found.', 404, {
      reasonCode: 'JOURNAL_NOT_FOUND',
    });
  }
  if (entry.status !== 'POSTED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only POSTED journals can be reversed.', 400, {
      reasonCode: 'JOURNAL_NOT_POSTED',
      status: entry.status,
    });
  }

  const lines = await client.query<{
    account_code: string;
    debit_base: string;
    credit_base: string;
    party_id: string | null;
    line_memo: string | null;
    txn_currency_code: string | null;
    debit_txn: string | null;
    credit_txn: string | null;
  }>(
    `SELECT account_code, debit_base::text, credit_base::text, party_id::text,
            line_memo, txn_currency_code, debit_txn::text, credit_txn::text
     FROM biz.journal_line
     WHERE journal_entry_id = $1
     ORDER BY journal_line_id`,
    [args.originalJournalEntryId]
  );
  if (lines.rows.length < 2) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal entry has insufficient lines.', 400, {
      reasonCode: 'JOURNAL_LINES_INCOMPLETE',
    });
  }

  const currency = entry.base_currency_code.trim();
  const reversingLines = lines.rows.map((l) => ({
    accountCode: l.account_code,
    debitBase: normalizeDbMoney(l.credit_base, currency),
    creditBase: normalizeDbMoney(l.debit_base, currency),
    partyId: l.party_id,
    lineMemo: `REVERSAL: ${l.line_memo ?? l.account_code}`,
    txnCurrencyCode: l.txn_currency_code,
    debitTxn: l.credit_txn,
    creditTxn: l.debit_txn,
  }));

  // Original journal rows are immutable (V113 JOURNAL_IMMUTABLE). Append reversal only.
  const priorReversal = await client.query<{ journal_entry_id: string }>(
    `SELECT journal_entry_id FROM biz.journal_entry
     WHERE company_id = $1 AND reversal_of_journal_entry_id = $2`,
    [args.companyId, args.originalJournalEntryId]
  );
  if (priorReversal.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Journal entry already reversed.', 409, {
      reasonCode: 'DUPLICATE_REVERSAL',
      reversalJournalEntryId: priorReversal.rows[0].journal_entry_id,
    });
  }

  const { journalEntryId: reversalJournalEntryId } = await persistBalancedJournalEntry(client, {
    companyId: args.companyId,
    momentId: entry.moment_id,
    businessEffectiveOn: entry.business_effective_on,
    baseCurrencyCode: entry.base_currency_code.trim(),
    sourceCommandId: `CorrectOrReversePostedRecord:${args.correctionId}`,
    sourceDocumentType: 'CORRECTION_REVERSAL',
    sourceDocumentId: args.correctionId,
    reversalOfJournalEntryId: args.originalJournalEntryId,
    memo: `Reversal of ${args.originalJournalEntryId}: ${args.reason}`,
    lines: reversingLines,
    actorUserId: ctx.userId,
  });

  return reversalJournalEntryId;
}

export async function correctOrReversePostedRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CorrectOrReversePostedRecordInput
) {
  if (body.inventoryDependent === true) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Inventory-dependent corrections are blocked until P4.',
      400,
      { reasonCode: 'INVENTORY_CORRECTION_BLOCKED_UNTIL_P4' }
    );
  }

  const { company, membership } = await assertActiveCompanyMember(client, ctx, body.companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: [],
    action: 'CorrectOrReversePostedRecord',
    requiredPermissions: ['PERM-FIN-CORRECT'],
    resource: {
      companyId: body.companyId,
      accessMode: 'COMPANY',
      financialSensitivity: 'operational',
      capabilityAvailable: true,
    },
  });

  const reason = body.reason.trim();
  if (!reason) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Correction reason is required.', 400, {
      reasonCode: 'CORRECTION_REASON_REQUIRED',
    });
  }

  const correctionId = randomUUID();
  let originalJournalEntryId: string | null = null;
  let restoredObligationId: string | null = null;
  let restoredOutstanding: string | null = null;

  if (body.targetType === 'SETTLEMENT') {
    const st = await client.query<{
      settlement_id: string;
      company_id: string;
      journal_entry_id: string | null;
      status: string;
      amount: string;
      currency_code: string;
    }>(
      `SELECT settlement_id, company_id, journal_entry_id::text, status,
              amount::text, currency_code
       FROM biz.settlement
       WHERE settlement_id = $1
       FOR UPDATE`,
      [body.targetId]
    );
    const settlement = st.rows[0];
    if (!settlement || settlement.company_id !== body.companyId) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Settlement not found.', 404, {
        reasonCode: 'SETTLEMENT_NOT_FOUND',
      });
    }
    if (settlement.status !== 'POSTED') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement is not POSTED.', 400, {
        reasonCode: 'SETTLEMENT_NOT_POSTED',
        status: settlement.status,
      });
    }
    if (!settlement.journal_entry_id) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement lacks journal evidence.', 400, {
        reasonCode: 'SETTLEMENT_JOURNAL_MISSING',
      });
    }
    originalJournalEntryId = settlement.journal_entry_id;

    const allocs = await client.query<{
      obligation_id: string;
      allocated_amount: string;
      version: string;
      outstanding_amount: string;
      original_amount: string;
      status: string;
    }>(
      `SELECT a.obligation_id::text, a.allocated_amount::text,
              o.version::text, o.outstanding_amount::text, o.original_amount::text, o.status
       FROM biz.settlement_allocation a
       JOIN biz.obligation o ON o.obligation_id = a.obligation_id
       WHERE a.settlement_id = $1
       ORDER BY a.obligation_id
       FOR UPDATE OF o`,
      [body.targetId]
    );
    if (!allocs.rows.length) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement has no allocations.', 400, {
        reasonCode: 'SETTLEMENT_ALLOCATIONS_MISSING',
      });
    }

    // DEC-FIN-OVERPAY-01: check if this settlement created an advance; block if downstream advance allocations exist.
    const linkedAdvances = await client.query<{
      advance_id: string;
      original_amount: string;
      remaining_amount: string;
      status: string;
      version: string;
    }>(
      `SELECT advance_id::text, original_amount::text, remaining_amount::text, status, version::text
       FROM biz.advance
       WHERE company_id = $1 AND journal_entry_id = $2
       FOR UPDATE`,
      [body.companyId, originalJournalEntryId]
    );
    for (const adv of linkedAdvances.rows) {
      const advAllocs = await client.query(
        `SELECT 1 FROM biz.advance_allocation WHERE company_id = $1 AND advance_id = $2 LIMIT 1`,
        [body.companyId, adv.advance_id]
      );
      if (
        advAllocs.rows[0] ||
        adv.status !== 'OPEN' ||
        compareMoney(adv.remaining_amount, adv.original_amount) !== 0
      ) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Downstream advance allocation dependency blocks reversal of combined settlement.',
          400,
          {
            reasonCode: 'DOWNSTREAM_ADVANCE_DEPENDENCY',
            advanceId: adv.advance_id,
            advanceStatus: adv.status,
          }
        );
      }
    }

    const reversalJournalEntryId = await reverseJournalEntry(client, ctx, {
      companyId: body.companyId,
      originalJournalEntryId,
      correctionId,
      reason,
    });

    for (const adv of linkedAdvances.rows) {
      const advUpd = await client.query(
        `UPDATE biz.advance
         SET remaining_amount = 0,
             status = 'REVERSED',
             version = version + 1,
             updated_at = now(),
             updated_by_user_id = $2
         WHERE advance_id = $1 AND version = $3
         RETURNING advance_id`,
        [adv.advance_id, ctx.userId, adv.version]
      );
      if (!advUpd.rows[0]) {
        throw new AppError(ErrorCode.VERSION_CONFLICT, 'Advance version conflict during reversal.', 409, {
          reasonCode: 'ADVANCE_VERSION_CONFLICT',
        });
      }
    }

    for (const row of allocs.rows) {
      const nextOutstanding = addMoney(row.outstanding_amount, row.allocated_amount);
      if (compareMoney(nextOutstanding, row.original_amount) > 0) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Reversal would exceed original obligation amount.',
          400,
          { reasonCode: 'OBLIGATION_RESTORE_OVERFLOW' }
        );
      }
      const nextStatus =
        compareMoney(nextOutstanding, row.original_amount) === 0
          ? 'OPEN'
          : compareMoney(nextOutstanding, '0') === 0
            ? 'SETTLED'
            : 'PARTIAL';
      const upd = await client.query(
        `UPDATE biz.obligation
         SET outstanding_amount = $2::numeric,
             status = $3,
             version = version + 1,
             updated_at = now(),
             updated_by_user_id = $4
         WHERE obligation_id = $1 AND version = $5
         RETURNING outstanding_amount::text`,
        [row.obligation_id, nextOutstanding, nextStatus, ctx.userId, row.version]
      );
      if (!upd.rows[0]) {
        throw new AppError(ErrorCode.VERSION_CONFLICT, 'Obligation version conflict during reversal.', 409, {
          reasonCode: 'OBLIGATION_VERSION_CONFLICT',
        });
      }
      restoredObligationId = row.obligation_id;
      restoredOutstanding = upd.rows[0].outstanding_amount;
    }

    await client.query(
      `UPDATE biz.settlement
       SET status = 'REVERSED', updated_at = now(), updated_by_user_id = $2, version = version + 1
       WHERE settlement_id = $1 AND status = 'POSTED'`,
      [body.targetId, ctx.userId]
    );

    await client.query(
      `INSERT INTO biz.correction_record (
         correction_id, company_id, target_type, target_id,
         original_journal_entry_id, reversal_journal_entry_id, reason,
         inventory_dependent, created_by_user_id
       ) VALUES ($1,$2,'SETTLEMENT',$3,$4,$5,$6,false,$7)`,
      [
        correctionId,
        body.companyId,
        body.targetId,
        originalJournalEntryId,
        reversalJournalEntryId,
        reason,
        ctx.userId,
      ]
    );

    const snapshot = {
      correctionId,
      companyId: body.companyId,
      targetType: 'SETTLEMENT' as const,
      targetId: body.targetId,
      originalJournalEntryId,
      reversalJournalEntryId,
      restoredObligationId,
      restoredOutstanding,
      immutableOriginal: true,
      inventoryDependent: false,
    };

    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'CorrectOrReversePostedRecord',
      companyId: body.companyId,
      momentId: null,
      eventName: 'PostedRecordCorrectedOrReversed',
      domainCode: DOMAIN,
      aggregateType: 'CORRECTION',
      aggregateId: correctionId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_CORRECTORREVERSEPOSTEDRECORD',
      auditResourceType: 'CORRECTION',
      auditResourceId: correctionId,
      afterSnapshot: snapshot,
    });

    return { status: 'COMMITTED' as const, ...snapshot, eventIds: [domainEventId] };
  }

  if (body.targetType === 'JOURNAL_ENTRY') {
    originalJournalEntryId = body.targetId;

    const deps = await client.query<{ n: string }>(
      `SELECT (
         (SELECT COUNT(*) FROM biz.settlement WHERE journal_entry_id = $1 AND status = 'POSTED')
         + (SELECT COUNT(*) FROM biz.advance WHERE journal_entry_id = $1)
         + (SELECT COUNT(*) FROM biz.advance_allocation WHERE journal_entry_id = $1)
       )::text AS n`,
      [body.targetId]
    );
    if (Number(deps.rows[0]?.n ?? '0') > 0) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Cannot reverse journal while unresolved downstream effects exist; reverse settlement/advance first.',
        400,
        { reasonCode: 'DEPENDENT_RECORD_PROTECTION' }
      );
    }

    // Full financial credit on an unpaid accrual journal: void the linked OPEN obligation.
    // Partial credits (reduce-without-void) are not supported on this path — reverse settlements first.
    const linkedObl = await client.query<{
      obligation_id: string;
      status: string;
      outstanding_amount: string;
      original_amount: string;
      version: string;
    }>(
      `SELECT o.obligation_id::text, o.status, o.outstanding_amount::text,
              o.original_amount::text, o.version::text
       FROM biz.obligation o
       JOIN biz.journal_entry je ON je.journal_entry_id = $1 AND je.company_id = $2
       WHERE o.company_id = $2
         AND o.status <> 'VOID'
         AND (
           o.journal_entry_id = je.journal_entry_id
           OR (je.source_document_id IS NOT NULL AND o.obligation_id = je.source_document_id)
         )
       FOR UPDATE OF o`,
      [body.targetId, body.companyId]
    );

    for (const obl of linkedObl.rows) {
      const postedSettlements = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n
         FROM biz.settlement_allocation a
         JOIN biz.settlement s ON s.settlement_id = a.settlement_id
         WHERE a.obligation_id = $1 AND s.status = 'POSTED'`,
        [obl.obligation_id]
      );
      if (Number(postedSettlements.rows[0]?.n ?? '0') > 0) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Cannot reverse accrual journal while POSTED settlements remain; reverse settlements first.',
          400,
          { reasonCode: 'DEPENDENT_RECORD_PROTECTION', obligationId: obl.obligation_id }
        );
      }
      if (obl.status !== 'OPEN' || compareMoney(obl.outstanding_amount, obl.original_amount) !== 0) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Full journal reversal requires an unpaid OPEN obligation; reverse settlements or use settlement reversal for refunds.',
          400,
          {
            reasonCode: 'OBLIGATION_NOT_FULLY_OPEN',
            obligationId: obl.obligation_id,
            status: obl.status,
          }
        );
      }
    }

    const reversalJournalEntryId = await reverseJournalEntry(client, ctx, {
      companyId: body.companyId,
      originalJournalEntryId,
      correctionId,
      reason,
    });

    for (const obl of linkedObl.rows) {
      const upd = await client.query(
        `UPDATE biz.obligation
         SET outstanding_amount = 0,
             status = 'VOID',
             version = version + 1,
             updated_at = now(),
             updated_by_user_id = $2
         WHERE obligation_id = $1 AND version = $3 AND status = 'OPEN'
         RETURNING obligation_id::text`,
        [obl.obligation_id, ctx.userId, obl.version]
      );
      if (!upd.rows[0]) {
        throw new AppError(ErrorCode.VERSION_CONFLICT, 'Obligation version conflict during void.', 409, {
          reasonCode: 'OBLIGATION_VERSION_CONFLICT',
          obligationId: obl.obligation_id,
        });
      }
      restoredObligationId = obl.obligation_id;
      restoredOutstanding = '0';
    }

    await client.query(
      `INSERT INTO biz.correction_record (
         correction_id, company_id, target_type, target_id,
         original_journal_entry_id, reversal_journal_entry_id, reason,
         inventory_dependent, created_by_user_id
       ) VALUES ($1,$2,'JOURNAL_ENTRY',$3,$4,$5,$6,false,$7)`,
      [
        correctionId,
        body.companyId,
        body.targetId,
        originalJournalEntryId,
        reversalJournalEntryId,
        reason,
        ctx.userId,
      ]
    );

    const snapshot = {
      correctionId,
      companyId: body.companyId,
      targetType: 'JOURNAL_ENTRY' as const,
      targetId: body.targetId,
      originalJournalEntryId,
      reversalJournalEntryId,
      restoredObligationId,
      restoredOutstanding,
      immutableOriginal: true,
      inventoryDependent: false,
    };

    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId: 'CorrectOrReversePostedRecord',
      companyId: body.companyId,
      momentId: null,
      eventName: 'PostedRecordCorrectedOrReversed',
      domainCode: DOMAIN,
      aggregateType: 'CORRECTION',
      aggregateId: correctionId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: body.companyId,
      payload: snapshot,
      auditActionCode: 'BIZ_CORRECTORREVERSEPOSTEDRECORD',
      auditResourceType: 'CORRECTION',
      auditResourceId: correctionId,
      afterSnapshot: snapshot,
    });

    return { status: 'COMMITTED' as const, ...snapshot, eventIds: [domainEventId] };
  }

  throw new AppError(
    ErrorCode.VALIDATION_FAILED,
    `Correction targetType ${body.targetType} is not activated for finance-only F-P37 paths.`,
    400,
    { reasonCode: 'CORRECTION_TARGET_UNAVAILABLE' }
  );
}
