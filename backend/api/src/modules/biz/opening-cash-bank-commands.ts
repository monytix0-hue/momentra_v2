/**
 * AMD-FIN-002 / F-P32-OPEN — RecordOpeningCash / RecordOpeningBank.
 * JT_OPENING_CASH / JT_OPENING_BANK with OPENING_BALANCE. No revenue. No overdraft.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { requireAccountingCutoverOn } from './accounting-cutover';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';
import {
  assertCompanyAccountOwned,
  enableCompanyAccounts,
  lockCompanyAccountForUpdate,
} from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import type { RecordOpeningCashBankInput } from './schemas';

export const P32_OPENING_CASH_BANK_COMMANDS = [
  'RecordOpeningCash',
  'RecordOpeningBank',
] as const;

export type P32OpeningCashBankCommand = (typeof P32_OPENING_CASH_BANK_COMMANDS)[number];

export const JT_OPENING_CASH = 'JT_OPENING_CASH';
export const JT_OPENING_BANK = 'JT_OPENING_BANK';
export const OPENING_CLASSIFICATION = 'OPENING_BALANCE' as const;

export const OPENING_BALANCE_STATUSES = ['UNKNOWN', 'VERIFIED_ZERO', 'AMOUNT'] as const;
export type OpeningBalanceStatus = (typeof OPENING_BALANCE_STATUSES)[number];

const DOMAIN = 'BUSINESS';

const OPENING_MOMENT_TYPES = new Set([
  'TRADING_DISTRIBUTION',
  'MANUFACTURING',
  'RETAIL_STORE',
]);

async function assertOpeningActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string
) {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const moment = await loadBusinessMoment(client, companyId, momentId, true);
  if (!moment) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  if (moment.lifecycleStatus !== 'ACTIVE' && moment.lifecycleStatus !== 'REOPENED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Moment must be active for opening balances.', 400, {
      reasonCode: 'MOMENT_NOT_ACTIVE',
    });
  }
  if (!OPENING_MOMENT_TYPES.has(moment.momentType)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Opening balances are not applicable to moment type ${moment.momentType}.`,
      400,
      { reasonCode: 'MOMENT_TYPE_NOT_APPLICABLE', momentType: moment.momentType }
    );
  }

  const cap = await client.query<{ enabled: boolean }>(
    `SELECT enabled FROM biz.moment_capability
     WHERE company_id = $1 AND moment_id = $2 AND capability_code = 'SETUP_OPENING_BALANCES'`,
    [companyId, momentId]
  );
  if (!cap.rows[0]?.enabled) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'SETUP_OPENING_BALANCES is not enabled on this Moment.',
      400,
      { reasonCode: 'CAPABILITY_NOT_AVAILABLE', capabilityCode: 'SETUP_OPENING_BALANCES' }
    );
  }

  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }
  const grant = await loadMomentGrantPermissions(client, companyId, momentId, ctx.userId);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: grant?.permissions ?? [],
    action: 'RecordOpeningObligation',
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId,
      momentId,
      accessMode: moment.accessMode,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
    },
  });
  return { company, membership, moment };
}

async function resolveTargetAccount(
  client: PoolClient,
  input: {
    companyId: string;
    accountCode: 'CASH' | 'BANK';
    companyAccountId?: string | null;
    actorUserId: string;
  }
): Promise<{ companyAccountId: string; accountCode: string; accountInstanceKey: string }> {
  if (input.accountCode === 'BANK') {
    if (!input.companyAccountId) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'companyAccountId is required for bank opening (multi-bank; do not resolve from BANK code alone).',
        400,
        { reasonCode: 'COMPANY_ACCOUNT_ID_REQUIRED' }
      );
    }
    const acct = await assertCompanyAccountOwned(client, {
      companyId: input.companyId,
      companyAccountId: input.companyAccountId,
      expectedAccountCode: 'BANK',
      requireEnabled: true,
    });
    await lockCompanyAccountForUpdate(client, acct.companyAccountId);
    return acct;
  }

  // CASH: default single instance; create if needed.
  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: ['CASH', 'EQUITY'],
    actorUserId: input.actorUserId,
  });
  if (input.companyAccountId) {
    const acct = await assertCompanyAccountOwned(client, {
      companyId: input.companyId,
      companyAccountId: input.companyAccountId,
      expectedAccountCode: 'CASH',
      requireEnabled: true,
    });
    await lockCompanyAccountForUpdate(client, acct.companyAccountId);
    return acct;
  }
  const cash = await client.query<{
    company_account_id: string;
    account_code: string;
    account_instance_key: string;
  }>(
    `SELECT company_account_id, account_code, account_instance_key
     FROM biz.company_account
     WHERE company_id = $1 AND account_code = 'CASH' AND account_instance_key = 'DEFAULT'
     FOR UPDATE`,
    [input.companyId]
  );
  if (!cash.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'CASH account is not enabled.', 400, {
      reasonCode: 'COMPANY_ACCOUNT_NOT_ENABLED',
      accountCode: 'CASH',
    });
  }
  return {
    companyAccountId: cash.rows[0].company_account_id,
    accountCode: cash.rows[0].account_code,
    accountInstanceKey: cash.rows[0].account_instance_key,
  };
}

async function insertOpeningCashBank(
  client: PoolClient,
  ctx: RequestContext,
  accountCode: 'CASH' | 'BANK',
  commandId: P32OpeningCashBankCommand,
  eventName: 'OpeningCashRecorded' | 'OpeningBankRecorded',
  templateId: typeof JT_OPENING_CASH | typeof JT_OPENING_BANK,
  body: RecordOpeningCashBankInput
) {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertOpeningActor(client, ctx, companyId, momentId);

  const cutoverOn = await requireAccountingCutoverOn(client, companyId);
  const company = await loadCompany(client, companyId);
  if (!company) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
  }

  const status = body.balanceStatus as OpeningBalanceStatus;
  if (!OPENING_BALANCE_STATUSES.includes(status)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid balanceStatus.', 400, {
      reasonCode: 'INVALID_OPENING_BALANCE_STATUS',
    });
  }

  // UNKNOWN does not create posting or fabricate zero.
  if (status === 'UNKNOWN') {
    const target = await resolveTargetAccount(client, {
      companyId,
      accountCode,
      companyAccountId: body.companyAccountId,
      actorUserId: ctx.userId,
    });
    const evidenceId = randomUUID();
    try {
      await client.query(
        `INSERT INTO biz.opening_account_evidence (
           evidence_id, company_id, company_account_id, cutover_on, status,
           created_by_user_id, updated_by_user_id
         ) VALUES ($1,$2,$3,$4::date,'UNKNOWN',$5,$5)`,
        [evidenceId, companyId, target.companyAccountId, cutoverOn, ctx.userId]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('uq_opening_account_evidence__account_cutover') || msg.includes('duplicate key')) {
        throw new AppError(
          ErrorCode.VERSION_CONFLICT,
          'Opening evidence already exists for this account and cutover.',
          409,
          { reasonCode: 'DUPLICATE_OPENING_EVIDENCE' }
        );
      }
      throw err;
    }

    const snapshot = {
      evidenceId,
      companyId,
      momentId,
      companyAccountId: target.companyAccountId,
      accountCode,
      balanceStatus: 'UNKNOWN' as const,
      accountingCutoverOn: cutoverOn,
      openingClassification: OPENING_CLASSIFICATION,
      journalPosting: 'NONE' as const,
      amount: null,
      currencyCode: null,
    };

    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId,
      companyId,
      momentId,
      eventName,
      domainCode: DOMAIN,
      aggregateType: 'OPENING_ACCOUNT_EVIDENCE',
      aggregateId: evidenceId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: companyId,
      payload: snapshot,
      auditActionCode: `BIZ_${commandId.toUpperCase()}`,
      auditResourceType: 'OPENING_ACCOUNT_EVIDENCE',
      auditResourceId: evidenceId,
      afterSnapshot: snapshot,
    });

    return {
      status: 'COMMITTED' as const,
      evidenceId,
      companyId,
      momentId,
      companyAccountId: target.companyAccountId,
      accountCode,
      balanceStatus: 'UNKNOWN' as const,
      amount: null,
      currencyCode: null,
      journalEntryId: null,
      postingTemplateId: null,
      journalPosting: 'NONE' as const,
      accountingCutoverOn: cutoverOn,
      openingClassification: OPENING_CLASSIFICATION,
      eventIds: [domainEventId],
    };
  }

  if (status === 'VERIFIED_ZERO') {
    if (!body.verifiedZeroEvidence?.trim()) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'VERIFIED_ZERO requires durable source evidence.',
        400,
        { reasonCode: 'VERIFIED_ZERO_EVIDENCE_REQUIRED' }
      );
    }
    const target = await resolveTargetAccount(client, {
      companyId,
      accountCode,
      companyAccountId: body.companyAccountId,
      actorUserId: ctx.userId,
    });
    const evidenceId = randomUUID();
    try {
      await client.query(
        `INSERT INTO biz.opening_account_evidence (
           evidence_id, company_id, company_account_id, cutover_on, status,
           created_by_user_id, updated_by_user_id
         ) VALUES ($1,$2,$3,$4::date,'VERIFIED_ZERO',$5,$5)`,
        [evidenceId, companyId, target.companyAccountId, cutoverOn, ctx.userId]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('uq_opening_account_evidence__account_cutover') || msg.includes('duplicate key')) {
        throw new AppError(
          ErrorCode.VERSION_CONFLICT,
          'Opening evidence already exists for this account and cutover.',
          409,
          { reasonCode: 'DUPLICATE_OPENING_EVIDENCE' }
        );
      }
      throw err;
    }

    // Persist evidence text in audit snapshot only — no zero journal.
    const snapshot = {
      evidenceId,
      companyId,
      momentId,
      companyAccountId: target.companyAccountId,
      accountCode,
      balanceStatus: 'VERIFIED_ZERO' as const,
      verifiedZeroEvidence: body.verifiedZeroEvidence.trim(),
      accountingCutoverOn: cutoverOn,
      openingClassification: OPENING_CLASSIFICATION,
      journalPosting: 'NONE' as const,
      amount: null,
      currencyCode: null,
    };

    const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
      commandId,
      companyId,
      momentId,
      eventName,
      domainCode: DOMAIN,
      aggregateType: 'OPENING_ACCOUNT_EVIDENCE',
      aggregateId: evidenceId,
      aggregateVersion: 1,
      scopeType: 'COMPANY',
      scopeId: companyId,
      payload: snapshot,
      auditActionCode: `BIZ_${commandId.toUpperCase()}`,
      auditResourceType: 'OPENING_ACCOUNT_EVIDENCE',
      auditResourceId: evidenceId,
      afterSnapshot: snapshot,
    });

    return {
      status: 'COMMITTED' as const,
      evidenceId,
      companyId,
      momentId,
      companyAccountId: target.companyAccountId,
      accountCode,
      balanceStatus: 'VERIFIED_ZERO' as const,
      amount: null,
      currencyCode: null,
      journalEntryId: null,
      postingTemplateId: null,
      journalPosting: 'NONE' as const,
      accountingCutoverOn: cutoverOn,
      openingClassification: OPENING_CLASSIFICATION,
      eventIds: [domainEventId],
    };
  }

  // AMOUNT — positive only; reject negative cash/bank (OD-01 alt2; NEG-CASH-01).
  if (body.amount == null) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'AMOUNT requires a positive opening amount.', 400, {
      reasonCode: 'OPENING_AMOUNT_REQUIRED',
    });
  }

  const currencyCode = assertIsoCurrencyCode(body.currencyCode ?? company.baseCurrencyCode);
  if (currencyCode !== company.baseCurrencyCode) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Opening balances require company base currency (FX opening blocked).',
      400,
      {
        reasonCode: 'OPENING_CURRENCY_BASE_REQUIRED',
        currencyCode,
        baseCurrencyCode: company.baseCurrencyCode,
      }
    );
  }

  // Reject signed negatives before money parse (hard integrity).
  const rawAmount = body.amount;
  if (typeof rawAmount === 'string' && rawAmount.trim().startsWith('-')) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      accountCode === 'CASH'
        ? 'Negative physical cash opening balances are rejected.'
        : 'Negative bank opening balances are not supported (no overdraft in V1).',
      400,
      {
        reasonCode:
          accountCode === 'CASH' ? 'NEGATIVE_CASH_OPENING_FORBIDDEN' : 'NEGATIVE_BANK_OPENING_FORBIDDEN',
      }
    );
  }
  if (typeof rawAmount === 'number' && rawAmount < 0) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      accountCode === 'CASH'
        ? 'Negative physical cash opening balances are rejected.'
        : 'Negative bank opening balances are not supported (no overdraft in V1).',
      400,
      {
        reasonCode:
          accountCode === 'CASH' ? 'NEGATIVE_CASH_OPENING_FORBIDDEN' : 'NEGATIVE_BANK_OPENING_FORBIDDEN',
      }
    );
  }

  const amount = parseMoneyDecimal(rawAmount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });

  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: [accountCode, 'EQUITY'],
    actorUserId: ctx.userId,
  });

  const target = await resolveTargetAccount(client, {
    companyId,
    accountCode,
    companyAccountId: body.companyAccountId,
    actorUserId: ctx.userId,
  });

  const evidenceId = randomUUID();
  const sourceCommandId = `${commandId}:${evidenceId}`;
  const sourceDocumentType = accountCode === 'CASH' ? 'OPENING_CASH' : 'OPENING_BANK';

  const lines = [
    {
      accountCode,
      debitBase: amount,
      creditBase: '0',
      lineMemo: `Opening ${accountCode}`,
    },
    {
      accountCode: 'EQUITY',
      debitBase: '0',
      creditBase: amount,
      lineMemo: 'Opening balance equity offset',
    },
  ];

  for (const line of lines) {
    if (line.accountCode === 'SUSPENSE' || line.accountCode === 'SALES' || line.accountCode === 'EXPENSE') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid opening account mapping.', 400, {
        reasonCode: 'OPENING_ACCOUNT_FORBIDDEN',
        accountCode: line.accountCode,
      });
    }
  }

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId,
    momentId,
    businessEffectiveOn: cutoverOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId,
    sourceDocumentType,
    sourceDocumentId: evidenceId,
    memo: `${templateId} opening`,
    lines,
    actorUserId: ctx.userId,
    status: 'POSTED',
  });

  try {
    await client.query(
      `INSERT INTO biz.opening_account_evidence (
         evidence_id, company_id, company_account_id, cutover_on, status,
         amount, currency_code, journal_entry_id,
         created_by_user_id, updated_by_user_id
       ) VALUES ($1,$2,$3,$4::date,'AMOUNT',$5::numeric,$6,$7,$8,$8)`,
      [
        evidenceId,
        companyId,
        target.companyAccountId,
        cutoverOn,
        amount,
        currencyCode,
        journalEntryId,
        ctx.userId,
      ]
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('uq_opening_account_evidence__account_cutover') || msg.includes('duplicate key')) {
      throw new AppError(
        ErrorCode.VERSION_CONFLICT,
        'Opening evidence already exists for this account and cutover.',
        409,
        { reasonCode: 'DUPLICATE_OPENING_EVIDENCE' }
      );
    }
    throw err;
  }

  const snapshot = {
    evidenceId,
    companyId,
    momentId,
    companyAccountId: target.companyAccountId,
    accountCode,
    balanceStatus: 'AMOUNT' as const,
    amount,
    currencyCode,
    accountingCutoverOn: cutoverOn,
    openingClassification: OPENING_CLASSIFICATION,
    postingTemplateId: templateId,
    journalEntryId,
    journalPosting: 'POSTED' as const,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId,
    companyId,
    momentId,
    eventName,
    domainCode: DOMAIN,
    aggregateType: 'OPENING_ACCOUNT_EVIDENCE',
    aggregateId: evidenceId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: `BIZ_${commandId.toUpperCase()}`,
    auditResourceType: 'OPENING_ACCOUNT_EVIDENCE',
    auditResourceId: evidenceId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    evidenceId,
    companyId,
    momentId,
    companyAccountId: target.companyAccountId,
    accountCode,
    balanceStatus: 'AMOUNT' as const,
    amount,
    currencyCode,
    journalEntryId,
    postingTemplateId: templateId,
    journalPosting: 'POSTED' as const,
    accountingCutoverOn: cutoverOn,
    openingClassification: OPENING_CLASSIFICATION,
    eventIds: [domainEventId],
  };
}

export async function recordOpeningCashCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningCashBankInput
) {
  return insertOpeningCashBank(
    client,
    ctx,
    'CASH',
    'RecordOpeningCash',
    'OpeningCashRecorded',
    JT_OPENING_CASH,
    body
  );
}

export async function recordOpeningBankCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningCashBankInput
) {
  return insertOpeningCashBank(
    client,
    ctx,
    'BANK',
    'RecordOpeningBank',
    'OpeningBankRecorded',
    JT_OPENING_BANK,
    body
  );
}
