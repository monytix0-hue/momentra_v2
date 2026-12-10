/**
 * WP-P2.3 + WP-P2.4 + WP-P2.5 + WP-P2.6 — /v1/biz HTTP surface.
 *
 * Authorized here:
 * - GET /foundation
 * - Company Workspace + membership (WP-P2.3)
 * - AssignRole (WP-P2.4)
 * - Moment lifecycle / setup / capability discovery (WP-P2.5)
 * - Shared master data commands + search queries (WP-P2.6)
 * - Catch-all fail-closed for every other method/path
 *
 * Not authorized: approval policy management, finance, inventory, workers.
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
  createCategoryCommand,
  createChannelCommand,
  createCustomerCommand,
  createLocationCommand,
  createMaterialCommand,
  createProductCommand,
  createSubcategoryCommand,
  createSupplierCommand,
  createUnitConversionCommand,
  isP26MasterCommand,
  P26_MASTER_COMMANDS,
  updateProductCommand,
} from './master-commands';
import {
  listChannelsQuery,
  listUomsQuery,
  searchCategoriesQuery,
  searchLocationsQuery,
  searchPartiesQuery,
  searchProductsQuery,
} from './master-queries';
import {
  activateMomentCommand,
  configureMomentCapabilitiesCommand,
  createMomentSetupDraftCommand,
  transitionMomentLifecycleCommand,
  updateAuthorizedMomentSettingsCommand,
  updateMomentSetupCommand,
} from './moment-commands';
import {
  getAvailableActionsQuery,
  getMomentCapabilitiesQuery,
  listCompanyMomentsQuery,
  listMomentTypesQuery,
  validateMomentSetupQuery,
} from './moment-queries';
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
  activateMomentSchema,
  assignRoleSchema,
  bizCommandRequestSchema,
  configureMomentCapabilitiesSchema,
  createCategorySchema,
  createChannelSchema,
  createCompanySchema,
  createCustomerSchema,
  createLocationSchema,
  createMaterialSchema,
  createMomentSetupDraftSchema,
  createProductSchema,
  createSubcategorySchema,
  createSupplierSchema,
  createUnitConversionSchema,
  inviteMemberSchema,
  revokeAccessSchema,
  transitionMomentLifecycleSchema,
  updateAuthorizedMomentSettingsSchema,
  updateCompanySettingsSchema,
  updateMomentSetupSchema,
  updateProductSchema,
} from './schemas';

export const bizRouter = Router();

const BIZ_COMMAND_OPS = [
  'CreateCompany',
  'UpdateCompanySettings',
  'InviteCompanyMember',
  'RedeemCompanyInvite',
  'RevokeAccess',
  'AssignRole',
  'CreateMomentSetupDraft',
  'UpdateMomentSetup',
  'ConfigureMomentCapabilities',
  'ActivateMoment',
  'UpdateAuthorizedMomentSettings',
  'CloseMoment',
  'ArchiveMoment',
  'ReopenMoment',
  ...P26_MASTER_COMMANDS,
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
      ? 'MASTER_DATA_READY'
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

// ─── WP-P2.5 Moment lifecycle / setup / capabilities ─────────────────────────

bizRouter.get('/moment-types', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const data = await withDb((client) => listMomentTypesQuery(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/companies/:companyId/moments', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const data = await withDb((client) =>
      listCompanyMomentsQuery(client, ctx, companyId, { limit })
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/companies/:companyId/setup-drafts', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const body = parseBody(createMomentSetupDraftSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_CREATE_MOMENT_SETUP_DRAFT',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, companyId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const { companyId: _cid, ...rest } = b as typeof body & { companyId: string };
        const r = await createMomentSetupDraftCommand(client, ctx, companyId, rest);
        return { result: r, resourceId: r.momentId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.patch('/moments/:momentId/setup', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(updateMomentSetupSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_UPDATE_MOMENT_SETUP',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, momentId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const parsed = b as typeof body & { momentId: string };
        const r = await updateMomentSetupCommand(
          client,
          ctx,
          parsed.companyId,
          parsed.momentId,
          parsed
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/moments/:momentId/setup/validate', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId =
      typeof req.body?.companyId === 'string'
        ? req.body.companyId
        : typeof req.query.companyId === 'string'
          ? req.query.companyId
          : null;
    if (!companyId || !z.string().uuid().safeParse(companyId).success) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'companyId is required.', 400);
    }
    const data = await withDb((client) =>
      validateMomentSetupQuery(client, ctx, companyId, momentId)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/moments/:momentId/activate', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(activateMomentSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_ACTIVATE_MOMENT',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, momentId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const parsed = b as typeof body & { momentId: string };
        const r = await activateMomentCommand(
          client,
          ctx,
          parsed.companyId,
          parsed.momentId,
          parsed
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.patch('/moments/:momentId/settings', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(updateAuthorizedMomentSettingsSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_UPDATE_MOMENT_SETTINGS',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, momentId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const parsed = b as typeof body & { momentId: string };
        const r = await updateAuthorizedMomentSettingsCommand(
          client,
          ctx,
          parsed.companyId,
          parsed.momentId,
          parsed
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.put('/moments/:momentId/capabilities', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(configureMomentCapabilitiesSchema, req.body);
    const result = await runCommand({
      operationCode: 'BIZ_CONFIGURE_MOMENT_CAPABILITIES',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, momentId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const parsed = b as typeof body & { momentId: string };
        const r = await configureMomentCapabilitiesCommand(
          client,
          ctx,
          parsed.companyId,
          parsed.momentId,
          parsed
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/capabilities', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId =
      typeof req.query.companyId === 'string' ? req.query.companyId : null;
    if (!companyId || !z.string().uuid().safeParse(companyId).success) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'companyId is required.', 400);
    }
    const data = await withDb((client) =>
      getMomentCapabilitiesQuery(client, ctx, companyId, momentId)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

bizRouter.post('/moments/:momentId/lifecycle', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(transitionMomentLifecycleSchema, req.body);
    const result = await runCommand({
      operationCode: `BIZ_${body.command.toUpperCase()}`,
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, momentId },
      ctx,
      resourceType: 'BUSINESS_MOMENT',
      execute: async (client, b) => {
        const parsed = b as typeof body & { momentId: string };
        const r = await transitionMomentLifecycleCommand(
          client,
          ctx,
          parsed.companyId,
          parsed.momentId,
          parsed
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/available-actions', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId =
      typeof req.query.companyId === 'string' ? req.query.companyId : null;
    if (!companyId || !z.string().uuid().safeParse(companyId).success) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'companyId is required.', 400);
    }
    const data = await withDb((client) =>
      getAvailableActionsQuery(client, ctx, companyId, momentId)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

// --- WP-P2.6 shared master data -------------------------------------------------

bizRouter.post('/commands', requireIdempotencyKey, async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const envelope = parseBody(bizCommandRequestSchema, req.body);
    if (!isP26MasterCommand(envelope.commandType)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        `Command ${envelope.commandType} is not registered for WP-P2.6.`,
        400
      );
    }

    const mergedPayload = {
      ...envelope.payload,
      companyId: envelope.companyId,
      ...(envelope.momentId ? { momentId: envelope.momentId } : {}),
      ...(envelope.expectedSourceVersion !== undefined
        ? { expectedVersion: envelope.expectedSourceVersion }
        : {}),
      ...(envelope.ownerUserId ? { ownerUserId: envelope.ownerUserId } : {}),
      ...(envelope.actorUserId ? { actorUserId: envelope.actorUserId } : {}),
    };

    const result = await runCommand({
      operationCode: `BIZ_${envelope.commandType.toUpperCase()}`,
      idempotencyKey: req.idempotencyKey!,
      body: { commandType: envelope.commandType, ...mergedPayload },
      ctx,
      resourceType: 'BIZ_MASTER',
      execute: async (client, b) => {
        const commandType = (b as { commandType: string }).commandType;
        let r;
        switch (commandType) {
          case 'CreateProduct':
            r = await createProductCommand(client, ctx, parseBody(createProductSchema, mergedPayload));
            break;
          case 'UpdateProduct':
            r = await updateProductCommand(client, ctx, parseBody(updateProductSchema, mergedPayload));
            break;
          case 'CreateMaterial':
            r = await createMaterialCommand(client, ctx, parseBody(createMaterialSchema, mergedPayload));
            break;
          case 'CreateCategory':
            r = await createCategoryCommand(client, ctx, parseBody(createCategorySchema, mergedPayload));
            break;
          case 'CreateSubcategory':
            r = await createSubcategoryCommand(
              client,
              ctx,
              parseBody(createSubcategorySchema, mergedPayload)
            );
            break;
          case 'CreateCustomer':
            r = await createCustomerCommand(client, ctx, parseBody(createCustomerSchema, mergedPayload));
            break;
          case 'CreateSupplier':
            r = await createSupplierCommand(client, ctx, parseBody(createSupplierSchema, mergedPayload));
            break;
          case 'CreateLocation':
            r = await createLocationCommand(client, ctx, parseBody(createLocationSchema, mergedPayload));
            break;
          case 'CreateChannel':
            r = await createChannelCommand(client, ctx, parseBody(createChannelSchema, mergedPayload));
            break;
          case 'CreateUnitConversion':
            r = await createUnitConversionCommand(
              client,
              ctx,
              parseBody(createUnitConversionSchema, mergedPayload)
            );
            break;
          default:
            throw new AppError(ErrorCode.VALIDATION_FAILED, 'Unsupported master command.', 400);
        }
        const resourceId = r.committedRecordIds[0] ?? envelope.companyId;
        return {
          result: { ...r, correlationId: ctx.correlationId, schemaVersion: envelope.schemaVersion },
          resourceId,
        };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

function requireCompanyIdQuery(req: { query: Record<string, unknown> }): string {
  const companyId = typeof req.query.companyId === 'string' ? req.query.companyId : null;
  if (!companyId || !z.string().uuid().safeParse(companyId).success) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'companyId is required.', 400);
  }
  return companyId;
}

bizRouter.get('/moments/:momentId/products', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId = requireCompanyIdQuery(req);
    const data = await withDb((client) =>
      searchProductsQuery(client, ctx, companyId, momentId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        productKind: typeof req.query.productKind === 'string' ? req.query.productKind : undefined,
        eligibleOnly: req.query.eligibleOnly === 'false' ? false : true,
      })
    );
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
        nextCursor: data.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/categories', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId = requireCompanyIdQuery(req);
    const parentRaw = req.query.parentCategoryId;
    const data = await withDb((client) =>
      searchCategoriesQuery(client, ctx, companyId, momentId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        parentCategoryId:
          parentRaw === 'null'
            ? null
            : typeof parentRaw === 'string'
              ? parentRaw
              : undefined,
      })
    );
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
        nextCursor: data.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/parties', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId = requireCompanyIdQuery(req);
    const data = await withDb((client) =>
      searchPartiesQuery(client, ctx, companyId, momentId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        partyKind: typeof req.query.partyKind === 'string' ? req.query.partyKind : undefined,
        role: typeof req.query.role === 'string' ? req.query.role : undefined,
      })
    );
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
        nextCursor: data.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/locations', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId = requireCompanyIdQuery(req);
    const data = await withDb((client) =>
      searchLocationsQuery(client, ctx, companyId, momentId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        locationKind: typeof req.query.locationKind === 'string' ? req.query.locationKind : undefined,
        eligibleOnly: req.query.eligibleOnly === 'false' ? false : true,
      })
    );
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
        nextCursor: data.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/moments/:momentId/channels', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const companyId = requireCompanyIdQuery(req);
    const data = await withDb((client) =>
      listChannelsQuery(client, ctx, companyId, momentId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      })
    );
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
        nextCursor: data.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
});

bizRouter.get('/companies/:companyId/uoms', async (req, res, next) => {
  try {
    assertBizV1RuntimeActive();
    const ctx = req.requestContext!;
    const companyId = param(req.params.companyId);
    const data = await withDb((client) =>
      listUomsQuery(client, ctx, companyId, {
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      })
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

// Fail closed for every other /v1/biz path — no fake financial/inventory/role success.
bizRouter.use(bizUnimplementedHttp);
