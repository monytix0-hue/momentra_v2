/**
 * AMD-D12-001 + AMD-FIN-001 — Deterministic risk classification.
 * Server-derived vocabulary only. No AI scoring. No client downgrade. No monetary thresholds.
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

const OPENING_COMMANDS = new Set(['RecordOpeningReceivable', 'RecordOpeningPayable']);

/**
 * AMD-FIN-001-RISK-01: Opening AR/AP equity-offset cutover postings classify as MEDIUM.
 * Integrity failures remain hard rejects (not remapped to risk).
 */
export function classifyCommandRisk(input: {
  commandId: string;
  companyId: string;
  facts?: Record<string, unknown>;
}): RiskClassificationOutcome {
  if (OPENING_COMMANDS.has(input.commandId)) {
    return {
      status: 'CLASSIFIED',
      evidence: {
        result: 'MEDIUM',
        classificationVersion: 'amd-fin-001.v1',
        reasonCodes: ['OPENING_BALANCE_EQUITY_OFFSET'],
        sourceReferences: [
          'AMD-FIN-001',
          'DEC-FIN-RISK-OPEN-01',
          'DEC-FIN-OPEN-OFFSET-01',
          'DEC-FIN-OPEN-JT-01',
        ],
        inputFacts: {
          commandId: input.commandId,
          companyId: input.companyId,
          ...(input.facts ?? {}),
        },
      },
    };
  }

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
