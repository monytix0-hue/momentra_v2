/**
 * Outbox/consumer failure classification — temporary vs permanent.
 * Permanent failures must not retry indefinitely.
 */

export type FailureClass =
  | 'TEMPORARY_INFRASTRUCTURE'
  | 'DATABASE_CONNECTIVITY'
  | 'QUEUE_CONNECTIVITY'
  | 'INVALID_EVENT_ENVELOPE'
  | 'UNSUPPORTED_EVENT_VERSION'
  | 'UNAUTHORIZED_TENANT_SCOPE'
  | 'MISSING_REQUIRED_DEPENDENCY'
  | 'PERMANENT_CONSUMER_FAILURE'
  | 'BUSINESS_VALIDATION';

export interface ClassifiedFailure {
  failureClass: FailureClass;
  retryable: boolean;
  errorCode: string;
}

const PERMANENT: ReadonlySet<FailureClass> = new Set([
  'INVALID_EVENT_ENVELOPE',
  'UNSUPPORTED_EVENT_VERSION',
  'UNAUTHORIZED_TENANT_SCOPE',
  'PERMANENT_CONSUMER_FAILURE',
  'BUSINESS_VALIDATION',
]);

export function isRetryableFailureClass(failureClass: FailureClass): boolean {
  return !PERMANENT.has(failureClass);
}

export function classifyConsumerFailure(input: {
  code?: string | null;
  message?: string | null;
  httpStatus?: number | null;
}): ClassifiedFailure {
  const code = (input.code ?? '').toUpperCase();
  const msg = (input.message ?? '').toLowerCase();

  if (
    code.includes('ENVELOPE') ||
    code === 'INVALID_EVENT_ENVELOPE' ||
    msg.includes('invalid event envelope')
  ) {
    return {
      failureClass: 'INVALID_EVENT_ENVELOPE',
      retryable: false,
      errorCode: 'INVALID_EVENT_ENVELOPE',
    };
  }
  if (
    code.includes('UNSUPPORTED_EVENT_VERSION') ||
    code === 'EVENT_VERSION_UNSUPPORTED' ||
    msg.includes('unsupported event version')
  ) {
    return {
      failureClass: 'UNSUPPORTED_EVENT_VERSION',
      retryable: false,
      errorCode: 'UNSUPPORTED_EVENT_VERSION',
    };
  }
  if (
    code.includes('UNAUTHORIZED') ||
    code.includes('FORBIDDEN') ||
    input.httpStatus === 401 ||
    input.httpStatus === 403
  ) {
    return {
      failureClass: 'UNAUTHORIZED_TENANT_SCOPE',
      retryable: false,
      errorCode: 'UNAUTHORIZED_TENANT_SCOPE',
    };
  }
  if (
    code.includes('VALIDATION') ||
    code.includes('BIZ_') ||
    input.httpStatus === 400 ||
    input.httpStatus === 422
  ) {
    return {
      failureClass: 'BUSINESS_VALIDATION',
      retryable: false,
      errorCode: code || 'BUSINESS_VALIDATION',
    };
  }
  if (code.includes('MISSING_DEPENDENCY') || msg.includes('missing required dependency')) {
    return {
      failureClass: 'MISSING_REQUIRED_DEPENDENCY',
      retryable: true,
      errorCode: 'MISSING_REQUIRED_DEPENDENCY',
    };
  }
  if (
    code.includes('ECONNREFUSED') ||
    code.includes('57P') ||
    msg.includes('connection refused') ||
    msg.includes('database') && msg.includes('connect')
  ) {
    return {
      failureClass: 'DATABASE_CONNECTIVITY',
      retryable: true,
      errorCode: 'DATABASE_CONNECTIVITY',
    };
  }
  if (
    code.includes('REDIS') ||
    code.includes('ECONNRESET') ||
    msg.includes('queue') ||
    msg.includes('bullmq')
  ) {
    return {
      failureClass: 'QUEUE_CONNECTIVITY',
      retryable: true,
      errorCode: 'QUEUE_CONNECTIVITY',
    };
  }
  if (code.includes('PERMANENT') || input.httpStatus === 501) {
    return {
      failureClass: 'PERMANENT_CONSUMER_FAILURE',
      retryable: false,
      errorCode: code || 'PERMANENT_CONSUMER_FAILURE',
    };
  }
  return {
    failureClass: 'TEMPORARY_INFRASTRUCTURE',
    retryable: true,
    errorCode: code || 'TEMPORARY_INFRASTRUCTURE',
  };
}

/** Default max consumer attempts before dead-letter (platform contract). */
export const DEFAULT_CONSUMER_MAX_ATTEMPTS = 10;
