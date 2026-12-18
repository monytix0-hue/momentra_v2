/**
 * Live /v1 router (authoritative). Mounted by app.ts.
 * S2 Personal: life, memory, relationship-activities live here.
 */
import { Router } from 'express';
import { z } from 'zod';
import { getPool, withTransaction, withUserConnection } from '../../platform/database/pool';
import { currentRequestUserId } from '../../platform/request-context/store';
import { runCommand } from '../../platform/transaction/run-command';
import { AppError, ErrorCode, commandEnvelope, projectionEnvelope } from '../../platform/errors/errors';
import { formatZodError } from '../../platform/errors/zod-message';
import { authMiddleware, requireIdempotencyKey } from '../middleware/auth';
import { rateLimitMiddleware } from '../../platform/rate-limit/interface';
import { toProjectionHints } from '../../platform/projections/hints';
import { projectionCodesForDomain } from '../../modules/moment/projection-routing';
import { publishProjectionUpdated } from '../../realtime/sse';
import * as projectionService from '../../modules/projection/service';
import * as deviceService from '../../modules/device/service';
import * as accountService from '../../modules/account/service';
import * as notificationPrefs from '../../modules/notifications/preferences';
import * as notificationInbox from '../../modules/notifications/inbox';
import * as notificationMetrics from '../../modules/notifications/metrics';
import * as momentService from '../../modules/moment/service';
import * as storyService from '../../modules/story/service';
import * as workService from '../../modules/work/service';
import * as financeService from '../../modules/finance/service';
import * as financialAccountService from '../../modules/finance/financial-account';
import * as expenseAttachmentService from '../../modules/finance/expense-attachments';
import * as contributionAttachmentService from '../../modules/finance/contribution-attachments';
import * as memoryAttachmentService from '../../modules/memory/memory-attachments';
import * as personalIncomeService from '../../modules/finance/personal-income';
import * as movementService from '../../modules/finance/movement';
import * as recurringScheduleService from '../../modules/finance/recurring-schedule';
import * as mediaService from '../../modules/media/service';
import * as personalService from '../../modules/personal/service';
import * as personalLifeExpense from '../../modules/personal/life-expense';
import * as personalSetupService from '../../modules/personal/setup-service';
import * as lifeOpsPrecision from '../../modules/personal/life-ops-precision';
import * as futurePrecision from '../../modules/personal/future-precision';
import * as lifestylePrecision from '../../modules/personal/lifestyle-precision';
import * as relationshipsPrecision from '../../modules/personal/relationships-precision';
import * as inviteService from '../../modules/collaboration/invite-service';
import * as businessService from '../../modules/business/service';
import * as businessMembership from '../../modules/business/membership';
import * as businessSetupService from '../../modules/business/setup-service';
import * as operatingService from '../../modules/business/operating-service';
import * as ledgerProjection from '../../modules/business/ledger-projection';
// Callers: GET /business/moments/:momentId/widgets(+/sources) below. User: "Implement source drill-down for every widget."
import * as operatingWidgets from '../../modules/business/operating-widget-service';
import * as operatingMasters from '../../modules/business/operating-masters';
import { GST_STATES, normalizeGstState, gstStateName } from '../../modules/business/operating-gst-states';
import { validateGstin } from '../../modules/business/operating-gstin';
import { HSN_LOOKUP_NOTE, searchHsn } from '../../modules/business/operating-hsn';
import * as businessFinanceService from '../../modules/finance/business-finance';
import * as businessOpsPrecision from '../../modules/business/operations-precision';
import * as businessClosureWriters from '../../modules/business/business-closure-writers';
import * as businessClosureReads from '../../modules/business/business-closure-reads';
import * as businessReads from '../../modules/business/business-reads';
import * as businessMemoryCommands from '../../modules/business/business-memory-commands';
import * as businessKhata from '../../modules/business/khata';
import * as companyInviteService from '../../modules/business/company-invite-service';
import * as collaborationService from '../../modules/collaboration/service';
import * as groupMembership from '../../modules/collaboration/group-membership';
import * as groupExpenseService from '../../modules/finance/group-expense';
import * as groupBudgetService from '../../modules/finance/group-budget';
import * as groupCollab from '../../modules/collaboration/group-collab-commands';
import * as personalBudgetService from '../../modules/finance/personal-budget';
import * as personalBillService from '../../modules/finance/personal-bill';
import * as personalGoalService from '../../modules/personal/personal-goal';
import * as weddingRecords from '../../modules/collaboration/wedding-records';
import * as analyticsEngine from '../../modules/analytics/engine';
import { resolveCapabilityForMomentType } from '../../modules/governance/resolver';
import { executeActionProposal } from '../../modules/ai/action-proposal.command';
import { telemetryRouter } from './telemetry-router';
import { leanAnalyticsRouter } from './lean-analytics-router';
import { bizRouter } from '../../modules/biz/router';

export const v1Router = Router();

v1Router.use('/telemetry', telemetryRouter);
v1Router.use('/analytics/lean', leanAnalyticsRouter);
v1Router.use(authMiddleware);
/** S9-K: per-user when authenticated; fail-open without Redis. */
v1Router.use(
  rateLimitMiddleware((req) => req.requestContext?.userId ?? req.ip ?? 'unknown')
);

/** Isolated NXT Business V1 namespace. Production `/v1/business` stays mounted. Runtime fail-closed unless BIZ_V1_RUNTIME_ENABLED. */
v1Router.use('/biz', bizRouter);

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

function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripNulls);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== null)
        .map(([key, item]) => [key, stripNulls(item)])
    );
  }
  return value;
}

function parseBody<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, formatZodError(parsed.error), 400);
  }
  return parsed.data;
}

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

function parseVersion(body: unknown): number {
  const v = (body as { expectedVersion?: number })?.expectedVersion;
  if (!v || v < 1) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'expectedVersion is required.', 400);
  }
  return v;
}

/** Present-and-mismatch is 409 inside the service. Absent stays optional so current clients keep working. */
function readOptionalExpectedVersion(body: unknown): number | undefined {
  if (body == null || typeof body !== 'object' || !('expectedVersion' in body)) return undefined;
  const v = (body as { expectedVersion?: unknown }).expectedVersion;
  if (v == null) return undefined;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'expectedVersion must be a positive integer.', 400);
  }
  return v;
}

// --- Bootstrap ---
v1Router.get('/me', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    // S9-B: bootstrap opens its own pool checkouts for true parallel reads.
    const data = await deviceService.getMeBootstrap(null, ctx);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/me', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(accountService.patchMeSchema, req.body);
    const data = await withDb((client) => accountService.patchMe(client, ctx, body));
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/me', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => accountService.eraseMe(client, ctx));
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/erasure-preflight', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => accountService.erasurePreflight(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/devices', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => deviceService.listDevices(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/consents', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => accountService.listConsents(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/me/consents/grant', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(accountService.grantConsentSchema, req.body);
    const result = await runCommand({
      operationCode: 'CONSENT_GRANT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'CONSENT',
      execute: async (client, b) => {
        const r = await accountService.grantConsent(client, ctx, b as accountService.GrantConsentInput);
        return { result: r, resourceId: r.consentId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/me/consents/withdraw', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(accountService.withdrawConsentSchema, req.body);
    const result = await runCommand({
      operationCode: 'CONSENT_WITHDRAW',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'CONSENT',
      execute: async (client, b) => {
        const r = await accountService.withdrawConsent(client, ctx, b as accountService.WithdrawConsentInput);
        return { result: r, resourceId: r.consentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/export', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => accountService.exportMe(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/me/devices', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(deviceService.registerDeviceSchema, req.body);
    const result = await runCommand({
      operationCode: 'DEVICE_REGISTER',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'DEVICE',
      execute: async (client, b) => {
        const r = await deviceService.registerDevice(client, ctx, b as deviceService.RegisterDeviceInput);
        return { result: r, resourceId: r.userDeviceId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/me/devices/:deviceId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => deviceService.revokeDevice(client, ctx, param(req.params.deviceId)));
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/notification-preferences', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => notificationPrefs.getGlobalNotificationPrefs(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/me/notification-preferences', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(notificationPrefs.patchGlobalNotificationPrefsSchema, req.body);
    const data = await withDb((client) => notificationPrefs.patchGlobalNotificationPrefs(client, ctx, body));
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/notifications', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const query = notificationInbox.listInboxQuerySchema.parse({
      limit: req.query.limit,
      unreadOnly: req.query.unreadOnly,
      cursor: req.query.cursor,
    });
    const data = await withDb((client) => notificationInbox.listInbox(client, ctx, query));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/me/notifications/read', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(notificationInbox.markReadSchema, req.body);
    const data = await withDb((client) => notificationInbox.markInboxRead(client, ctx, body));
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/me/notifications/metrics', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => notificationMetrics.getDeliveryMetrics(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/notification-preferences', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const data = await withDb((client) =>
      notificationPrefs.getMomentNotificationPrefs(client, ctx, momentId)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/notification-preferences', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(notificationPrefs.patchMomentNotificationPrefsSchema, req.body);
    const data = await withDb((client) =>
      notificationPrefs.patchMomentNotificationPrefs(client, ctx, momentId, body)
    );
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

// --- Shell list reads (Phase 5 empty / inactive moment experience) ---
v1Router.get('/personal/moments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const page = await withDb((client) => projectionService.listPersonalMoments(client, ctx.userId, cursor, limit));
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const lifecycleRaw = String(req.query.lifecycle ?? 'active').toLowerCase();
    const lifecycle = lifecycleRaw === 'completed' ? 'completed' : 'active';
    const page = await withDb((client) =>
      projectionService.listGroupMoments(client, ctx, cursor, limit, lifecycle)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/moments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const lifecycleRaw = String(req.query.lifecycle ?? 'active').toLowerCase();
    const lifecycle = lifecycleRaw === 'completed' ? 'completed' : 'active';
    const page = await withDb((client) =>
      projectionService.listBusinessMoments(client, ctx, cursor, limit, lifecycle)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/business/moments/:momentId/company', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(momentService.linkBusinessCompanySchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'BUSINESS_MOMENT_LINK_COMPANY',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT',
      execute: async (client, b) => {
        const parsed = b as z.infer<typeof momentService.linkBusinessCompanySchema>;
        const r = await momentService.linkBusinessMomentCompany(
          client,
          ctx,
          param(req.params.momentId),
          parsed.companyId
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/business/moments/:momentId/duplicate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'BUSINESS_MOMENT_DUPLICATE',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'MOMENT',
      execute: async (client) => {
        const r = await momentService.duplicateBusinessMoment(client, ctx, param(req.params.momentId));
        return { result: r, resourceId: r.momentId };
      },
    });
    const hints = projectionCodesForDomain(result.domainCode);
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints(hints),
      })
    );
  } catch (e) {
    next(e);
  }
});

// --- Business shell (company selector + setup flow) ---
v1Router.get('/companies', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => businessService.listCompanies(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessService.createCompanySchema, req.body);
    const result = await withDb((client) => businessService.createCompany(client, ctx, body));
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId/locations', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => businessService.listLocations(client, ctx, param(req.params.companyId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/locations', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessService.createLocationSchema, req.body);
    const result = await withDb((client) =>
      businessService.createLocation(client, ctx, param(req.params.companyId), body)
    );
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => businessService.getCompany(client, ctx, param(req.params.companyId)));
    if (!data) throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Company not found.', 404);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/companies/:companyId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessService.updateCompanySchema, req.body);
    const result = await withDb((client) =>
      businessService.updateCompany(client, ctx, param(req.params.companyId), body)
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/companies/:companyId/locations/:locationId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessService.updateLocationSchema, req.body);
    const result = await withDb((client) =>
      businessService.updateLocation(
        client,
        ctx,
        param(req.params.companyId),
        param(req.params.locationId),
        body
      )
    );
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId/operating-masters', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const query = req.query as Record<string, string | string[] | undefined>;
    const kind = query.kind == null ? undefined : param(query.kind);
    const search = query.search == null ? undefined : param(query.search);
    const momentId = query.momentId == null ? undefined : param(query.momentId);
    const momentIdExact =
      param(query.momentIdExact ?? '') === 'true' || param(query.momentIdExact ?? '') === '1';
    const data = await withDb((client) =>
      operatingMasters.listOperatingMasters(client, ctx, param(req.params.companyId), {
        kind,
        search,
        momentId,
        momentIdExact,
        includeArchived: param(query.includeArchived ?? '') === 'true',
      })
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/operating-masters', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(operatingMasters.createOperatingMasterSchema, stripNulls(req.body));
    const data = await withDb((client) =>
      operatingMasters.createOperatingMaster(client, ctx, param(req.params.companyId), body)
    );
    const masterHints = ['business.pulse', 'business.operating', 'business.moments'] as const;
    publishProjectionUpdated(
      ctx.userId,
      masterHints.map((h) => h.toUpperCase().replace('.', '_')),
      ctx.correlationId
    );
    res.status(201).json(
      commandEnvelope(data, ctx.correlationId, {
        resourceVersion: data.version,
        projectionHints: toProjectionHints([...masterHints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.patch(
  '/companies/:companyId/operating-masters/:masterId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(operatingMasters.updateOperatingMasterSchema, stripNulls(req.body));
      const data = await withDb((client) =>
        operatingMasters.updateOperatingMaster(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.masterId),
          body
        )
      );
      const masterHints = ['business.pulse', 'business.operating', 'business.moments'] as const;
      publishProjectionUpdated(
        ctx.userId,
        masterHints.map((h) => h.toUpperCase().replace('.', '_')),
        ctx.correlationId
      );
      res.json(
        commandEnvelope(data, ctx.correlationId, {
          resourceVersion: data.version,
          projectionHints: toProjectionHints([...masterHints], 'refresh'),
        })
      );
    } catch (e) {
      next(e);
    }
  }
);

v1Router.delete(
  '/companies/:companyId/operating-masters/:masterId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(operatingMasters.archiveOperatingMasterSchema, stripNulls(req.body));
      const data = await withDb((client) =>
        operatingMasters.archiveOperatingMaster(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.masterId),
          body.expectedVersion
        )
      );
      const masterHints = ['business.pulse', 'business.operating', 'business.moments'] as const;
      publishProjectionUpdated(
        ctx.userId,
        masterHints.map((h) => h.toUpperCase().replace('.', '_')),
        ctx.correlationId
      );
      res.json(
        commandEnvelope(data, ctx.correlationId, {
          resourceVersion: data.version,
          projectionHints: toProjectionHints([...masterHints], 'refresh'),
        })
      );
    } catch (e) {
      next(e);
    }
  }
);

v1Router.get('/companies/:companyId/operating-price-lists', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const query = req.query as Record<string, string | string[] | undefined>;
    const data = await withDb((client) =>
      operatingMasters.listPriceLists(client, ctx, param(req.params.companyId), {
        momentId: query.momentId == null ? undefined : param(query.momentId),
        includeArchived: param(query.includeArchived ?? '') === 'true',
      })
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post(
  '/companies/:companyId/operating-price-lists',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(operatingMasters.createPriceListSchema, stripNulls(req.body));
      const data = await withDb((client) =>
        operatingMasters.createPriceList(client, ctx, param(req.params.companyId), body)
      );
      res.status(201).json(commandEnvelope(data, ctx.correlationId, { resourceVersion: data.version }));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.patch(
  '/companies/:companyId/operating-price-lists/:priceListId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(operatingMasters.updatePriceListSchema, stripNulls(req.body));
      const data = await withDb((client) =>
        operatingMasters.updatePriceList(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.priceListId),
          body
        )
      );
      res.json(commandEnvelope(data, ctx.correlationId, { resourceVersion: data.version }));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.get('/companies/:companyId/teams', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => businessService.listTeams(client, ctx, param(req.params.companyId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/teams', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessService.createTeamSchema, req.body);
    const result = await withDb((client) =>
      businessService.createTeam(client, ctx, param(req.params.companyId), body)
    );
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId/members', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessMembership.listCompanyMembers(client, ctx, param(req.params.companyId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch(
  '/companies/:companyId/members/:membershipId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(businessMembership.updateCompanyMemberRoleSchema, req.body ?? {});
      const result = await runCommand({
        operationCode: 'COMPANY_MEMBER_ROLE_UPDATE',
        idempotencyKey: req.idempotencyKey!,
        body,
        ctx,
        resourceType: 'COMPANY_MEMBERSHIP',
        execute: async (client, b) => {
          const r = await businessMembership.updateCompanyMemberRole(
            client,
            ctx,
            param(req.params.companyId),
            param(req.params.membershipId),
            b as z.infer<typeof businessMembership.updateCompanyMemberRoleSchema>
          );
          return { result: r, resourceId: r.membershipId };
        },
      });
      publishProjectionUpdated(
        ctx.userId,
        ['BUSINESS_PULSE', 'BUSINESS_OPERATING', 'BUSINESS_MOMENTS'],
        ctx.correlationId
      );
      res.json(commandEnvelope(result, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post('/companies/:companyId/leave', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessMembership.leaveCompanySchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'COMPANY_MEMBER_LEAVE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const r = await businessMembership.leaveCompany(
          client,
          ctx,
          param(req.params.companyId),
          b as z.infer<typeof businessMembership.leaveCompanySchema>
        );
        return { result: r, resourceId: r.companyId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/transfer-ownership', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessMembership.transferCompanyOwnershipSchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'COMPANY_OWNERSHIP_TRANSFER',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const r = await businessMembership.transferCompanyOwnership(
          client,
          ctx,
          param(req.params.companyId),
          b as z.infer<typeof businessMembership.transferCompanyOwnershipSchema>
        );
        return { result: r, resourceId: r.companyId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/members', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessMembership.addCompanyMemberSchema, req.body);
    const result = await runCommand({
      operationCode: 'COMPANY_MEMBER_ADD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'COMPANY_MEMBERSHIP',
      execute: async (client, b) => {
        const r = await businessMembership.addCompanyMember(
          client,
          ctx,
          param(req.params.companyId),
          b as z.infer<typeof businessMembership.addCompanyMemberSchema>
        );
        return { result: r, resourceId: r.membershipId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/vendors', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessFinanceService.createVendorSchema, req.body);
    const result = await runCommand({
      operationCode: 'VENDOR_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'VENDOR',
      execute: async (client, b) => {
        const r = await businessFinanceService.createVendor(
          client,
          ctx,
          param(req.params.companyId),
          b as z.infer<typeof businessFinanceService.createVendorSchema>
        );
        return { result: r, resourceId: r.vendorId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/companies/:companyId/vendors/:vendorId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.updateVendorSchema, req.body);
    const result = await runCommand({
      operationCode: 'VENDOR_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'VENDOR',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.updateVendor(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.vendorId),
          b as z.infer<typeof businessOpsPrecision.updateVendorSchema>
        );
        return { result: r, resourceId: r.vendorId };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/vendors/:vendorId/contracts', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createVendorContractSchema, req.body);
    const result = await runCommand({
      operationCode: 'VENDOR_CONTRACT_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'VENDOR_CONTRACT',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createVendorContract(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.vendorId),
          b as z.infer<typeof businessOpsPrecision.createVendorContractSchema>
        );
        return { result: r, resourceId: r.vendorContractId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/vendors/:vendorId/sla-definitions', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createSlaDefinitionSchema, req.body);
    const result = await runCommand({
      operationCode: 'SLA_DEFINITION_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'SLA',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createSlaDefinition(
          client,
          ctx,
          param(req.params.companyId),
          param(req.params.vendorId),
          b as z.infer<typeof businessOpsPrecision.createSlaDefinitionSchema>
        );
        return { result: r, resourceId: r.slaDefinitionId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post(
  '/companies/:companyId/sla-definitions/:slaDefinitionId/checks',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(businessOpsPrecision.createSlaCheckSchema, req.body);
      const result = await runCommand({
        operationCode: 'SLA_CHECK_CREATE',
        idempotencyKey: req.idempotencyKey!,
        body,
        ctx,
        resourceType: 'SLA_CHECK',
        execute: async (client, b) => {
          const r = await businessOpsPrecision.recordSlaCheck(
            client,
            ctx,
            param(req.params.companyId),
            param(req.params.slaDefinitionId),
            b as z.infer<typeof businessOpsPrecision.createSlaCheckSchema>
          );
          return { result: r, resourceId: r.slaCheckId };
        },
      });
      const hints = ['business.pulse', 'business.moments'] as const;
      publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
      res.status(201).json(
        commandEnvelope(result, ctx.correlationId, {
          projectionHints: toProjectionHints([...hints], 'refresh'),
        })
      );
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post('/moments/:momentId/issues', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createIssueSchema, req.body);
    const result = await runCommand({
      operationCode: 'ISSUE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'ISSUE',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createIssue(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessOpsPrecision.createIssueSchema>
        );
        return { result: r, resourceId: r.issueId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/risks', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createRiskSchema, req.body);
    const result = await runCommand({
      operationCode: 'RISK_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RISK',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createRisk(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessOpsPrecision.createRiskSchema>
        );
        return { result: r, resourceId: r.riskId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/improvements', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createImprovementSchema, req.body);
    const result = await runCommand({
      operationCode: 'IMPROVEMENT_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'OPERATIONAL_IMPROVEMENT',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createImprovement(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessOpsPrecision.createImprovementSchema>
        );
        return { result: r, resourceId: r.improvementId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/business-updates', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createBusinessUpdateSchema, req.body);
    const result = await runCommand({
      operationCode: 'BUSINESS_UPDATE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUSINESS_UPDATE',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createBusinessUpdate(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessOpsPrecision.createBusinessUpdateSchema>
        );
        return { result: r, resourceId: r.updateId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/approval-requests', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessOpsPrecision.createApprovalRequestSchema, req.body);
    const result = await runCommand({
      operationCode: 'APPROVAL_REQUEST_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'APPROVAL_REQUEST',
      execute: async (client, b) => {
        const r = await businessOpsPrecision.createApprovalRequest(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessOpsPrecision.createApprovalRequestSchema>
        );
        return { result: r, resourceId: r.approvalRequestId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

// --- Business Deployment Closure: Wave 1 write routes ---
v1Router.post('/moments/:momentId/tax-obligations', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createTaxObligationSchema, req.body);
    const result = await runCommand({
      operationCode: 'TAX_OBLIGATION_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'TAX_OBLIGATION',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createTaxObligation(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createTaxObligationSchema>
        );
        return { result: r, resourceId: r.taxObligationId };
      },
    });
    const hints = ['business.pulse', 'business.moments', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/forecast-scenarios', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createForecastScenarioSchema, req.body);
    const result = await runCommand({
      operationCode: 'FORECAST_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'FORECAST',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createForecastScenario(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createForecastScenarioSchema>
        );
        return { result: r, resourceId: r.forecastScenarioId };
      },
    });
    const hints = ['business.pulse', 'business.moments', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/investor-updates', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createInvestorUpdateSchema, req.body);
    const result = await runCommand({
      operationCode: 'INVESTOR_UPDATE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'INVESTOR_UPDATE',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createInvestorUpdate(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createInvestorUpdateSchema>
        );
        return { result: r, resourceId: r.investorUpdateId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/budget-alerts', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createBudgetAlertSchema, req.body);
    const result = await runCommand({
      operationCode: 'BUDGET_ALERT_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUDGET_ALERT',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createBudgetAlert(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createBudgetAlertSchema>
        );
        return { result: r, resourceId: r.budgetAlertId };
      },
    });
    const hints = ['business.pulse', 'business.moments', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/business-reviews', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createBudgetReviewSchema, req.body);
    const result = await runCommand({
      operationCode: 'REVIEW_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'REVIEW',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createBudgetReview(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createBudgetReviewSchema>
        );
        return { result: r, resourceId: r.businessReviewId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/decisions', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createDecisionSchema, req.body);
    const result = await runCommand({
      operationCode: 'DECISION_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'DECISION',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createDecision(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createDecisionSchema>
        );
        return { result: r, resourceId: r.decisionId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/meeting-records', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createMeetingRecordSchema, req.body);
    const result = await runCommand({
      operationCode: 'MEETING_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MEETING',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createMeetingRecord(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createMeetingRecordSchema>
        );
        return { result: r, resourceId: r.meetingRecordId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/recognitions', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createRecognitionSchema, req.body);
    const result = await runCommand({
      operationCode: 'RECOGNITION_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RECOGNITION',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createRecognition(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createRecognitionSchema>
        );
        return { result: r, resourceId: r.recognitionId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/retrospectives', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createRetrospectiveSchema, req.body);
    const result = await runCommand({
      operationCode: 'RETRO_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RETROSPECTIVE',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createRetrospective(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createRetrospectiveSchema>
        );
        return { result: r, resourceId: r.retrospectiveId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/activity-log-entries', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureWriters.createActivityLogEntrySchema, req.body);
    const result = await runCommand({
      operationCode: 'ACTIVITY_LOG_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'ACTIVITY_LOG',
      execute: async (client, b) => {
        const r = await businessClosureWriters.createActivityLogEntry(
          client, ctx, param(req.params.momentId),
          b as z.infer<typeof businessClosureWriters.createActivityLogEntrySchema>
        );
        return { result: r, resourceId: r.activityLogEntryId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

// --- Business Deployment Closure: Wave 3 read routes ---
v1Router.get('/business/moments/:momentId/capacity', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.getCapacity(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.get('/business/moments/:momentId/workload', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.getWorkload(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.get('/business/moments/:momentId/mom-deltas', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.getMomDeltas(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.get('/business/moments/:momentId/progress-snapshot', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.getProgressSnapshot(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.get('/business/moments/:momentId/roster', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.getRoster(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.get('/business/moments/:momentId/weekly-report', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const periodRaw = String(req.query.period ?? '7d');
    const period = periodRaw === '30d' ? '30d' : '7d';
    const data = await withDb((client) =>
      businessClosureReads.getWeeklyReport(client, ctx, param(req.params.momentId), period)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) { next(e); }
});

v1Router.post('/moments/:momentId/issues/:issueId/evidence', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessClosureReads.addIssueEvidenceSchema, req.body);
    const result = await runCommand({
      operationCode: 'ISSUE_EVIDENCE_ADD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'ISSUE',
      execute: async (client, b) => {
        const r = await businessClosureReads.addIssueEvidence(
          client, ctx, param(req.params.momentId), param(req.params.issueId),
          b as z.infer<typeof businessClosureReads.addIssueEvidenceSchema>
        );
        return { result: r, resourceId: r.issueId };
      },
    });
    const hints = ['business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') })
    );
  } catch (e) { next(e); }
});

v1Router.post('/business/moments/:momentId/share-link', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessClosureReads.createShareLink(client, ctx, param(req.params.momentId))
    );
    res.status(201).json(commandEnvelope(data, ctx.correlationId));
  } catch (e) { next(e); }
});

v1Router.get('/business/setups', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb(async (client) => {
      const catalog = businessSetupService.getSetupCatalog();
      const mine = await businessSetupService.listUserSetups(client, ctx);
      return { catalog, mine };
    });
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/**
 * The canonical GST state list, so a client that predates the bundled registry can still offer a
 * correct picker without a store release.
 */
v1Router.get('/business/gst/states', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = {
      states: GST_STATES.map((s) => ({ code: s.code, name: s.name, type: s.type })),
    };
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/**
 * HSN search. `q` matches a code prefix or a description; a blank query returns the codes the
 * trading verticals sell most, so the sheet is never empty on open.
 */
v1Router.get('/business/gst/hsn', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const q = String(req.query.q ?? '');
    const limit = Number(req.query.limit ?? 25);
    const data = {
      query: q,
      results: searchHsn(q, Number.isFinite(limit) ? limit : 25),
      note: HSN_LOOKUP_NOTE,
    };
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** Validate a GSTIN against the state it claims, without writing anything. */
v1Router.get('/business/gst/validate-gstin', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const gstin = String(req.query.gstin ?? '');
    const state = String(req.query.state ?? '');
    const result = validateGstin(gstin, normalizeGstState(state)?.code ?? null);
    res.json(projectionEnvelope({ ...result, state: gstStateName(state) }, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/business/setups/:familyCode/activate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const familyCode = param(req.params.familyCode);
    const body = parseBody(businessSetupService.activateBusinessSetupSchema, req.body);
    const result = await runCommand({
      operationCode: 'BUSINESS_SETUP_ACTIVATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT',
      execute: async (client, b) => {
        const r = await businessSetupService.activateBusinessSetup(
          client,
          ctx,
          familyCode,
          b as z.infer<typeof businessSetupService.activateBusinessSetupSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    const hints = ['business.moments', 'business.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/moments/:momentId/ledger', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      ledgerProjection.getMomentLedgerProjection(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** P3: source-reconciled Pulse/Moments/Life/Memory widget contracts. */
v1Router.get('/business/moments/:momentId/widgets', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const periodRaw = typeof req.query.period === 'string' ? req.query.period : undefined;
    const period =
      periodRaw === 'this_month' || periodRaw === 'last_month' || periodRaw === 'custom'
        ? periodRaw
        : undefined;
    const query: operatingService.OperatingProjectionQuery = {
      period,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    };
    const data = await withDb((client) =>
      operatingWidgets.getMomentWidgets(client, ctx, param(req.params.momentId), query)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/moments/:momentId/widgets/:widgetId/sources', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      operatingWidgets.getWidgetSources(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.widgetId),
        operatingService.parseOperatingProjectionQuery(req.query as Record<string, unknown>)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/moments/:momentId/operating', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const periodRaw = typeof req.query.period === 'string' ? req.query.period : undefined;
    const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
    const period =
      periodRaw === 'this_month' || periodRaw === 'last_month' || periodRaw === 'custom'
        ? periodRaw
        : undefined;
    const status =
      statusRaw === 'all' ||
      statusRaw === 'open' ||
      statusRaw === 'done' ||
      statusRaw === 'overdue' ||
      statusRaw === 'settled'
        ? statusRaw
        : undefined;
    const query: operatingService.OperatingProjectionQuery = {
      period,
      status,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    };
    const data = await withDb((client) =>
      operatingService.getOperatingProjection(client, ctx, param(req.params.momentId), query)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/**
 * Derived GSTR-1 / GSTR-3B summaries for one month. Read-only and explicitly not a filed return;
 * the payload carries that caveat in `note`.
 */
v1Router.get('/business/moments/:momentId/gst/returns', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const data = await withDb((client) =>
      operatingService.getOperatingGstReturns(client, ctx, param(req.params.momentId), month)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** Trading Story v3 — options / preview jobs / save (Memory → P1–P8). */
v1Router.get('/business/moments/:momentId/story/options', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const { getTradingStoryOptions } = await import('../../modules/story/trading-story-v3');
    const data = await withDb((client) =>
      getTradingStoryOptions(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post(
  '/business/moments/:momentId/stories/preview',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const { startTradingStoryPreview } = await import('../../modules/story/trading-story-v3');
      const body = (req.body ?? {}) as {
        startDate?: string;
        endDate?: string;
        detail?: 'SUMMARY' | 'DETAILED';
        includeGst?: boolean;
        includeRegister?: boolean;
      };
      const data = await withDb((client) =>
        startTradingStoryPreview(client, ctx, param(req.params.momentId), {
          startDate: String(body.startDate ?? ''),
          endDate: String(body.endDate ?? ''),
          detail: body.detail,
          includeGst: body.includeGst,
          includeRegister: body.includeRegister,
        })
      );
      res.json(commandEnvelope(data, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.get('/business/story-jobs/:jobId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const { getTradingStoryJob } = await import('../../modules/story/trading-story-v3');
    const data = getTradingStoryJob(param(req.params.jobId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/story-previews/:previewId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const { getTradingStoryPreview } = await import('../../modules/story/trading-story-v3');
    const data = getTradingStoryPreview(param(req.params.previewId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post(
  '/business/story-previews/:previewId/save',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const { saveTradingStoryPreview } = await import('../../modules/story/trading-story-v3');
      const data = saveTradingStoryPreview(param(req.params.previewId));
      res.json(commandEnvelope(data, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.get('/business/moments/:momentId/stories/saved', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const { listSavedTradingStories } = await import('../../modules/story/trading-story-v3');
    const data = await withDb((client) =>
      listSavedTradingStories(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope({ items: data }, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/business/stories/:storyId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const { getSavedTradingStory } = await import('../../modules/story/trading-story-v3');
    const data = getSavedTradingStory(param(req.params.storyId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post(
  '/business/stories/:storyId/regenerate',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const { getSavedTradingStory, startTradingStoryPreview } = await import(
        '../../modules/story/trading-story-v3'
      );
      const prior = getSavedTradingStory(param(req.params.storyId));
      const data = await withDb((client) =>
        startTradingStoryPreview(client, ctx, prior.preview.momentId, {
          startDate: prior.preview.period.start,
          endDate: prior.preview.period.end,
          detail: prior.preview.detail,
          includeGst: prior.preview.includeGst,
        })
      );
      res.json(commandEnvelope(data, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post(
  '/business/stories/:storyId/export',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const { getSavedTradingStory } = await import('../../modules/story/trading-story-v3');
      const saved = getSavedTradingStory(param(req.params.storyId));
      // Redacted share pack — no GSTIN / phone / bank by default (contract §10).
      const pages = saved.preview.pages.map((p) => ({
        pageId: p.pageId,
        title: p.title,
        hero: p.hero,
        cards: p.cards,
        narrative: p.narrative,
        state: p.state,
      }));
      res.json(
        commandEnvelope(
          {
            storyId: saved.storyId,
            version: saved.version,
            watermark: saved.watermark,
            format: 'json-redacted',
            pages,
            redactions: ['gstin', 'phone', 'bank'],
          },
          ctx.correlationId
        )
      );
    } catch (e) {
      next(e);
    }
  }
);

const OPERATING_PROJECTION_HINTS = ['business.pulse', 'business.operating', 'business.moments'] as const;

v1Router.post('/business/moments/:momentId/operating-events', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    const body = parseBody(operatingService.recordOperatingEventSchema, stripNulls(req.body));
    const result = await runCommand({
      operationCode: 'OPERATING_EVENT_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'OPERATING_EVENT',
      execute: async (client, b) => {
        const r = await operatingService.recordOperatingEvent(
          client,
          ctx,
          momentId,
          b as operatingService.RecordOperatingEventInput,
          req.idempotencyKey
        );
        return { result: r, resourceId: r.eventId };
      },
    });
    publishProjectionUpdated(
      ctx.userId,
      OPERATING_PROJECTION_HINTS.map((h) => h.toUpperCase().replace('.', '_')),
      ctx.correlationId
    );
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...OPERATING_PROJECTION_HINTS], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.patch(
  '/business/moments/:momentId/operating-events/:eventId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const momentId = param(req.params.momentId);
      const eventId = param(req.params.eventId);
      const body = parseBody(operatingService.recordOperatingEventSchema, stripNulls(req.body));
      const result = await runCommand({
        operationCode: 'OPERATING_EVENT_REVISE',
        idempotencyKey: req.idempotencyKey!,
        body,
        ctx,
        resourceType: 'OPERATING_EVENT',
        execute: async (client, b) => {
          const r = await operatingService.reviseOperatingEvent(
            client,
            ctx,
            momentId,
            eventId,
            b as operatingService.RecordOperatingEventInput
          );
          return { result: r, resourceId: r.eventId };
        },
      });
      publishProjectionUpdated(
        ctx.userId,
        OPERATING_PROJECTION_HINTS.map((h) => h.toUpperCase().replace('.', '_')),
        ctx.correlationId
      );
      res.json(
        commandEnvelope(result, ctx.correlationId, {
          projectionHints: toProjectionHints([...OPERATING_PROJECTION_HINTS], 'refresh'),
        })
      );
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post(
  '/business/moments/:momentId/operating-events/:eventId/decision',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const momentId = param(req.params.momentId);
      const eventId = param(req.params.eventId);
      const body = parseBody(operatingService.decideOperatingEventSchema, req.body);
      const result = await runCommand({
        operationCode: 'OPERATING_EVENT_DECIDE',
        idempotencyKey: req.idempotencyKey!,
        body,
        ctx,
        resourceType: 'OPERATING_EVENT',
        execute: async (client, b) => {
          const r = await operatingService.decideOperatingEvent(
            client,
            ctx,
            momentId,
            eventId,
            b as operatingService.DecideOperatingEventInput
          );
          return { result: r, resourceId: r.eventId };
        },
      });
      publishProjectionUpdated(
        ctx.userId,
        OPERATING_PROJECTION_HINTS.map((h) => h.toUpperCase().replace('.', '_')),
        ctx.correlationId
      );
      res.status(201).json(
        commandEnvelope(result, ctx.correlationId, {
          projectionHints: toProjectionHints([...OPERATING_PROJECTION_HINTS], 'refresh'),
        })
      );
    } catch (e) {
      next(e);
    }
  }
);

v1Router.get(
  '/business/moments/:momentId/operating-events/:eventId/document',
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const kind = operatingService.parseOperatingDocumentKind(String(req.query.kind ?? 'INVOICE'));
      const data = await withDb((client) =>
        operatingService.getOperatingDocument(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.eventId),
          kind
        )
      );
      res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
    } catch (e) {
      next(e);
    }
  }
);

for (const facet of ['pulse', 'life', 'memory', 'finance', 'actions'] as const) {
  v1Router.get(`/business/moments/:momentId/${facet}`, async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const data = await withDb((client) =>
        projectionService.getBusinessMomentProjection(client, ctx, param(req.params.momentId), facet)
      );
      const status = typeof data.status === 'string' ? data.status : 'OK';
      res.json(projectionEnvelope(data, ctx.correlationId, { status }));
    } catch (e) {
      next(e);
    }
  });
}

v1Router.get('/business/moments/:momentId/activity', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const page = await withDb((client) =>
      projectionService.getBusinessMomentActivity(client, ctx, param(req.params.momentId), cursor, limit)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** B2-B: Structured business moments timeline + KPIs */
v1Router.get('/business/moments/:momentId/moments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const limit = parseInt(String(req.query.limit ?? '50'), 10);
    const data = await withDb((client) =>
      businessReads.listBusinessMomentTimeline(client, ctx, param(req.params.momentId), limit)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

const businessListRoutes: Array<{
  path: string;
  handler: (client: import('pg').PoolClient, ctx: import('../../platform/request-context/context').RequestContext, momentId: string) => Promise<unknown>;
}> = [
  { path: 'expenses', handler: businessReads.listBusinessExpenses },
  { path: 'revenues', handler: businessReads.listBusinessRevenues },
  { path: 'invoices', handler: businessReads.listBusinessInvoices },
  { path: 'issues', handler: businessReads.listBusinessIssues },
  { path: 'improvements', handler: businessReads.listBusinessImprovements },
  { path: 'updates', handler: businessReads.listBusinessUpdates },
  { path: 'approvals', handler: businessReads.listPendingApprovals },
  { path: 'memories', handler: businessReads.listBusinessMemories },
];

for (const route of businessListRoutes) {
  v1Router.get(`/business/moments/:momentId/${route.path}`, async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const data = await withDb((client) =>
        route.handler(client, ctx, param(req.params.momentId))
      );
      res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
    } catch (e) {
      next(e);
    }
  });
}

v1Router.get('/companies/:companyId/vendors', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessReads.listCompanyVendors(client, ctx, param(req.params.companyId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/companies/:companyId/khata/parties', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessKhata.createKhataPartySchema, req.body);
    const result = await runCommand({
      operationCode: 'KHATA_PARTY_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'VENDOR',
      execute: async (client, b) => {
        const r = await businessKhata.createKhataParty(
          client,
          ctx,
          param(req.params.companyId),
          b as z.infer<typeof businessKhata.createKhataPartySchema>
        );
        return { result: r, resourceId: r.partyId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId/khata/parties', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const kindRaw = String(req.query.partyKind ?? 'CUSTOMER').toUpperCase();
    const partyKind = kindRaw === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER';
    const data = await withDb((client) =>
      businessKhata.listKhataParties(client, ctx, param(req.params.companyId), partyKind)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/companies/:companyId/khata/parties/:partyId/entries', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      businessKhata.listKhataPartyEntries(
        client,
        ctx,
        param(req.params.companyId),
        param(req.params.partyId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/khata/entries', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessKhata.createKhataEntrySchema, req.body);
    const result = await runCommand({
      operationCode: 'KHATA_ENTRY_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'VENDOR',
      execute: async (client, b) => {
        const r = await businessKhata.createKhataEntry(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessKhata.createKhataEntrySchema>
        );
        return { result: r, resourceId: r.entryId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/business/moments/:momentId/memories', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessMemoryCommands.createBusinessMemorySchema, req.body);
    const result = await runCommand({
      operationCode: 'BUSINESS_MEMORY_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MEMORY',
      execute: async (client, b) => {
        const r = await businessMemoryCommands.createBusinessMemory(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessMemoryCommands.createBusinessMemorySchema>
        );
        return { result: r, resourceId: r.memoryId };
      },
    });
    const hints = ['business.memory', 'business.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/business-expenses', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessFinanceService.createBusinessExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'BUSINESS_EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await businessFinanceService.createBusinessExpense(
          client,
          ctx,
          param(req.params.momentId),
          b as businessFinanceService.CreateBusinessExpenseInput
        );
        return { result: r, resourceId: r.expenseId };
      },
    });
    const hints = ['business.pulse', 'business.finance', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/revenues', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessFinanceService.createBusinessRevenueSchema, req.body);
    const result = await runCommand({
      operationCode: 'REVENUE_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'REVENUE',
      execute: async (client, b) => {
        const r = await businessFinanceService.createBusinessRevenue(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessFinanceService.createBusinessRevenueSchema>
        );
        return { result: r, resourceId: r.revenueId };
      },
    });
    const hints = ['business.pulse', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/invoices', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessFinanceService.createBusinessInvoiceSchema, req.body);
    const result = await runCommand({
      operationCode: 'INVOICE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'INVOICE',
      execute: async (client, b) => {
        const r = await businessFinanceService.createBusinessInvoice(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof businessFinanceService.createBusinessInvoiceSchema>
        );
        return { result: r, resourceId: r.invoiceId };
      },
    });
    const hints = ['business.pulse', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/approvals/:approvalRequestId/decide', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(businessFinanceService.decideApprovalSchema, req.body);
    const result = await runCommand({
      operationCode: 'APPROVAL_DECIDE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'APPROVAL_REQUEST',
      execute: async (client, b) => {
        const r = await businessFinanceService.decideBusinessApproval(
          client,
          ctx,
          param(req.params.approvalRequestId),
          b as z.infer<typeof businessFinanceService.decideApprovalSchema>
        );
        return { result: r, resourceId: r.approvalRequestId };
      },
    });
    const hints = ['business.pulse', 'business.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

// --- S1 Personal slice (moment create, expense, pulse, activity, setups) ---
v1Router.post('/moments', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(momentService.createMomentSchema, req.body);
    const result = await runCommand({
      operationCode: 'MOMENT_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT',
      execute: async (client, b) => {
        const r = await momentService.createMoment(client, ctx, b as momentService.CreateMomentInput);
        return { result: r, resourceId: r.momentId };
      },
    });
    const hints = projectionCodesForDomain(result.domainCode);
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints(hints),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => momentService.getMoment(client, ctx, param(req.params.momentId)));
    if (!data) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/setup', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      momentService.getGroupSetupPrefill(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/group/moments/:momentId/duplicate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(momentService.duplicateGroupMomentSchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'GROUP_MOMENT_DUPLICATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT',
      execute: async (client, b) => {
        const r = await momentService.duplicateGroupMoment(
          client,
          ctx,
          param(req.params.momentId),
          b as momentService.DuplicateGroupMomentInput
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    const hints = projectionCodesForDomain(result.domainCode);
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints(hints),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/setup', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      momentService.getDomainSetupPrefill(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/business-setup', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(momentService.updateBusinessSetupDraftSchema, req.body);
    const result = await runCommand({
      operationCode: 'BUSINESS_SETUP_DRAFT_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUSINESS_SYSTEM_SETUP',
      execute: async (client, b) => {
        const r = await momentService.updateBusinessSetupDraft(
          client,
          ctx,
          param(req.params.momentId),
          b as momentService.UpdateBusinessSetupDraftInput
        );
        return { result: r, resourceId: r.setupId ?? r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/activate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'MOMENT_ACTIVATE',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'MOMENT',
      execute: async (client) => {
        const r = await momentService.activateMomentDraft(client, ctx, param(req.params.momentId));
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/discard-draft', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'MOMENT_DISCARD_DRAFT',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'MOMENT',
      execute: async (client) => {
        const r = await momentService.discardMomentDraft(client, ctx, param(req.params.momentId));
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(momentService.updateMomentSchema, req.body);
    const result = await runCommand({
      operationCode: 'MOMENT_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT',
      execute: async (client, b) => {
        const r = await momentService.updateMoment(
          client,
          ctx,
          param(req.params.momentId),
          b as momentService.UpdateMomentInput
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/archive', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    const result = await withDb((client) =>
      momentService.archiveMoment(client, ctx, param(req.params.momentId), expectedVersion)
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/completion-review', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      momentService.completionReview(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/complete', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    // withTransaction required: completeMoment uses SAVEPOINT moment_story
    const result = await withTransaction(
      (client) =>
        momentService.completeMoment(client, ctx, param(req.params.momentId), expectedVersion),
      ctx.userId
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/reopen', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const result = await withDb((client) =>
      momentService.reopenMoment(client, ctx, param(req.params.momentId), expectedVersion, reason)
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/cancel', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    const result = await withDb((client) =>
      momentService.cancelMoment(client, ctx, param(req.params.momentId), expectedVersion)
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

/** Preferred delete path — JSON body with expectedVersion (DELETE+body is unreliable on many clients). */
v1Router.post('/moments/:momentId/delete', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    const archiveMomentSkus = req.body?.archiveMomentSkus === true;
    const result = await withDb((client) =>
      momentService.deleteMoment(client, ctx, param(req.params.momentId), expectedVersion, {
        archiveMomentSkus,
      })
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const expectedVersion = parseVersion(req.body);
    const archiveMomentSkus = req.body?.archiveMomentSkus === true;
    const result = await withDb((client) =>
      momentService.deleteMoment(client, ctx, param(req.params.momentId), expectedVersion, {
        archiveMomentSkus,
      })
    );
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/story-status', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.getMomentStoryStatus(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/story', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.getMomentStory(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/stories', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    // Transaction so story inserts + artifacts commit atomically
    const data = await withTransaction(
      (client) => storyService.regenerateMomentStory(client, ctx, param(req.params.momentId)),
      ctx.userId
    );
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/story/booklet.pdf', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const pdf = await withDb((client) =>
      storyService.renderMomentStoryPdf(client, ctx, param(req.params.momentId))
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="moment-story.pdf"');
    res.send(pdf);
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/story/share-pack', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.getSharePack(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/stories/:storyId/artifacts/:artifactType', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.getStoryArtifact(
        client,
        ctx,
        param(req.params.storyId),
        param(req.params.artifactType)
      )
    );
    if (String(req.query.download ?? '') === '1') {
      res.setHeader('Content-Type', data.contentType);
      res.setHeader('Content-Disposition', `inline; filename="${data.artifactId}"`);
      res.send(data.body);
      return;
    }
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/stories/:storyId/shares', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.createStoryShare(client, ctx, param(req.params.storyId))
    );
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/story-shares/:shareId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      storyService.revokeStoryShare(client, ctx, param(req.params.shareId))
    );
    res.json(commandEnvelope(data, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/goals', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(workService.createGoalSchema, req.body);
    const result = await runCommand({
      operationCode: 'GOAL_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'GOAL',
      execute: async (client, b) => {
        const r = await workService.createGoal(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof workService.createGoalSchema>
        );
        return { result: r, resourceId: r.goalId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/milestones', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(workService.createMilestoneSchema, req.body);
    const result = await runCommand({
      operationCode: 'MILESTONE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MILESTONE',
      execute: async (client, b) => {
        const r = await workService.createMilestone(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof workService.createMilestoneSchema>
        );
        return { result: r, resourceId: r.milestoneId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/tasks', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(workService.createTaskSchema, req.body);
    const result = await runCommand({
      operationCode: 'TASK_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'TASK',
      execute: async (client, b) => {
        const r = await workService.createTask(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof workService.createTaskSchema>
        );
        return { result: r, resourceId: r.taskId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/activity', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const page = await withDb((client) =>
      projectionService.getMomentActivity(client, ctx, param(req.params.momentId), cursor, limit)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/expenses', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(financeService.createExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await financeService.createExpense(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof financeService.createExpenseSchema>
        );
        return { result: r, resourceId: r.expenseId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/observations', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalService.observationSchema, req.body);
    const result = await runCommand({
      operationCode: 'OBSERVATION_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIFE_OBSERVATION',
      execute: async (client, b) => {
        const r = await personalService.recordObservation(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof personalService.observationSchema>
        );
        return { result: r, resourceId: r.observationId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/future-items', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(futurePrecision.futureItemPrecisionSchema, req.body);
    const result = await runCommand({
      operationCode: 'FUTURE_ITEM_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'FUTURE_ITEM',
      execute: async (client, b) => {
        const r = await futurePrecision.createFutureItemPrecision(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof futurePrecision.futureItemPrecisionSchema>
        );
        return { result: r, resourceId: r.itemId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/lifestyle-activities', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(lifestylePrecision.lifestyleActivityPrecisionSchema, req.body);
    const result = await runCommand({
      operationCode: 'LIFESTYLE_ACTIVITY_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIFESTYLE_ACTIVITY',
      execute: async (client, b) => {
        const r = await lifestylePrecision.createLifestyleActivityPrecision(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof lifestylePrecision.lifestyleActivityPrecisionSchema>
        );
        return { result: r, resourceId: r.activityId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/lifestyle-activities/:activityId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalService.updateLifestyleActivitySchema, req.body);
    const data = await withDb((client) =>
      personalService.updateLifestyleActivity(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.activityId),
        body
      )
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/lifestyle-activities/:activityId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalService.voidLifestyleActivity(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.activityId)
      )
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/expenses/:expenseId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      financeService.getExpense(client, ctx, param(req.params.momentId), param(req.params.expenseId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/expenses/:expenseId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(financeService.updateExpenseSchema, req.body);
    const data = await withTransaction(
      (client) =>
        financeService.updateExpense(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.expenseId),
          body
        ),
      ctx.userId
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        status: 'OK',
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/expenses/:expenseId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withTransaction(
      (client) =>
        financeService.voidExpense(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.expenseId),
          readOptionalExpectedVersion(req.body)
        ),
      ctx.userId
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/expenses/:expenseId/attachments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      expenseAttachmentService.listExpenseAttachments(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.expenseId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/expenses/:expenseId/attachments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(expenseAttachmentService.attachExpenseMediaSchema, req.body);
    const data = await withDb((client) =>
      expenseAttachmentService.attachExpenseMedia(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.expenseId),
        body.uploadId
      )
    );
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/expenses/:expenseId/attachments/:uploadId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    await withDb((client) =>
      expenseAttachmentService.detachExpenseMedia(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.expenseId),
        param(req.params.uploadId)
      )
    );
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

v1Router.get('/financial-accounts', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => financialAccountService.listUserFinancialAccounts(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/financial-accounts', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(financialAccountService.createFinancialAccountSchema, req.body);
    const data = await withDb((client) => financialAccountService.createUserFinancialAccount(client, ctx, body));
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/media/uploads', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(mediaService.uploadIntentSchema, req.body);
    const data = await withDb((client) => mediaService.createUploadIntent(client, ctx, body));
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/media/uploads/:uploadId/complete', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(mediaService.uploadCompleteSchema, req.body);
    const data = await withDb((client) =>
      mediaService.completeUpload(client, ctx, param(req.params.uploadId), body)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/income', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalIncomeService.createPersonalIncomeSchema, req.body);
    const result = await runCommand({
      operationCode: 'INCOME_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'FINANCIAL_MOVEMENT',
      execute: async (client, b) => {
        const r = await personalIncomeService.createPersonalIncome(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof personalIncomeService.createPersonalIncomeSchema>
        );
        return { result: r, resourceId: r.incomeId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/income/:incomeId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalIncomeService.getPersonalIncome(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.incomeId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/income/:incomeId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalIncomeService.updatePersonalIncomeSchema, req.body);
    const data = await withTransaction(
      (client) =>
        personalIncomeService.updatePersonalIncome(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.incomeId),
          body
        ),
      ctx.userId
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/income/:incomeId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withTransaction(
      (client) =>
        personalIncomeService.voidPersonalIncome(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.incomeId),
          readOptionalExpectedVersion(req.body)
        ),
      ctx.userId
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/movements', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(movementService.createMovementSchema, req.body);
    const result = await runCommand({
      operationCode: 'MOVEMENT_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOVEMENT',
      execute: async (client, b) => {
        const r = await movementService.recordMovement(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof movementService.createMovementSchema>
        );
        return { result: r, resourceId: r.movementId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['PERSONAL_PULSE'], ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/recurring-schedules', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      recurringScheduleService.listRecurringSchedules(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/recurring-schedules', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(recurringScheduleService.createRecurringScheduleSchema, req.body);
    const data = await withDb((client) =>
      recurringScheduleService.createRecurringSchedule(client, ctx, param(req.params.momentId), body)
    );
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/recurring-schedules/:scheduleId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(recurringScheduleService.updateRecurringScheduleSchema, req.body);
    const data = await withDb((client) =>
      recurringScheduleService.updateRecurringSchedule(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.scheduleId),
        body
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/recurring-schedules/:scheduleId/generate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      recurringScheduleService.generateRecurringInstance(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.scheduleId),
        req.idempotencyKey!
      )
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/setups', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const catalog = personalSetupService.getSetupCatalog().map((s) => ({
      systemCode: s.systemCode,
      title: s.title,
      subtitle: s.subtitle,
      figmaNodeId: s.figmaNodeId,
      defaultMomentTypeCode: s.defaultMomentTypeCode,
      activateLabel: s.activateLabel,
      defaultTitle: s.defaultTitle,
    }));
    const mine = await withDb((client) => personalSetupService.listUserSetups(client, ctx, 20));
    res.json(projectionEnvelope({ catalog, items: mine }, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/setups/:systemCode/activate', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalSetupService.activateSetupSchema, req.body ?? {});
    const systemCode = param(req.params.systemCode).toUpperCase();
    const result = await runCommand({
      operationCode: 'PERSONAL_SETUP_ACTIVATE',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, systemCode },
      ctx,
      resourceType: 'LIFE_SYSTEM_SETUP',
      execute: async (client, b) => {
        const input = b as personalSetupService.ActivateSetupInput & { systemCode: string };
        const r = await personalSetupService.activatePersonalSetup(client, ctx, input.systemCode, input);
        return { result: r, resourceId: r.setupId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['PERSONAL_MOMENTS', 'PERSONAL_PULSE', 'PERSONAL_LIFE'], ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints(['PERSONAL_MOMENTS', 'PERSONAL_PULSE', 'PERSONAL_LIFE']),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/personal/setups/:setupId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalSetupService.patchSetupSchema, req.body ?? {});
    const setupId = param(req.params.setupId);
    const result = await runCommand({
      operationCode: 'PERSONAL_SETUP_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body: { ...body, setupId },
      ctx,
      resourceType: 'LIFE_SYSTEM_SETUP',
      execute: async (client, b) => {
        const input = b as personalSetupService.PatchSetupInput & { setupId: string };
        const r = await personalSetupService.patchPersonalSetup(client, ctx, input.setupId, input);
        return { result: r, resourceId: r.setupId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['PERSONAL_MOMENTS', 'PERSONAL_PULSE', 'PERSONAL_LIFE'], ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints(['PERSONAL_MOMENTS', 'PERSONAL_PULSE', 'PERSONAL_LIFE']),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/attention', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => projectionService.getPersonalAttention(client, ctx.userId));
    const status = !data.items?.length ? 'EMPTY' : 'OK';
    res.json(projectionEnvelope(data, ctx.correlationId, { status }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/pulse', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = typeof req.query.momentId === 'string' ? req.query.momentId : undefined;
    const data = await withDb((client) => projectionService.getPersonalPulse(client, ctx.userId, momentId));
    const status = data.projectionVersion === 0 ? 'EMPTY' : 'OK';
    res.json(
      projectionEnvelope(data, ctx.correlationId, {
        projectionVersion: data.projectionVersion,
        updatedAt: data.updatedAt,
        status,
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/activity', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = typeof req.query.momentId === 'string' ? req.query.momentId : undefined;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const page = await withDb((client) =>
      projectionService.getPersonalActivity(client, ctx.userId, momentId, cursor, limit)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/life', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => projectionService.getPersonalLife(client, ctx.userId));
    // Section honesty: DTO may include figma-seeded fields — clients must classify per section (S2 G3).
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/memory', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => projectionService.getPersonalMemory(client, ctx.userId));
    // Honest empty — no memories and no period activity.
    const status =
      !data.items?.length && !(data.counts?.activities > 0) && !(data.highlights?.length > 0)
        ? 'EMPTY'
        : 'OK';
    res.json(projectionEnvelope(data, ctx.correlationId, { status }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/experience', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => personalLifeExpense.getPersonalExperience(client, ctx.userId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: data.cold ? 'EMPTY' : 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/expenses', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalLifeExpense.createPersonalLifeExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_LIFE_EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await personalLifeExpense.createPersonalLifeExpense(client, ctx, b);
        return { result: r, resourceId: r.expenseId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/personal/expenses/:expenseId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalLifeExpense.updatePersonalLifeExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_LIFE_EXPENSE_CORRECT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await personalLifeExpense.updatePersonalLifeExpense(client, ctx, param(req.params.expenseId), b);
        return { result: r, resourceId: r.expenseId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/expenses/:expenseId/refund', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalLifeExpense.refundPersonalLifeExpenseSchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'PERSONAL_LIFE_EXPENSE_REFUND',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await personalLifeExpense.refundPersonalLifeExpense(client, ctx, param(req.params.expenseId), b.amount);
        return { result: r, resourceId: r.expenseId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/expenses/:expenseId/void', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'PERSONAL_LIFE_EXPENSE_VOID',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client) => {
        const r = await personalLifeExpense.voidPersonalLifeExpense(client, ctx, param(req.params.expenseId));
        return { result: r, resourceId: r.expenseId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/budgets', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => personalBudgetService.listPersonalBudgets(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/budgets', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalBudgetService.createPersonalBudgetSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_BUDGET_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUDGET',
      execute: async (client, b) => {
        const r = await personalBudgetService.createPersonalBudget(
          client,
          ctx,
          b as z.infer<typeof personalBudgetService.createPersonalBudgetSchema>
        );
        return { result: r, resourceId: r.budgetId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/budgets/:budgetId/history', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalBudgetService.listPersonalBudgetHistory(client, ctx, param(req.params.budgetId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/budgets/:budgetId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalBudgetService.getPersonalBudget(client, ctx, param(req.params.budgetId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/personal/budgets/:budgetId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalBudgetService.patchPersonalBudgetSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_BUDGET_PATCH',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUDGET',
      execute: async (client, b) => {
        const r = await personalBudgetService.patchPersonalBudget(
          client,
          ctx,
          param(req.params.budgetId),
          b as z.infer<typeof personalBudgetService.patchPersonalBudgetSchema>
        );
        return { result: r, resourceId: r.budgetId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/goals', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => personalGoalService.listPersonalGoals(client, ctx));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/goals/:goalId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalGoalService.getPersonalGoal(client, ctx, param(req.params.goalId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/personal/goals/:goalId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalGoalService.patchPersonalGoalSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_GOAL_PATCH',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'GOAL',
      execute: async (client, b) => {
        const r = await personalGoalService.patchPersonalGoal(
          client,
          ctx,
          param(req.params.goalId),
          b as z.infer<typeof personalGoalService.patchPersonalGoalSchema>
        );
        return { result: r, resourceId: r.goalId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/bills', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = typeof req.query.momentId === 'string' ? req.query.momentId : undefined;
    const data = await withDb((client) => personalBillService.listPersonalBills(client, ctx, momentId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/bills', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalBillService.createPersonalBillSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_BILL_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BILL',
      execute: async (client, b) => {
        const r = await personalBillService.createPersonalBill(
          client,
          ctx,
          b as z.infer<typeof personalBillService.createPersonalBillSchema>
        );
        return { result: r, resourceId: r.billId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/bills/:billId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      personalBillService.getPersonalBill(client, ctx, param(req.params.billId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/personal/bills/:billId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalBillService.patchPersonalBillSchema, req.body);
    const result = await runCommand({
      operationCode: 'PERSONAL_BILL_PATCH',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BILL',
      execute: async (client, b) => {
        const r = await personalBillService.patchPersonalBill(
          client,
          ctx,
          param(req.params.billId),
          b as z.infer<typeof personalBillService.patchPersonalBillSchema>
        );
        return { result: r, resourceId: r.billId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/personal/bills/:billId/mark-paid', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(personalBillService.markPersonalBillPaidSchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'PERSONAL_BILL_MARK_PAID',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BILL',
      execute: async (client, b) => {
        const r = await personalBillService.markPersonalBillPaid(
          client,
          ctx,
          param(req.params.billId),
          b as z.infer<typeof personalBillService.markPersonalBillPaidSchema>
        );
        return { result: r, resourceId: r.billId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { resourceVersion: result.version }));
  } catch (e) {
    next(e);
  }
});

/** Life Ops precision — RP-01 runtime summary */
v1Router.get('/personal/moments/:momentId/runtime-summary', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifeOpsPrecision.getRuntimeSummary(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** RP-02 mood history */
v1Router.get('/personal/moments/:momentId/mood-history', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const days = parseInt(String(req.query.days ?? '7'), 10);
    const data = await withDb((client) =>
      lifeOpsPrecision.getMoodHistory(client, ctx, param(req.params.momentId), days)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** RP-03 adjustment insight */
v1Router.get('/personal/moments/:momentId/adjustment-insight', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifeOpsPrecision.getAdjustmentInsight(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** RP-04 activity summary */
v1Router.get('/personal/moments/:momentId/activity-summary', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const period = String(req.query.period ?? 'MONTH').toUpperCase() === 'WEEK' ? 'WEEK' : 'MONTH';
    const data = await withDb((client) =>
      lifeOpsPrecision.getActivitySummary(client, ctx, param(req.params.momentId), period)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** RP-05 money journey */
v1Router.get('/personal/moments/:momentId/money-journey', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const months = parseInt(String(req.query.periodMonths ?? '6'), 10);
    const data = await withDb((client) =>
      lifeOpsPrecision.getMoneyJourney(client, ctx, param(req.params.momentId), months)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

/** Expense category catalogue (V045) */
v1Router.get('/finance/expense-categories', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => lifeOpsPrecision.listExpenseCategories(client));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

// ─── PX family precision reads / profiles ───────────────────────────────────

v1Router.get('/personal/moments/:momentId/future-runtime-summary', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      futurePrecision.getFutureRuntimeSummary(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/future-axis-snapshot', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      futurePrecision.getFutureAxisSnapshot(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/future-inventory', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      futurePrecision.getFutureInventory(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/future-journey', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      futurePrecision.getFutureJourney(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.patch('/personal/moments/:momentId/future-profile', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(futurePrecision.futureProfileSchema, req.body);
    const result = await runCommand({
      operationCode: 'FUTURE_PROFILE_UPSERT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'FUTURE_BUILDING_PROFILE',
      execute: async (client, b) => {
        const r = await futurePrecision.upsertFutureProfile(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof futurePrecision.futureProfileSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId, {}));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/moments/:momentId/lifestyle-runtime-summary', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifestylePrecision.getLifestyleRuntimeSummary(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/lifestyle-vitality-snapshot', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifestylePrecision.getLifestyleVitalitySnapshot(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/lifestyle-inventory', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifestylePrecision.getLifestyleInventory(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/lifestyle-journey', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      lifestylePrecision.getLifestyleJourney(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.patch('/personal/moments/:momentId/lifestyle-profile', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(lifestylePrecision.lifestyleProfileSchema, req.body);
    const result = await runCommand({
      operationCode: 'LIFESTYLE_PROFILE_UPSERT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIFESTYLE_PROFILE',
      execute: async (client, b) => {
        const r = await lifestylePrecision.upsertLifestyleProfile(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof lifestylePrecision.lifestyleProfileSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId, {}));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/personal/moments/:momentId/relationships-runtime-summary', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      relationshipsPrecision.getRelationshipsRuntimeSummary(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/relationships-bond-snapshot', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      relationshipsPrecision.getRelationshipsBondSnapshot(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/relationships-connections', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      relationshipsPrecision.getRelationshipsConnections(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.get('/personal/moments/:momentId/relationships-journey', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      relationshipsPrecision.getRelationshipsJourney(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
v1Router.patch('/personal/moments/:momentId/relationships-profile', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(relationshipsPrecision.relationshipsProfileSchema, req.body);
    const result = await runCommand({
      operationCode: 'RELATIONSHIPS_PROFILE_UPSERT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RELATIONSHIPS_PROFILE',
      execute: async (client, b) => {
        const r = await relationshipsPrecision.upsertRelationshipsProfile(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof relationshipsPrecision.relationshipsProfileSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId, {}));
  } catch (e) {
    next(e);
  }
});

/** Life Ops profile upsert */
v1Router.patch('/personal/moments/:momentId/life-ops-profile', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(lifeOpsPrecision.lifeOpsProfileSchema, req.body);
    const result = await runCommand({
      operationCode: 'LIFE_OPS_PROFILE_UPSERT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIFE_OPS_PROFILE',
      execute: async (client, b) => {
        const r = await lifeOpsPrecision.upsertLifeOpsProfile(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof lifeOpsPrecision.lifeOpsProfileSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    res.status(200).json(commandEnvelope(result, ctx.correlationId, {}));
  } catch (e) {
    next(e);
  }
});

/** Attention capture (V043) */
v1Router.post('/moments/:momentId/attention-captures', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(lifeOpsPrecision.attentionCaptureSchema, req.body);
    const result = await runCommand({
      operationCode: 'ATTENTION_CAPTURE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'ATTENTION_CAPTURE',
      execute: async (client, b) => {
        const r = await lifeOpsPrecision.recordAttentionCapture(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof lifeOpsPrecision.attentionCaptureSchema>
        );
        return { result: r, resourceId: r.attentionCaptureId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

/** Life Ops adjust (V044) */
v1Router.post('/moments/:momentId/life-ops-adjustments', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(lifeOpsPrecision.lifeOpsAdjustSchema, req.body);
    const result = await runCommand({
      operationCode: 'LIFE_OPS_ADJUST',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIFE_OPS_ADJUSTMENT',
      execute: async (client, b) => {
        const r = await lifeOpsPrecision.recordLifeOpsAdjust(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof lifeOpsPrecision.lifeOpsAdjustSchema>
        );
        return { result: r, resourceId: r.adjustmentId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/relationship-activities', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(relationshipsPrecision.relationshipActivityPrecisionSchema, req.body);
    const result = await runCommand({
      operationCode: 'RELATIONSHIP_ACTIVITY_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RELATIONSHIP_ACTIVITY',
      execute: async (client, b) => {
        const r = await relationshipsPrecision.recordRelationshipActivityPrecision(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof relationshipsPrecision.relationshipActivityPrecisionSchema>
        );
        return { result: r, resourceId: r.activityId };
      },
    });
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/relationship-activities/:activityId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      relationshipsPrecision.voidRelationshipActivity(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.activityId)
      )
    );
    const hints = ['personal.activity', 'personal.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

// --- S3 Group membership + finance foundations ---
v1Router.get('/group/moments/:momentId/participants', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      groupMembership.listGroupParticipants(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/group/moments/:momentId/leave', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupMembership.leaveGroupMomentSchema, req.body ?? {});
    const result = await runCommand({
      operationCode: 'GROUP_PARTICIPANT_LEAVE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'PARTICIPANT',
      execute: async (client, b) => {
        const r = await groupMembership.leaveGroupMoment(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupMembership.leaveGroupMomentSchema>
        );
        return { result: r, resourceId: r.momentId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['GROUP_PARTICIPANTS', 'GROUP_ACTIVITY', 'GROUP_PULSE'], ctx.correlationId);
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.patch(
  '/group/moments/:momentId/participants/:participantId',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const body = parseBody(groupMembership.updateGroupParticipantRoleSchema, req.body ?? {});
      const result = await runCommand({
        operationCode: 'GROUP_PARTICIPANT_ROLE_UPDATE',
        idempotencyKey: req.idempotencyKey!,
        body,
        ctx,
        resourceType: 'PARTICIPANT',
        execute: async (client, b) => {
          const r = await groupMembership.updateGroupParticipantRole(
            client,
            ctx,
            param(req.params.momentId),
            param(req.params.participantId),
            b as z.infer<typeof groupMembership.updateGroupParticipantRoleSchema>
          );
          return { result: r, resourceId: r.participantId };
        },
      });
      publishProjectionUpdated(ctx.userId, ['GROUP_PARTICIPANTS', 'GROUP_ACTIVITY', 'GROUP_PULSE'], ctx.correlationId);
      res.json(commandEnvelope(result, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post(
  '/group/moments/:momentId/participants/:participantId/remove',
  requireIdempotencyKey,
  async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const result = await runCommand({
        operationCode: 'GROUP_PARTICIPANT_REMOVE',
        idempotencyKey: req.idempotencyKey!,
        body: {},
        ctx,
        resourceType: 'PARTICIPANT',
        execute: async (client) => {
          const r = await groupMembership.removeGroupParticipant(
            client,
            ctx,
            param(req.params.momentId),
            param(req.params.participantId)
          );
          return { result: r, resourceId: r.participantId };
        },
      });
      publishProjectionUpdated(ctx.userId, ['GROUP_PARTICIPANTS', 'GROUP_ACTIVITY', 'GROUP_PULSE'], ctx.correlationId);
      res.json(commandEnvelope(result, ctx.correlationId));
    } catch (e) {
      next(e);
    }
  }
);

v1Router.post('/moments/:momentId/participants', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(collaborationService.participantSchema, req.body);
    const result = await runCommand({
      operationCode: 'PARTICIPANT_ADD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'PARTICIPANT',
      execute: async (client, b) => {
        const r = await collaborationService.addParticipant(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof collaborationService.participantSchema>
        );
        return { result: r, resourceId: r.participantId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['GROUP_PARTICIPANTS', 'GROUP_ACTIVITY'], ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

for (const facet of ['pulse', 'life', 'memory', 'finance'] as const) {
  v1Router.get(`/group/moments/:momentId/${facet}`, async (req, res, next) => {
    try {
      const ctx = req.requestContext!;
      const data = await withDb((client) =>
        projectionService.getGroupMomentProjection(client, ctx, param(req.params.momentId), facet)
      );
      const status = typeof data.status === 'string' ? data.status : 'OK';
      res.json(projectionEnvelope(data, ctx.correlationId, { status }));
    } catch (e) {
      next(e);
    }
  });
}

v1Router.get('/group/moments/:momentId/activity', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const cursor = req.query.cursor as string | undefined;
    const limit = parseInt(String(req.query.limit ?? '20'), 10);
    const page = await withDb((client) =>
      projectionService.getMomentActivity(client, ctx, param(req.params.momentId), cursor, limit)
    );
    res.json(projectionEnvelope(page, ctx.correlationId, { nextCursor: page.nextCursor, status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/group/moments/:momentId/budget', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupBudgetService.patchGroupMomentBudgetSchema, req.body);
    const result = await runCommand({
      operationCode: 'GROUP_BUDGET_PATCH',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BUDGET',
      execute: async (client, b) => {
        const r = await groupBudgetService.patchGroupMomentBudget(
          client,
          ctx,
          param(req.params.momentId),
          b as groupBudgetService.PatchGroupMomentBudgetInput
        );
        return { result: r, resourceId: r.budgetId };
      },
    });
    const hints = ['group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/group-expenses', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupExpenseService.createGroupExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'GROUP_EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await groupExpenseService.createGroupExpense(
          client,
          ctx,
          param(req.params.momentId),
          b as groupExpenseService.CreateGroupExpenseInput
        );
        return { result: r, resourceId: r.expenseId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    await storyService.refreshStoryAfterExpense(ctx, param(req.params.momentId));
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/group-expenses', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 20;
    const limit = Number.isFinite(limitRaw) ? limitRaw : 20;
    const data = await withDb((client) =>
      groupExpenseService.listGroupExpenses(client, ctx, param(req.params.momentId), limit)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/group-expenses/:expenseId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      groupExpenseService.getGroupExpense(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.expenseId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/group-expenses/:expenseId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupExpenseService.updateGroupExpenseSchema, req.body);
    const result = await runCommand({
      operationCode: 'GROUP_EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client, b) => {
        const r = await groupExpenseService.updateGroupExpense(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.expenseId),
          b as groupExpenseService.UpdateGroupExpenseInput
        );
        return { result: r, resourceId: r.expenseId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    await storyService.refreshStoryAfterExpense(ctx, param(req.params.momentId));
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/group-expenses/:expenseId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'GROUP_EXPENSE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'EXPENSE',
      execute: async (client) => {
        const r = await groupExpenseService.voidGroupExpense(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.expenseId)
        );
        return { result: r, resourceId: r.expenseId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    await storyService.refreshStoryAfterExpense(ctx, param(req.params.momentId));
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        resourceVersion: result.version,
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/contributions', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;
    const data = await withDb((client) =>
      collaborationService.listContributions(client, ctx, param(req.params.momentId), limitRaw)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/contributions/:contributionId/attachments', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      contributionAttachmentService.listContributionAttachments(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.contributionId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/contributions', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(collaborationService.contributionSchema, req.body);
    const result = await runCommand({
      operationCode: 'CONTRIBUTION_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'CONTRIBUTION',
      execute: async (client, b) => {
        const r = await collaborationService.recordContribution(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof collaborationService.contributionSchema>
        );
        return { result: r, resourceId: r.contributionId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/contributions/:contributionId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(collaborationService.updateContributionSchema, req.body);
    const result = await runCommand({
      operationCode: 'CONTRIBUTION_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'CONTRIBUTION',
      execute: async (client, b) => {
        const r = await collaborationService.updateContribution(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.contributionId),
          b as collaborationService.UpdateContributionInput
        );
        return { result: r, resourceId: r.contributionId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/contributions/:contributionId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'CONTRIBUTION_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'CONTRIBUTION',
      execute: async (client) => {
        const r = await collaborationService.voidContribution(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.contributionId)
        );
        return { result: r, resourceId: r.contributionId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

// --- GX2-C Group collaboration commands + reads ---
v1Router.get('/group/moments/:momentId/planning-items', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listPlanningItems(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/planning-items', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.planningItemSchema, req.body);
    const result = await runCommand({
      operationCode: 'PLANNING_ITEM_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'PLANNING_ITEM',
      execute: async (client, b) => {
        const r = await groupCollab.createPlanningItemCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.planningItemSchema>
        );
        return { result: r, resourceId: r.planningItemId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.life', 'group.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/planning-items/:planningItemId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.updatePlanningItemSchema, req.body);
    const result = await runCommand({
      operationCode: 'PLANNING_ITEM_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'PLANNING_ITEM',
      execute: async (client, b) => {
        const r = await groupCollab.updatePlanningItemCommand(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.planningItemId),
          b as z.infer<typeof groupCollab.updatePlanningItemSchema>
        );
        return { result: r, resourceId: r.planningItemId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.life', 'group.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/planning-items/:planningItemId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'PLANNING_ITEM_DELETE',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'PLANNING_ITEM',
      execute: async (client) => {
        const r = await groupCollab.deletePlanningItemCommand(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.planningItemId)
        );
        return { result: r, resourceId: r.planningItemId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.life', 'group.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/bookings', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listBookings(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/bookings', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.bookingSchema, req.body);
    const result = await runCommand({
      operationCode: 'BOOKING_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'BOOKING',
      execute: async (client, b) => {
        const r = await groupCollab.createBookingCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.bookingSchema>
        );
        return { result: r, resourceId: r.bookingId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.moments', 'group.finance'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/polls', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listPolls(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/polls', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(collaborationService.pollSchema, req.body);
    const result = await runCommand({
      operationCode: 'POLL_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'POLL',
      execute: async (client, b) => {
        const r = await groupCollab.createPollCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof collaborationService.pollSchema>
        );
        return { result: r, resourceId: r.pollId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'business.pulse', 'business.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/polls/:pollId', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.getPollCommand(client, ctx, param(req.params.pollId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/polls/:pollId/votes', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(collaborationService.votePollSchema, req.body);
    const result = await runCommand({
      operationCode: 'POLL_VOTE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'POLL',
      execute: async (client, b) => {
        const r = await groupCollab.votePollCommand(
          client,
          ctx,
          param(req.params.pollId),
          b as z.infer<typeof collaborationService.votePollSchema>
        );
        return { result: r, resourceId: r.pollId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'business.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/polls/:pollId/close', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'POLL_CLOSE',
      idempotencyKey: req.idempotencyKey!,
      body: {},
      ctx,
      resourceType: 'POLL',
      execute: async (client) => {
        const r = await groupCollab.closePollCommand(client, ctx, param(req.params.pollId));
        return { result: r, resourceId: r.pollId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'business.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(200).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/updates', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listUpdates(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/updates', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.updateSchema, req.body);
    const result = await runCommand({
      operationCode: 'UPDATE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'UPDATE',
      execute: async (client, b) => {
        const r = await groupCollab.postUpdateCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.updateSchema>
        );
        return { result: r, resourceId: r.updateId };
      },
    });
    const hints = ['group.activity', 'group.pulse', 'group.moments'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/purchase-items', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listPurchaseItems(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/purchase-items', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.purchaseItemSchema, req.body);
    const result = await runCommand({
      operationCode: 'PURCHASE_ITEM_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'PURCHASE_ITEM',
      execute: async (client, b) => {
        const r = await groupCollab.addPurchaseItemCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.purchaseItemSchema>
        );
        return { result: r, resourceId: r.purchaseItemId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/delivery-handovers', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listDeliveryHandovers(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/delivery-handovers', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.deliveryHandoverSchema, req.body);
    const result = await runCommand({
      operationCode: 'DELIVERY_HANDOVER_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'DELIVERY_HANDOVER',
      execute: async (client, b) => {
        const r = await groupCollab.addDeliveryHandoverCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.deliveryHandoverSchema>
        );
        return { result: r, resourceId: r.deliveryHandoverId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/ownership-records', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listOwnershipRecords(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/ownership-records', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.ownershipRecordSchema, req.body);
    const result = await runCommand({
      operationCode: 'OWNERSHIP_RECORD_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'OWNERSHIP_RECORD',
      execute: async (client, b) => {
        const r = await groupCollab.addOwnershipRecordCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.ownershipRecordSchema>
        );
        return { result: r, resourceId: r.ownershipRecordId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/residents', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listResidents(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/residents', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.residentSchema, req.body);
    const result = await runCommand({
      operationCode: 'RESIDENT_MANAGE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'RESIDENT',
      execute: async (client, b) => {
        const r = await groupCollab.addResidentCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.residentSchema>
        );
        return { result: r, resourceId: r.residentId };
      },
    });
    const hints = ['group.activity', 'group.life'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/memories', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listMemories(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/memories', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.memorySchema, req.body);
    const result = await runCommand({
      operationCode: 'MEMORY_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MEMORY',
      execute: async (client, b) => {
        const r = await groupCollab.createMemoryCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.memorySchema>
        );
        return { result: r, resourceId: r.memoryId };
      },
    });
    const hints = ['group.activity', 'group.memory'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/moments/:momentId/memories/:memoryId/media', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      memoryAttachmentService.listMemoryAttachments(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.memoryId)
      )
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/memories/:memoryId/media', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(memoryAttachmentService.attachMemoryMediaSchema, req.body);
    const data = await withDb((client) =>
      memoryAttachmentService.attachMemoryMedia(
        client,
        ctx,
        param(req.params.momentId),
        param(req.params.memoryId),
        body.uploadId
      )
    );
    publishProjectionUpdated(ctx.userId, ['GROUP_MEMORY'], ctx.correlationId);
    res.status(201).json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/vendors', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listVendors(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/wedding-records', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const kind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
    const data = await withDb((client) =>
      weddingRecords.listWeddingRecords(client, ctx, param(req.params.momentId), kind)
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/wedding-records', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(weddingRecords.weddingRecordCreateSchema, req.body);
    const result = await runCommand({
      operationCode: 'WEDDING_RECORD_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'WEDDING_RECORD',
      execute: async (client, b) => {
        const r = await weddingRecords.createWeddingRecordCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof weddingRecords.weddingRecordCreateSchema>
        );
        return { result: r, resourceId: r.weddingRecordId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['GROUP_PULSE', 'GROUP_LIFE', 'GROUP_MEMORY', 'GROUP_ACTIVITY'], ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints(['group.pulse', 'group.life', 'group.memory', 'group.activity'], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.patch('/moments/:momentId/wedding-records/:weddingRecordId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(weddingRecords.weddingRecordUpdateSchema, req.body);
    const result = await runCommand({
      operationCode: 'WEDDING_RECORD_UPDATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'WEDDING_RECORD',
      execute: async (client, b) => {
        const r = await weddingRecords.updateWeddingRecordCommand(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.weddingRecordId),
          b as z.infer<typeof weddingRecords.weddingRecordUpdateSchema>
        );
        return { result: r, resourceId: r.weddingRecordId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['GROUP_PULSE', 'GROUP_LIFE', 'GROUP_MEMORY', 'GROUP_ACTIVITY'], ctx.correlationId);
    res.json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints(['group.pulse', 'group.life', 'group.memory', 'group.activity'], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.delete('/moments/:momentId/wedding-records/:weddingRecordId', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'WEDDING_RECORD_DELETE',
      idempotencyKey: req.idempotencyKey!,
      body: { weddingRecordId: param(req.params.weddingRecordId) },
      ctx,
      resourceType: 'WEDDING_RECORD',
      execute: async (client) => {
        const r = await weddingRecords.deleteWeddingRecordCommand(
          client,
          ctx,
          param(req.params.momentId),
          param(req.params.weddingRecordId)
        );
        return { result: r, resourceId: r.weddingRecordId };
      },
    });
    publishProjectionUpdated(ctx.userId, ['GROUP_PULSE', 'GROUP_LIFE', 'GROUP_MEMORY', 'GROUP_ACTIVITY'], ctx.correlationId);
    res.json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints(['group.pulse', 'group.life', 'group.memory', 'group.activity'], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/vendors', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.vendorSchema, req.body);
    const result = await runCommand({
      operationCode: 'GROUP_VENDOR_MANAGE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'GROUP_VENDOR',
      execute: async (client, b) => {
        const r = await groupCollab.createGroupVendorCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.vendorSchema>
        );
        return { result: r, resourceId: r.groupVendorId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/attendance', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listAttendance(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/attendance', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.attendanceSchema, req.body);
    const result = await runCommand({
      operationCode: 'ATTENDANCE_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'ATTENDANCE',
      execute: async (client, b) => {
        const r = await groupCollab.recordAttendanceCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.attendanceSchema>
        );
        return { result: r, resourceId: r.attendanceId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/living-rules', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listLivingRules(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/living-rules', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.livingRuleSchema, req.body);
    const result = await runCommand({
      operationCode: 'RULE_MANAGE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'LIVING_RULE',
      execute: async (client, b) => {
        const r = await groupCollab.createLivingRuleCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.livingRuleSchema>
        );
        return { result: r, resourceId: r.livingRuleId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/shared-assets', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => groupCollab.listSharedAssets(client, ctx, param(req.params.momentId)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/shared-assets', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.sharedAssetSchema, req.body);
    const result = await runCommand({
      operationCode: 'ASSET_MANAGE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'SHARED_ASSET',
      execute: async (client, b) => {
        const r = await groupCollab.createSharedAssetCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.sharedAssetSchema>
        );
        return { result: r, resourceId: r.sharedAssetId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/moments/:momentId/maintenance-records', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      groupCollab.listMaintenanceRecords(client, ctx, param(req.params.momentId))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/maintenance-records', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(groupCollab.maintenanceSchema, req.body);
    const result = await runCommand({
      operationCode: 'MAINTENANCE_CREATE',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MAINTENANCE_RECORD',
      execute: async (client, b) => {
        const r = await groupCollab.createMaintenanceRecordCommand(
          client,
          ctx,
          param(req.params.momentId),
          b as z.infer<typeof groupCollab.maintenanceSchema>
        );
        return { result: r, resourceId: r.maintenanceRecordId };
      },
    });
    const hints = ['group.activity', 'group.pulse'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(commandEnvelope(result, ctx.correlationId, { projectionHints: toProjectionHints([...hints], 'refresh') }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/moments/:momentId/settlements', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const momentId = param(req.params.momentId);
    // SETTLEMENT_RECORD mapped for expense-capable GROUP types via V047 (GX-1).
    const capabilityOk = await withDb(async (client) => {
      await groupMembership.assertGroupMember(client, ctx, momentId);
      const mt = await client.query<{ moment_type_id: string }>(
        `SELECT moment_type_id FROM core.moment WHERE moment_id = $1`,
        [momentId]
      );
      if (!mt.rows[0]) {
        throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
      }
      return resolveCapabilityForMomentType(client, mt.rows[0].moment_type_id, 'SETTLEMENT_RECORD');
    });
    if (!capabilityOk) {
      res.status(501).json({
        error: {
          code: 'API_GAP',
          message:
            'SETTLEMENT_RECORD is not mapped on moment_type_capability for this moment type. Settlement write deferred.',
          correlationId: ctx.correlationId,
        },
      });
      return;
    }
    const body = parseBody(groupExpenseService.createSettlementSchema, req.body);
    const result = await runCommand({
      operationCode: 'SETTLEMENT_RECORD',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'SETTLEMENT',
      execute: async (client, b) => {
        const r = await groupExpenseService.createSettlement(
          client,
          ctx,
          momentId,
          b as groupExpenseService.CreateSettlementInput
        );
        return { result: r, resourceId: r.settlementId };
      },
    });
    const hints = ['group.pulse', 'group.finance', 'group.activity'] as const;
    publishProjectionUpdated(ctx.userId, hints.map((h) => h.toUpperCase().replace('.', '_')), ctx.correlationId);
    res.status(201).json(
      commandEnvelope(result, ctx.correlationId, {
        projectionHints: toProjectionHints([...hints], 'refresh'),
      })
    );
  } catch (e) {
    next(e);
  }
});

// --- S2A Group invites (mint / preview / redeem) ---
v1Router.post('/group/invites', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(inviteService.mintInviteSchema, req.body);
    const result = await runCommand({
      operationCode: 'GROUP_INVITE_MINT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'MOMENT_INVITE',
      execute: async (client, b) => {
        const r = await inviteService.mintInvite(client, ctx, b as inviteService.MintInviteInput);
        return { result: r, resourceId: r.inviteId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/group/invites/:code', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => inviteService.getInviteByCode(client, ctx, param(req.params.code)));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: data.status }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/group/invites/:code/redeem', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const code = param(req.params.code);
    const result = await runCommand({
      operationCode: 'GROUP_INVITE_REDEEM',
      idempotencyKey: req.idempotencyKey!,
      body: { code },
      ctx,
      resourceType: 'MOMENT_INVITE',
      execute: async (client) => {
        const r = await inviteService.redeemInvite(client, ctx, code);
        return { result: r, resourceId: r.inviteId };
      },
    });
    if (result.momentId) {
      const hints = ['GROUP_MOMENTS', 'GROUP_ACTIVITY', 'GROUP_PARTICIPANTS'];
      const targets = new Set<string>([ctx.userId, ...(result.notifyUserIds ?? [])]);
      for (const uid of targets) {
        publishProjectionUpdated(uid, hints, ctx.correlationId);
      }
    }
    res.status(200).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

// --- Company invites (mint / preview / redeem) ---
v1Router.post('/company/invites', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = parseBody(companyInviteService.mintCompanyInviteSchema, req.body);
    const result = await runCommand({
      operationCode: 'COMPANY_INVITE_MINT',
      idempotencyKey: req.idempotencyKey!,
      body,
      ctx,
      resourceType: 'COMPANY_INVITE',
      execute: async (client, b) => {
        const r = await companyInviteService.mintCompanyInvite(
          client,
          ctx,
          b as companyInviteService.MintCompanyInviteInput
        );
        return { result: r, resourceId: r.inviteId };
      },
    });
    res.status(201).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

v1Router.get('/company/invites/:code', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) =>
      companyInviteService.getCompanyInviteByCode(client, ctx, param(req.params.code))
    );
    res.json(projectionEnvelope(data, ctx.correlationId, { status: data.status }));
  } catch (e) {
    next(e);
  }
});

v1Router.post('/company/invites/:code/redeem', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const code = param(req.params.code);
    const result = await runCommand({
      operationCode: 'COMPANY_INVITE_REDEEM',
      idempotencyKey: req.idempotencyKey!,
      body: { code },
      ctx,
      resourceType: 'COMPANY_INVITE',
      execute: async (client) => {
        const r = await companyInviteService.redeemCompanyInvite(client, ctx, code);
        return { result: r, resourceId: r.inviteId };
      },
    });
    const hints = ['BUSINESS_MOMENTS', 'BUSINESS_ACTIVITY', 'BUSINESS_MEMBERS'];
    const targets = new Set<string>([ctx.userId, ...(result.notifyUserIds ?? [])]);
    for (const uid of targets) {
      publishProjectionUpdated(uid, hints, ctx.correlationId);
    }
    res.status(200).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});


// --- Analytics (S8) ---
v1Router.get('/analytics/metrics', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const scopeType = String(req.query.scopeType ?? 'USER');
    const scopeId = String(req.query.scopeId ?? ctx.userId);
    const data = await withDb((client) => analyticsEngine.listMetricsForScope(client, scopeType, scopeId));
    res.json(
      projectionEnvelope(
        { items: data, meta: { contractVersion: '1' } },
        ctx.correlationId,
        { status: 'OK' },
      ),
    );
  } catch (e) {
    next(e);
  }
});

v1Router.get('/analytics/insights', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const scopeType = String(req.query.scopeType ?? 'USER');
    const scopeId = String(req.query.scopeId ?? ctx.userId);
    const data = await withDb((client) =>
      analyticsEngine.listInsightsForScope(client, scopeType, scopeId, ctx.userId),
    );
    const status = data.length ? 'OK' : 'EMPTY';
    res.json(
      projectionEnvelope(
        {
          items: data,
          meta: {
            contractVersion: '1',
            status: data.length ? data[0]?.status ?? 'EMPTY' : 'EMPTY',
            computedAt: data[0]?.computedAt ?? null,
            dataThrough: data[0]?.dataThrough ?? null,
            version: data[0]?.version ?? null,
          },
        },
        ctx.correlationId,
        { status },
      ),
    );
  } catch (e) {
    next(e);
  }
});

v1Router.post('/analytics/refresh', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const body = z
      .object({
        context: z.enum(['PERSONAL', 'GROUP', 'BUSINESS']),
        companyId: z.string().uuid().optional().nullable(),
        momentId: z.string().uuid().optional().nullable(),
      })
      .parse(req.body ?? {});
    const result = await withDb((client) =>
      analyticsEngine.runAnalyticsJob(client, {
        userId: ctx.userId,
        context: body.context,
        companyId: body.companyId,
        momentId: body.momentId,
        correlationId: ctx.correlationId,
        triggerEventId: null,
      }),
    );
    res.status(202).json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

// --- AI (proposals re-enter Node command path) ---
v1Router.post('/ai/action-proposals/:actionProposalId/execute', requireIdempotencyKey, async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const result = await runCommand({
      operationCode: 'AI_ACTION_EXECUTE',
      idempotencyKey: req.idempotencyKey!,
      body: { actionProposalId: param(req.params.actionProposalId) },
      ctx,
      resourceType: 'ACTION_PROPOSAL',
      execute: async (client, body) => {
        const r = await executeActionProposal(client, ctx, body.actionProposalId, req.idempotencyKey!);
        return { result: r, resourceId: body.actionProposalId };
      },
    });
    res.json(commandEnvelope(result, ctx.correlationId));
  } catch (e) {
    next(e);
  }
});

// --- Circle (deferred read) ---
v1Router.get('/life360', async (req, res, next) => {
  try {
    const ctx = req.requestContext!;
    const data = await withDb((client) => projectionService.getLife360(client, ctx.userId));
    res.json(projectionEnvelope(data, ctx.correlationId, { status: 'OK' }));
  } catch (e) {
    next(e);
  }
});
