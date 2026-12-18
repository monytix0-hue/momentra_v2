/**
 * WP-P3.4 + DEC-FIN-SETTLE-ELIG-01 — Settlement source eligibility.
 * JOURNAL_BACKED is necessary but not sufficient.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

export async function assertObligationSettlementEligible(
  client: PoolClient,
  input: {
    companyId: string;
    obligationId: string;
    expectedKind: 'RECEIVABLE' | 'PAYABLE';
    currencyCode: string;
  }
): Promise<{
  obligationId: string;
  partyId: string | null;
  momentId: string;
  outstandingAmount: string;
  version: number;
  journalEntryId: string;
}> {
  const r = await client.query<{
    obligation_id: string;
    company_id: string;
    moment_id: string;
    obligation_kind: string;
    party_id: string | null;
    currency_code: string;
    outstanding_amount: string;
    status: string;
    journal_entry_id: string | null;
    version: string;
  }>(
    `SELECT obligation_id, company_id, moment_id, obligation_kind, party_id,
            currency_code, outstanding_amount::text, status, journal_entry_id::text, version::text
     FROM biz.obligation
     WHERE obligation_id = $1
     FOR UPDATE`,
    [input.obligationId]
  );
  const row = r.rows[0];
  if (!row || row.company_id !== input.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Obligation not found.', 404, {
      reasonCode: 'OBLIGATION_NOT_FOUND',
    });
  }
  if (row.obligation_kind !== input.expectedKind) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation kind mismatch for settlement.', 400, {
      reasonCode: 'OBLIGATION_KIND_MISMATCH',
    });
  }
  if (row.status !== 'OPEN' && row.status !== 'PARTIAL') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation is not settlement-eligible.', 400, {
      reasonCode: 'OBLIGATION_NOT_OPEN',
      status: row.status,
    });
  }
  if (Number(row.outstanding_amount) <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation has no outstanding balance.', 400, {
      reasonCode: 'OBLIGATION_ZERO_OUTSTANDING',
    });
  }
  if (row.currency_code.trim() !== input.currencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement currency must match obligation.', 400, {
      reasonCode: 'SETTLEMENT_CURRENCY_MISMATCH',
    });
  }
  if (!row.journal_entry_id) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Obligation is ACCOUNTING_INCOMPLETE and not settlement-eligible.',
      400,
      { reasonCode: 'SETTLEMENT_REQUIRES_JOURNAL_BACKED' }
    );
  }
  const je = await client.query(
    `SELECT 1 FROM biz.journal_entry
     WHERE journal_entry_id = $1 AND company_id = $2
       AND source_document_id = $3 AND status = 'POSTED'`,
    [row.journal_entry_id, input.companyId, input.obligationId]
  );
  if (!je.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Obligation journal evidence is invalid for settlement.',
      400,
      { reasonCode: 'SETTLEMENT_INVALID_JOURNAL_EVIDENCE' }
    );
  }
  return {
    obligationId: row.obligation_id,
    partyId: row.party_id,
    momentId: row.moment_id,
    outstandingAmount: row.outstanding_amount,
    version: Number(row.version),
    journalEntryId: row.journal_entry_id,
  };
}
