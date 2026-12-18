/**
 * WP-P3.4 + AMD-INT-001 C6 (DEC-FIN-OVERPAY-01) — CollectMoney / PaySomeone settlement
 * and combined settlement + confirmed advance.
 *
 * Customer collection: Dr CASH/BANK total; Cr AR allocated; Cr CUSTOMER_ADVANCE confirmed remainder.
 * Supplier payment:    Dr AP allocated; Dr SUPPLIER_ADVANCE confirmed remainder; Cr CASH/BANK total.
 *
 * One cash movement, one balanced journal, one atomic transaction.
 * No duplicate revenue/expense, no automatic oldest-first allocation, no silent advance creation,
 * no unsupported overdraft, and tax-dependent advance paths fail closed while REL-STAT-01 is OPEN.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import {
  assertIsoCurrencyCode,
  minorUnitsToMoney,
  moneyToMinorUnits,
  normalizeStoredMoneyDecimal,
  parseMoneyDecimal,
} from './decimal';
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

type EligibleObligation = Awaited<ReturnType<typeof assertObligationSettlementEligible>>;

export const P34_SETTLEMENT_COMMANDS = ['CollectMoney', 'PaySomeone'] as const;
export type P34SettlementCommand = (typeof P34_SETTLEMENT_COMMANDS)[number];

const DOMAIN = 'BUSINESS';

const BLOCKED_ADVANCE_TAX_TREATMENTS = new Set([
  'TAX_INCLUDED',
  'TAX_EXTRA',
  'EXEMPT',
  'STATUTORY_GST',
]);

async function assertSettlementActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  kind: 'COLLECTION' | 'PAYMENT'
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
  // Own Business Campaign: forbid client collections only. Vendor PaySomeone remains allowed
  // so campaign spend can settle without inventing client receivables.
  if (moment.momentType === 'OWN_BUSINESS_CAMPAIGN' && kind === 'COLLECTION') {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client collection is forbidden for Own Business Campaign.',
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

interface ResolvedAllocationPlan {
  partyId: string | null;
  lines: Array<{
    obligation: EligibleObligation;
    allocatedMinor: bigint;
    allocatedAmount: string;
    nextOutstandingMinor: bigint;
    nextOutstanding: string;
  }>;
  allocatedTotalMinor: bigint;
  allocatedTotal: string;
  excessMinor: bigint;
  excessAmount: string;
  hasExcess: boolean;
}

async function resolveAllocationPlan(
  client: PoolClient,
  args: {
    companyId: string;
    momentId: string;
    expectedKind: 'RECEIVABLE' | 'PAYABLE';
    currencyCode: string;
    totalMinor: bigint;
    totalAmount: string;
    body: SettleObligationInput;
  }
): Promise<ResolvedAllocationPlan> {
  const { companyId, momentId, expectedKind, currencyCode, totalMinor, totalAmount, body } = args;

  // Multi-obligation explicit allocation lines path
  if (body.allocations && body.allocations.length > 0) {
    const seen = new Set<string>();
    const parsedLines: Array<{ obligationId: string; allocatedMinor: bigint; allocatedAmount: string }> = [];
    for (const rawLine of body.allocations) {
      if (seen.has(rawLine.obligationId)) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Duplicate obligationId in explicit settlement allocations.',
          400,
          { reasonCode: 'DUPLICATE_OBLIGATION_ALLOCATION', obligationId: rawLine.obligationId }
        );
      }
      seen.add(rawLine.obligationId);
      const amt = parseMoneyDecimal(rawLine.amount, currencyCode, {
        allowZero: false,
        field: 'allocations.amount',
      });
      parsedLines.push({
        obligationId: rawLine.obligationId,
        allocatedMinor: moneyToMinorUnits(amt, currencyCode),
        allocatedAmount: amt,
      });
    }

    // Lock obligations in deterministic UUID order to prevent deadlocks under concurrency
    const sortedIds = [...parsedLines].sort((a, b) => a.obligationId.localeCompare(b.obligationId));
    const lockedMap = new Map<string, EligibleObligation>();
    let partyId: string | null = null;
    let partyInitialized = false;
    for (const item of sortedIds) {
      const obl = await assertObligationSettlementEligible(client, {
        companyId,
        obligationId: item.obligationId,
        expectedKind,
        currencyCode,
      });
      if (obl.momentId !== momentId) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation moment mismatch.', 400, {
          reasonCode: 'OBLIGATION_MOMENT_MISMATCH',
          obligationId: obl.obligationId,
        });
      }
      if (!partyInitialized) {
        partyId = obl.partyId;
        partyInitialized = true;
      } else if (partyId !== obl.partyId) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'All allocated obligations in a single settlement must belong to the same party.',
          400,
          { reasonCode: 'CROSS_PARTY_ALLOCATION_BLOCKED', partyId, otherPartyId: obl.partyId }
        );
      }
      lockedMap.set(obl.obligationId, obl);
    }

    let allocatedTotalMinor = 0n;
    const planLines: ResolvedAllocationPlan['lines'] = [];
    for (const item of parsedLines) {
      const obl = lockedMap.get(item.obligationId)!;
      const outNormalized = normalizeStoredMoneyDecimal(obl.outstandingAmount, currencyCode, {
        allowZero: true,
        field: 'outstandingAmount',
      });
      const outMinor = moneyToMinorUnits(outNormalized, currencyCode);
      if (item.allocatedMinor > outMinor) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          'Explicit allocation line exceeds obligation outstanding balance.',
          400,
          {
            reasonCode: 'OVER_ALLOCATION',
            obligationId: obl.obligationId,
            allocatedAmount: item.allocatedAmount,
            outstandingAmount: outNormalized,
          }
        );
      }
      allocatedTotalMinor += item.allocatedMinor;
      const nextOutMinor = outMinor - item.allocatedMinor;
      planLines.push({
        obligation: obl,
        allocatedMinor: item.allocatedMinor,
        allocatedAmount: item.allocatedAmount,
        nextOutstandingMinor: nextOutMinor,
        nextOutstanding: minorUnitsToMoney(nextOutMinor, currencyCode),
      });
    }

    if (allocatedTotalMinor > totalMinor) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Sum of explicit obligation allocations exceeds total settlement amount.',
        400,
        {
          reasonCode: 'ALLOCATION_EXCEEDS_TOTAL',
          allocatedTotal: minorUnitsToMoney(allocatedTotalMinor, currencyCode),
          totalAmount,
        }
      );
    }

    const excessMinor = totalMinor - allocatedTotalMinor;
    const hasExcess = excessMinor > 0n;
    if (hasExcess && body.confirmExcessToAdvance !== true) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Excess payment over allocated obligations requires explicit confirmExcessToAdvance=true.',
        400,
        {
          reasonCode: 'OVER_SETTLEMENT',
          amount: totalAmount,
          allocatedTotal: minorUnitsToMoney(allocatedTotalMinor, currencyCode),
          excessAmount: minorUnitsToMoney(excessMinor, currencyCode),
        }
      );
    }

    return {
      partyId,
      lines: planLines,
      allocatedTotalMinor,
      allocatedTotal: minorUnitsToMoney(allocatedTotalMinor, currencyCode),
      excessMinor,
      excessAmount: hasExcess ? minorUnitsToMoney(excessMinor, currencyCode) : '0',
      hasExcess,
    };
  }

  // Single-obligation path (explicit obligationId)
  if (!body.obligationId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Explicit obligationId or allocations required.', 400, {
      reasonCode: 'EXPLICIT_ALLOCATION_REQUIRED',
    });
  }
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
  const outNormalized = normalizeStoredMoneyDecimal(obl.outstandingAmount, currencyCode, {
    allowZero: true,
    field: 'outstandingAmount',
  });
  const outMinor = moneyToMinorUnits(outNormalized, currencyCode);
  const hasExcess = totalMinor > outMinor;
  if (hasExcess && body.confirmExcessToAdvance !== true) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement exceeds outstanding balance.', 400, {
      reasonCode: 'OVER_SETTLEMENT',
      amount: totalAmount,
      outstandingAmount: outNormalized,
    });
  }
  const allocatedMinor = hasExcess ? outMinor : totalMinor;
  const excessMinor = hasExcess ? totalMinor - outMinor : 0n;
  const nextOutMinor = outMinor - allocatedMinor;
  return {
    partyId: obl.partyId,
    lines: [
      {
        obligation: obl,
        allocatedMinor,
        allocatedAmount: minorUnitsToMoney(allocatedMinor, currencyCode),
        nextOutstandingMinor: nextOutMinor,
        nextOutstanding: minorUnitsToMoney(nextOutMinor, currencyCode),
      },
    ],
    allocatedTotalMinor: allocatedMinor,
    allocatedTotal: minorUnitsToMoney(allocatedMinor, currencyCode),
    excessMinor,
    excessAmount: hasExcess ? minorUnitsToMoney(excessMinor, currencyCode) : '0',
    hasExcess,
  };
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
  await assertSettlementActor(client, ctx, companyId, momentId, kind);

  const company = await loadCompany(client, companyId);
  if (!company) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency settlement is blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_SETTLEMENT_BLOCKED',
    });
  }

  const amount = parseMoneyDecimal(body.amount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });
  const totalMinor = moneyToMinorUnits(amount, currencyCode);

  const cashAccount = (body.paymentAccountCode ?? 'CASH').trim().toUpperCase();
  if (cashAccount !== 'CASH' && cashAccount !== 'BANK') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'paymentAccountCode must be CASH or BANK.', 400, {
      reasonCode: 'INVALID_PAYMENT_ACCOUNT',
      paymentAccountCode: cashAccount,
    });
  }

  const expectedKind = kind === 'COLLECTION' ? 'RECEIVABLE' : 'PAYABLE';
  const plan = await resolveAllocationPlan(client, {
    companyId,
    momentId,
    expectedKind,
    currencyCode,
    totalMinor,
    totalAmount: amount,
    body,
  });

  // Tax-dependent / statutory / inferred-exempt advance paths remain strictly fail-closed while REL-STAT-01 is OPEN.
  const rawTax = body.taxTreatment ?? 'NOT_RECORDED';
  if (plan.hasExcess && !plan.partyId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Combined settlement with advance requires an eligible party on the obligation.',
      400,
      { reasonCode: 'ADVANCE_PARTY_REQUIRED' }
    );
  }
  if (plan.hasExcess && BLOCKED_ADVANCE_TAX_TREATMENTS.has(rawTax)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Advance tax or inferred exemption on overpayment remains fail-closed while REL-STAT-01 is open.',
      400,
      { reasonCode: 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35', taxTreatment: rawTax }
    );
  }
  const storedTaxTreatment = rawTax === 'NOT_APPLICABLE' ? 'NOT_APPLICABLE' : 'NOT_RECORDED';
  const advanceCode = kind === 'COLLECTION' ? 'CUSTOMER_ADVANCE' : 'SUPPLIER_ADVANCE';

  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: [
      cashAccount,
      expectedKind === 'RECEIVABLE' ? 'AR' : 'AP',
      ...(plan.hasExcess ? [advanceCode] : []),
    ],
    actorUserId: ctx.userId,
  });

  let resolvedCompanyAccountId: string;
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
  if (plan.hasExcess) {
    await assertJournalAccountEligible(client, companyId, advanceCode);
  }

  if (kind === 'PAYMENT') {
    await assertFundingForPaymentRecording(client, {
      companyId,
      companyAccountId: resolvedCompanyAccountId,
      accountCode: cashAccount as 'CASH' | 'BANK',
      paymentAmount: amount,
    });
  }

  // Exact total reconciliation guard: sum(allocated) + excess === totalAmount
  if (plan.allocatedTotalMinor + plan.excessMinor !== totalMinor) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Settlement total reconciliation failed.', 400, {
      reasonCode: 'SETTLEMENT_TOTAL_MISMATCH',
    });
  }

  const settlementId = randomUUID();
  const sourceCommandId = `${commandId}:${settlementId}`;
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);

  // One cash movement, one balanced journal entry
  const lines =
    kind === 'COLLECTION'
      ? [
          { accountCode: cashAccount, debitBase: amount, creditBase: '0', lineMemo: 'Collection tender' },
          {
            accountCode: 'AR',
            debitBase: '0',
            creditBase: plan.allocatedTotal,
            partyId: plan.partyId,
            lineMemo: 'AR settlement',
          },
          ...(plan.hasExcess
            ? [
                {
                  accountCode: 'CUSTOMER_ADVANCE',
                  debitBase: '0',
                  creditBase: plan.excessAmount,
                  partyId: plan.partyId,
                  lineMemo: 'Confirmed excess to customer advance',
                },
              ]
            : []),
        ]
      : [
          {
            accountCode: 'AP',
            debitBase: plan.allocatedTotal,
            creditBase: '0',
            partyId: plan.partyId,
            lineMemo: 'AP settlement',
          },
          ...(plan.hasExcess
            ? [
                {
                  accountCode: 'SUPPLIER_ADVANCE',
                  debitBase: plan.excessAmount,
                  creditBase: '0',
                  partyId: plan.partyId,
                  lineMemo: 'Confirmed excess to supplier advance',
                },
              ]
            : []),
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
    memo: `${templateId} ${kind}${plan.hasExcess ? ' + ADVANCE' : ''}`,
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
      plan.partyId,
      currencyCode,
      amount,
      effectiveOn,
      journalEntryId,
      JSON.stringify({ paymentAccountCode: cashAccount, companyAccountId: resolvedCompanyAccountId }),
      ctx.userId,
    ]
  );

  const updatedObligations: Array<{
    obligationId: string;
    allocatedAmount: string;
    outstandingAmount: string;
    status: string;
  }> = [];

  for (const line of plan.lines) {
    await client.query(
      `INSERT INTO biz.settlement_allocation (
         allocation_id, company_id, settlement_id, obligation_id,
         allocated_amount, currency_code, created_by_user_id
       ) VALUES ($1,$2,$3,$4,$5::numeric,$6,$7)`,
      [
        randomUUID(),
        companyId,
        settlementId,
        line.obligation.obligationId,
        line.allocatedAmount,
        currencyCode,
        ctx.userId,
      ]
    );
    const nextStatus = line.nextOutstandingMinor === 0n ? 'SETTLED' : 'PARTIAL';
    const upd = await client.query<{ outstanding_amount: string; status: string }>(
      `UPDATE biz.obligation
       SET outstanding_amount = $2::numeric,
           status = $3,
           version = version + 1,
           updated_at = now(),
           updated_by_user_id = $4
       WHERE obligation_id = $1 AND version = $5
       RETURNING outstanding_amount::text, status`,
      [
        line.obligation.obligationId,
        line.nextOutstanding,
        nextStatus,
        ctx.userId,
        line.obligation.version,
      ]
    );
    if (!upd.rows[0]) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Obligation version conflict during settlement.', 409, {
        reasonCode: 'OBLIGATION_VERSION_CONFLICT',
        obligationId: line.obligation.obligationId,
      });
    }
    updatedObligations.push({
      obligationId: line.obligation.obligationId,
      allocatedAmount: line.allocatedAmount,
      outstandingAmount: upd.rows[0].outstanding_amount,
      status: upd.rows[0].status,
    });
  }

  let advanceId: string | null = null;
  if (plan.hasExcess) {
    advanceId = randomUUID();
    await client.query(
      `INSERT INTO biz.advance (
         advance_id, company_id, moment_id, advance_kind, party_id, company_account_id,
         currency_code, original_amount, remaining_amount, status, journal_entry_id,
         tax_treatment, version, created_by_user_id, updated_by_user_id
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8::numeric,$8::numeric,'OPEN',$9,$10,1,$11,$11
       )`,
      [
        advanceId,
        companyId,
        momentId,
        kind === 'COLLECTION' ? 'CUSTOMER' : 'SUPPLIER',
        plan.partyId,
        resolvedCompanyAccountId,
        currencyCode,
        plan.excessAmount,
        journalEntryId,
        storedTaxTreatment,
        ctx.userId,
      ]
    );
  }

  const primary = updatedObligations[0]!;
  const snapshot = {
    settlementId,
    companyId,
    momentId,
    settlementKind: kind,
    obligationId: primary.obligationId,
    partyId: plan.partyId,
    amount,
    currencyCode,
    paymentAccountCode: cashAccount,
    companyAccountId: resolvedCompanyAccountId,
    businessEffectiveOn: effectiveOn,
    journalEntryId,
    postingTemplateId: templateId,
    obligationOutstandingAmount: primary.outstandingAmount,
    obligationStatus: primary.status,
    allocations: updatedObligations,
    allocatedAmount: plan.allocatedTotal,
    excessAmount: plan.excessAmount,
    advanceId,
    confirmExcessToAdvance: plan.hasExcess,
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
    auditActionCode: kind === 'COLLECTION' ? 'BIZ_COLLECT_MONEY' : 'BIZ_PAY_SOMEONE',
    auditResourceType: 'SETTLEMENT',
    auditResourceId: settlementId,
    afterSnapshot: snapshot,
  });

  return { ...snapshot, domainEventId };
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
