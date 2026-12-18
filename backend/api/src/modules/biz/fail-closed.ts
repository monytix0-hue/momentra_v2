/**
 * WP-P2.3 — Fail-closed responses for inactive / incomplete Business V1 runtime.
 */
import type { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { getCorrelationId } from '../../platform/observability/correlation';
import { isBizV1RuntimeEnabled } from './feature-gate';

export const BIZ_RUNTIME_INACTIVE_CODE = 'BIZ_RUNTIME_INACTIVE';
export const BIZ_RUNTIME_INACTIVE_MESSAGE =
  'Business V1 runtime is inactive. Incomplete capabilities fail closed.';

export const BIZ_OPERATION_UNAVAILABLE_CODE = 'BIZ_OPERATION_UNAVAILABLE';
export const BIZ_OPERATION_UNAVAILABLE_MESSAGE =
  'Business V1 operation is not available in WP-P2.3 Company Workspace scope.';

export function throwBizRuntimeInactive(): never {
  throw new AppError(ErrorCode.GOVERNANCE_DENIED, BIZ_RUNTIME_INACTIVE_MESSAGE, 501);
}

export function throwBizOperationUnavailable(): never {
  throw new AppError(ErrorCode.GOVERNANCE_DENIED, BIZ_OPERATION_UNAVAILABLE_MESSAGE, 501);
}

/** Assert runtime flag before any future command path (not authorization). */
export function assertBizV1RuntimeActive(): void {
  if (!isBizV1RuntimeEnabled()) {
    throwBizRuntimeInactive();
  }
}

/** Catch-all for unimplemented /v1/biz operations — never fabricate success. */
export function bizUnimplementedHttp(req: Request, res: Response, _next: NextFunction): void {
  const inactive = !isBizV1RuntimeEnabled();
  res.status(501).json({
    code: inactive ? BIZ_RUNTIME_INACTIVE_CODE : BIZ_OPERATION_UNAVAILABLE_CODE,
    message: inactive ? BIZ_RUNTIME_INACTIVE_MESSAGE : BIZ_OPERATION_UNAVAILABLE_MESSAGE,
    workPackage: 'WP-P2.3',
    path: req.path,
    correlationId: getCorrelationId(req),
  });
}
