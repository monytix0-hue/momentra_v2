import type { Request, Response, NextFunction } from 'express';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import {
  ensureUserProfile,
  resolveDevIdentity,
  resolveIdentityFromToken,
  verifyFirebaseToken,
} from '../../platform/auth';
import { config } from '../../platform/config';
import { getPool } from '../../platform/database/pool';
import { getCorrelationId } from '../../platform/observability/correlation';
import { runWithRequestUser } from '../../platform/request-context/store';

const DEV_UID_HEADER = 'x-dev-firebase-uid';

async function buildContext(
  req: Request,
  identity: {
    firebaseUid: string;
    firebaseProjectId: string;
    userId: string;
    email?: string;
    displayName?: string;
    phone?: string;
  }
): Promise<RequestContext> {
  // Warm path: ensureUserProfile skips DB once the profile is known in-process.
  // First bootstrap / recovery still creates the row when missing.
  await ensureUserProfile(identity.userId, identity.email, identity.displayName, identity.phone);
  const profile = await getPool().query<{ status: string }>(
    `SELECT status FROM core.user_profile WHERE user_id = $1`,
    [identity.userId]
  );
  if (profile.rows[0]?.status === 'DELETED') {
    throw new AppError(ErrorCode.UNAUTHORIZED, 'Account deleted.', 401);
  }
  return Object.freeze({
    ...identity,
    correlationId: getCorrelationId(req),
    roles: [] as string[],
    permissions: [] as string[],
  });
}

function canUseDevAuth(): boolean {
  if (config.isProduction) return false;
  // An explicit runtime disable must win over the value captured at boot, otherwise
  // tests that flip ALLOW_DEV_AUTH=0 still take the dev bypass.
  const explicit = process.env.ALLOW_DEV_AUTH?.trim().toLowerCase();
  if (explicit === '0' || explicit === 'false') return false;
  const allow = explicit === '1' || explicit === 'true' || config.allowDevAuth;
  return !config.firebase.projectId || allow;
}

/** Optional auth — attaches user context when Bearer token is valid; anonymous otherwise. */
export async function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (canUseDevAuth()) {
      const devUid = req.header(DEV_UID_HEADER)?.trim();
      if (devUid) {
        const devIdentity = resolveDevIdentity(devUid);
        req.requestContext = await buildContext(req, {
          ...devIdentity,
          email: `${devIdentity.userId}@dev.momentra.local`,
          displayName: 'Dev User',
        });
        runWithRequestUser(req.requestContext.userId, () => next());
        return;
      }
      return next();
    }

    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) {
      return next();
    }
    const decoded = await verifyFirebaseToken(header.slice(7));
    req.requestContext = await buildContext(req, resolveIdentityFromToken(decoded));
    runWithRequestUser(req.requestContext.userId, () => next());
  } catch (e) {
    if (e instanceof AppError) {
      next(e);
      return;
    }
    next();
  }
}

/**
 * Firebase ID token verification (signature-checked via Admin SDK).
 * Dev bypass via X-Dev-Firebase-Uid only when not production and
 * FIREBASE_PROJECT_ID unset or ALLOW_DEV_AUTH=1.
 */
export async function authMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (canUseDevAuth()) {
      const devUid = req.header(DEV_UID_HEADER)?.trim() || 'dev-local-user';
      const devIdentity = resolveDevIdentity(devUid);
      req.requestContext = await buildContext(req, {
        ...devIdentity,
        email: `${devIdentity.userId}@dev.momentra.local`,
        displayName: 'Dev User',
      });
      runWithRequestUser(req.requestContext.userId, () => next());
      return;
    }

    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'Missing Bearer token.', 401);
    }
    const decoded = await verifyFirebaseToken(header.slice(7));
    req.requestContext = await buildContext(req, resolveIdentityFromToken(decoded));
    runWithRequestUser(req.requestContext.userId, () => next());
  } catch (e) {
    if (e instanceof AppError) {
      next(e);
      return;
    }
    next(new AppError(ErrorCode.UNAUTHORIZED, 'Invalid or expired token.', 401));
  }
}

export function requireIdempotencyKey(req: Request, _res: Response, next: NextFunction): void {
  const key = req.header('idempotency-key');
  if (!key?.trim()) {
    next(new AppError(ErrorCode.VALIDATION_FAILED, 'Missing Idempotency-Key header.', 400));
    return;
  }
  if (key.trim().length < 8 || key.trim().length > 128) {
    next(new AppError(ErrorCode.VALIDATION_FAILED, 'Idempotency-Key length must be 8–128.', 400));
    return;
  }
  req.idempotencyKey = key.trim();
  next();
}
