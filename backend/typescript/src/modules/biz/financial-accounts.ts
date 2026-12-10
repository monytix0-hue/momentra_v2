/**
 * WP-P3.2 — Financial account helpers (non-posting).
 * system_account catalog + company_account enablement. No opening balances. No public posting.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

export const SYSTEM_ACCOUNT_CLASSES = [
  'ASSET',
  'LIABILITY',
  'EQUITY',
  'REVENUE',
  'EXPENSE',
  'SUSPENSE',
] as const;
export type SystemAccountClass = (typeof SYSTEM_ACCOUNT_CLASSES)[number];

export const NORMAL_BALANCES = ['DEBIT', 'CREDIT'] as const;
export type NormalBalance = (typeof NORMAL_BALANCES)[number];

/** Default company enablement set — deterministic; no fabricated balances. */
export const DEFAULT_COMPANY_ACCOUNT_CODES = [
  'CASH',
  'BANK',
  'AR',
  'AP',
  'SALES',
  'COGS',
  'EXPENSE',
  'EQUITY',
] as const;

export async function listSystemAccounts(client: PoolClient): Promise<
  Array<{
    accountCode: string;
    displayName: string;
    accountClass: SystemAccountClass;
    normalBalance: NormalBalance;
  }>
> {
  const rows = await client.query<{
    account_code: string;
    display_name: string;
    account_class: SystemAccountClass;
    normal_balance: NormalBalance;
  }>(
    `SELECT account_code, display_name, account_class, normal_balance
     FROM biz.system_account
     ORDER BY account_code ASC`
  );
  return rows.rows.map((r) => ({
    accountCode: r.account_code,
    displayName: r.display_name,
    accountClass: r.account_class,
    normalBalance: r.normal_balance,
  }));
}

export async function assertSystemAccountExists(
  client: PoolClient,
  accountCode: string
): Promise<void> {
  const r = await client.query(`SELECT 1 FROM biz.system_account WHERE account_code = $1`, [
    accountCode,
  ]);
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown system account_code ${accountCode}.`, 400, {
      reasonCode: 'UNKNOWN_SYSTEM_ACCOUNT',
      accountCode,
    });
  }
}

/**
 * Idempotent company account enablement. Does not post balances or journal entries.
 */
export async function enableCompanyAccounts(
  client: PoolClient,
  input: {
    companyId: string;
    accountCodes: readonly string[];
    actorUserId: string;
  }
): Promise<{ enabledCount: number; accountCodes: string[] }> {
  const enabled: string[] = [];
  for (const code of input.accountCodes) {
    await assertSystemAccountExists(client, code);
    const existing = await client.query<{ company_account_id: string; enabled: boolean }>(
      `SELECT company_account_id, enabled FROM biz.company_account
       WHERE company_id = $1 AND account_code = $2`,
      [input.companyId, code]
    );
    if (existing.rows[0]) {
      if (!existing.rows[0].enabled) {
        await client.query(
          `UPDATE biz.company_account
           SET enabled = TRUE, updated_at = now(), updated_by_user_id = $2
           WHERE company_account_id = $1`,
          [existing.rows[0].company_account_id, input.actorUserId]
        );
      }
      enabled.push(code);
      continue;
    }
    await client.query(
      `INSERT INTO biz.company_account (
         company_account_id, company_id, account_code, enabled,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1, $2, $3, TRUE, $4, $4)`,
      [randomUUID(), input.companyId, code, input.actorUserId]
    );
    enabled.push(code);
  }
  return { enabledCount: enabled.length, accountCodes: enabled };
}

export async function enableDefaultCompanyAccounts(
  client: PoolClient,
  companyId: string,
  actorUserId: string
): Promise<{ enabledCount: number; accountCodes: string[] }> {
  return enableCompanyAccounts(client, {
    companyId,
    accountCodes: DEFAULT_COMPANY_ACCOUNT_CODES,
    actorUserId,
  });
}

export async function listCompanyAccounts(
  client: PoolClient,
  companyId: string
): Promise<
  Array<{
    companyAccountId: string;
    accountCode: string;
    enabled: boolean;
    displayName: string;
    accountClass: SystemAccountClass;
  }>
> {
  const rows = await client.query<{
    company_account_id: string;
    account_code: string;
    enabled: boolean;
    display_name: string;
    account_class: SystemAccountClass;
  }>(
    `SELECT ca.company_account_id, ca.account_code, ca.enabled,
            sa.display_name, sa.account_class
     FROM biz.company_account ca
     JOIN biz.system_account sa ON sa.account_code = ca.account_code
     WHERE ca.company_id = $1
     ORDER BY ca.account_code ASC`,
    [companyId]
  );
  return rows.rows.map((r) => ({
    companyAccountId: r.company_account_id,
    accountCode: r.account_code,
    enabled: r.enabled,
    displayName: r.display_name,
    accountClass: r.account_class,
  }));
}

/** Journal eligibility: system account exists; company has enabled mapping when required. */
export async function assertJournalAccountEligible(
  client: PoolClient,
  companyId: string,
  accountCode: string,
  opts?: { requireCompanyEnabled?: boolean }
): Promise<void> {
  await assertSystemAccountExists(client, accountCode);
  if (opts?.requireCompanyEnabled === false) return;
  const r = await client.query(
    `SELECT 1 FROM biz.company_account
     WHERE company_id = $1 AND account_code = $2 AND enabled = TRUE`,
    [companyId, accountCode]
  );
  if (!r.rows[0]) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Account ${accountCode} is not enabled for this company.`,
      400,
      { reasonCode: 'COMPANY_ACCOUNT_NOT_ENABLED', accountCode, companyId }
    );
  }
}
