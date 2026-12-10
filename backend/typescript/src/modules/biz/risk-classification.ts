/**
 * AMD-D12-001 — Deterministic risk classification contract (PD-D12-02).
 * Server-derived vocabulary only. No AI scoring. No client downgrade.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';

export const RISK_CLASSES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type RiskClass = (typeof RISK_CLASSES)[number];

export function isRiskClass(value: unknown): value is RiskClass {
  return typeof value === 'string' && (RISK_CLASSES as readonly string[]).includes(value);
}

export interface RiskClassificationEvidence {
  result: RiskClass;
  classificationVersion: string;
  reasonCodes: string[];
  sourceReferences: string[];
  inputFacts: Record<string, unknown>;
}

export type RiskClassificationOutcome =
  | { status: 'CLASSIFIED'; evidence: RiskClassificationEvidence }
  | { status: 'UNAVAILABLE'; reasonCode: 'NO_APPROVED_CLASSIFIER' };

/**
 * Foundation commands have no approved product-specific risk rules yet.
 * Returns UNAVAILABLE — callers must fail closed when a policy requires risk.
 */
export function classifyCommandRisk(_input: {
  commandId: string;
  companyId: string;
  facts?: Record<string, unknown>;
}): RiskClassificationOutcome {
  return { status: 'UNAVAILABLE', reasonCode: 'NO_APPROVED_CLASSIFIER' };
}

/** Reject client-supplied risk attempts (authoritative path ignores/forbids). */
export function rejectClientRiskSupply(clientRisk: unknown): void {
  if (clientRisk === undefined || clientRisk === null || clientRisk === '') return;
  throw new AppError(
    ErrorCode.VALIDATION_FAILED,
    'Client-supplied risk_class is not authoritative and cannot set or downgrade risk.',
    400,
    { reasonCode: 'CLIENT_RISK_FORBIDDEN' }
  );
}
