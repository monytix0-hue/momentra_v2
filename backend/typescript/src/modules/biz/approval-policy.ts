/**
 * WP-P2.8 — D-12 configurable approval policy evaluation.
 * No FX conversion. Ambiguous matches fail closed.
 * Mandatory integrity / independent-approver controls are not waived by policy.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertIsoCurrencyCode, parseMoneyDecimal } from './decimal';

export type ApprovalRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED';

/** Design-state synonyms → durable CHECK statuses. */
export const APPROVAL_STATE_TO_STATUS: Readonly<Record<string, ApprovalRequestStatus>> = {
  draft: 'PENDING',
  submitted: 'PENDING',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  withdrawn: 'WITHDRAWN',
  stale: 'EXPIRED',
  // "executed" remains APPROVED in durable storage; execution is audited separately.
  executed: 'APPROVED',
};

export interface ApprovalThresholdRuleRow {
  ruleId: string;
  companyId: string;
  momentId: string | null;
  actionCode: string;
  currencyCode: string;
  thresholdAmount: string | null;
  requiresApproval: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  version: number;
}

export interface ApprovalEvaluationInput {
  companyId: string;
  momentId?: string | null;
  actionCode: string;
  currencyCode: string;
  /** Major-unit decimal string or integer; compared exactly against threshold_amount. */
  amount?: string | number | null;
  /** Business-effective date (YYYY-MM-DD); defaults to today UTC. */
  businessEffectiveOn?: string | null;
}

export interface ApprovalEvaluationResult {
  required: boolean;
  matchedRule: ApprovalThresholdRuleRow | null;
  reasonCode:
    | 'NO_POLICY'
    | 'POLICY_NOT_REQUIRED'
    | 'THRESHOLD_MET'
    | 'ALWAYS_REQUIRED'
    | 'AMBIGUOUS_POLICY'
    | 'UNSUPPORTED_AMOUNT';
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseAmountMinorComparable(
  amount: string | number | null | undefined,
  currencyCode: string
): string | null {
  if (amount === null || amount === undefined || amount === '') return null;
  return parseMoneyDecimal(amount, currencyCode, { allowZero: true, field: 'amount' });
}

/** Lexicographic compare of normalized decimal strings (non-negative). */
function decimalGte(a: string, b: string): boolean {
  const [aw, af = ''] = a.split('.');
  const [bw, bf = ''] = b.split('.');
  const scale = Math.max(af.length, bf.length);
  const aPad = `${aw}.${af.padEnd(scale, '0')}`;
  const bPad = `${bw}.${bf.padEnd(scale, '0')}`;
  const aInt = BigInt(aPad.replace('.', ''));
  const bInt = BigInt(bPad.replace('.', ''));
  return aInt >= bInt;
}

export async function loadEffectiveApprovalRules(
  client: PoolClient,
  companyId: string,
  actionCode: string,
  currencyCode: string,
  businessEffectiveOn: string,
  momentId?: string | null
): Promise<ApprovalThresholdRuleRow[]> {
  const r = await client.query<{
    rule_id: string;
    company_id: string;
    moment_id: string | null;
    action_code: string;
    currency_code: string;
    threshold_amount: string | null;
    requires_approval: boolean;
    effective_from: Date;
    effective_to: Date | null;
    version: string;
  }>(
    `SELECT rule_id, company_id, moment_id, action_code, currency_code,
            threshold_amount::text, requires_approval, effective_from, effective_to, version
     FROM biz.approval_threshold_rule
     WHERE company_id = $1
       AND action_code = $2
       AND currency_code = $3
       AND effective_from <= $4::date
       AND (effective_to IS NULL OR effective_to >= $4::date)
       AND (moment_id IS NULL OR moment_id = $5)
     ORDER BY (moment_id IS NULL) ASC, version DESC, rule_id ASC`,
    [companyId, actionCode, currencyCode, businessEffectiveOn, momentId ?? null]
  );
  return r.rows.map((row) => ({
    ruleId: row.rule_id,
    companyId: row.company_id,
    momentId: row.moment_id,
    actionCode: row.action_code,
    currencyCode: row.currency_code,
    thresholdAmount: row.threshold_amount,
    requiresApproval: row.requires_approval,
    effectiveFrom: row.effective_from.toISOString().slice(0, 10),
    effectiveTo: row.effective_to ? row.effective_to.toISOString().slice(0, 10) : null,
    version: Number(row.version),
  }));
}

/**
 * Deterministic evaluation. Prefer moment-scoped over company-wide.
 * If multiple equally specific matches disagree, fail closed (required=true / AMBIGUOUS).
 */
export async function evaluateApprovalRequirement(
  client: PoolClient,
  input: ApprovalEvaluationInput
): Promise<ApprovalEvaluationResult> {
  const currency = assertIsoCurrencyCode(input.currencyCode);
  const on = input.businessEffectiveOn?.trim() || todayUtc();
  const rules = await loadEffectiveApprovalRules(
    client,
    input.companyId,
    input.actionCode.trim(),
    currency,
    on,
    input.momentId
  );
  if (rules.length === 0) {
    return { required: false, matchedRule: null, reasonCode: 'NO_POLICY' };
  }

  const momentScoped = rules.filter((r) => r.momentId);
  const candidates = momentScoped.length > 0 ? momentScoped : rules.filter((r) => !r.momentId);
  // Highest version among equally specific; if multiple same version → ambiguous
  const maxVer = Math.max(...candidates.map((c) => c.version));
  const top = candidates.filter((c) => c.version === maxVer);
  if (top.length > 1) {
    const signatures = new Set(
      top.map((t) => `${t.requiresApproval}|${t.thresholdAmount ?? ''}`)
    );
    if (signatures.size > 1) {
      return { required: true, matchedRule: null, reasonCode: 'AMBIGUOUS_POLICY' };
    }
  }
  const rule = top[0]!;
  if (!rule.requiresApproval) {
    return { required: false, matchedRule: rule, reasonCode: 'POLICY_NOT_REQUIRED' };
  }
  if (rule.thresholdAmount === null) {
    return { required: true, matchedRule: rule, reasonCode: 'ALWAYS_REQUIRED' };
  }
  let amount: string | null;
  try {
    amount = parseAmountMinorComparable(input.amount, currency);
  } catch {
    return { required: true, matchedRule: rule, reasonCode: 'UNSUPPORTED_AMOUNT' };
  }
  if (amount === null) {
    // Amount required to evaluate threshold — fail closed.
    return { required: true, matchedRule: rule, reasonCode: 'UNSUPPORTED_AMOUNT' };
  }
  if (decimalGte(amount, rule.thresholdAmount)) {
    return { required: true, matchedRule: rule, reasonCode: 'THRESHOLD_MET' };
  }
  return { required: false, matchedRule: rule, reasonCode: 'POLICY_NOT_REQUIRED' };
}

export async function assertApprovalGateOrThrow(
  client: PoolClient,
  input: ApprovalEvaluationInput
): Promise<void> {
  const result = await evaluateApprovalRequirement(client, input);
  if (result.reasonCode === 'AMBIGUOUS_POLICY') {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'Approval policy is ambiguous and cannot be safely evaluated.',
      403,
      { reasonCode: 'AMBIGUOUS_APPROVAL_POLICY' }
    );
  }
  if (result.required) {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'Independent approval is required before this operation can proceed.',
      403,
      {
        reasonCode: result.reasonCode,
        ruleId: result.matchedRule?.ruleId ?? null,
        actionCode: input.actionCode,
      }
    );
  }
}
