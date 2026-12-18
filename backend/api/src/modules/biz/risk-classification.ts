/**
 * AMD-FIN-002 — Deterministic risk classification (amd-fin-002.risk.v1).
 * Hard integrity validation precedes classification (callers reject invalid first).
 * Server-derived only. No AI. No client downgrade. No monetary thresholds. No fallback LOW/MEDIUM.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';

export const RISK_CLASSES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type RiskClass = (typeof RISK_CLASSES)[number];

export const RISK_CLASSIFIER_VERSION = 'amd-fin-002.risk.v1' as const;
/** AMD-INV-001 inventory operation classifier (does not alter Finance amd-fin-002 classes). */
export const INV_RISK_CLASSIFIER_VERSION = 'amd-inv-001.risk.v1' as const;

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
  | { status: 'UNAVAILABLE'; reasonCode: string };

function classified(
  result: RiskClass,
  reasonCode: string,
  facts: Record<string, unknown>,
  opts?: { version?: string; source?: string }
): RiskClassificationOutcome {
  const version = opts?.version ?? RISK_CLASSIFIER_VERSION;
  const source = opts?.source ?? 'AMD-FIN-002';
  return {
    status: 'CLASSIFIED',
    evidence: {
      result,
      classificationVersion: version,
      reasonCodes: [reasonCode],
      sourceReferences: [source, version],
      inputFacts: facts,
    },
  };
}

function unavailable(reasonCode: string): RiskClassificationOutcome {
  return { status: 'UNAVAILABLE', reasonCode };
}

/**
 * Classify only when approved predicates are satisfied by authoritative facts.
 * Missing required evidence → UNAVAILABLE (never invent LOW/MEDIUM).
 */
export function classifyCommandRisk(input: {
  commandId: string;
  companyId: string;
  facts?: Record<string, unknown>;
}): RiskClassificationOutcome {
  const facts = input.facts ?? {};
  const cmd = input.commandId;

  switch (cmd) {
    case 'RecordOpeningCash': {
      const status = facts.balanceStatus;
      if (status === 'UNKNOWN') {
        return unavailable('UNKNOWN_OPENING_NO_POSTING');
      }
      if (status === 'AMOUNT' && facts.eligiblePositiveAmount === true) {
        return classified('MEDIUM', 'OPENING_CASH', { ...facts, commandId: cmd });
      }
      if (status === 'VERIFIED_ZERO' && facts.verifiedZeroEvidencePresent === true) {
        return classified('MEDIUM', 'OPENING_CASH', { ...facts, commandId: cmd });
      }
      return unavailable('OPENING_CASH_EVIDENCE_INCOMPLETE');
    }
    case 'RecordOpeningBank': {
      const status = facts.balanceStatus;
      if (status === 'UNKNOWN') {
        return unavailable('UNKNOWN_OPENING_NO_POSTING');
      }
      if (facts.overdraftRequested === true) {
        return unavailable('OVERDRAFT_PATH_UNAVAILABLE');
      }
      if (status === 'AMOUNT' && facts.eligiblePositiveAmount === true) {
        return classified('MEDIUM', 'OPENING_BANK', { ...facts, commandId: cmd });
      }
      if (status === 'VERIFIED_ZERO' && facts.verifiedZeroEvidencePresent === true) {
        return classified('MEDIUM', 'OPENING_BANK', { ...facts, commandId: cmd });
      }
      return unavailable('OPENING_BANK_EVIDENCE_INCOMPLETE');
    }
    case 'RecordOpeningReceivable': {
      if (facts.eligibleJournalBackedOpening === true) {
        return classified('MEDIUM', 'OPENING_AR', { ...facts, commandId: cmd });
      }
      return unavailable('OPENING_AR_EVIDENCE_INCOMPLETE');
    }
    case 'RecordOpeningPayable': {
      if (facts.eligibleJournalBackedOpening === true) {
        return classified('MEDIUM', 'OPENING_AP', { ...facts, commandId: cmd });
      }
      return unavailable('OPENING_AP_EVIDENCE_INCOMPLETE');
    }
    case 'CollectMoney': {
      if (facts.combinedOverpayConfirmed === true && facts.validJournalBackedCollection === true) {
        return classified('MEDIUM', 'COMBINED_COLLECTION_ADVANCE', { ...facts, commandId: cmd });
      }
      if (facts.validJournalBackedCollection === true) {
        return classified('LOW', 'SETTLEMENT_COLLECTION', { ...facts, commandId: cmd });
      }
      return unavailable('SETTLEMENT_COLLECTION_EVIDENCE_INCOMPLETE');
    }
    case 'PaySomeone': {
      if (facts.paymentInitiationRequested === true) {
        return unavailable('PAYMENT_INITIATION_UNAVAILABLE');
      }
      if (facts.combinedOverpayConfirmed === true && facts.eligibleCompletedPaymentRecording === true) {
        return classified('MEDIUM', 'COMBINED_PAYMENT_ADVANCE', { ...facts, commandId: cmd });
      }
      if (facts.eligibleCompletedPaymentRecording === true) {
        return classified('MEDIUM', 'SETTLEMENT_PAYMENT_RECORD', { ...facts, commandId: cmd });
      }
      return unavailable('SETTLEMENT_PAYMENT_EVIDENCE_INCOMPLETE');
    }
    case 'RecordCustomerAdvance': {
      if (facts.eligibleAdvanceReceipt === true) {
        return classified('MEDIUM', 'ADVANCE_IN', { ...facts, commandId: cmd });
      }
      return unavailable('ADVANCE_IN_EVIDENCE_INCOMPLETE');
    }
    case 'RecordSupplierAdvance': {
      if (facts.eligibleFundedAdvancePayment === true) {
        return classified('MEDIUM', 'ADVANCE_OUT', { ...facts, commandId: cmd });
      }
      return unavailable('ADVANCE_OUT_EVIDENCE_INCOMPLETE');
    }
    case 'AllocateAdvance': {
      if (facts.eligibleSingleObligationAllocation === true) {
        return classified('LOW', 'ADVANCE_APPLY_SINGLE', { ...facts, commandId: cmd });
      }
      if (facts.eligibleMultiObligationAllocation === true) {
        return classified('MEDIUM', 'ADVANCE_APPLY_MULTI', { ...facts, commandId: cmd });
      }
      return unavailable('ADVANCE_APPLY_EVIDENCE_INCOMPLETE');
    }
    case 'ConfigureTaxProfile': {
      if (facts.eligibleAuthorizedProfileConfiguration === true) {
        return classified('HIGH', 'TAX_PROFILE', { ...facts, commandId: cmd });
      }
      return unavailable('TAX_PROFILE_EVIDENCE_INCOMPLETE');
    }
    case 'ResolveIncompleteTaxClassification': {
      if (facts.eligibleAuthorizedResolution === true) {
        return classified('HIGH', 'TAX_CLASSIFY', { ...facts, commandId: cmd });
      }
      return unavailable('TAX_CLASSIFY_EVIDENCE_INCOMPLETE');
    }
    case 'CaptureFxSnapshot': {
      if (facts.eligibleManualImmutableFxEvidence === true) {
        return classified('MEDIUM', 'FX_SNAPSHOT', { ...facts, commandId: cmd });
      }
      return unavailable('FX_SNAPSHOT_EVIDENCE_INCOMPLETE');
    }
    case 'CorrectOrReversePostedRecord': {
      if (facts.inventoryDependent === true) {
        return unavailable('INVENTORY_CORRECTION_BLOCKED_UNTIL_P4');
      }
      if (facts.eligibleFinanceOnlyCorrection === true) {
        return classified('HIGH', 'CORRECTION_FIN', { ...facts, commandId: cmd });
      }
      return unavailable('CORRECTION_EVIDENCE_INCOMPLETE');
    }
    case 'ReserveStock': {
      if (facts.eligibleUsableOwnedAvailability === true) {
        return classified('LOW', 'RESERVE_STOCK', { ...facts, commandId: cmd }, {
          version: INV_RISK_CLASSIFIER_VERSION,
          source: 'AMD-INV-001',
        });
      }
      return unavailable('RESERVE_STOCK_EVIDENCE_INCOMPLETE');
    }
    case 'ReleaseReservation': {
      if (facts.eligibleActiveReservation === true) {
        return classified('LOW', 'RELEASE_RESERVATION', { ...facts, commandId: cmd }, {
          version: INV_RISK_CLASSIFIER_VERSION,
          source: 'AMD-INV-001',
        });
      }
      return unavailable('RELEASE_RESERVATION_EVIDENCE_INCOMPLETE');
    }
    default:
      return unavailable('NO_APPROVED_CLASSIFIER');
  }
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
