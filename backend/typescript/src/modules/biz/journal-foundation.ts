/**
 * WP-P3.1 — Journal scaffolding helpers (non-operational).
 * No public posting routes. No chart-of-accounts. Balance enforced by deferred trigger + app checks.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertIsoCurrencyCode, moneyToMinorUnits, parseMoneyDecimal } from './decimal';

export interface JournalLineInput {
  accountCode: string;
  debitBase?: string | number | null;
  creditBase?: string | number | null;
  txnCurrencyCode?: string | null;
  debitTxn?: string | number | null;
  creditTxn?: string | number | null;
  partyId?: string | null;
  lineMemo?: string | null;
}

export interface PersistJournalEntryInput {
  companyId: string;
  momentId?: string | null;
  businessEffectiveOn: string;
  baseCurrencyCode: string;
  sourceCommandId: string;
  sourceDocumentType?: string | null;
  sourceDocumentId?: string | null;
  memo?: string | null;
  lines: JournalLineInput[];
  actorUserId: string;
  status?: 'POSTED' | 'REVERSED';
  reversalOfJournalEntryId?: string | null;
}

function lineAmounts(
  line: JournalLineInput,
  baseCurrency: string
): { debit: string; credit: string } {
  const debitRaw = line.debitBase ?? 0;
  const creditRaw = line.creditBase ?? 0;
  const debit = parseMoneyDecimal(debitRaw === '' || debitRaw == null ? 0 : debitRaw, baseCurrency, {
    allowZero: true,
    field: 'debitBase',
  });
  const credit = parseMoneyDecimal(creditRaw === '' || creditRaw == null ? 0 : creditRaw, baseCurrency, {
    allowZero: true,
    field: 'creditBase',
  });
  const debitMinor = moneyToMinorUnits(debit, baseCurrency);
  const creditMinor = moneyToMinorUnits(credit, baseCurrency);
  if (debitMinor > 0n && creditMinor > 0n) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal line cannot have both debit and credit.', 400, {
      reasonCode: 'JOURNAL_LINE_BOTH_SIDES',
    });
  }
  if (debitMinor < 0n || creditMinor < 0n) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal line amounts must be non-negative.', 400, {
      reasonCode: 'JOURNAL_NEGATIVE_AMOUNT',
    });
  }
  return { debit, credit };
}

function sumDecimal(values: string[]): string {
  let total = 0n;
  let scale = 0;
  for (const v of values) {
    const [w, f = ''] = v.split('.');
    scale = Math.max(scale, f.length);
  }
  for (const v of values) {
    const [w, f = ''] = v.split('.');
    total += BigInt(w + f.padEnd(scale, '0'));
  }
  if (scale === 0) return total.toString();
  const s = total.toString().padStart(scale + 1, '0');
  return `${s.slice(0, -scale)}.${s.slice(-scale)}`;
}

/**
 * Persist a balanced journal entry + lines atomically in the caller's transaction.
 * Rejects unbalanced, empty, cross-company (caller must supply company), and duplicate source_command_id.
 */
export async function persistBalancedJournalEntry(
  client: PoolClient,
  input: PersistJournalEntryInput
): Promise<{ journalEntryId: string; lineIds: string[] }> {
  const baseCurrency = assertIsoCurrencyCode(input.baseCurrencyCode);
  if (!input.lines.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Journal entry requires at least one line.', 400, {
      reasonCode: 'JOURNAL_EMPTY',
    });
  }

  const normalized = input.lines.map((l) => {
    if (!l.accountCode?.trim()) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'accountCode is required.', 400);
    }
    const code = l.accountCode.trim();
    if (code === 'EXPENSE_CLEARING') {
      const allowedDocTypes = new Set(['PRODUCTION_COST_CLEARING', 'PRODUCTION_COST_WIP']);
      const isReversal = Boolean(input.reversalOfJournalEntryId);
      if (!allowedDocTypes.has(input.sourceDocumentType ?? '') && !isReversal) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'EXPENSE_CLEARING is restricted to JT_PRODUCTION_COST lifecycle only (DEC-INT-EXP-CLEAR-01).',
          400,
          { reasonCode: 'EXPENSE_CLEARING_RESTRICTED', sourceDocumentType: input.sourceDocumentType ?? null }
        );
      }
    }
    const { debit, credit } = lineAmounts(l, baseCurrency);
    return { ...l, debit, credit, accountCode: code };
  });

  const debitSum = sumDecimal(normalized.map((l) => l.debit));
  const creditSum = sumDecimal(normalized.map((l) => l.credit));
  if (debitSum !== creditSum) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Journal unbalanced: debit ${debitSum} <> credit ${creditSum}.`,
      400,
      { reasonCode: 'JOURNAL_UNBALANCED', debitSum, creditSum }
    );
  }

  const journalEntryId = randomUUID();
  const status = input.status ?? 'POSTED';

  try {
    await client.query(
      `INSERT INTO biz.journal_entry (
         journal_entry_id, company_id, moment_id, business_effective_on, base_currency_code,
         source_command_id, source_document_type, source_document_id, status,
         reversal_of_journal_entry_id, memo, created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12,$12)`,
      [
        journalEntryId,
        input.companyId,
        input.momentId ?? null,
        input.businessEffectiveOn,
        baseCurrency,
        input.sourceCommandId,
        input.sourceDocumentType ?? null,
        input.sourceDocumentId ?? null,
        status,
        input.reversalOfJournalEntryId ?? null,
        input.memo ?? null,
        input.actorUserId,
      ]
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('uq_journal_entry__company_source_command') || msg.includes('duplicate key')) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Duplicate journal source_command_id for company.', 409, {
        reasonCode: 'JOURNAL_DUPLICATE_SOURCE',
      });
    }
    throw err;
  }

  const lineIds: string[] = [];
  for (const line of normalized) {
    const lineId = randomUUID();
    lineIds.push(lineId);
    await client.query(
      `INSERT INTO biz.journal_line (
         journal_line_id, journal_entry_id, company_id, account_code,
         debit_base, credit_base, txn_currency_code, debit_txn, credit_txn, party_id, line_memo
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        lineId,
        journalEntryId,
        input.companyId,
        line.accountCode,
        line.debit,
        line.credit,
        line.txnCurrencyCode ?? null,
        line.debitTxn ?? null,
        line.creditTxn ?? null,
        line.partyId ?? null,
        line.lineMemo ?? null,
      ]
    );
  }

  return { journalEntryId, lineIds };
}
