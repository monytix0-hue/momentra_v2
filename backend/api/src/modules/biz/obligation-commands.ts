/**
 * WP-P3.3 + AMD-FIN-001 — Opening receivable/payable with atomic JT_OPENING_* journals.
 * EQUITY offset with opening_classification=OPENING_BALANCE. No revenue/expense/cash/stock/GST.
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
  assertJournalAccountEligible,
  enableCompanyAccounts,
} from './financial-accounts';
import { persistBalancedJournalEntry } from './journal-foundation';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember, loadCompany } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import type { RecordOpeningObligationInput } from './schemas';

export const P33_OBLIGATION_COMMANDS = [
  'RecordOpeningReceivable',
  'RecordOpeningPayable',
] as const;

export type P33ObligationCommand = (typeof P33_OBLIGATION_COMMANDS)[number];

export const JT_OPENING_AR = 'JT_OPENING_AR';
export const JT_OPENING_AP = 'JT_OPENING_AP';
export const OPENING_CLASSIFICATION = 'OPENING_BALANCE' as const;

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

async function assertRequiredParty(
  client: PoolClient,
  companyId: string,
  partyId: string
): Promise<void> {
  const r = await client.query(
    `SELECT 1 FROM biz.party WHERE company_id = $1 AND party_id = $2 AND status = 'ACTIVE'`,
    [companyId, partyId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Party not found for company.', 400, {
      reasonCode: 'PARTY_NOT_FOUND',
      partyId,
    });
  }
}

async function insertOpeningObligation(
  client: PoolClient,
  ctx: RequestContext,
  kind: 'RECEIVABLE' | 'PAYABLE',
  commandId: P33ObligationCommand,
  eventName: 'OpeningReceivableRecorded' | 'OpeningPayableRecorded',
  body: RecordOpeningObligationInput
): Promise<{
  status: 'COMMITTED';
  obligationId: string;
  companyId: string;
  momentId: string;
  obligationKind: string;
  obligationStatus: string;
  originalAmount: string;
  outstandingAmount: string;
  currencyCode: string;
  version: number;
  journalEntryId: string;
  postingTemplateId: string;
  accountingCompleteness: 'JOURNAL_BACKED';
  journalPosting: 'POSTED';
  settlementEligible: false;
  accountingCutoverOn: string;
  openingClassification: typeof OPENING_CLASSIFICATION;
  eventIds: string[];
}> {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertOpeningActor(client, ctx, companyId, momentId);
  await assertRequiredParty(client, companyId, body.partyId);

  const cutoverOn = await requireAccountingCutoverOn(client, companyId);
  const company = await loadCompany(client, companyId);
  if (!company) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
  }

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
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

  const amount = parseMoneyDecimal(body.amount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });

  const primaryAccount = kind === 'RECEIVABLE' ? 'AR' : 'AP';
  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: [primaryAccount, 'EQUITY'],
    actorUserId: ctx.userId,
  });
  await assertJournalAccountEligible(client, companyId, primaryAccount);
  await assertJournalAccountEligible(client, companyId, 'EQUITY');

  const obligationId = randomUUID();
  const sourceCommandId = `${commandId}:${obligationId}`;
  const templateId = kind === 'RECEIVABLE' ? JT_OPENING_AR : JT_OPENING_AP;
  const sourceDocumentType = kind === 'RECEIVABLE' ? 'OPENING_RECEIVABLE' : 'OPENING_PAYABLE';

  const lines =
    kind === 'RECEIVABLE'
      ? [
          {
            accountCode: 'AR',
            debitBase: amount,
            creditBase: '0',
            partyId: body.partyId,
            lineMemo: 'Opening receivable (AR)',
          },
          {
            accountCode: 'EQUITY',
            debitBase: '0',
            creditBase: amount,
            lineMemo: 'Opening balance equity offset',
          },
        ]
      : [
          {
            accountCode: 'EQUITY',
            debitBase: amount,
            creditBase: '0',
            lineMemo: 'Opening balance equity offset',
          },
          {
            accountCode: 'AP',
            debitBase: '0',
            creditBase: amount,
            partyId: body.partyId,
            lineMemo: 'Opening payable (AP)',
          },
        ];

  // Guard: never post through SUSPENSE / SALES / EXPENSE for opening.
  for (const line of lines) {
    if (line.accountCode === 'SUSPENSE' || line.accountCode === 'SALES' || line.accountCode === 'EXPENSE') {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid opening account mapping.', 400, {
        reasonCode: 'OPENING_ACCOUNT_FORBIDDEN',
        accountCode: line.accountCode,
      });
    }
  }

  await client.query(
    `INSERT INTO biz.obligation (
       obligation_id, company_id, moment_id, obligation_kind, party_id,
       currency_code, original_amount, outstanding_amount, status, due_on,
       original_obligation_on, opening_classification,
       version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7::numeric,$7::numeric,'OPEN',$8,$9,$10,1,$11,$11
     )`,
    [
      obligationId,
      companyId,
      momentId,
      kind,
      body.partyId,
      currencyCode,
      amount,
      body.dueOn ?? null,
      body.originalObligationOn ?? null,
      OPENING_CLASSIFICATION,
      ctx.userId,
    ]
  );

  const { journalEntryId } = await persistBalancedJournalEntry(client, {
    companyId,
    momentId,
    businessEffectiveOn: cutoverOn,
    baseCurrencyCode: currencyCode,
    sourceCommandId,
    sourceDocumentType,
    sourceDocumentId: obligationId,
    memo: `${templateId} ${kind} opening`,
    lines,
    actorUserId: ctx.userId,
    status: 'POSTED',
  });

  await client.query(
    `UPDATE biz.obligation
     SET journal_entry_id = $2, updated_at = now(), updated_by_user_id = $3
     WHERE obligation_id = $1`,
    [obligationId, journalEntryId, ctx.userId]
  );

  const snapshot = {
    obligationId,
    companyId,
    momentId,
    obligationKind: kind,
    partyId: body.partyId,
    currencyCode,
    originalAmount: amount,
    outstandingAmount: amount,
    status: 'OPEN',
    dueOn: body.dueOn ?? null,
    originalObligationOn: body.originalObligationOn ?? null,
    accountingCutoverOn: cutoverOn,
    openingClassification: OPENING_CLASSIFICATION,
    postingTemplateId: templateId,
    journalEntryId,
    accountingCompleteness: 'JOURNAL_BACKED' as const,
    journalPosting: 'POSTED' as const,
    settlementEligible: false as const,
    memo: body.memo ?? null,
    version: 1,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId,
    companyId,
    momentId,
    eventName,
    domainCode: DOMAIN,
    aggregateType: 'OBLIGATION',
    aggregateId: obligationId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: companyId,
    payload: snapshot,
    auditActionCode: `BIZ_${commandId.toUpperCase()}`,
    auditResourceType: 'OBLIGATION',
    auditResourceId: obligationId,
    afterSnapshot: snapshot,
  });

  return {
    status: 'COMMITTED',
    obligationId,
    companyId,
    momentId,
    obligationKind: kind,
    obligationStatus: 'OPEN',
    originalAmount: amount,
    outstandingAmount: amount,
    currencyCode,
    version: 1,
    journalEntryId,
    postingTemplateId: templateId,
    accountingCompleteness: 'JOURNAL_BACKED',
    journalPosting: 'POSTED',
    settlementEligible: false,
    accountingCutoverOn: cutoverOn,
    openingClassification: OPENING_CLASSIFICATION,
    eventIds: [domainEventId],
  };
}

export async function recordOpeningReceivableCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningObligationInput
) {
  return insertOpeningObligation(
    client,
    ctx,
    'RECEIVABLE',
    'RecordOpeningReceivable',
    'OpeningReceivableRecorded',
    body
  );
}

export async function recordOpeningPayableCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: RecordOpeningObligationInput
) {
  return insertOpeningObligation(
    client,
    ctx,
    'PAYABLE',
    'RecordOpeningPayable',
    'OpeningPayableRecorded',
    body
  );
}
