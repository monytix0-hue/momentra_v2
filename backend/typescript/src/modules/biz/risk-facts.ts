/**
 * AMD-INV-001 / FIN-H — Server-side authoritative risk facts for amd-fin-002.risk.v1.
 * Client cannot supply classifier facts. Missing evidence → empty facts → UNAVAILABLE.
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertObligationSettlementEligible } from './settlement-eligibility';
import { assertFundingForPaymentRecording, compareMoney, loadOpeningEvidenceStatus } from './funding-integrity';
import {
  minorUnitsToMoney,
  moneyToMinorUnits,
  normalizeStoredMoneyDecimal,
  parseMoneyDecimal,
} from './decimal';
import { RISK_CLASSIFIER_VERSION } from './risk-classification';

export const FINANCE_RISK_COMMAND_IDS = [
  'RecordOpeningCash',
  'RecordOpeningBank',
  'RecordOpeningReceivable',
  'RecordOpeningPayable',
  'CollectMoney',
  'PaySomeone',
  'RecordCustomerAdvance',
  'RecordSupplierAdvance',
  'AllocateAdvance',
  'ConfigureTaxProfile',
  'ResolveIncompleteTaxClassification',
  'CaptureFxSnapshot',
  'CorrectOrReversePostedRecord',
] as const;

export type FinanceRiskCommandId = (typeof FINANCE_RISK_COMMAND_IDS)[number];

export function isFinanceRiskCommand(commandId: string): commandId is FinanceRiskCommandId {
  return (FINANCE_RISK_COMMAND_IDS as readonly string[]).includes(commandId);
}

export interface AuthoritativeRiskFactsResult {
  facts: Record<string, unknown>;
  evidenceRefs: string[];
  evidenceVersion: string;
  reasonCode?: string;
}

function moneyPositive(amount: unknown): boolean {
  if (amount === null || amount === undefined || amount === '') return false;
  const n = Number(amount);
  return Number.isFinite(n) && n > 0;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

async function companyExists(client: PoolClient, companyId: string): Promise<boolean> {
  const r = await client.query(`SELECT 1 FROM biz.company WHERE company_id = $1`, [companyId]);
  return Boolean(r.rows[0]);
}

async function resolveOpeningCashBank(
  client: PoolClient,
  commandId: 'RecordOpeningCash' | 'RecordOpeningBank',
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  if (!(await companyExists(client, companyId))) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'COMPANY_MISSING' };
  }
  const balanceStatus = str(payload.balanceStatus);
  const facts: Record<string, unknown> = { balanceStatus, commandId };

  if (balanceStatus === 'UNKNOWN') {
    return { facts, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION };
  }

  if (commandId === 'RecordOpeningBank' && payload.overdraftRequested === true) {
    facts.overdraftRequested = true;
    return { facts, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION };
  }

  if (balanceStatus === 'AMOUNT') {
    facts.eligiblePositiveAmount = moneyPositive(payload.amount);
    const currency = str(payload.currencyCode);
    if (currency) facts.currencyCode = currency;
    refs.push('payload:balanceStatus=AMOUNT');
    return { facts, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION };
  }

  if (balanceStatus === 'VERIFIED_ZERO') {
    const evidence = str(payload.verifiedZeroEvidence);
    facts.verifiedZeroEvidencePresent = Boolean(evidence);
    refs.push('payload:verifiedZeroEvidence');
    return { facts, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION };
  }

  return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'OPENING_STATUS_UNKNOWN' };
}

async function resolveOpeningObligation(
  client: PoolClient,
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  const momentId = str(payload.momentId);
  const partyId = str(payload.partyId);
  const currency = str(payload.currencyCode);
  const amountOk = moneyPositive(payload.amount);
  if (!momentId || !partyId || !currency || !amountOk) {
    return {
      facts: { eligibleJournalBackedOpening: false },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'OPENING_OBLIGATION_PAYLOAD_INCOMPLETE',
    };
  }
  // Journal-backed opening eligibility: cutover present + party in company.
  const cutover = await client.query(`SELECT accounting_cutover_on FROM biz.company WHERE company_id = $1`, [
    companyId,
  ]);
  if (!cutover.rows[0]?.accounting_cutover_on) {
    return {
      facts: { eligibleJournalBackedOpening: false },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'CUTOVER_MISSING',
    };
  }
  const party = await client.query(
    `SELECT 1 FROM biz.party WHERE party_id = $1 AND company_id = $2 AND status = 'ACTIVE'`,
    [partyId, companyId]
  );
  if (!party.rows[0]) {
    return {
      facts: { eligibleJournalBackedOpening: false },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'PARTY_INELIGIBLE',
    };
  }
  refs.push(`biz.party:${partyId}`, `biz.moment:${momentId}`);
  return {
    facts: {
      eligibleJournalBackedOpening: true,
      momentId,
      partyId,
      currencyCode: currency,
      amount: payload.amount,
    },
    evidenceRefs: refs,
    evidenceVersion: RISK_CLASSIFIER_VERSION,
  };
}

async function resolveSettlement(
  client: PoolClient,
  commandId: 'CollectMoney' | 'PaySomeone',
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  const obligationId = str(payload.obligationId);
  const rawAllocs = Array.isArray(payload.allocations)
    ? (payload.allocations as Array<Record<string, unknown>>)
    : null;
  const currency = str(payload.currencyCode);
  if ((!obligationId && (!rawAllocs || rawAllocs.length === 0)) || !currency || !moneyPositive(payload.amount)) {
    return {
      facts: {},
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'SETTLEMENT_PAYLOAD_INCOMPLETE',
    };
  }
  if (obligationId && rawAllocs && rawAllocs.length > 0) {
    return {
      facts: {},
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'AMBIGUOUS_ALLOCATION_INPUT',
    };
  }

  if (payload.paymentInitiationRequested === true && commandId === 'PaySomeone') {
    return {
      facts: { paymentInitiationRequested: true },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
    };
  }

  try {
    const kind = commandId === 'CollectMoney' ? 'RECEIVABLE' : 'PAYABLE';
    const totalAmt = parseMoneyDecimal(payload.amount as string | number, currency, {
      allowZero: false,
      field: 'amount',
    });
    const totalMinor = moneyToMinorUnits(totalAmt, currency);

    let allocatedTotalMinor = 0n;
    let excessMinor = 0n;
    let primaryOblId = '';
    let primaryOblVersion = 0;
    let primaryJeId = '';
    let totalOutstandingMinor = 0n;

    if (rawAllocs && rawAllocs.length > 0) {
      const seen = new Set<string>();
      let partyId: string | null = null;
      const ordered = [...rawAllocs].sort((a, b) => String(a.obligationId ?? '').localeCompare(String(b.obligationId ?? '')));
      for (const item of ordered) {
        const oid = str(item.obligationId);
        if (!oid || seen.has(oid) || !moneyPositive(item.amount)) {
          return {
            facts: {},
            evidenceRefs: refs,
            evidenceVersion: RISK_CLASSIFIER_VERSION,
            reasonCode: 'INVALID_ALLOCATION_LINE',
          };
        }
        seen.add(oid);
        const lineAmt = parseMoneyDecimal(item.amount as string | number, currency, {
          allowZero: false,
          field: 'allocations.amount',
        });
        const lineMinor = moneyToMinorUnits(lineAmt, currency);
        const obl = await assertObligationSettlementEligible(client, {
          companyId,
          obligationId: oid,
          expectedKind: kind,
          currencyCode: currency,
        });
        refs.push(`biz.obligation:${oid}`, `biz.journal_entry:${obl.journalEntryId}`);
        if (partyId === null) {
          partyId = obl.partyId;
          primaryOblId = obl.obligationId;
          primaryOblVersion = obl.version;
          primaryJeId = obl.journalEntryId;
        } else if (partyId !== obl.partyId) {
          return {
            facts: {},
            evidenceRefs: refs,
            evidenceVersion: RISK_CLASSIFIER_VERSION,
            reasonCode: 'CROSS_PARTY_ALLOCATION_BLOCKED',
          };
        }
        const outNorm = normalizeStoredMoneyDecimal(obl.outstandingAmount, currency, {
          allowZero: true,
          field: 'outstandingAmount',
        });
        const outMinor = moneyToMinorUnits(outNorm, currency);
        if (lineMinor > outMinor) {
          return {
            facts: {},
            evidenceRefs: refs,
            evidenceVersion: RISK_CLASSIFIER_VERSION,
            reasonCode: 'OVER_ALLOCATION',
          };
        }
        allocatedTotalMinor += lineMinor;
        totalOutstandingMinor += outMinor;
      }
      if (allocatedTotalMinor > totalMinor) {
        return {
          facts: {},
          evidenceRefs: refs,
          evidenceVersion: RISK_CLASSIFIER_VERSION,
          reasonCode: 'ALLOCATION_EXCEEDS_TOTAL',
        };
      }
      excessMinor = totalMinor - allocatedTotalMinor;
    } else {
      const obl = await assertObligationSettlementEligible(client, {
        companyId,
        obligationId: obligationId!,
        expectedKind: kind,
        currencyCode: currency,
      });
      refs.push(`biz.obligation:${obligationId}`, `biz.journal_entry:${obl.journalEntryId}`);
      primaryOblId = obl.obligationId;
      primaryOblVersion = obl.version;
      primaryJeId = obl.journalEntryId;
      const outNorm = normalizeStoredMoneyDecimal(obl.outstandingAmount, currency, {
        allowZero: true,
        field: 'outstandingAmount',
      });
      const outMinor = moneyToMinorUnits(outNorm, currency);
      totalOutstandingMinor = outMinor;
      if (totalMinor > outMinor) {
        allocatedTotalMinor = outMinor;
        excessMinor = totalMinor - outMinor;
      } else {
        allocatedTotalMinor = totalMinor;
        excessMinor = 0n;
      }
    }

    const hasExcess = excessMinor > 0n;
    if (hasExcess && payload.confirmExcessToAdvance !== true) {
      return {
        facts: {},
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
        reasonCode: 'OVER_SETTLEMENT_UNCONFIRMED',
      };
    }
    const blockedTax = new Set(['TAX_INCLUDED', 'TAX_EXTRA', 'EXEMPT', 'STATUTORY_GST']);
    if (hasExcess && typeof payload.taxTreatment === 'string' && blockedTax.has(payload.taxTreatment)) {
      return {
        facts: {},
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
        reasonCode: 'ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35',
      };
    }

    const allocatedTotal = minorUnitsToMoney(allocatedTotalMinor, currency);
    const excessAmount = hasExcess ? minorUnitsToMoney(excessMinor, currency) : '0';
    const combinedFacts = hasExcess
      ? {
          combinedOverpayConfirmed: true,
          excessToAdvance: true,
          advanceComponent: commandId === 'CollectMoney' ? 'CUSTOMER_ADVANCE' : 'SUPPLIER_ADVANCE',
          advanceActionCode: commandId === 'CollectMoney' ? 'RecordCustomerAdvance' : 'RecordSupplierAdvance',
          settlementComponent: commandId === 'CollectMoney' ? 'AR' : 'AP',
          allocatedTotal,
          excessAmount,
          outstandingAmount: minorUnitsToMoney(totalOutstandingMinor, currency),
          allocationCount: rawAllocs ? rawAllocs.length : 1,
        }
      : {
          allocatedTotal,
          excessAmount: '0',
          outstandingAmount: minorUnitsToMoney(totalOutstandingMinor, currency),
          allocationCount: rawAllocs ? rawAllocs.length : 1,
        };

    if (commandId === 'CollectMoney') {
      return {
        facts: {
          validJournalBackedCollection: true,
          obligationId: primaryOblId,
          obligationVersion: primaryOblVersion,
          journalEntryId: primaryJeId,
          ...combinedFacts,
        },
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
      };
    }

    const accountCode = (str(payload.paymentAccountCode) === 'BANK' ? 'BANK' : 'CASH') as 'CASH' | 'BANK';
    const companyAccountId = str(payload.companyAccountId);
    if (accountCode === 'BANK' && !companyAccountId) {
      return {
        facts: { paymentInitiationRequested: false },
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
        reasonCode: 'BANK_ACCOUNT_REQUIRED',
      };
    }

    let fundingAccountId = companyAccountId;
    if (!fundingAccountId && accountCode === 'CASH') {
      const cash = await client.query<{ company_account_id: string }>(
        `SELECT company_account_id FROM biz.company_account
         WHERE company_id = $1 AND account_code = 'CASH' AND enabled = TRUE
         ORDER BY created_at ASC LIMIT 1`,
        [companyId]
      );
      fundingAccountId = cash.rows[0]?.company_account_id ?? null;
    }
    if (!fundingAccountId) {
      return {
        facts: { paymentInitiationRequested: false },
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
        reasonCode: 'FUNDING_ACCOUNT_MISSING',
      };
    }

    await assertFundingForPaymentRecording(client, {
      companyId,
      companyAccountId: fundingAccountId,
      accountCode,
      paymentAmount: totalAmt,
    });
    const opening = await loadOpeningEvidenceStatus(client, fundingAccountId);
    refs.push(`biz.company_account:${fundingAccountId}`, `opening:${opening}`);

    return {
      facts: {
        paymentInitiationRequested: false,
        eligibleCompletedPaymentRecording: true,
        obligationId: primaryOblId,
        obligationVersion: primaryOblVersion,
        journalEntryId: primaryJeId,
        fundingAccountId,
        openingEvidenceStatus: opening,
        ...combinedFacts,
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
    };
  } catch (err) {
    const details = err instanceof AppError ? (err.details as { reasonCode?: string } | undefined) : undefined;
    const reason = typeof details?.reasonCode === 'string' ? details.reasonCode : 'SETTLEMENT_EVIDENCE_FAILED';
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: reason };
  }
}

async function resolveAdvance(
  client: PoolClient,
  commandId: 'RecordCustomerAdvance' | 'RecordSupplierAdvance',
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  const partyId = str(payload.partyId);
  const momentId = str(payload.momentId);
  const currency = str(payload.currencyCode);
  if (!partyId || !momentId || !currency || !moneyPositive(payload.amount)) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'ADVANCE_PAYLOAD_INCOMPLETE' };
  }
  const party = await client.query(
    `SELECT 1 FROM biz.party WHERE party_id = $1 AND company_id = $2 AND status = 'ACTIVE'`,
    [partyId, companyId]
  );
  if (!party.rows[0]) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'PARTY_INELIGIBLE' };
  }
  refs.push(`biz.party:${partyId}`);

  if (commandId === 'RecordCustomerAdvance') {
    return {
      facts: {
        eligibleAdvanceReceipt: true,
        partyId,
        momentId,
        currencyCode: currency,
        taxTreatment: payload.taxTreatment ?? 'NOT_RECORDED',
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
    };
  }

  // Supplier advance requires funding integrity.
  if (payload.paymentInitiationRequested === true) {
    return {
      facts: { paymentInitiationRequested: true },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
    };
  }
  const accountCode = (str(payload.paymentAccountCode) === 'BANK' ? 'BANK' : 'CASH') as 'CASH' | 'BANK';
  let fundingAccountId = str(payload.companyAccountId);
  if (!fundingAccountId && accountCode === 'CASH') {
    const cash = await client.query<{ company_account_id: string }>(
      `SELECT company_account_id FROM biz.company_account
       WHERE company_id = $1 AND account_code = 'CASH' AND enabled = TRUE
       ORDER BY created_at ASC LIMIT 1`,
      [companyId]
    );
    fundingAccountId = cash.rows[0]?.company_account_id ?? null;
  }
  if (!fundingAccountId) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'FUNDING_ACCOUNT_MISSING' };
  }
  try {
    await assertFundingForPaymentRecording(client, {
      companyId,
      companyAccountId: fundingAccountId,
      accountCode,
      paymentAmount: String(payload.amount),
    });
  } catch (err) {
    const details = err instanceof AppError ? (err.details as { reasonCode?: string } | undefined) : undefined;
    const reason = typeof details?.reasonCode === 'string' ? details.reasonCode : 'FUNDING_CHECK_FAILED';
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: reason };
  }
  refs.push(`biz.company_account:${fundingAccountId}`);
  return {
    facts: {
      eligibleFundedAdvancePayment: true,
      partyId,
      momentId,
      currencyCode: currency,
      fundingAccountId,
    },
    evidenceRefs: refs,
    evidenceVersion: RISK_CLASSIFIER_VERSION,
  };
}

async function resolveAllocateAdvance(
  client: PoolClient,
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  // DEC-FIN-OVERPAY-01 is CollectMoney/PaySomeone. AllocateAdvance does not create excess.
  if (payload.confirmExcessToAdvance === true) {
    return {
      facts: {},
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'COMBINED_OVERPAY_EVIDENCE_INCOMPLETE',
    };
  }
  const advanceId = str(payload.advanceId);
  const currency = str(payload.currencyCode);
  const allocations = Array.isArray(payload.allocations) ? payload.allocations : null;
  if (!advanceId || !currency || !allocations || allocations.length === 0) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'ALLOCATE_PAYLOAD_INCOMPLETE' };
  }
  const adv = await client.query<{ advance_id: string; journal_entry_id: string | null; status: string }>(
    `SELECT advance_id, journal_entry_id::text, status
     FROM biz.advance WHERE advance_id = $1 AND company_id = $2`,
    [advanceId, companyId]
  );
  const row = adv.rows[0];
  if (!row || !row.journal_entry_id) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'ADVANCE_NOT_JOURNAL_BACKED' };
  }
  refs.push(`biz.advance:${advanceId}`, `biz.journal_entry:${row.journal_entry_id}`);
  if (allocations.length === 1) {
    return {
      facts: {
        eligibleSingleObligationAllocation: true,
        advanceId,
        allocationCount: 1,
        journalEntryId: row.journal_entry_id,
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
    };
  }
  return {
    facts: {
      eligibleMultiObligationAllocation: true,
      advanceId,
      allocationCount: allocations.length,
      journalEntryId: row.journal_entry_id,
    },
    evidenceRefs: refs,
    evidenceVersion: RISK_CLASSIFIER_VERSION,
  };
}

async function resolveTaxFxCorrection(
  client: PoolClient,
  commandId: string,
  companyId: string,
  payload: Record<string, unknown>
): Promise<AuthoritativeRiskFactsResult> {
  const refs = [`biz.company:${companyId}`, RISK_CLASSIFIER_VERSION];
  if (!(await companyExists(client, companyId))) {
    return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'COMPANY_MISSING' };
  }

  if (commandId === 'ConfigureTaxProfile') {
    const jurisdiction = str(payload.jurisdictionCode);
    const adapter = str(payload.adapterCode);
    const eligible = Boolean(jurisdiction && adapter && str(payload.displayName));
    return {
      facts: { eligibleAuthorizedProfileConfiguration: eligible, jurisdictionCode: jurisdiction, adapterCode: adapter },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: eligible ? undefined : 'TAX_PROFILE_PAYLOAD_INCOMPLETE',
    };
  }

  if (commandId === 'ResolveIncompleteTaxClassification') {
    const jurisdictionId = str(payload.jurisdictionId);
    const sourceDocumentId = str(payload.sourceDocumentId);
    const treatment = str(payload.treatment);
    const eligible = Boolean(jurisdictionId && sourceDocumentId && treatment && str(payload.unresolvedReason));
    return {
      facts: {
        eligibleAuthorizedResolution: eligible,
        jurisdictionId,
        sourceDocumentId,
        treatment,
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: eligible ? undefined : 'TAX_CLASSIFY_PAYLOAD_INCOMPLETE',
    };
  }

  if (commandId === 'CaptureFxSnapshot') {
    const fromCurrency = str(payload.fromCurrency);
    const toCurrency = str(payload.toCurrency);
    const rate = payload.rate;
    const source = str(payload.source);
    const rateOk = rate !== null && rate !== undefined && Number(rate) > 0;
    const eligible = Boolean(fromCurrency && toCurrency && fromCurrency !== toCurrency && rateOk && source);
    return {
      facts: {
        eligibleManualImmutableFxEvidence: eligible,
        fromCurrency,
        toCurrency,
        rate,
        source,
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: eligible ? undefined : 'FX_SNAPSHOT_PAYLOAD_INCOMPLETE',
    };
  }

  if (commandId === 'CorrectOrReversePostedRecord') {
    if (payload.inventoryDependent === true || str(payload.targetType)?.startsWith('INVENTORY')) {
      return {
        facts: { inventoryDependent: true },
        evidenceRefs: refs,
        evidenceVersion: RISK_CLASSIFIER_VERSION,
      };
    }
    const targetType = str(payload.targetType);
    const targetId = str(payload.targetId);
    const eligible = Boolean(targetType && targetId && str(payload.reason));
    return {
      facts: {
        inventoryDependent: false,
        eligibleFinanceOnlyCorrection: eligible,
        targetType,
        targetId,
      },
      evidenceRefs: refs,
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: eligible ? undefined : 'CORRECTION_PAYLOAD_INCOMPLETE',
    };
  }

  return { facts: {}, evidenceRefs: refs, evidenceVersion: RISK_CLASSIFIER_VERSION, reasonCode: 'NO_RESOLVER' };
}

/**
 * Resolve authoritative server facts for Finance risk classification.
 * Never trusts client-supplied eligibility flags.
 */
export async function resolveAuthoritativeRiskFacts(
  client: PoolClient,
  _ctx: RequestContext,
  input: { commandId: string; companyId: string; payload: Record<string, unknown> }
): Promise<AuthoritativeRiskFactsResult> {
  const { commandId, companyId, payload } = input;
  if (!isFinanceRiskCommand(commandId)) {
    return {
      facts: {},
      evidenceRefs: [RISK_CLASSIFIER_VERSION],
      evidenceVersion: RISK_CLASSIFIER_VERSION,
      reasonCode: 'NO_APPROVED_CLASSIFIER',
    };
  }

  switch (commandId) {
    case 'RecordOpeningCash':
    case 'RecordOpeningBank':
      return resolveOpeningCashBank(client, commandId, companyId, payload);
    case 'RecordOpeningReceivable':
    case 'RecordOpeningPayable':
      return resolveOpeningObligation(client, companyId, payload);
    case 'CollectMoney':
    case 'PaySomeone':
      return resolveSettlement(client, commandId, companyId, payload);
    case 'RecordCustomerAdvance':
    case 'RecordSupplierAdvance':
      return resolveAdvance(client, commandId, companyId, payload);
    case 'AllocateAdvance':
      return resolveAllocateAdvance(client, companyId, payload);
    case 'ConfigureTaxProfile':
    case 'ResolveIncompleteTaxClassification':
    case 'CaptureFxSnapshot':
    case 'CorrectOrReversePostedRecord':
      return resolveTaxFxCorrection(client, commandId, companyId, payload);
    default:
      return {
        facts: {},
        evidenceRefs: [RISK_CLASSIFIER_VERSION],
        evidenceVersion: RISK_CLASSIFIER_VERSION,
        reasonCode: 'NO_APPROVED_CLASSIFIER',
      };
  }
}

/** Fail closed if client attempts to inject classifier facts into payload. */
export function rejectClientRiskFactSupply(payload: Record<string, unknown>): void {
  const forbidden = [
    'eligiblePositiveAmount',
    'verifiedZeroEvidencePresent',
    'eligibleJournalBackedOpening',
    'validJournalBackedCollection',
    'eligibleCompletedPaymentRecording',
    'eligibleAdvanceReceipt',
    'eligibleFundedAdvancePayment',
    'eligibleSingleObligationAllocation',
    'eligibleMultiObligationAllocation',
    'eligibleAuthorizedProfileConfiguration',
    'eligibleAuthorizedResolution',
    'eligibleManualImmutableFxEvidence',
    'eligibleFinanceOnlyCorrection',
    'riskClass',
    'riskScore',
    'combinedOverpayConfirmed',
    'excessToAdvance',
  ];
  for (const key of forbidden) {
    if (Object.prototype.hasOwnProperty.call(payload, key)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Client-supplied risk facts are not authoritative.',
        400,
        { reasonCode: 'CLIENT_RISK_FACTS_FORBIDDEN', field: key }
      );
    }
  }
}
