/**
 * AMD-INT-001 / C4 — Restricted production-cost allocation.
 * JT_PRODUCTION_COST: Dr EXPENSE_CLEARING / Cr EXPENSE and Dr WIP / Cr EXPENSE_CLEARING.
 * Residual EXPENSE_CLEARING on the allocation is zero. Not a P7 workflow.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';
import { enableCompanyAccounts, assertJournalAccountEligible } from './financial-accounts';
import { compareMoney, subtractMoney } from './funding-integrity';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';

const DOMAIN = 'BUSINESS';
export const JT_PRODUCTION_COST = 'JT_PRODUCTION_COST' as const;
export const P_PRODUCTION_COST_COMMANDS = ['AllocateProductionCost'] as const;

export interface AllocateProductionCostInput {
  companyId: string;
  momentId: string;
  sourceJournalEntryId: string;
  amount: string | number;
  currencyCode: string;
  businessEffectiveOn?: string | null;
}

export async function allocateProductionCostCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: AllocateProductionCostInput
): Promise<Record<string, unknown>> {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, body.companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const moment = await loadBusinessMoment(client, body.companyId, body.momentId, true);
  if (!moment || (moment.lifecycleStatus !== 'ACTIVE' && moment.lifecycleStatus !== 'REOPENED')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Moment must be active.', 400, {
      reasonCode: 'MOMENT_NOT_ACTIVE',
    });
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'AllocateProductionCost',
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId: body.companyId,
      momentId: body.momentId,
      accessMode: moment.accessMode,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });

  const loaded = await loadCompany(client, body.companyId);
  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (!loaded || currencyCode !== loaded.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Currency mismatch.', 400, {
      reasonCode: 'CURRENCY_MISMATCH',
    });
  }
  const allocationAmount = parseMoneyDecimal(body.amount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });

  const sourceEntry = await client.query<{
    journal_entry_id: string;
    company_id: string;
    status: string;
    base_currency_code: string;
  }>(
    `SELECT journal_entry_id, company_id, status, base_currency_code
     FROM biz.journal_entry
     WHERE journal_entry_id = $1
     FOR UPDATE`,
    [body.sourceJournalEntryId]
  );
  const entry = sourceEntry.rows[0];
  if (!entry || entry.company_id !== body.companyId || entry.status !== 'POSTED') {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Posted expense journal not found.', 404, {
      reasonCode: 'SOURCE_EXPENSE_NOT_FOUND',
    });
  }
  if (entry.base_currency_code.trim() !== currencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Expense currency mismatch.', 400, {
      reasonCode: 'CURRENCY_MISMATCH',
    });
  }
  const expenseAgg = await client.query<{ expense_amount: string }>(
    `SELECT COALESCE(SUM(debit_base) FILTER (WHERE account_code = 'EXPENSE'), 0)::text AS expense_amount
     FROM biz.journal_line
     WHERE journal_entry_id = $1`,
    [body.sourceJournalEntryId]
  );
  const expenseAmount = expenseAgg.rows[0]?.expense_amount ?? '0';
  if (compareMoney(expenseAmount, '0') <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Source journal has no allocatable expense.', 400, {
      reasonCode: 'SOURCE_EXPENSE_INELIGIBLE',
    });
  }

  const prior = await client.query<{ allocated: string }>(
    `SELECT COALESCE(SUM(allocation_amount), 0)::text AS allocated
     FROM biz.expense_cost_allocation
     WHERE company_id = $1 AND source_journal_entry_id = $2 AND status = 'POSTED'`,
    [body.companyId, body.sourceJournalEntryId]
  );
  const previously = prior.rows[0]?.allocated ?? '0';
  const remainingBefore = subtractMoney(expenseAmount, previously);
  if (compareMoney(allocationAmount, remainingBefore) > 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Allocation exceeds remaining expense.', 400, {
      reasonCode: 'ALLOCATION_EXCEEDS_REMAINING',
      remaining: remainingBefore,
    });
  }
  const remainingAfter = subtractMoney(remainingBefore, allocationAmount);

  await enableCompanyAccounts(client, {
    companyId: body.companyId,
    accountCodes: ['EXPENSE', 'EXPENSE_CLEARING', 'WIP'],
    actorUserId: ctx.userId,
  });
  for (const code of ['EXPENSE', 'EXPENSE_CLEARING', 'WIP']) {
    await assertJournalAccountEligible(client, body.companyId, code);
  }

  const allocationId = randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const clearing = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `AllocateProductionCost:${allocationId}:CLEARING`,
    sourceDocumentType: 'PRODUCTION_COST_CLEARING',
    sourceDocumentId: allocationId,
    memo: `${JT_PRODUCTION_COST} clear expense`,
    lines: [
      {
        accountCode: 'EXPENSE_CLEARING',
        debitBase: allocationAmount,
        creditBase: '0',
        lineMemo: 'Expense to clearing',
      },
      { accountCode: 'EXPENSE', debitBase: '0', creditBase: allocationAmount, lineMemo: 'Capitalize expense' },
    ],
    actorUserId: ctx.userId,
  });
  const wip = await persistBalancedJournalEntry(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `AllocateProductionCost:${allocationId}:WIP`,
    sourceDocumentType: 'PRODUCTION_COST_WIP',
    sourceDocumentId: allocationId,
    memo: `${JT_PRODUCTION_COST} capitalize to WIP`,
    lines: [
      { accountCode: 'WIP', debitBase: allocationAmount, creditBase: '0', lineMemo: 'WIP capitalization' },
      {
        accountCode: 'EXPENSE_CLEARING',
        debitBase: '0',
        creditBase: allocationAmount,
        lineMemo: 'Clear expense clearing',
      },
    ],
    actorUserId: ctx.userId,
  });

  const residual = await client.query<{ net: string }>(
    `SELECT COALESCE(SUM(debit_base - credit_base), 0)::text AS net
     FROM biz.journal_line
     WHERE journal_entry_id = ANY($1::uuid[]) AND account_code = 'EXPENSE_CLEARING'`,
    [[clearing.journalEntryId, wip.journalEntryId]]
  );
  if (compareMoney(residual.rows[0]?.net ?? '1', '0') !== 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Expense clearing residual is not zero.', 400, {
      reasonCode: 'EXPENSE_CLEARING_RESIDUAL',
      residual: residual.rows[0]?.net,
    });
  }

  await client.query(
    `INSERT INTO biz.expense_cost_allocation (
       allocation_id, company_id, moment_id, source_journal_entry_id, source_expense_amount,
       previously_allocated_amount, allocation_amount, remaining_allocatable_amount,
       currency_code, clearing_journal_entry_id, wip_journal_entry_id, status, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5::numeric,$6::numeric,$7::numeric,$8::numeric,$9,$10,$11,'POSTED',$12)`,
    [
      allocationId,
      body.companyId,
      body.momentId,
      body.sourceJournalEntryId,
      expenseAmount,
      previously,
      allocationAmount,
      remainingAfter,
      currencyCode,
      clearing.journalEntryId,
      wip.journalEntryId,
      ctx.userId,
    ]
  );

  const snapshot = {
    commandId: 'AllocateProductionCost',
    allocationId,
    companyId: body.companyId,
    momentId: body.momentId,
    sourceJournalEntryId: body.sourceJournalEntryId,
    allocationAmount,
    remainingAllocatableAmount: remainingAfter,
    clearingJournalEntryId: clearing.journalEntryId,
    wipJournalEntryId: wip.journalEntryId,
    postingTemplateId: JT_PRODUCTION_COST,
    clearingResidual: '0',
    postsFinancial: true,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'AllocateProductionCost',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'ProductionCostAllocated',
    domainCode: DOMAIN,
    aggregateType: 'EXPENSE_COST_ALLOCATION',
    aggregateId: allocationId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_ALLOCATE_PRODUCTION_COST',
    auditResourceType: 'EXPENSE_COST_ALLOCATION',
    auditResourceId: allocationId,
    afterSnapshot: snapshot,
  });
  return { ...snapshot, domainEventId };
}
