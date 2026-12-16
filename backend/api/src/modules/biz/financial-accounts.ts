/**
 * WP-P3.2 + AMD-FIN-002 — Financial account helpers.
 * system_account catalog + company_account enablement (multi-bank instances).
 * No fabricated balances. No public unrestricted posting.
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

/** AMD-FIN-002 extended catalog codes (seeded in V118; enable on demand). */
export const AMD_FIN_002_ACCOUNT_CODES = [
  'CUSTOMER_ADVANCE',
  'SUPPLIER_ADVANCE',
  'TAX_PAYABLE',
  'TAX_RECOVERABLE',
] as const;

/** AMD-INV-001 inventory roles (seeded in V124). */
export const AMD_INV_001_ACCOUNT_CODES = ['INVENTORY', 'WIP'] as const;

/** AMD-INT-001 shared-engine roles (seeded in V128). Enable on demand. No free posting. */
export const AMD_INT_001_ACCOUNT_CODES = [
  'GRNI',
  'INVENTORY_PENDING_RECEIPT',
  'INVENTORY_LOSS',
  'INVENTORY_GAIN',
  'EXPENSE_CLEARING',
] as const;

export const DEFAULT_ACCOUNT_INSTANCE_KEY = 'DEFAULT';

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
    accountInstanceKey?: string;
  }
): Promise<{ enabledCount: number; accountCodes: string[] }> {
  const instanceKey = input.accountInstanceKey ?? DEFAULT_ACCOUNT_INSTANCE_KEY;
  const enabled: string[] = [];
  for (const code of input.accountCodes) {
    await assertSystemAccountExists(client, code);
    const existing = await client.query<{ company_account_id: string; enabled: boolean }>(
      `SELECT company_account_id, enabled FROM biz.company_account
       WHERE company_id = $1 AND account_code = $2 AND account_instance_key = $3`,
      [input.companyId, code, instanceKey]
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
         company_account_id, company_id, account_code, account_instance_key, enabled,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1, $2, $3, $4, TRUE, $5, $5)`,
      [randomUUID(), input.companyId, code, instanceKey, input.actorUserId]
    );
    enabled.push(code);
  }
  return { enabledCount: enabled.length, accountCodes: enabled };
}

/** Create an additional BANK (or other) instance under a distinct instance key. */
export async function enableCompanyAccountInstance(
  client: PoolClient,
  input: {
    companyId: string;
    accountCode: string;
    accountInstanceKey: string;
    displayName?: string | null;
    actorUserId: string;
  }
): Promise<{ companyAccountId: string; accountCode: string; accountInstanceKey: string }> {
  const instanceKey = input.accountInstanceKey.trim();
  if (!instanceKey || instanceKey.length > 64) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'accountInstanceKey is invalid.', 400, {
      reasonCode: 'INVALID_ACCOUNT_INSTANCE_KEY',
    });
  }
  await assertSystemAccountExists(client, input.accountCode);
  const existing = await client.query<{ company_account_id: string }>(
    `SELECT company_account_id FROM biz.company_account
     WHERE company_id = $1 AND account_code = $2 AND account_instance_key = $3`,
    [input.companyId, input.accountCode, instanceKey]
  );
  if (existing.rows[0]) {
    return {
      companyAccountId: existing.rows[0].company_account_id,
      accountCode: input.accountCode,
      accountInstanceKey: instanceKey,
    };
  }
  const companyAccountId = randomUUID();
  await client.query(
    `INSERT INTO biz.company_account (
       company_account_id, company_id, account_code, account_instance_key, display_name, enabled,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,TRUE,$6,$6)`,
    [
      companyAccountId,
      input.companyId,
      input.accountCode,
      instanceKey,
      input.displayName ?? null,
      input.actorUserId,
    ]
  );
  return { companyAccountId, accountCode: input.accountCode, accountInstanceKey: instanceKey };
}

export async function assertCompanyAccountOwned(
  client: PoolClient,
  input: {
    companyId: string;
    companyAccountId: string;
    expectedAccountCode?: string;
    requireEnabled?: boolean;
  }
): Promise<{ companyAccountId: string; accountCode: string; accountInstanceKey: string }> {
  const r = await client.query<{
    company_account_id: string;
    account_code: string;
    account_instance_key: string;
    enabled: boolean;
    company_id: string;
  }>(
    `SELECT company_account_id, account_code, account_instance_key, enabled, company_id
     FROM biz.company_account WHERE company_account_id = $1`,
    [input.companyAccountId]
  );
  const row = r.rows[0];
  if (!row || row.company_id !== input.companyId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Company account not found for company.', 400, {
      reasonCode: 'CROSS_COMPANY_ACCOUNT_FORBIDDEN',
      companyAccountId: input.companyAccountId,
    });
  }
  if (input.expectedAccountCode && row.account_code !== input.expectedAccountCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Company account code mismatch.', 400, {
      reasonCode: 'ACCOUNT_CODE_MISMATCH',
      expected: input.expectedAccountCode,
      actual: row.account_code,
    });
  }
  if (input.requireEnabled !== false && !row.enabled) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Company account is not enabled.', 400, {
      reasonCode: 'COMPANY_ACCOUNT_NOT_ENABLED',
      companyAccountId: input.companyAccountId,
    });
  }
  return {
    companyAccountId: row.company_account_id,
    accountCode: row.account_code,
    accountInstanceKey: row.account_instance_key,
  };
}

export async function lockCompanyAccountForUpdate(
  client: PoolClient,
  companyAccountId: string
): Promise<void> {
  await client.query(
    `SELECT company_account_id FROM biz.company_account WHERE company_account_id = $1 FOR UPDATE`,
    [companyAccountId]
  );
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
    accountInstanceKey: string;
    enabled: boolean;
    displayName: string;
    accountClass: SystemAccountClass;
  }>
> {
  const rows = await client.query<{
    company_account_id: string;
    account_code: string;
    account_instance_key: string;
    enabled: boolean;
    display_name: string;
    ca_display_name: string | null;
    account_class: SystemAccountClass;
  }>(
    `SELECT ca.company_account_id, ca.account_code, ca.account_instance_key, ca.enabled,
            ca.display_name AS ca_display_name, sa.display_name, sa.account_class
     FROM biz.company_account ca
     JOIN biz.system_account sa ON sa.account_code = ca.account_code
     WHERE ca.company_id = $1
     ORDER BY ca.account_code ASC, ca.account_instance_key ASC`,
    [companyId]
  );
  return rows.rows.map((r) => ({
    companyAccountId: r.company_account_id,
    accountCode: r.account_code,
    accountInstanceKey: r.account_instance_key,
    enabled: r.enabled,
    displayName: r.ca_display_name?.trim() || r.display_name,
    accountClass: r.account_class,
  }));
}

/** Journal eligibility: system account exists; company has enabled mapping when required. */
export async function assertJournalAccountEligible(
  client: PoolClient,
  companyId: string,
  accountCode: string,
  opts?: { requireCompanyEnabled?: boolean; companyAccountId?: string }
): Promise<void> {
  await assertSystemAccountExists(client, accountCode);
  if (opts?.requireCompanyEnabled === false) return;
  if (opts?.companyAccountId) {
    await assertCompanyAccountOwned(client, {
      companyId,
      companyAccountId: opts.companyAccountId,
      expectedAccountCode: accountCode,
      requireEnabled: true,
    });
    return;
  }
  const r = await client.query(
    `SELECT 1 FROM biz.company_account
     WHERE company_id = $1 AND account_code = $2 AND enabled = TRUE
     LIMIT 1`,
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
