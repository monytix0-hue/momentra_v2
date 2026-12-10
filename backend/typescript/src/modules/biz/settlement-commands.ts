/**
 * WP-P3.4 — CollectMoney / PaySomeone settlement with JT_COLLECTION / JT_PAYMENT.
 * No new revenue/expense/GST/inventory. Requires JOURNAL_BACKED obligations.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';
import {
  assertCompanyAccountOwned,
  assertJournalAccountEligible,
  enableCompanyAccounts,
  lockCompanyAccountForUpdate,
} from './financial-accounts';
import { assertFundingForPaymentRecording } from './funding-integrity';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import { assertObligationSettlementEligible } from './settlement-eligibility';
import type { SettleObligationInput } from './schemas';

export const P34_SETTLEMENT_COMMANDS = ['CollectMoney', 'PaySomeone'] as const;
export type P34SettlementCommand = (typeof P34_SETTLEMENT_COMMANDS)[number];

const DOMAIN = 'BUSINESS';

function compareMoney(a: string, b: string): number {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const [w, f = ''] = v.split('.');
    return BigInt(w + f.padEnd(scale, '0'));
  };
  const d = toInt(a) - toInt(b);
  return d === 0n ? 0 : d > 0n ? 1 : -1;
}

function subtractMoney(a: string, b: string): string {
  const scale = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length, 4);
  const toInt = (v: string) => {
    const [w, f = ''] = v.split('.');
    return BigInt(w + f.padEnd(scale, '0'));
  };
  const diff = toInt(a) - toInt(b);
  const neg = diff < 0n;
  const abs = neg ? -diff : diff;
  const s = abs.toString().padStart(scale + 1, '0');
  const out = `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg ? `-${out}` : out;
}

async function assertSettlementActor(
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
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Moment must be active for settlement.', 400, {
      reasonCode: 'MOMENT_NOT_ACTIVE',
    });
  }
  if (moment.momentType === 'OWN_BUSINESS_CAMPAIGN') {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client collection/payment is forbidden for Own Business Campaign.',
      403,
      { reasonCode: 'OWN_CAMPAIGN_COLLECTION_FORBIDDEN' }
    );
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  const grant = await loadMomentGrantPermissions(client, companyId, momentId, ctx.userId);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: grant?.permissions ?? [],
    action: 'SettleObligation',
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId,
      momentId,
      accessMode: moment.accessMode,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
    },
  });
  return { company, moment };
}

async function settle(
  client: PoolClient,
  ctx: RequestContext,
  kind: 'COLLECTION' | 'PAYMENT',
  commandId: P34SettlementCommand,
  eventName: 'MoneyCollected' | 'MoneyPaid',
  templateId: 'JT_COLLECTION' | 'JT_PAYMENT',
  body: SettleObligationInput
) {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertSettlementActor(client, ctx, companyId, momentId);

  const company = await loadCompany(client, companyId);
  if (!company) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (currencyCode !== company.baseCurrencyCode) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Cross-currency settlement is blocked.',
      400,
      { reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED' }
    );
  }

  const amount = parseMoneyDecimal(body.amount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });

  const cashAccount = (body.paymentAccountCode ?? 'CASH').trim().toUpperCase();
  if (cashAccount !== 'CASH' && cashAccount !== 'BANK') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'paymentAccountCode must be CASH or BANK.', 400, {
      reasonCode: 'INVALID_PAYMENT_ACCOUNT',
      paymentAccountCode: cashAccount,
    });
  }

  const expectedKind = kind === 'COLLECTION' ? 'RECEIVABLE' : 'PAYABLE';
  const obl = await assertObligationSettlementEligible(client, {
    companyId,
    obligationId: body.obligationId,
    expectedKind,
    currencyCode,
  });
  if (obl.momentId !== momentId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation moment mismatch.', 400, {
      reasonCode: 'OBLIGATION_MOMENT_MISMATCH',
    });
  }
  if (compareMoney(amount, obl.outstandingAmount) > 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement exceeds outstanding balance.', 400, {
      reasonCode: 'OVER_SETTLEMENT',
      amount,
      outstandingAmount: obl.outstandingAmount,
    });
  }

  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: [cashAccount, expectedKind === 'RECEIVABLE' ? 'AR' : 'AP'],
    actorUserId: ctx.userId,
  });

  let resolvedCompanyAccountId: string | null = null;
  if (cashAccount === 'BANK') {
    if (!body.companyAccountId) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'companyAccountId is required for BANK settlement (do not resolve from BANK code alone).',
        400,
        { reasonCode: 'COMPANY_ACCOUNT_ID_REQUIRED' }
      );
    }
    const acct = await assertCompanyAccountOwned(client, {
      companyId,
      companyAccountId: body.companyAccountId,
      expectedAccountCode: 'BANK',
      requireEnabled: true,
    });
    await lockCompanyAccountForUpdate(client, acct.companyAccountId);
    resolvedCompanyAccountId = acct.companyAccountId;
    await assertJournalAccountEligible(client, companyId, 'BANK', {
      companyAccountId: acct.companyAccountId,
    });
  } else {
    const cash = await client.query<{ company_account_id: string }>(
      `SELECT company_account_id FROM biz.company_account
       WHERE company_id = $1 AND account_code = 'CASH' AND account_instance_key = 'DEFAULT'
       FOR UPDATE`,
      [companyId]
    );
    if (!cash.rows[0]) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'CASH account is not enabled.', 400, {
        reasonCode: 'COMPANY_ACCOUNT_NOT_ENABLED',
      });
    }
    resolvedCompanyAccountId = cash.rows[0].company_account_id;
    await assertJournalAccountEligible(client, companyId, 'CASH');
  }
  await assertJournalAccountEligible(client, companyId, expectedKind === 'RECEIVABLE' ? 'AR' : 'AP');

  if (kind === 'PAYMENT' && resolvedCompanyAccountId) {
    await assertFundingForPaymentRecording(client, {
      companyId,
      companyAccountId: resolvedCompanyAccountId,
      accountCode: cashAccount as 'CASH' | 'BANK',
      paymentAmount: amount,
    });
  }

  const settlementId = randomUUID();
  const sourceCommandId = `${commandId}:${settlementId}`;
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);

  const lines =
    kind === 'COLLECTION'
      ? [
          { accountCode: cashAccount, debitBase: amount, creditBase: '0', lineMemo: 'Collection tender' },
          {
            accountCode: 'AR',
            debitBase: '0',
            creditBase: amount,
            partyId: obl.partyId,
            lineMemo: 'AR settlement',
          },
        ]
      : [
          {
            accountCode: 'AP',
            debitBase: amount,
            creditBase: '0',
            partyId: obl.partyId,
            lineMemo: 'AP settlement',
          },
          { accountCode: cashAccount, debitBase: '0', creditBase: amount, lineMemo: 'Payment tender' },
        ];

  for (const line of lines) {
    if (['SALES', 'EXPENSE', 'SUSPENSE', 'EQUITY'].includes(line.accountCode)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid settlement account mapping.', 400, {
        reasonCode: 'SETTLEMENT_ACCOUNT_FORBIDDEN',
      });
    }
  }

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId,
    momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId,
    sourceDocumentType: kind,
    sourceDocumentId: settlementId,
    memo: `${templateId} ${kind}`,
    lines,
    actorUserId: ctx.userId,
  });

  await client.query(
    `INSERT INTO biz.settlement (
       settlement_id, company_id, moment_id, settlement_kind, party_id,
       currency_code, amount, business_effective_on, journal_entry_id,
       tender_json, status, version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7::numeric,$8::date,$9,$10::jsonb,'POSTED',1,$11,$11
     )`,
    [
      settlementId,
      companyId,
      momentId,
      kind,
      obl.partyId,
      currencyCode,
      amount,
      effectiveOn,
      journalEntryId,
      JSON.stringify({ paymentAccountCode: cashAccount }),
      ctx.userId,
    ]
  );

  await client.query(
    `INSERT INTO biz.settlement_allocation (
       allocation_id, company_id, settlement_id, obligation_id,
       allocated_amount, currency_code, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5::numeric,$6,$7)`,
    [randomUUID(), companyId, settlementId, obl.obligationId, amount, currencyCode, ctx.userId]
  );

  const nextOutstanding = subtractMoney(obl.outstandingAmount, amount);
  const nextStatus = compareMoney(nextOutstanding, '0') === 0 ? 'SETTLED' : 'PARTIAL';
  const upd = await client.query(
    `UPDATE biz.obligation
     SET outstanding_amount = $2::numeric,
         status = $3,
         version = version + 1,
         updated_at = now(),
         updated_by_user_id = $4
     WHERE obligation_id = $1 AND version = $5
     RETURNING version::text, outstanding_amount::text, status`,
    [obl.obligationId, nextOutstanding, nextStatus, ctx.userId, obl.version]
  );
  if (!upd.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Obligation version conflict during settlement.', 409, {
      reasonCode: 'OBLIGATION_VERSION_CONFLICT',
    });
  }

  const snapshot = {
    settlementId,
    companyId,
    momentId,
    settlementKind: kind,
    obligationId: obl.obligationId,
    amount,
    currencyCode,
    paymentAccountCode: cashAccount,
    journalEntryId,
    postingTemplateId: templateId,
    obligationOutstandingAmount: upd.rows[0].outstanding_amount,
    obligationStatus: upd.rows[0].status,
    newRevenue: '0',
    newExpense: '0',
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId,
    companyId,
    momentId,
    eventName,
    domainCode: DOMAIN,
    aggregateType: 'SETTLEMENT',
    aggregateId: settlementId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: `BIZ_${commandId.toUpperCase()}`,
    auditResourceType: 'SETTLEMENT',
    auditResourceId: settlementId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    settlementId,
    companyId,
    momentId,
    settlementKind: kind,
    obligationId: obl.obligationId,
    amount,
    currencyCode,
    paymentAccountCode: cashAccount,
    journalEntryId,
    postingTemplateId: templateId,
    obligationOutstandingAmount: String(upd.rows[0].outstanding_amount),
    obligationStatus: String(upd.rows[0].status),
    eventIds: [domainEventId],
  };
}

export async function collectMoneyCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: SettleObligationInput
) {
  return settle(client, ctx, 'COLLECTION', 'CollectMoney', 'MoneyCollected', 'JT_COLLECTION', body);
}

export async function paySomeoneCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: SettleObligationInput
) {
  return settle(client, ctx, 'PAYMENT', 'PaySomeone', 'MoneyPaid', 'JT_PAYMENT', body);
}
