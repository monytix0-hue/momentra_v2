/**
 * AMD-FIN-002 / F-P36 — CaptureFxSnapshot (manual immutable FX evidence).
 * No automatic FX. No cross-currency settlement. JT_FX_DIFFERENCE_BLOCKED preserved.
 */
import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertIsoCurrencyCode } from './decimal';
import { recordBizCommandSideEffects } from './events';
import { assertActiveCompanyMember } from './membership-authz';
import type { CaptureFxSnapshotInput } from './schemas';

export const P36_FX_COMMANDS = ['CaptureFxSnapshot'] as const;
export type P36FxCommand = (typeof P36_FX_COMMANDS)[number];

const DOMAIN = 'BUSINESS';

export async function captureFxSnapshotCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: CaptureFxSnapshotInput
) {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, body.companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: body.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions: [],
    action: 'CaptureFxSnapshot',
    requiredPermissions: ['PERM-FIN-POST'],
    resource: {
      companyId: body.companyId,
      accessMode: 'COMPANY',
      financialSensitivity: 'operational',
      capabilityAvailable: true,
    },
  });

  const fromCurrency = assertIsoCurrencyCode(body.fromCurrency);
  const toCurrency = assertIsoCurrencyCode(body.toCurrency);
  if (fromCurrency === toCurrency) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'FX pair currencies must differ.', 400, {
      reasonCode: 'FX_PAIR_IDENTICAL',
    });
  }
  const rateNum = Number(body.rate);
  if (!Number.isFinite(rateNum) || rateNum <= 0) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'FX rate must be a positive number.', 400, {
      reasonCode: 'INVALID_FX_RATE',
    });
  }
  if (!body.source?.trim()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'FX source evidence is required.', 400, {
      reasonCode: 'FX_SOURCE_REQUIRED',
    });
  }

  const fxSnapshotId = randomUUID();
  const effectiveAt = body.effectiveAt ?? new Date().toISOString();
  await client.query(
    `INSERT INTO biz.fx_snapshot (
       fx_snapshot_id, company_id, from_currency, to_currency, rate, rate_direction,
       effective_at, source, created_by_user_id
     ) VALUES ($1,$2,$3,$4,$5::numeric,'FROM_TO',$6::timestamptz,$7,$8)`,
    [
      fxSnapshotId,
      body.companyId,
      fromCurrency,
      toCurrency,
      body.rate,
      effectiveAt,
      body.source.trim(),
      ctx.userId,
    ]
  );

  const snapshot = {
    fxSnapshotId,
    companyId: body.companyId,
    fromCurrency,
    toCurrency,
    rate: String(body.rate),
    effectiveAt,
    source: body.source.trim(),
    immutable: true,
    automaticFx: false,
    crossCurrencySettlement: false,
  };

  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'CaptureFxSnapshot',
    companyId: body.companyId,
    momentId: null,
    eventName: 'FxSnapshotCaptured',
    domainCode: DOMAIN,
    aggregateType: 'FX_SNAPSHOT',
    aggregateId: fxSnapshotId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CAPTUREFXSNAPSHOT',
    auditResourceType: 'FX_SNAPSHOT',
    auditResourceId: fxSnapshotId,
    afterSnapshot: snapshot,
  });

  return { status: 'COMMITTED' as const, ...snapshot, eventIds: [domainEventId] };
}
