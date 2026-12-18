/**
 * AMD-FIN-002 — Recording-only funding integrity (DEC-FIN-FUND-01).
 * No payment initiation. Unknown opening ≠ verified zero. No overdraft.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

function compareMoney(a: string, b: string): number {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const trimmed = v.trim();
    const neg = trimmed.startsWith('-');
    const raw = neg ? trimmed.slice(1) : trimmed;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const d = toInt(a) - toInt(b);
  return d === 0n ? 0 : d > 0n ? 1 : -1;
}

function subtractMoney(a: string, b: string): string {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const trimmed = v.trim();
    const neg = trimmed.startsWith('-');
    const raw = neg ? trimmed.slice(1) : trimmed;
    const [w, f = ''] = raw.split('.');
    const n = BigInt(w + f.padEnd(scale, '0'));
    return neg ? -n : n;
  };
  const diff = toInt(a) - toInt(b);
  const neg = diff < 0n;
  const abs = neg ? -diff : diff;
  const s = abs.toString().padStart(scale + 1, '0');
  const out = `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg ? `-${out}` : out;
}

/** Net debit − credit for an account_code within a company (base currency). */
export async function loadAccountCodeNetDebit(
  client: PoolClient,
  companyId: string,
  accountCode: string
): Promise<string> {
  const r = await client.query<{ net: string }>(
    `SELECT COALESCE(
       SUM(jl.debit_base::numeric - jl.credit_base::numeric),
       0
     )::text AS net
     FROM biz.journal_line jl
     JOIN biz.journal_entry je ON je.journal_entry_id = jl.journal_entry_id
     WHERE jl.company_id = $1
       AND jl.account_code = $2
       AND je.status = 'POSTED'`,
    [companyId, accountCode]
  );
  return r.rows[0]?.net ?? '0';
}

export async function loadOpeningEvidenceStatus(
  client: PoolClient,
  companyAccountId: string
): Promise<'UNKNOWN' | 'VERIFIED_ZERO' | 'AMOUNT' | null> {
  const r = await client.query<{ status: string }>(
    `SELECT status FROM biz.opening_account_evidence
     WHERE company_account_id = $1
     ORDER BY cutover_on DESC
     LIMIT 1`,
    [companyAccountId]
  );
  const s = r.rows[0]?.status;
  if (s === 'UNKNOWN' || s === 'VERIFIED_ZERO' || s === 'AMOUNT') return s;
  return null;
}

/**
 * Before recording a payment (credit CASH/BANK), ensure funding is known and sufficient.
 * Does not initiate external payments.
 */
export async function assertFundingForPaymentRecording(
  client: PoolClient,
  input: {
    companyId: string;
    companyAccountId: string;
    accountCode: 'CASH' | 'BANK';
    paymentAmount: string;
  }
): Promise<void> {
  const evidence = await loadOpeningEvidenceStatus(client, input.companyAccountId);
  if (evidence === 'UNKNOWN') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Unknown funding is not verified zero; cannot record payment against unknown opening.',
      400,
      { reasonCode: 'FUNDING_UNKNOWN', companyAccountId: input.companyAccountId }
    );
  }
  if (evidence === null) {
    // No opening evidence — treat as unknown for payment recording integrity.
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'No opening funding evidence for account; cannot record payment.',
      400,
      { reasonCode: 'FUNDING_EVIDENCE_REQUIRED', companyAccountId: input.companyAccountId }
    );
  }

  const net = await loadAccountCodeNetDebit(client, input.companyId, input.accountCode);
  if (compareMoney(net, input.paymentAmount) < 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      input.accountCode === 'CASH'
        ? 'Payment would create unauthorized negative physical cash balance.'
        : 'Payment would create unauthorized negative bank balance (no overdraft).',
      400,
      {
        reasonCode:
          input.accountCode === 'CASH'
            ? 'NEGATIVE_CASH_BALANCE_FORBIDDEN'
            : 'NEGATIVE_BANK_BALANCE_FORBIDDEN',
        available: net,
        paymentAmount: input.paymentAmount,
      }
    );
  }
}

export { compareMoney, subtractMoney };
