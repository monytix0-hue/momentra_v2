/**
 * AMD-D12-001 — Typed approval policy evaluation (PD-D12-01..08).
 * ANY matching approval requirement wins. Permissive rules cannot suppress.
 * Exact currency. Quantity >= only. NULL dim = unconstrained.
 * No FX. No conditions_json.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertIsoCurrencyCode, parseMoneyDecimal, parseQuantityDecimal } from './decimal';
import { isCanonicalRoleTemplateId } from './authz/role-templates';
import { isRiskClass, type RiskClass } from './risk-classification';
import { SYSTEM_UOM_DIMENSION } from './master-commands';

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
  // executed remains APPROVED; execution evidence is separate (AMD-D12-001).
  executed: 'APPROVED',
};

export interface ApprovalThresholdRuleRow {
  ruleId: string;
  companyId: string;
  momentId: string | null;
  actionCode: string;
  currencyCode: string;
  thresholdAmount: string | null;
  thresholdQuantity: string | null;
  quantityUomId: string | null;
  roleTemplateId: string | null;
  locationId: string | null;
  riskClass: RiskClass | null;
  requiresApproval: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  version: number;
}

export interface ApprovalEvaluationContext {
  companyId: string;
  momentId?: string | null;
  actionCode: string;
  currencyCode: string;
  amount?: string | number | null;
  quantity?: string | number | null;
  quantityUomId?: string | null;
  /** Server-derived requester role template. */
  requesterRoleTemplateId?: string | null;
  locationId?: string | null;
  /** Server-derived risk; omit/undefined means unavailable. */
  riskClass?: RiskClass | null;
  riskClassificationAvailable?: boolean;
  businessEffectiveOn?: string | null;
  /** When true, missing evidence for a constrained dim blocks evaluation. */
  failClosedOnUnresolvedEvidence?: boolean;
}

export type ApprovalEvalOutcome =
  | 'APPROVAL_REQUIRED'
  | 'NO_POLICY_APPROVAL_REQUIRED'
  | 'EVALUATION_BLOCKED';

export interface ApprovalEvaluationResult {
  outcome: ApprovalEvalOutcome;
  required: boolean;
  matchedRules: ApprovalThresholdRuleRow[];
  triggeringRules: ApprovalThresholdRuleRow[];
  reasonCode: string;
  unresolvedEvidence: string[];
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseAmountComparable(
  amount: string | number | null | undefined,
  currencyCode: string
): string | null {
  if (amount === null || amount === undefined || amount === '') return null;
  return parseMoneyDecimal(amount, currencyCode, { allowZero: true, field: 'amount' });
}

/** Lexicographic compare of normalized non-negative decimal strings. */
export function decimalGte(a: string, b: string): boolean {
  const [aw, af = ''] = a.split('.');
  const [bw, bf = ''] = b.split('.');
  const scale = Math.max(af.length, bf.length);
  const aPad = `${aw}.${af.padEnd(scale, '0')}`;
  const bPad = `${bw}.${bf.padEnd(scale, '0')}`;
  return BigInt(aPad.replace('.', '')) >= BigInt(bPad.replace('.', ''));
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
    threshold_quantity: string | null;
    quantity_uom_id: string | null;
    role_template_id: string | null;
    location_id: string | null;
    risk_class: string | null;
    requires_approval: boolean;
    effective_from: Date;
    effective_to: Date | null;
    version: string;
  }>(
    `SELECT rule_id, company_id, moment_id, action_code, currency_code,
            threshold_amount::text, threshold_quantity::text, quantity_uom_id,
            role_template_id, location_id, risk_class,
            requires_approval, effective_from, effective_to, version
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
    thresholdQuantity: row.threshold_quantity,
    quantityUomId: row.quantity_uom_id,
    roleTemplateId: row.role_template_id,
    locationId: row.location_id,
    riskClass: row.risk_class && isRiskClass(row.risk_class) ? row.risk_class : null,
    requiresApproval: row.requires_approval,
    effectiveFrom: row.effective_from.toISOString().slice(0, 10),
    effectiveTo: row.effective_to ? row.effective_to.toISOString().slice(0, 10) : null,
    version: Number(row.version),
  }));
}

async function assertUomTenantAndDimension(
  client: PoolClient,
  companyId: string,
  policyUomId: string,
  commandUomId: string
): Promise<{ ok: boolean; reason?: string }> {
  const r = await client.query<{ uom_id: string; company_id: string | null }>(
    `SELECT uom_id, company_id FROM biz.unit_of_measure WHERE uom_id = ANY($1::uuid[])`,
    [[policyUomId, commandUomId]]
  );
  const byId = new Map(r.rows.map((x) => [x.uom_id, x]));
  const p = byId.get(policyUomId);
  const c = byId.get(commandUomId);
  if (!p || !c) return { ok: false, reason: 'UOM_NOT_FOUND' };
  if (p.company_id && p.company_id !== companyId) return { ok: false, reason: 'CROSS_COMPANY_UOM' };
  if (c.company_id && c.company_id !== companyId) return { ok: false, reason: 'CROSS_COMPANY_UOM' };
  const pd = SYSTEM_UOM_DIMENSION[policyUomId];
  const cd = SYSTEM_UOM_DIMENSION[commandUomId];
  if (pd && cd && pd !== cd) return { ok: false, reason: 'INCOMPATIBLE_UOM_DIMENSION' };
  if (policyUomId === commandUomId) return { ok: true };
  // Authorized conversion must exist (either direction) for company.
  const conv = await client.query(
    `SELECT 1 FROM biz.unit_conversion
     WHERE company_id = $1
       AND ((from_uom_id = $2 AND to_uom_id = $3) OR (from_uom_id = $3 AND to_uom_id = $2))
     LIMIT 1`,
    [companyId, policyUomId, commandUomId]
  );
  if ((conv.rowCount ?? 0) === 0) return { ok: false, reason: 'NO_AUTHORIZED_CONVERSION' };
  return { ok: true };
}

type Pred =
  | { kind: 'satisfied' }
  | { kind: 'unsatisfied' }
  | { kind: 'blocked'; evidence: string };

async function evaluateRulePredicates(
  client: PoolClient,
  rule: ApprovalThresholdRuleRow,
  ctx: ApprovalEvaluationContext
): Promise<Pred> {
  // Role (NULL = unconstrained)
  if (rule.roleTemplateId) {
    if (!ctx.requesterRoleTemplateId) return { kind: 'blocked', evidence: 'MISSING_REQUESTER_ROLE' };
    if (ctx.requesterRoleTemplateId !== rule.roleTemplateId) return { kind: 'unsatisfied' };
  }
  // Location
  if (rule.locationId) {
    if (!ctx.locationId) return { kind: 'blocked', evidence: 'MISSING_LOCATION_EVIDENCE' };
    if (ctx.locationId !== rule.locationId) return { kind: 'unsatisfied' };
  }
  // Risk
  if (rule.riskClass) {
    if (ctx.riskClassificationAvailable === false || ctx.riskClass == null) {
      return { kind: 'blocked', evidence: 'RISK_CLASSIFICATION_UNAVAILABLE' };
    }
    if (ctx.riskClass !== rule.riskClass) return { kind: 'unsatisfied' };
  }
  // Amount threshold
  if (rule.thresholdAmount !== null) {
    let amount: string | null;
    try {
      amount = parseAmountComparable(ctx.amount, ctx.currencyCode);
    } catch {
      return { kind: 'blocked', evidence: 'UNSUPPORTED_AMOUNT' };
    }
    if (amount === null) return { kind: 'blocked', evidence: 'MISSING_AMOUNT_EVIDENCE' };
    if (!decimalGte(amount, rule.thresholdAmount)) return { kind: 'unsatisfied' };
  }
  // Quantity threshold (>=) with UOM qualifier
  if (rule.thresholdQuantity !== null && rule.quantityUomId) {
    if (ctx.quantity === null || ctx.quantity === undefined || ctx.quantity === '') {
      return { kind: 'blocked', evidence: 'MISSING_QUANTITY_EVIDENCE' };
    }
    if (!ctx.quantityUomId) return { kind: 'blocked', evidence: 'MISSING_QUANTITY_UOM_EVIDENCE' };
    let qty: string;
    try {
      qty = parseQuantityDecimal(ctx.quantity, { maxScale: 6, field: 'quantity' });
    } catch {
      return { kind: 'blocked', evidence: 'UNSUPPORTED_QUANTITY' };
    }
    const uomOk = await assertUomTenantAndDimension(
      client,
      ctx.companyId,
      rule.quantityUomId,
      ctx.quantityUomId
    );
    if (!uomOk.ok) {
      if (uomOk.reason === 'INCOMPATIBLE_UOM_DIMENSION' || uomOk.reason === 'NO_AUTHORIZED_CONVERSION') {
        // Cannot satisfy / cannot bypass via incompatible units
        return { kind: 'unsatisfied' };
      }
      return { kind: 'blocked', evidence: uomOk.reason ?? 'UOM_VALIDATION_FAILED' };
    }
    // Same UOM: direct compare. Converted pairs: convert command qty into policy UOM when factor known.
    let comparable = qty;
    if (ctx.quantityUomId !== rule.quantityUomId) {
      const factorRow = await client.query<{ factor: string; from_uom_id: string; to_uom_id: string }>(
        `SELECT factor::text, from_uom_id, to_uom_id FROM biz.unit_conversion
         WHERE company_id = $1
           AND ((from_uom_id = $2 AND to_uom_id = $3) OR (from_uom_id = $3 AND to_uom_id = $2))
         LIMIT 1`,
        [ctx.companyId, ctx.quantityUomId, rule.quantityUomId]
      );
      const f = factorRow.rows[0];
      if (!f) return { kind: 'unsatisfied' };
      // factor converts from_uom → to_uom. Normalize command qty into policy UOM.
      const factor = f.factor;
      if (f.from_uom_id === ctx.quantityUomId && f.to_uom_id === rule.quantityUomId) {
        comparable = multiplyDecimal(qty, factor);
      } else {
        comparable = divideDecimal(qty, factor);
      }
    }
    if (!decimalGte(comparable, rule.thresholdQuantity)) return { kind: 'unsatisfied' };
  }
  return { kind: 'satisfied' };
}

function multiplyDecimal(a: string, b: string): string {
  const [aw, af = ''] = a.split('.');
  const [bw, bf = ''] = b.split('.');
  const scale = af.length + bf.length;
  const prod = BigInt(aw + af) * BigInt(bw + bf);
  const s = prod.toString().padStart(scale + 1, '0');
  if (scale === 0) return s;
  const whole = s.slice(0, -scale) || '0';
  const frac = s.slice(-scale);
  return `${whole}.${frac}`.replace(/\.?0+$/, '') || '0';
}

function divideDecimal(a: string, b: string): string {
  // Fixed-point divide with 8 fractional digits then trim for compare.
  const [aw, af = ''] = a.split('.');
  const [bw, bf = ''] = b.split('.');
  const aScale = af.length;
  const bScale = bf.length;
  const aInt = BigInt(aw + af);
  const bInt = BigInt(bw + bf);
  if (bInt === 0n) return '0';
  const outScale = 8;
  const numer = aInt * 10n ** BigInt(outScale + bScale);
  const denom = bInt * 10n ** BigInt(aScale);
  const q = numer / denom;
  const s = q.toString().padStart(outScale + 1, '0');
  return `${s.slice(0, -outScale)}.${s.slice(-outScale)}`.replace(/\.?0+$/, '') || '0';
}

/**
 * PD-D12-06: evaluate all applicable rules; any satisfied requires_approval=true wins.
 * requires_approval=false never suppresses a mandatory match.
 */
export async function evaluateApprovalRequirement(
  client: PoolClient,
  input: ApprovalEvaluationContext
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
    return {
      outcome: 'NO_POLICY_APPROVAL_REQUIRED',
      required: false,
      matchedRules: [],
      triggeringRules: [],
      reasonCode: 'NO_POLICY',
      unresolvedEvidence: [],
    };
  }

  const unresolved: string[] = [];
  const triggering: ApprovalThresholdRuleRow[] = [];
  const matched: ApprovalThresholdRuleRow[] = [];

  for (const rule of rules) {
    matched.push(rule);
    const pred = await evaluateRulePredicates(client, rule, { ...input, currencyCode: currency });
    if (pred.kind === 'blocked') {
      unresolved.push(pred.evidence);
      continue;
    }
    if (pred.kind === 'satisfied' && rule.requiresApproval) {
      triggering.push(rule);
    }
  }

  if (triggering.length > 0) {
    // Deterministic evidence order: moment-scoped first, then version desc, ruleId
    triggering.sort((a, b) => {
      const ms = Number(a.momentId == null) - Number(b.momentId == null);
      if (ms !== 0) return ms;
      if (b.version !== a.version) return b.version - a.version;
      return a.ruleId.localeCompare(b.ruleId);
    });
    return {
      outcome: 'APPROVAL_REQUIRED',
      required: true,
      matchedRules: matched,
      triggeringRules: triggering,
      reasonCode: triggering[0]!.thresholdAmount || triggering[0]!.thresholdQuantity
        ? 'THRESHOLD_MET'
        : 'ALWAYS_REQUIRED',
      unresolvedEvidence: unresolved,
    };
  }

  if (unresolved.length > 0 && input.failClosedOnUnresolvedEvidence !== false) {
    // Unresolved evidence that could affect a required approval decision → blocked
    const mandatoryCandidates = rules.filter((r) => r.requiresApproval);
    if (mandatoryCandidates.length > 0) {
      return {
        outcome: 'EVALUATION_BLOCKED',
        required: true,
        matchedRules: matched,
        triggeringRules: [],
        reasonCode: 'UNRESOLVED_EVIDENCE',
        unresolvedEvidence: unresolved,
      };
    }
  }

  return {
    outcome: 'NO_POLICY_APPROVAL_REQUIRED',
    required: false,
    matchedRules: matched,
    triggeringRules: [],
    reasonCode: 'POLICY_NOT_REQUIRED',
    unresolvedEvidence: unresolved,
  };
}

export async function assertApprovalGateOrThrow(
  client: PoolClient,
  input: ApprovalEvaluationContext
): Promise<void> {
  const result = await evaluateApprovalRequirement(client, input);
  if (result.outcome === 'EVALUATION_BLOCKED') {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'Approval policy cannot be evaluated because required evidence is unresolved.',
      403,
      {
        reasonCode: 'APPROVAL_EVALUATION_BLOCKED',
        unresolvedEvidence: result.unresolvedEvidence,
        actionCode: input.actionCode,
      }
    );
  }
  if (result.required) {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'Independent approval is required before this operation can proceed.',
      403,
      {
        reasonCode: result.reasonCode,
        ruleId: result.triggeringRules[0]?.ruleId ?? null,
        triggeringRuleIds: result.triggeringRules.map((r) => r.ruleId),
        actionCode: input.actionCode,
      }
    );
  }
}

export function assertValidRoleTemplateOrThrow(roleTemplateId: string | null | undefined): void {
  if (roleTemplateId == null || roleTemplateId === '') return;
  if (!isCanonicalRoleTemplateId(roleTemplateId)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'role_template_id must be a canonical ROLE-TPL-* identifier.',
      400,
      { reasonCode: 'INVALID_ROLE_TEMPLATE' }
    );
  }
}

export function assertValidRiskClassOrThrow(riskClass: string | null | undefined): void {
  if (riskClass == null || riskClass === '') return;
  if (!isRiskClass(riskClass)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'risk_class must be LOW, MEDIUM, HIGH, or CRITICAL.',
      400,
      { reasonCode: 'INVALID_RISK_CLASS' }
    );
  }
}
