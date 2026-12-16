/**
 * P0-B compatibility: Business domain wiped pending rebuild.
 * Fail closed — no fabricated success or financial values.
 */
import type { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCode } from '../errors/errors';
import { getCorrelationId } from '../observability/correlation';

export const BUSINESS_UNAVAILABLE_MESSAGE =
  'Business domain is temporarily unavailable pending rebuild.';

export function throwBusinessUnavailable(): never {
  throw new AppError(ErrorCode.GOVERNANCE_DENIED, BUSINESS_UNAVAILABLE_MESSAGE, 501);
}

/** Express middleware: retired Business HTTP surface (501 unavailable). */
export function businessRetiredHttp(req: Request, res: Response, _next: NextFunction): void {
  res.status(501).json({
    code: 'BUSINESS_UNAVAILABLE',
    message: BUSINESS_UNAVAILABLE_MESSAGE,
    correlationId: getCorrelationId(req),
  });
}
