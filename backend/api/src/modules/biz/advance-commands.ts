/**
 * AMD-FIN-002 / F-P34-ADV — RecordCustomerAdvance / RecordSupplierAdvance / AllocateAdvance.
 * JT_ADVANCE_IN / JT_ADVANCE_OUT / JT_ADVANCE_APPLY_AR / JT_ADVANCE_APPLY_AP.
 * No duplicate cash/revenue/expense. Tax-complete paths blocked until P3.5.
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
import { assertFundingForPaymentRecording, compareMoney, subtractMoney } from './funding-integrity';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import { assertObligationSettlementEligible } from './settlement-eligibility';
import type {
  AllocateAdvanceInput,
  RecordCustomerAdvanceInput,
  RecordSupplierAdvanceInput,
} from './schemas';

export const P34_ADVANCE_COMMANDS = [
  'RecordCustomerAdvance',
  'RecordSupplierAdvance',
  'AllocateAdvance',
] as const;

export type P34AdvanceCommand = (typeof P34_ADVANCE_COMMANDS)[number];

export const JT_ADVANCE_IN = 'JT_ADVANCE_IN';
export const JT_ADVANCE_OUT = 'JT_ADVANCE_OUT';
export const JT_ADVANCE_APPLY_AR = 'JT_ADVANCE_APPLY_AR';
export const JT_ADVANCE_APPLY_AP = 'JT_ADVANCE_APPLY_AP';

const DOMAIN = 'BUSINESS';

async function assertFinanceActor(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string,
  action: string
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
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Moment must be active.', 400, {
      reasonCode: 'MOMENT_NOT_ACTIVE',
    });
  }
  if (moment.momentType === 'OWN_BUSINESS_CAMPAIGN') {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Advances are forbidden for Own Business Campaign.',
      403,
      { reasonCode: 'OWN_CAMPAIGN_ADVANCE_FORBIDDEN' }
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
    action,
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

function assertTaxTreatmentAllowed(taxTreatment: string | null | undefined) {
  const t = (taxTreatment ?? 'NOT_RECORDED').toUpperCase();
  if (t === 'TAX_INCLUDED' || t === 'TAX_EXTRA') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Tax-complete advance paths are blocked until WP-P3.5 tax contracts activate.',
      400,
      { reasonCode: 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35', taxTreatment: t }
    );
  }
  if (t !== 'NOT_APPLICABLE' && t !== 'NOT_RECORDED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid taxTreatment.', 400, {
      reasonCode: 'INVALID_TAX_TREATMENT',
    });
  }
  return t as 'NOT_APPLICABLE' | 'NOT_RECORDED';
}

async function resolveTenderAccount(
  client: PoolClient,
  input: {
    companyId: string;
    paymentAccountCode: 'CASH' | 'BANK';
    companyAccountId?: string | null;
    actorUserId: string;
  }
) {
  await enableCompanyAccounts(client, {
    companyId: input.companyId,
    accountCodes: [input.paymentAccountCode, 'CUSTOMER_ADVANCE', 'SUPPLIER_ADVANCE'],
    actorUserId: input.actorUserId,
  });
  if (input.paymentAccountCode === 'BANK') {
    if (!input.companyAccountId) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'companyAccountId is required for BANK advances.',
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
  const cash = await client.query<{ company_account_id: string; account_instance_key: string }>(
    `SELECT company_account_id, account_instance_key FROM biz.company_account
     WHERE company_id = $1 AND account_code = 'CASH' AND account_instance_key = 'DEFAULT'
     FOR UPDATE`,
    [input.companyId]
  );
  if (!cash.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'CASH account is not enabled.', 400, {
      reasonCode: 'COMPANY_ACCOUNT_NOT_ENABLED',
    });
  }
  return {
    companyAccountId: cash.rows[0].company_account_id,
    accountCode: 'CASH',
    accountInstanceKey: cash.rows[0].account_instance_key,
  };
}

export async function recordCustomerAdvanceCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordCustomerAdvanceInput
) {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertFinanceActor(client, ctx, companyId, momentId, 'RecordCustomerAdvance');
  const taxTreatment = assertTaxTreatmentAllowed(body.taxTreatment);

  const company = await loadCompany(client, companyId);
  if (!company) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency advances are blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_ADVANCE_BLOCKED',
    });
  }
  const amount = parseMoneyDecimal(body.amount, currencyCode, { allowZero: false, field: 'amount' });
  const paymentAccountCode = (body.paymentAccountCode ?? 'CASH') as 'CASH' | 'BANK';
  if (paymentAccountCode !== 'CASH' && paymentAccountCode !== 'BANK') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'paymentAccountCode must be CASH or BANK.', 400);
  }

  const party = await client.query(
    `SELECT 1 FROM biz.party WHERE company_id = $1 AND party_id = $2 AND status = 'ACTIVE'`,
    [companyId, body.partyId]
  );
  if (!party.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Party not found for company.', 400, {
      reasonCode: 'PARTY_NOT_FOUND',
    });
  }

  const tender = await resolveTenderAccount(client, {
    companyId,
    paymentAccountCode,
    companyAccountId: body.companyAccountId,
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, companyId, paymentAccountCode, {
    companyAccountId: tender.companyAccountId,
  });
  await assertJournalAccountEligible(client, companyId, 'CUSTOMER_ADVANCE');

  const advanceId = randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const lines = [
    { accountCode: paymentAccountCode, debitBase: amount, creditBase: '0', lineMemo: 'Customer advance receipt' },
    {
      accountCode: 'CUSTOMER_ADVANCE',
      debitBase: '0',
      creditBase: amount,
      partyId: body.partyId,
      lineMemo: 'Customer advance liability',
    },
  ];

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId,
    momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordCustomerAdvance:${advanceId}`,
    sourceDocumentType: 'CUSTOMER_ADVANCE',
    sourceDocumentId: advanceId,
    memo: `${JT_ADVANCE_IN} customer advance`,
    lines,
    actorUserId: ctx.userId,
  });

  await client.query(
    `INSERT INTO biz.advance (
       advance_id, company_id, moment_id, advance_kind, party_id, company_account_id,
       currency_code, original_amount, remaining_amount, status, journal_entry_id,
       tax_treatment, version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'CUSTOMER',$4,$5,$6,$7::numeric,$7::numeric,'OPEN',$8,$9,1,$10,$10
     )`,
    [
      advanceId,
      companyId,
      momentId,
      body.partyId,
      tender.companyAccountId,
      currencyCode,
      amount,
      journalEntryId,
      taxTreatment,
      ctx.userId,
    ]
  );

  const snapshot = {
    advanceId,
    companyId,
    momentId,
    advanceKind: 'CUSTOMER',
    partyId: body.partyId,
    amount,
    remainingAmount: amount,
    currencyCode,
    paymentAccountCode,
    companyAccountId: tender.companyAccountId,
    journalEntryId,
    postingTemplateId: JT_ADVANCE_IN,
    taxTreatment,
    newRevenue: '0',
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordCustomerAdvance',
    companyId,
    momentId,
    eventName: 'CustomerAdvanceRecorded',
    domainCode: DOMAIN,
    aggregateType: 'ADVANCE',
    aggregateId: advanceId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORDCUSTOMERADVANCE',
    auditResourceType: 'ADVANCE',
    auditResourceId: advanceId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    advanceId,
    companyId,
    momentId,
    advanceKind: 'CUSTOMER' as const,
    amount,
    remainingAmount: amount,
    currencyCode,
    journalEntryId,
    postingTemplateId: JT_ADVANCE_IN,
    taxTreatment,
    eventIds: [domainEventId],
  };
}

export async function recordSupplierAdvanceCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordSupplierAdvanceInput
) {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertFinanceActor(client, ctx, companyId, momentId, 'RecordSupplierAdvance');
  const taxTreatment = assertTaxTreatmentAllowed(body.taxTreatment);

  const company = await loadCompany(client, companyId);
  if (!company) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (currencyCode !== company.baseCurrencyCode) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Cross-currency advances are blocked.', 400, {
      reasonCode: 'CROSS_CURRENCY_ADVANCE_BLOCKED',
    });
  }
  const amount = parseMoneyDecimal(body.amount, currencyCode, { allowZero: false, field: 'amount' });
  const paymentAccountCode = (body.paymentAccountCode ?? 'CASH') as 'CASH' | 'BANK';

  const party = await client.query(
    `SELECT 1 FROM biz.party WHERE company_id = $1 AND party_id = $2 AND status = 'ACTIVE'`,
    [companyId, body.partyId]
  );
  if (!party.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Party not found for company.', 400, {
      reasonCode: 'PARTY_NOT_FOUND',
    });
  }

  const tender = await resolveTenderAccount(client, {
    companyId,
    paymentAccountCode,
    companyAccountId: body.companyAccountId,
    actorUserId: ctx.userId,
  });
  await assertFundingForPaymentRecording(client, {
    companyId,
    companyAccountId: tender.companyAccountId,
    accountCode: paymentAccountCode,
    paymentAmount: amount,
  });
  await assertJournalAccountEligible(client, companyId, 'SUPPLIER_ADVANCE');
  await assertJournalAccountEligible(client, companyId, paymentAccountCode, {
    companyAccountId: tender.companyAccountId,
  });

  const advanceId = randomUUID();
  const effectiveOn = body.businessEffectiveOn ?? new Date().toISOString().slice(0, 10);
  const lines = [
    {
      accountCode: 'SUPPLIER_ADVANCE',
      debitBase: amount,
      creditBase: '0',
      partyId: body.partyId,
      lineMemo: 'Supplier advance asset',
    },
    { accountCode: paymentAccountCode, debitBase: '0', creditBase: amount, lineMemo: 'Supplier advance payment' },
  ];

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId,
    momentId,
    businessEffectiveOn: effectiveOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId: `RecordSupplierAdvance:${advanceId}`,
    sourceDocumentType: 'SUPPLIER_ADVANCE',
    sourceDocumentId: advanceId,
    memo: `${JT_ADVANCE_OUT} supplier advance`,
    lines,
    actorUserId: ctx.userId,
  });

  await client.query(
    `INSERT INTO biz.advance (
       advance_id, company_id, moment_id, advance_kind, party_id, company_account_id,
       currency_code, original_amount, remaining_amount, status, journal_entry_id,
       tax_treatment, version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,'SUPPLIER',$4,$5,$6,$7::numeric,$7::numeric,'OPEN',$8,$9,1,$10,$10
     )`,
    [
      advanceId,
      companyId,
      momentId,
      body.partyId,
      tender.companyAccountId,
      currencyCode,
      amount,
      journalEntryId,
      taxTreatment,
      ctx.userId,
    ]
  );

  const snapshot = {
    advanceId,
    companyId,
    momentId,
    advanceKind: 'SUPPLIER',
    partyId: body.partyId,
    amount,
    remainingAmount: amount,
    currencyCode,
    paymentAccountCode,
    companyAccountId: tender.companyAccountId,
    journalEntryId,
    postingTemplateId: JT_ADVANCE_OUT,
    taxTreatment,
    newExpense: '0',
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'RecordSupplierAdvance',
    companyId,
    momentId,
    eventName: 'SupplierAdvanceRecorded',
    domainCode: DOMAIN,
    aggregateType: 'ADVANCE',
    aggregateId: advanceId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_RECORDSUPPLIERADVANCE',
    auditResourceType: 'ADVANCE',
    auditResourceId: advanceId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    advanceId,
    companyId,
    momentId,
    advanceKind: 'SUPPLIER' as const,
    amount,
    remainingAmount: amount,
    currencyCode,
    journalEntryId,
    postingTemplateId: JT_ADVANCE_OUT,
    taxTreatment,
    eventIds: [domainEventId],
  };
}

export async function allocateAdvanceCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: AllocateAdvanceInput
) {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertFinanceActor(client, ctx, companyId, momentId, 'AllocateAdvance');

  if (body.confirmExcessToAdvance === true) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Combined settlement/excess-to-advance posting contract is underspecified until tax + combined approval component semantics are approved.',
      400,
      {
        reasonCode: 'EXCESS_TO_ADVANCE_CONTRACT_MISSING',
        missing: [
          'combined settlement+advance journal template',
          'component risk/approval classification for combined path',
          'jurisdiction tax treatment on excess conversion',
        ],
      }
    );
  }

  const allocations = body.allocations ?? [];
  if (!allocations.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Explicit allocation lines are required.', 400, {
      reasonCode: 'ALLOCATION_LINES_REQUIRED',
    });
  }

  const adv = await client.query<{
    advance_id: string;
    company_id: string;
    moment_id: string;
    advance_kind: 'CUSTOMER' | 'SUPPLIER';
    party_id: string;
    currency_code: string;
    remaining_amount: string;
    status: string;
    version: string;
    journal_entry_id: string | null;
  }>(
    `SELECT advance_id, company_id, moment_id, advance_kind, party_id, currency_code,
            remaining_amount::text, status, version::text, journal_entry_id
     FROM biz.advance WHERE advance_id = $1 FOR UPDATE`,
    [body.advanceId]
  );
  const advance = adv.rows[0];
  if (!advance || advance.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Advance not found.', 404, {
      reasonCode: 'ADVANCE_NOT_FOUND',
    });
  }
  if (!advance.journal_entry_id) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Advance is not journal-backed.', 400, {
      reasonCode: 'ADVANCE_NOT_JOURNAL_BACKED',
    });
  }
  if (advance.status === 'APPLIED' || advance.status === 'REVERSED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Advance is not available for allocation.', 400, {
      reasonCode: 'ADVANCE_NOT_AVAILABLE',
    });
  }

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  if (currencyCode !== advance.currency_code) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Currency mismatch.', 400, {
      reasonCode: 'CURRENCY_MISMATCH',
    });
  }

  // Deterministic lock order by obligation_id.
  const sorted = [...allocations].sort((a, b) => a.obligationId.localeCompare(b.obligationId));
  const applied: Array<{
    obligationId: string;
    amount: string;
    journalEntryId: string;
    allocationId: string;
  }> = [];

  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: ['CUSTOMER_ADVANCE', 'SUPPLIER_ADVANCE', 'AR', 'AP'],
    actorUserId: ctx.userId,
  });

  const parsedAmounts = sorted.map((line) =>
    parseMoneyDecimal(line.amount, currencyCode, { allowZero: false, field: 'amount' })
  );
  let scale = 4;
  for (const amt of parsedAmounts) {
    scale = Math.max(scale, (amt.split('.')[1] ?? '').length);
  }
  let sum = 0n;
  for (const amt of parsedAmounts) {
    const [w, f = ''] = amt.split('.');
    sum += BigInt(w + f.padEnd(scale, '0'));
  }
  const sumStr = sum.toString().padStart(scale + 1, '0');
  const totalAlloc = `${sumStr.slice(0, -scale)}.${sumStr.slice(-scale)}`;

  if (compareMoney(totalAlloc, advance.remaining_amount) > 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Advance over-allocation.', 400, {
      reasonCode: 'OVER_ALLOCATION',
      totalAlloc,
      remainingAmount: advance.remaining_amount,
    });
  }

  const expectedKind = advance.advance_kind === 'CUSTOMER' ? 'RECEIVABLE' : 'PAYABLE';
  const templateId =
    advance.advance_kind === 'CUSTOMER' ? JT_ADVANCE_APPLY_AR : JT_ADVANCE_APPLY_AP;

  for (const line of sorted) {
    const amt = parseMoneyDecimal(line.amount, currencyCode, { allowZero: false, field: 'amount' });
    const obl = await assertObligationSettlementEligible(client, {
      companyId,
      obligationId: line.obligationId,
      expectedKind,
      currencyCode,
    });
    // Lock obligation in order
    await client.query(`SELECT obligation_id FROM biz.obligation WHERE obligation_id = $1 FOR UPDATE`, [
      obl.obligationId,
    ]);
    if (obl.partyId !== advance.party_id) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Advance party mismatch.', 400, {
        reasonCode: 'CROSS_PARTY_REJECTION',
      });
    }
    if (obl.momentId !== momentId) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Obligation moment mismatch.', 400, {
        reasonCode: 'OBLIGATION_MOMENT_MISMATCH',
      });
    }
    if (compareMoney(amt, obl.outstandingAmount) > 0) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Allocation exceeds outstanding.', 400, {
        reasonCode: 'OVER_SETTLEMENT',
      });
    }

    const allocationId = randomUUID();
    const lines =
      advance.advance_kind === 'CUSTOMER'
        ? [
            {
              accountCode: 'CUSTOMER_ADVANCE',
              debitBase: amt,
              creditBase: '0',
              partyId: advance.party_id,
              lineMemo: 'Apply customer advance',
            },
            {
              accountCode: 'AR',
              debitBase: '0',
              creditBase: amt,
              partyId: advance.party_id,
              lineMemo: 'AR from advance',
            },
          ]
        : [
            {
              accountCode: 'AP',
              debitBase: amt,
              creditBase: '0',
              partyId: advance.party_id,
              lineMemo: 'AP from advance',
            },
            {
              accountCode: 'SUPPLIER_ADVANCE',
              debitBase: '0',
              creditBase: amt,
              partyId: advance.party_id,
              lineMemo: 'Apply supplier advance',
            },
          ];

    const { journalEntryId } = await persistBalancedJournalEntry(client, {
      companyId,
      momentId,
      businessEffectiveOn: new Date().toISOString().slice(0, 10),
      baseCurrencyCode: currencyCode,
      sourceCommandId: `AllocateAdvance:${allocationId}`,
      sourceDocumentType: 'ADVANCE_APPLICATION',
      sourceDocumentId: allocationId,
      memo: `${templateId} apply`,
      lines,
      actorUserId: ctx.userId,
    });

    await client.query(
      `INSERT INTO biz.advance_allocation (
         advance_allocation_id, company_id, advance_id, obligation_id,
         allocated_amount, currency_code, journal_entry_id, created_by_user_id
       ) VALUES ($1,$2,$3,$4,$5::numeric,$6,$7,$8)`,
      [allocationId, companyId, advance.advance_id, obl.obligationId, amt, currencyCode, journalEntryId, ctx.userId]
    );

    const nextOutstanding = subtractMoney(obl.outstandingAmount, amt);
    const nextStatus = compareMoney(nextOutstanding, '0') === 0 ? 'SETTLED' : 'PARTIAL';
    const upd = await client.query(
      `UPDATE biz.obligation
       SET outstanding_amount = $2::numeric, status = $3, version = version + 1,
           updated_at = now(), updated_by_user_id = $4
       WHERE obligation_id = $1 AND version = $5
       RETURNING version`,
      [obl.obligationId, nextOutstanding, nextStatus, ctx.userId, obl.version]
    );
    if (!upd.rows[0]) {
      throw new AppError(ErrorCode.VERSION_CONFLICT, 'Obligation version conflict.', 409, {
        reasonCode: 'OBLIGATION_VERSION_CONFLICT',
      });
    }
    applied.push({ obligationId: obl.obligationId, amount: amt, journalEntryId, allocationId });
  }

  const nextRemaining = subtractMoney(advance.remaining_amount, totalAlloc);
  const advStatus = compareMoney(nextRemaining, '0') === 0 ? 'APPLIED' : 'PARTIAL';

  const advUpd = await client.query(
    `UPDATE biz.advance
     SET remaining_amount = $2::numeric, status = $3, version = version + 1,
         updated_at = now(), updated_by_user_id = $4
     WHERE advance_id = $1 AND version = $5
     RETURNING version::text, remaining_amount::text, status`,
    [advance.advance_id, nextRemaining, advStatus, ctx.userId, advance.version]
  );
  if (!advUpd.rows[0]) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Advance version conflict.', 409, {
      reasonCode: 'ADVANCE_VERSION_CONFLICT',
    });
  }

  const snapshot = {
    advanceId: advance.advance_id,
    companyId,
    momentId,
    allocations: applied,
    totalAllocated: totalAlloc,
    remainingAmount: advUpd.rows[0].remaining_amount,
    advanceStatus: advUpd.rows[0].status,
    postingTemplateId: templateId,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'AllocateAdvance',
    companyId,
    momentId,
    eventName: 'AdvanceAllocated',
    domainCode: DOMAIN,
    aggregateType: 'ADVANCE',
    aggregateId: advance.advance_id,
    aggregateVersion: Number(advUpd.rows[0].version),
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_ALLOCATEADVANCE',
    auditResourceType: 'ADVANCE',
    auditResourceId: advance.advance_id,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED' as const,
    advanceId: advance.advance_id,
    companyId,
    momentId,
    totalAllocated: totalAlloc,
    remainingAmount: String(advUpd.rows[0].remaining_amount),
    advanceStatus: String(advUpd.rows[0].status),
    allocations: applied,
    postingTemplateId: templateId,
    eventIds: [domainEventId],
  };
}
