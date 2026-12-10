/**
 * WP-P3.3 — Receivables / payables opening obligation commands.
 * Writes biz.obligation + audit/event/outbox via shared runCommand path.
 * No settlement (P3.4). No invented journal templates (none frozen for opening_ar/ap).
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';
import { enableCompanyAccounts } from './financial-accounts';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import { loadBusinessMoment } from './moment-commands';
import type { RecordOpeningObligationInput } from './schemas';

export const P33_OBLIGATION_COMMANDS = [
  'RecordOpeningReceivable',
  'RecordOpeningPayable',
] as const;

export type P33ObligationCommand = (typeof P33_OBLIGATION_COMMANDS)[number];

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

async function assertOptionalParty(
  client: PoolClient,
  companyId: string,
  partyId: string | null | undefined
): Promise<void> {
  if (!partyId) return;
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
  journalPosting: 'DEFERRED_NO_FROZEN_TEMPLATE';
  eventIds: string[];
}> {
  const companyId = body.companyId;
  const momentId = body.momentId;
  await assertOpeningActor(client, ctx, companyId, momentId);
  await assertOptionalParty(client, companyId, body.partyId);

  const currencyCode = assertIsoCurrencyCode(body.currencyCode);
  const amount = parseMoneyDecimal(body.amount, currencyCode, {
    allowZero: false,
    field: 'amount',
  });

  const accountCode = kind === 'RECEIVABLE' ? 'AR' : 'AP';
  await enableCompanyAccounts(client, {
    companyId,
    accountCodes: [accountCode, 'EQUITY'],
    actorUserId: ctx.userId,
  });

  const obligationId = randomUUID();
  await client.query(
    `INSERT INTO biz.obligation (
       obligation_id, company_id, moment_id, obligation_kind, party_id,
       currency_code, original_amount, outstanding_amount, status, due_on,
       version, created_by_user_id, updated_by_user_id
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7::numeric,$7::numeric,'OPEN',$8,1,$9,$9
     )`,
    [
      obligationId,
      companyId,
      momentId,
      kind,
      body.partyId ?? null,
      currencyCode,
      amount,
      body.dueOn ?? null,
      ctx.userId,
    ]
  );

  const snapshot = {
    obligationId,
    companyId,
    momentId,
    obligationKind: kind,
    partyId: body.partyId ?? null,
    currencyCode,
    originalAmount: amount,
    outstandingAmount: amount,
    status: 'OPEN',
    dueOn: body.dueOn ?? null,
    memo: body.memo ?? null,
    journalPosting: 'DEFERRED_NO_FROZEN_TEMPLATE' as const,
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
    journalPosting: 'DEFERRED_NO_FROZEN_TEMPLATE',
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
