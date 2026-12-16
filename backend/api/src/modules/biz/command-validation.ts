/**
 * WP-P2.7 — Shared validation helpers for the command gateway.
 * Domain finance/inventory validation stays deferred.
 */
import { z } from 'zod';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { formatZodError } from '../../platform/errors/zod-message';
import { parseMoneyDecimal, parseQuantityDecimal, assertIsoCurrencyCode } from './decimal';

export function parseStrict<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, formatZodError(parsed.error), 400, {
      reasonCode: 'INVALID_TYPED_PAYLOAD',
    });
  }
  return parsed.data;
}

export function assertExpectedResourceVersion(
  currentVersion: number,
  expectedVersion: number | undefined,
  resourceLabel = 'Resource'
): void {
  if (expectedVersion === undefined) return;
  if (currentVersion !== expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, `${resourceLabel} version conflict.`, 409, {
      reasonCode: 'SOURCE_VERSION_CONFLICT',
      expectedVersion,
      currentVersion,
    });
  }
}

export function requireAcknowledgement(
  acknowledgements: Record<string, unknown> | undefined,
  requiredCode: string
): void {
  const ack = acknowledgements?.[requiredCode];
  if (ack !== true && ack !== 'ACCEPTED') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Acknowledgement required: ${requiredCode}.`,
      400,
      { reasonCode: 'ACKNOWLEDGEMENT_REQUIRED', acknowledgementCode: requiredCode }
    );
  }
}

/**
 * Acknowledgements never override stock, ownership, approval, tax, FX, or journal integrity.
 * Shared gate only — inventory valuation behavior is not implemented here.
 */
export function assertAcknowledgementDoesNotOverrideIntegrity(acknowledgements: unknown): void {
  if (acknowledgements == null) return;
  if (typeof acknowledgements !== 'object' || Array.isArray(acknowledgements)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'acknowledgements must be an object.', 400, {
      reasonCode: 'INVALID_ACKNOWLEDGEMENTS',
    });
  }
  const banned = ['bypassStock', 'bypassOwnership', 'bypassApproval', 'bypassTax', 'bypassFx', 'bypassJournal'];
  for (const key of banned) {
    if ((acknowledgements as Record<string, unknown>)[key]) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        `Acknowledgement cannot override integrity control: ${key}.`,
        400,
        { reasonCode: 'ACK_INTEGRITY_OVERRIDE_FORBIDDEN', key }
      );
    }
  }
}

export function validateOptionalMoneyFields(input: {
  amount?: string | number | null;
  currencyCode?: string | null;
  field?: string;
}): string | undefined {
  if (input.amount === undefined || input.amount === null) return undefined;
  const currency = input.currencyCode;
  if (!currency) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'currencyCode is required with amount.', 400, {
      reasonCode: 'INVALID_CURRENCY',
    });
  }
  assertIsoCurrencyCode(currency);
  return parseMoneyDecimal(input.amount, currency, { field: input.field ?? 'amount', allowZero: true });
}

export function validateOptionalQuantity(
  value: string | number | null | undefined,
  field = 'quantity'
): string | undefined {
  if (value === undefined || value === null) return undefined;
  return parseQuantityDecimal(value, { field, allowZero: false });
}

/** Gateway-level actor claim check (handlers also re-check inside the transaction). */
export function rejectUntrustedActorClaims(
  body: { actorUserId?: string; ownerUserId?: string },
  authenticatedUserId: string
): void {
  if (body.actorUserId && body.actorUserId !== authenticatedUserId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client-supplied actor identity is not authoritative.',
      403,
      { reasonCode: 'ACTOR_SPOOF_REJECTED' }
    );
  }
  if (body.ownerUserId && body.ownerUserId !== authenticatedUserId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Client-supplied owner identity is not authoritative.',
      403,
      { reasonCode: 'OWNER_SPOOF_REJECTED' }
    );
  }
}
