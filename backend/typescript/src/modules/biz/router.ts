/**
 * WP-P2.3 + WP-P2.4 — /v1/biz HTTP surface.
 *
 * Authorized here:
 * - GET /foundation
 * - Company Workspace + membership (WP-P2.3)
 * - AssignRole (WP-P2.4)
 * - Catch-all fail-closed for every other method/path
 *
 * Not authorized: approval policy management, Moment lifecycle, finance, inventory, workers.
 */
import { Router } from 'express';
import { z } from 'zod';
import { requireIdempotencyKey } from '../../api/middleware/auth';
import { getPool, withUserConnection } from '../../platform/database/pool';
import { AppError, ErrorCode, commandEnvelope, projectionEnvelope } from '../../platform/errors/errors';
import { formatZodError } from '../../platform/errors/zod-message';
import { currentRequestUserId } from '../../platform/request-context/store';
import { runCommand } from '../../platform/transaction/run-command';
import {
  assignRoleCommand,
  createCompanyCommand,
  inviteCompanyMemberCommand,
  redeemCompanyInviteCommand,
  revokeAccessCommand,
  updateCompanySettingsCommand,
} from './company-commands';
import {
  getCompanyForUser,
  listCompaniesForUser,
  listMembershipsForCompany,
  selectCompanyContext,
} from './company-queries';
import { assertBizV1RuntimeActive, bizUnimplementedHttp } from './fail-closed';
import { bizFeatureGateSnapshot } from './feature-gate';
import {
  BIZ_CANONICAL_MOMENT_TYPES,
  BIZ_EVENT_NAMESPACE,
  BIZ_HTTP_NAMESPACE,
  BIZ_MODULE_ID,
  BIZ_SCHEMA_NAMESPACE,
  BIZ_WORK_PACKAGE,
} from './module';
import {
  acceptInviteSchema,
  assignRoleSchema,
  createCompanySchema,
  inviteMemberSchema,
  revokeAccessSchema,
  updateCompanySettingsSchema,
} from './schemas';

export const bizRouter = Router();

const BIZ_COMMAND_OPS = [
  'CreateCompany',
  'UpdateCompanySettings',
  'InviteCompanyMember',
  'RedeemCompanyInvite',
  'RevokeAccess',
  'AssignRole',
] as const;

async function withDb<T>(fn: (client: import('pg').PoolClient) => Promise<T>): Promise<T> {
  const userId = currentRequestUserId();
  if (!userId) {
    const client = await getPool().connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  }
  return withUserConnection(userId, fn);
}

function parseBody<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, formatZodError(parsed.error), 400);
  }
  return parsed.data;
}

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

bizRouter.get('/foundation', (req, res) => {
  const gate = bizFeatureGateSnapshot();
  res.status(200).json({
    moduleId: BIZ_MODULE_ID,
    workPackage: BIZ_WORK_PACKAGE,
    httpNamespace: BIZ_HTTP_NAMESPACE,
    eventNamespace: BIZ_EVENT_NAMESPACE,
    schemaNamespace: BIZ_SCHEMA_NAMESPACE,
    runtimeEnabled: gate.runtimeEnabled,
    featureFlagIsAuthorization: gate.isAuthorization,
    emergencyAccessEnabled: gate.emergencyAccessEnabled,
    emergencyExportDatasets: gate.emergencyExportDatasets,
    operationalCommandsRegistered: BIZ_COMMAND_OPS.length,
    operationalCommands: [...BIZ_COMMAND_OPS],
    financialEndpointsRegistered: 0,
    inventoryEndpointsRegistered: 0,
    workersRegistered: 0,
    schedulersRegistered: 0,
    canonicalMomentTypes: [...BIZ_CANONICAL_MOMENT_TYPES],
    legacyBusinessQuarantine: '/v1/business/*',
    status: gate.runtimeEnabled
      ? 'AUTHORIZATION_READY'
      : 'INACTIVE_FAIL_CLOSED',
    correlationId: req.headers['x-correlation-id'] ?? null,
  });
});

bizRouter.get('/companies', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const data = await withDb((client) => listCompaniesForUser(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const body = parseBody(createCompanySchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_CREATE_COMPANY',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'COMPANY',
      execute: async (client, b) => {
        const r = await createCompanyCommand(client, ctx, b);
        return { result: r, resourceId: r.companyId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/companies/:companyId', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const data = await withDb((client) => getCompanyForUser(client, ctx, companyId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies/:companyId/context', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const data = await withDb((client) => selectCompanyContext(client, ctx, companyId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.patch('/companies/:companyId/settings', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const body = parseBody(updateCompanySettingsSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_UPDATE_COMPANY_SETTINGS',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, companyId },
      ctx,
      resourceType: 'COMPANY',
      execute: async (client, b) => {
        const { companyId: _cid, ...rest } = b as typeof body & { companyId: string };
        const r = await updateCompanySettingsCommand(client, ctx, companyId, rest);
        return { result: r, resourceId: r.companyId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/companies/:companyId/memberships', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const data = await withDb((client) => listMembershipsForCompany(client, ctx, companyId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies/:companyId/invites', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const body = parseBody(inviteMemberSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_INVITE_COMPANY_MEMBER',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, companyId },
      ctx,
      resourceType: 'COMPANY_INVITE',
      execute: async (client, b) => {
        const { companyId: _cid, ...rest } = b as typeof body & { companyId: string };
        const r = await inviteCompanyMemberCommand(client, ctx, companyId, rest);
        // Persist redacted replay payload — never store raw invite secrets.
        return {
          result: r,
          resourceId: r.inviteId,
          persistResult: { ...r, inviteCode: null, invitePath: null },
        };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/company-invites/:code/accept', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const code = param(req.params.code);
    const body = parseBody(acceptInviteSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_REDEEM_COMPANY_INVITE',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, code },
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const { code: raw, ...rest } = b as { code: string; actorUserId?: string };
        const r = await redeemCompanyInviteCommand(client, ctx, raw, rest);
        return { result: r, resourceId: r.membershipId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies/:companyId/access/revoke', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const body = parseBody(revokeAccessSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_REVOKE_ACCESS',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, companyId },
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const { companyId: _cid, ...rest } = b as typeof body & { companyId: string };
        const r = await revokeAccessCommand(client, ctx, companyId, rest);
        return { result: r, resourceId: r.membershipId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies/:companyId/roles', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const body = parseBody(assignRoleSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_ASSIGN_ROLE',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, companyId },
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const { companyId: _cid, ...rest } = b as typeof body & { companyId: string };
        const r = await assignRoleCommand(client, ctx, companyId, rest);
        return { result: r, resourceId: r.membershipId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

// Fail closed for every other /v1/biz path — no fake financial/inventory/role success.
bizRouter.use(bizUnimplementedHttp);
