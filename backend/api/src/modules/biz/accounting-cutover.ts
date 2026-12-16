/**
 * AMD-FIN-001 — Company accounting cutover date helpers.
 * Cutover is explicit; never inferred from created_at / server now / first command.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

export async function loadAccountingCutoverOn(
  client: PoolClient,
  companyId: string
): Promise<string | null> {
  const r = await client.query<{ accounting_cutover_on: string | null }>(
    `SELECT accounting_cutover_on::text AS accounting_cutover_on
     FROM biz.company WHERE company_id = $1`,
    [companyId]
  );
  return r.rows[0]?.accounting_cutover_on ?? null;
}

export async function requireAccountingCutoverOn(
  client: PoolClient,
  companyId: string
): Promise<string> {
  const cutover = await loadAccountingCutoverOn(client, companyId);
  if (!cutover) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Company accounting cutover date is required before opening balance posting.',
      400,
      { reasonCode: 'ACCOUNTING_CUTOVER_REQUIRED', companyId }
    );
  }
  return cutover;
}

/** True when any opening journal has been posted for the company. */
export async function companyHasOpeningJournalEvidence(
  client: PoolClient,
  companyId: string
): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM biz.journal_entry
     WHERE company_id = $1
       AND source_document_type IN (
         'OPENING_RECEIVABLE', 'OPENING_PAYABLE', 'OPENING_CASH', 'OPENING_BANK'
       )
     LIMIT 1`,
    [companyId]
  );
  if (r.rows[0]) return true;
  const ev = await client.query(
    `SELECT 1 FROM biz.opening_account_evidence WHERE company_id = $1 LIMIT 1`,
    [companyId]
  );
  return Boolean(ev.rows[0]);
}

export async function assertCutoverChangeAllowed(
  client: PoolClient,
  companyId: string,
  nextCutover: string | null | undefined,
  currentCutover: string | null
): Promise<void> {
  if (nextCutover === undefined) return;
  const normalizedNext = nextCutover === null || nextCutover === '' ? null : nextCutover;
  if (normalizedNext === currentCutover) return;
  if (await companyHasOpeningJournalEvidence(client, companyId)) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Accounting cutover date cannot be changed after opening journals depend on it.',
      403,
      { reasonCode: 'ACCOUNTING_CUTOVER_LOCKED', companyId }
    );
  }
}
