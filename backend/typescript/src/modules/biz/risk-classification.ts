/**
 * AMD-D12-001 + AMD-FIN-001 approach — Deterministic risk classification.
 * Server-derived vocabulary only. No AI scoring. No client downgrade. No monetary thresholds.
 *
 * Authority note (WP-P3.4-C):
 * DEC-FIN-RISK-OPEN-01 authorizes the *deterministic classification approach* and fail-closed
 * missing-evidence behaviour. It does **not** independently authorize a specific MEDIUM (or other)
 * class for opening commands. FINANCE_RISK_CLASSIFICATION_PROPOSAL.md recorded opening rules as
 * product-pending. Until a command-specific class matrix is explicitly product-approved, opening
 * and settlement classifiers remain UNAVAILABLE (no automatic MEDIUM/LOW fallback).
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
 * No command currently has an explicitly approved command-specific class rule.
 * Preserve UNAVAILABLE; policies that require risk evidence fail closed upstream.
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
