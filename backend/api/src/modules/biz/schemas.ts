/**
 * WP-P2.3/P2.4/P2.5 — Zod request schemas for company workspace, AssignRole, Moment lifecycle.
 */
import { z } from 'zod';
import { CANONICAL_ROLE_TEMPLATE_IDS, normalizeRoleTemplateId } from './authz/role-templates';
import { BIZ_CANONICAL_MOMENT_TYPES } from './module';

const currencyCode = z
  .string()
  .trim()
  .length(3)
  .regex(/^[A-Z]{3}$/, 'baseCurrencyCode must be ISO 4217 uppercase');

const countryCode = z
  .string()
  .trim()
  .length(2)
  .regex(/^[A-Z]{2}$/, 'countryCode must be ISO 3166-1 alpha-2 uppercase');

const roleCodeSchema = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  return normalizeRoleTemplateId(value) ?? value;
}, z.enum(CANONICAL_ROLE_TEMPLATE_IDS));

export const companySettingsSchema = z
  .object({
    countryCode: countryCode.optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
    taxRegistration: z
      .object({
        registrationId: z.string().trim().min(1).max(64).optional(),
        taxId: z.string().trim().min(1).max(64).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const createCompanySchema = z
  .object({
    displayName: z.string().trim().min(1).max(200),
    baseCurrencyCode: currencyCode.optional().default('INR'),
    settings: companySettingsSchema.optional().default({}),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
    companyId: z.string().uuid().optional(),
  })
  .strict();

export const updateCompanySettingsSchema = z
  .object({
    displayName: z.string().trim().min(1).max(200).optional(),
    settings: companySettingsSchema.optional(),
    /** AMD-FIN-001 — explicit accounting cutover (ISO date). Null clears only if unlocked. */
    accountingCutoverOn: z.string().date().nullable().optional(),
    expectedVersion: z.number().int().min(1),
    baseCurrencyCode: currencyCode.optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .refine(
    (b) =>
      b.displayName !== undefined ||
      b.settings !== undefined ||
      b.accountingCutoverOn !== undefined,
    {
      message: 'At least one of displayName, settings, or accountingCutoverOn is required.',
    }
  );

export const inviteMemberSchema = z
  .object({
    roleCode: roleCodeSchema.default('ROLE-TPL-VIEWER'),
    expiresInHours: z.number().int().min(1).max(24 * 30).optional().default(168),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const acceptInviteSchema = z
  .object({
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .optional()
  .default({});

export const revokeAccessSchema = z
  .object({
    membershipId: z.string().uuid(),
    expectedVersion: z.number().int().min(1).optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const assignRoleSchema = z
  .object({
    membershipId: z.string().uuid(),
    roleCode: roleCodeSchema,
    expectedVersion: z.number().int().min(1).optional(),
    actorUserId: z.string().uuid().optional(),
    // Never trusted — rejected if used as authority.
    permissions: z.array(z.string()).optional(),
    roleId: z.string().optional(),
  })
  .strict();

export const createMomentSetupDraftSchema = z
  .object({
    momentType: z.enum(BIZ_CANONICAL_MOMENT_TYPES),
    displayName: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional().nullable(),
    operatingModel: z.string().trim().min(1).max(64).optional().nullable(),
    accessMode: z.enum(['COMPANY', 'RESTRICTED']).optional().default('COMPANY'),
    setupConfig: z.record(z.string(), z.unknown()).optional().default({}),
    startsAt: z.string().datetime({ offset: true }).optional().nullable(),
    endsAt: z.string().datetime({ offset: true }).optional().nullable(),
    companyId: z.string().uuid().optional(),
    momentId: z.string().uuid().optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const updateMomentSetupSchema = z
  .object({
    companyId: z.string().uuid(),
    displayName: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    operatingModel: z.string().trim().min(1).max(64).optional().nullable(),
    accessMode: z.enum(['COMPANY', 'RESTRICTED']).optional(),
    setupConfig: z.record(z.string(), z.unknown()).optional(),
    startsAt: z.string().datetime({ offset: true }).optional().nullable(),
    endsAt: z.string().datetime({ offset: true }).optional().nullable(),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const configureMomentCapabilitiesSchema = z
  .object({
    companyId: z.string().uuid(),
    capabilityCodes: z.array(z.string().trim().min(1).max(64)).max(76),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const activateMomentSchema = z
  .object({
    companyId: z.string().uuid(),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const updateAuthorizedMomentSettingsSchema = z
  .object({
    companyId: z.string().uuid(),
    displayName: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .refine((b) => b.displayName !== undefined || b.description !== undefined, {
    message: 'At least one of displayName or description is required.',
  });

export const transitionMomentLifecycleSchema = z
  .object({
    companyId: z.string().uuid(),
    command: z.enum(['CloseMoment', 'ArchiveMoment', 'ReopenMoment']),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const momentCompanyScopeSchema = z
  .object({
    companyId: z.string().uuid(),
  })
  .strict();

/** WP-P2.7 — executeBizCommand envelope (frozen field set + approved offline evidence). */
export const bizCommandRequestSchema = z
  .object({
    commandType: z.string().trim().min(1).max(128),
    schemaVersion: z.string().trim().min(1).max(32).default('biz.v1'),
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    businessEffectiveOn: z.string().date().optional(),
    expectedSourceVersion: z.number().int().min(1).optional(),
    payload: z.record(z.string(), z.unknown()).default({}),
    correlationId: z.string().trim().min(1).max(128).optional(),
    acknowledgements: z.record(z.string(), z.unknown()).optional(),
    /** Offline evidence is accepted for compatibility; never replaces server authorization. */
    offlineOrigin: z.record(z.string(), z.unknown()).optional(),
    clientCommandId: z.string().trim().min(1).max(128).optional(),
    payloadHash: z.string().trim().min(1).max(128).optional(),
    cachedEvidenceVersions: z.record(z.string(), z.unknown()).optional(),
    acknowledgementEvidence: z.record(z.string(), z.unknown()).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

/** Decimal-safe: string decimals or integer major units — no binary float money. */
const moneyDecimal = z
  .union([z.string().regex(/^\d+(\.\d{1,4})?$/), z.number().int().nonnegative()])
  .optional();

/** Canonical quantity precision NUMERIC(18,6) / parseQuantityDecimal maxScale 6. */
const quantityDecimal = z
  .union([z.string().regex(/^\d+(\.\d{1,6})?$/), z.number().int().nonnegative()])
  .optional();

const riskClassSchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const createProductSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    skuCode: z.string().trim().min(1).max(64).optional().nullable(),
    productKind: z
      .enum(['FINISHED', 'MATERIAL', 'SERVICE', 'SEMI_FINISHED', 'OTHER'])
      .optional(),
    categoryId: z.string().uuid().optional().nullable(),
    baseUomId: z.string().uuid(),
    defaultPrice: moneyDecimal,
    defaultCurrencyCode: z.string().length(3).optional().nullable(),
    hsnSacCode: z.string().trim().min(1).max(16).optional().nullable(),
    taxClassificationCode: z.string().trim().min(1).max(64).optional().nullable(),
    attributesJson: z.record(z.string(), z.unknown()).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .refine(
    (b) =>
      (b.defaultPrice === undefined && (b.defaultCurrencyCode === undefined || b.defaultCurrencyCode === null)) ||
      (b.defaultPrice !== undefined && b.defaultCurrencyCode != null && b.defaultCurrencyCode.length === 3),
    { message: 'defaultPrice requires ISO currency code.' }
  );

export const createMaterialSchema = createProductSchema;

export const updateProductSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    productId: z.string().uuid(),
    displayName: z.string().trim().min(1).max(200).optional(),
    skuCode: z.string().trim().min(1).max(64).optional().nullable(),
    productKind: z
      .enum(['FINISHED', 'MATERIAL', 'SERVICE', 'SEMI_FINISHED', 'OTHER'])
      .optional(),
    categoryId: z.string().uuid().optional().nullable(),
    baseUomId: z.string().uuid().optional(),
    status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
    defaultPrice: moneyDecimal,
    defaultCurrencyCode: z.string().length(3).optional().nullable(),
    hsnSacCode: z.string().trim().min(1).max(16).optional().nullable(),
    attributesJson: z.record(z.string(), z.unknown()).optional(),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createCategorySchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    parentCategoryId: z.string().uuid().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createSubcategorySchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    parentCategoryId: z.string().uuid(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

const partyContactSchema = z
  .object({
    phone: z.string().trim().max(32).optional(),
    email: z.string().trim().email().max(200).optional(),
    addressLine: z.string().trim().max(500).optional(),
    countryCode: z.string().trim().min(2).max(3).optional(),
    stateCode: z.string().trim().max(16).optional(),
  })
  .strict()
  .optional();

export const createCustomerSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    existingPartyId: z.string().uuid().optional(),
    contact: partyContactSchema,
    taxIds: z.record(z.string(), z.unknown()).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createSupplierSchema = createCustomerSchema;

export const createLocationSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    locationKind: z.enum(['STORE', 'WAREHOUSE', 'FACTORY', 'OFFICE', 'YARD', 'OTHER']),
    taxRegistrationId: z.string().uuid().optional().nullable(),
    address: z
      .object({
        line1: z.string().trim().max(200).optional(),
        city: z.string().trim().max(100).optional(),
        stateCode: z.string().trim().max(16).optional(),
        countryCode: z.string().trim().min(2).max(3).optional(),
        postalCode: z.string().trim().max(20).optional(),
      })
      .strict()
      .optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createChannelSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    displayName: z.string().trim().min(1).max(200),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createUnitConversionSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional(),
    fromUomId: z.string().uuid(),
    toUomId: z.string().uuid(),
    factor: z.union([
      z.string().regex(/^\d+(\.\d+)?$/),
      z.number().int().positive(),
    ]),
    effectiveFrom: z.string().date(),
    effectiveTo: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanySettingsInput = z.infer<typeof updateCompanySettingsSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type RevokeAccessInput = z.infer<typeof revokeAccessSchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
export type CompanySettings = z.infer<typeof companySettingsSchema>;
export type CreateMomentSetupDraftInput = z.infer<typeof createMomentSetupDraftSchema>;
export type UpdateMomentSetupInput = z.infer<typeof updateMomentSetupSchema>;
export type ConfigureMomentCapabilitiesInput = z.infer<typeof configureMomentCapabilitiesSchema>;
export type ActivateMomentInput = z.infer<typeof activateMomentSchema>;
export type UpdateAuthorizedMomentSettingsInput = z.infer<typeof updateAuthorizedMomentSettingsSchema>;
export type TransitionMomentLifecycleInput = z.infer<typeof transitionMomentLifecycleSchema>;
export type BizCommandRequestInput = z.infer<typeof bizCommandRequestSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type CreateMaterialInput = z.infer<typeof createMaterialSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateSubcategoryInput = z.infer<typeof createSubcategorySchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type CreateUnitConversionInput = z.infer<typeof createUnitConversionSchema>;

/** WP-P2.8 — Approval policy + request lifecycle. */
export const configureApprovalPolicySchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional().nullable(),
    actionCode: z.string().trim().min(1).max(128),
    currencyCode: z.string().trim().length(3),
    thresholdAmount: moneyDecimal.nullable().optional(),
    thresholdQuantity: quantityDecimal.nullable().optional(),
    quantityUomId: z.string().uuid().nullable().optional(),
    roleTemplateId: z.string().trim().min(1).max(64).nullable().optional(),
    locationId: z.string().uuid().nullable().optional(),
    riskClass: riskClassSchema.nullable().optional(),
    requiresApproval: z.boolean(),
    effectiveFrom: z.string().date(),
    effectiveTo: z.string().date().optional().nullable(),
    ruleId: z.string().uuid().optional().nullable(),
    expectedVersion: z.number().int().min(1).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const hasQty = v.thresholdQuantity !== null && v.thresholdQuantity !== undefined && v.thresholdQuantity !== '';
    const hasUom = v.quantityUomId != null && v.quantityUomId !== '';
    if (hasQty !== hasUom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'thresholdQuantity and quantityUomId must be configured together.',
        path: hasQty ? ['quantityUomId'] : ['thresholdQuantity'],
      });
    }
  });

export const submitApprovalRequestSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid().optional().nullable(),
    actionCode: z.string().trim().min(1).max(128),
    targetCommandId: z.string().trim().min(1).max(128).optional().nullable(),
    payload: z.record(z.string(), z.unknown()).default({}),
    currencyCode: z.string().trim().length(3).optional(),
    amount: moneyDecimal.nullable().optional(),
    quantity: quantityDecimal.nullable().optional(),
    quantityUomId: z.string().uuid().nullable().optional(),
    locationId: z.string().uuid().nullable().optional(),
    // Client risk is rejected in command handler (PD-D12-02).
    riskClass: z.unknown().optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const decideApprovalSchema = z
  .object({
    companyId: z.string().uuid(),
    approvalRequestId: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    decisionNote: z.string().trim().max(2000).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const withdrawApprovalSchema = z
  .object({
    companyId: z.string().uuid(),
    approvalRequestId: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type ConfigureApprovalPolicyInput = z.infer<typeof configureApprovalPolicySchema>;
export type SubmitApprovalRequestInput = z.infer<typeof submitApprovalRequestSchema>;
export type DecideApprovalInput = z.infer<typeof decideApprovalSchema>;
export type WithdrawApprovalInput = z.infer<typeof withdrawApprovalSchema>;

/** WP-P3.3 + AMD-FIN-001 — Opening receivable/payable with journal-backed EQUITY offset. */
const requiredMoneyDecimal = z.union([
  z.string().regex(/^\d+(\.\d{1,4})?$/),
  z.number().int().positive(),
]);

const signedQuantityDecimal = z.union([
  z.string().regex(/^-?\d+(\.\d{1,6})?$/),
  z.number().refine((n) => Number.isFinite(n) && n !== 0, 'quantity must be non-zero'),
]);

export const recordOpeningObligationSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    /** Required party identity for opening AR/AP evidence. */
    partyId: z.string().uuid(),
    /** Original historical obligation date (distinct from cutover / due). */
    originalObligationOn: z.string().date().optional().nullable(),
    dueOn: z.string().date().optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordOpeningObligationInput = z.infer<typeof recordOpeningObligationSchema>;

/** AMD-FIN-002 — Opening cash/bank with UNKNOWN | VERIFIED_ZERO | AMOUNT. */
export const recordOpeningCashBankSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    balanceStatus: z.enum(['UNKNOWN', 'VERIFIED_ZERO', 'AMOUNT']),
    amount: z
      .union([z.string().regex(/^-?\d+(\.\d{1,4})?$/), z.number()])
      .optional()
      .nullable(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    /** Required for BANK (multi-bank). Optional for CASH (defaults to DEFAULT instance). */
    companyAccountId: z.string().uuid().optional().nullable(),
    /** Required when balanceStatus = VERIFIED_ZERO. */
    verifiedZeroEvidence: z.string().trim().min(1).max(2000).optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordOpeningCashBankInput = z.infer<typeof recordOpeningCashBankSchema>;

/** WP-P3.4 — CollectMoney / PaySomeone against a JOURNAL_BACKED obligation. */
export const settlementAllocationLineSchema = z
  .object({
    obligationId: z.string().uuid(),
    amount: requiredMoneyDecimal,
  })
  .strict();

export const settleObligationSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    /** Single-obligation target (mutually exclusive with explicit multi-obligation allocations). */
    obligationId: z.string().uuid().optional(),
    /** DEC-FIN-OVERPAY-01: explicit obligation allocation lines (no automatic oldest-first allocation). */
    allocations: z.array(settlementAllocationLineSchema).min(1).max(100).optional(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    paymentAccountCode: z.enum(['CASH', 'BANK']).optional().default('CASH'),
    /** Required when paymentAccountCode = BANK (multi-bank). */
    companyAccountId: z.string().uuid().optional().nullable(),
    /** DEC-FIN-OVERPAY-01: excess becomes an advance ONLY when explicitly confirmed (never silently defaulted true). */
    confirmExcessToAdvance: z.boolean().optional(),
    /** Operational tax treatment; statutory/exempt/tax-bearing advance paths fail closed while REL-STAT-01 is OPEN. */
    taxTreatment: z
      .enum(['NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA', 'EXEMPT', 'STATUTORY_GST'])
      .optional(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const hasSingle = Boolean(val.obligationId);
    const hasMulti = Boolean(val.allocations && val.allocations.length > 0);
    if (!hasSingle && !hasMulti) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Explicit obligationId or allocations array is required (no automatic allocation).',
      });
    }
    if (hasSingle && hasMulti) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide either obligationId or allocations, not both.',
      });
    }
  });

export type SettleObligationInput = z.infer<typeof settleObligationSchema>;

/** AMD-FIN-002 — Customer/supplier advances. */
export const recordAdvanceSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    partyId: z.string().uuid(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    paymentAccountCode: z.enum(['CASH', 'BANK']).optional().default('CASH'),
    companyAccountId: z.string().uuid().optional().nullable(),
    taxTreatment: z
      .enum(['NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA'])
      .optional()
      .default('NOT_RECORDED'),
    businessEffectiveOn: z.string().date().optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordCustomerAdvanceInput = z.infer<typeof recordAdvanceSchema>;
export type RecordSupplierAdvanceInput = z.infer<typeof recordAdvanceSchema>;

export const allocateAdvanceSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    advanceId: z.string().uuid(),
    currencyCode: z.string().trim().length(3),
    allocations: z
      .array(
        z
          .object({
            obligationId: z.string().uuid(),
            amount: requiredMoneyDecimal,
          })
          .strict()
      )
      .min(1),
    /** Explicit excess confirmation — currently blocked pending combined contract. */
    confirmExcessToAdvance: z.boolean().optional().default(false),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type AllocateAdvanceInput = z.infer<typeof allocateAdvanceSchema>;

/** AMD-FIN-002 / F-P35 — Tax profile configuration (config-only; no invented rates). */
export const configureTaxProfileSchema = z
  .object({
    companyId: z.string().uuid(),
    jurisdictionCode: z.string().trim().min(2).max(32),
    displayName: z.string().trim().max(200).optional().nullable(),
    adapterCode: z.enum(['MANUAL_EVIDENCE', 'INDIA_GST']).optional().default('MANUAL_EVIDENCE'),
    registrationNumber: z.string().trim().min(1).max(64).optional().nullable(),
    registrationEvidence: z.string().trim().max(2000).optional().nullable(),
    effectiveFrom: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type ConfigureTaxProfileInput = z.infer<typeof configureTaxProfileSchema>;

export const resolveIncompleteTaxClassificationSchema = z
  .object({
    companyId: z.string().uuid(),
    jurisdictionId: z.string().uuid(),
    sourceDocumentType: z.string().trim().min(1).max(64),
    sourceDocumentId: z.string().uuid(),
    treatment: z.enum(['NOT_APPLICABLE', 'TAX_INCLUDED', 'TAX_EXTRA', 'NOT_RECORDED']).optional(),
    amount: z.union([z.string().regex(/^\d+(\.\d{1,4})?$/), z.number().int().positive()]).optional().nullable(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    useSuspenseTaxClassification: z.boolean().optional().default(false),
    unresolvedReason: z.string().trim().min(1).max(2000),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type ResolveIncompleteTaxClassificationInput = z.infer<
  typeof resolveIncompleteTaxClassificationSchema
>;

/** AMD-FIN-002 / F-P36 — Manual immutable FX snapshot. */
export const captureFxSnapshotSchema = z
  .object({
    companyId: z.string().uuid(),
    fromCurrency: z.string().trim().length(3),
    toCurrency: z.string().trim().length(3),
    rate: z.union([z.string().regex(/^\d+(\.\d{1,8})?$/), z.number().positive()]),
    effectiveAt: z.string().datetime().optional().nullable(),
    source: z.string().trim().min(1).max(500),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type CaptureFxSnapshotInput = z.infer<typeof captureFxSnapshotSchema>;

/** AMD-FIN-002 / F-P37 — Source-linked finance correction/reversal. */
export const correctOrReversePostedRecordSchema = z
  .object({
    companyId: z.string().uuid(),
    targetType: z.enum(['SETTLEMENT', 'JOURNAL_ENTRY', 'ADVANCE', 'ADVANCE_ALLOCATION']),
    targetId: z.string().uuid(),
    reason: z.string().trim().min(1).max(2000),
    inventoryDependent: z.boolean().optional().default(false),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type CorrectOrReversePostedRecordInput = z.infer<typeof correctOrReversePostedRecordSchema>;

/** AMD-INV-001 / WP-P4.2 — Quantity opening stock (valued path blocked until P4.3). */
export const recordOpeningStockSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    productId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
    costStatus: z.enum(['UNKNOWN', 'KNOWN', 'ZERO']).default('UNKNOWN'),
    amount: z
      .union([z.string().regex(/^-?\d+(\.\d{1,4})?$/), z.number()])
      .optional()
      .nullable(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    ownerKind: z.enum(['COMPANY', 'CUSTOMER', 'SUPPLIER', 'OTHER']).optional().default('COMPANY'),
    ownerPartyId: z.string().uuid().optional().nullable(),
    conditionCode: z.enum(['USABLE', 'DAMAGED', 'REJECTED']).optional().default('USABLE'),
    businessEffectiveOn: z.string().date().optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordOpeningStockSchemaInput = z.infer<typeof recordOpeningStockSchema>;

/** AMD-INV-001 / WP-P4.4 — Availability reservation (no financial/asset movement). */
export const reserveStockSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    productId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
    sourceDocumentType: z.string().trim().min(1).max(100),
    sourceDocumentId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type ReserveStockSchemaInput = z.infer<typeof reserveStockSchema>;

export const releaseReservationSchema = z
  .object({
    companyId: z.string().uuid(),
    reservationId: z.string().uuid(),
    quantity: z
      .union([z.string().regex(/^-?\d+(\.\d{1,6})?$/), z.number()])
      .optional()
      .nullable(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type ReleaseReservationSchemaInput = z.infer<typeof releaseReservationSchema>;


/** AMD-INV-001 / WP-P4.5 — Commitment-only quotation/order schemas. */
const commitmentLineSchema = z
  .object({
    productId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
    unitPriceTxn: z
      .union([z.string().regex(/^-?\d+(\.\d{1,4})?$/), z.number()])
      .optional()
      .nullable(),
  })
  .strict();

/** NXT-B04.1 — Optional itemized commercial lines (persisted in event/audit payload; no new DB table). */
const commercialItemLineSchema = z
  .object({
    productId: z.string().uuid(),
    productLabel: z.string().trim().max(200).optional().nullable(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid().optional().nullable(),
    uomLabel: z.string().trim().max(64).optional().nullable(),
    unitPrice: requiredMoneyDecimal,
    discountAmount: moneyDecimal.nullable().optional(),
    lineTotal: moneyDecimal.nullable().optional(),
  })
  .strict();

export const createQuotationSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    partyId: z.string().uuid(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    expiresAt: z.string().datetime().optional().nullable(),
    lines: z.array(commitmentLineSchema).min(1),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const issueQuotationSchema = z
  .object({
    companyId: z.string().uuid(),
    quotationId: z.string().uuid(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const acceptQuotationSchema = issueQuotationSchema;

export const convertQuotationSchema = z
  .object({
    companyId: z.string().uuid(),
    quotationId: z.string().uuid(),
    lines: z
      .array(
        z
          .object({
            quotationLineId: z.string().uuid(),
            quantity: requiredMoneyDecimal,
          })
          .strict()
      )
      .optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const createCommercialOrderSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    partyId: z.string().uuid(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    lines: z.array(commitmentLineSchema).min(1),
    taxTreatment: z
      .enum(['NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA'])
      .optional()
      .nullable(),
    taxAmount: moneyDecimal.nullable().optional(),
    notes: z.string().trim().max(2000).optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();


export const receiveGoodsSchema = z
  .object({
    companyId: z.string().uuid(),
    orderLineId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    costStatus: z.enum(['KNOWN', 'UNKNOWN']).optional().default('UNKNOWN'),
    amount: z.union([z.string().regex(/^-?\d+(\.\d{1,4})?$/), z.number()]).optional().nullable(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    pendingRecognitionId: z.string().uuid().optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const dispatchGoodsSchema = z
  .object({
    companyId: z.string().uuid(),
    orderLineId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    reservationId: z.string().uuid().optional().nullable(),
    unknownCostAcknowledged: z.boolean().optional(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const completeHandoverSchema = z
  .object({
    companyId: z.string().uuid(),
    orderLineId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    reservationId: z.string().uuid(),
    unknownCostAcknowledged: z.boolean().optional(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    idempotencyKey: z.string().trim().min(1).max(200).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const requestStockTransferSchema = z
  .object({
    companyId: z.string().uuid(),
    sourceMomentId: z.string().uuid(),
    destinationMomentId: z.string().uuid(),
    productId: z.string().uuid(),
    sourceLocationId: z.string().uuid(),
    destinationLocationId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const approveStockRequestSchema = z
  .object({
    companyId: z.string().uuid(),
    transferId: z.string().uuid(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const dispatchTransferSchema = z
  .object({
    companyId: z.string().uuid(),
    transferId: z.string().uuid(),
    quantity: requiredMoneyDecimal.optional().nullable(),
    unknownCostAcknowledged: z.boolean().optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const receiveTransferSchema = z
  .object({
    companyId: z.string().uuid(),
    transferId: z.string().uuid(),
    quantity: requiredMoneyDecimal.optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const returnGoodsSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    sourceMovementId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    conditionCode: z.enum(['USABLE', 'DAMAGED', 'REJECTED']).optional(),
    locationId: z.string().uuid().optional(),
    unknownCostAcknowledged: z.boolean().optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const adjustStockSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    productId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantityDelta: signedQuantityDecimal,
    uomId: z.string().uuid(),
    reasonCode: z.string().trim().min(1).max(100),
    conditionCode: z.enum(['USABLE', 'DAMAGED', 'REJECTED']).optional(),
    unknownCostAcknowledged: z.boolean().optional(),
    postFinancialWriteOff: z.boolean().optional(),
    postFinancialGain: z.boolean().optional(),
    gainAmount: z.union([z.string().regex(/^\d+(\.\d{1,4})?$/), z.number()]).optional().nullable(),
    gainCurrencyCode: z.string().trim().length(3).optional().nullable(),
    gainEvidence: z.string().trim().min(3).max(500).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

const acquisitionTax = z
  .enum(['NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA'])
  .optional()
  .default('NOT_RECORDED');

/** AMD-INT-001 — RecordPurchase acquisition modes. */
export const recordPurchaseSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    mode: z.enum(['PENDING_RECEIPT', 'MATCH_GRNI', 'DIRECT_ACQUIRE']),
    partyId: z.string().uuid(),
    productId: z.string().uuid().optional().nullable(),
    uomId: z.string().uuid().optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    quantity: requiredMoneyDecimal.optional().nullable(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    recognitionId: z.string().uuid().optional().nullable(),
    invoiceDocumentId: z.string().uuid().optional().nullable(),
    invoiceLineId: z.string().uuid().optional().nullable(),
    taxTreatment: acquisitionTax,
    lines: z.array(commercialItemLineSchema).min(1).max(100).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    allowPriceAdjustment: z.boolean().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordPurchaseSchemaInput = z.infer<typeof recordPurchaseSchema>;

export const linkInvoiceToSourceLinesSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    recognitionId: z.string().uuid(),
    invoiceDocumentId: z.string().uuid(),
    invoiceLineId: z.string().uuid(),
    matchedQty: requiredMoneyDecimal,
    matchedAmount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    partyId: z.string().uuid(),
    taxTreatment: acquisitionTax,
    businessEffectiveOn: z.string().date().optional().nullable(),
    allowPriceAdjustment: z.boolean().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type LinkInvoiceToSourceLinesSchemaInput = z.infer<typeof linkInvoiceToSourceLinesSchema>;

export const allocateProductionCostSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    sourceJournalEntryId: z.string().uuid(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    businessEffectiveOn: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type AllocateProductionCostSchemaInput = z.infer<typeof allocateProductionCostSchema>;

const productionLineSchema = z
  .object({
    productId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
  })
  .strict();

/** NXT-B06 — Material consumption into a production batch. */
export const recordMaterialConsumptionSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    locationId: z.string().uuid(),
    lines: z.array(productionLineSchema).min(1).max(100),
    productionBatchId: z.string().uuid().optional().nullable(),
    customerOrderId: z.string().uuid().optional().nullable(),
    unknownCostAcknowledged: z.boolean().optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordMaterialConsumptionSchemaInput = z.infer<typeof recordMaterialConsumptionSchema>;

/** NXT-B06 — Finished / semi-finished production output. */
export const recordProductionOutputSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    locationId: z.string().uuid(),
    lines: z.array(productionLineSchema).min(1).max(100),
    productionBatchId: z.string().uuid().optional().nullable(),
    customerOrderId: z.string().uuid().optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordProductionOutputSchemaInput = z.infer<typeof recordProductionOutputSchema>;

const custodyMovementSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    locationId: z.string().uuid(),
    productId: z.string().uuid(),
    quantity: requiredMoneyDecimal,
    uomId: z.string().uuid(),
    partyId: z.string().uuid(),
    ownershipMode: z.enum(['COMPANY_TO_PROCESSOR', 'CUSTOMER_OWNED']),
    productionBatchId: z.string().uuid().optional().nullable(),
    unknownCostAcknowledged: z.boolean().optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export const dispatchCustodySchema = custodyMovementSchema;
export const receiveCustodySchema = custodyMovementSchema;
export type DispatchCustodySchemaInput = z.infer<typeof dispatchCustodySchema>;
export type ReceiveCustodySchemaInput = z.infer<typeof receiveCustodySchema>;

/** NXT-B04 — RecordSale (JT_SALE_ACCRUAL). */
export const recordSaleSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    partyId: z.string().uuid(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    taxTreatment: z
      .enum(['NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA'])
      .optional()
      .default('NOT_RECORDED'),
    taxAmount: requiredMoneyDecimal.optional().nullable(),
    productId: z.string().uuid().optional().nullable(),
    quantity: requiredMoneyDecimal.optional().nullable(),
    uomId: z.string().uuid().optional().nullable(),
    lines: z.array(commercialItemLineSchema).min(1).max(100).optional().nullable(),
    amountReceivedNow: requiredMoneyDecimal.optional().nullable(),
    settlementCompanyAccountId: z.string().uuid().optional().nullable(),
    /** Itemized sale physical handover — posts SALE_ISSUE linked to SALE_INVOICE (no order). */
    physicalHandover: z.boolean().optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    unknownCostAcknowledged: z.boolean().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordSaleSchemaInput = z.infer<typeof recordSaleSchema>;

/** NXT-B04 — RecordExpense (JT_EXPENSE). No GST rate fields. */
export const recordExpenseSchema = z
  .object({
    companyId: z.string().uuid(),
    momentId: z.string().uuid(),
    amount: requiredMoneyDecimal,
    currencyCode: z.string().trim().length(3),
    companyAccountId: z.string().uuid().optional().nullable(),
    partyId: z.string().uuid().optional().nullable(),
    categoryCode: z.string().trim().max(80).optional().nullable(),
    subcategoryCode: z.string().trim().max(80).optional().nullable(),
    description: z.string().trim().max(500).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    businessEffectiveOn: z.string().date().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type RecordExpenseSchemaInput = z.infer<typeof recordExpenseSchema>;

export const correctPhysicalMovementSchema = z
  .object({
    companyId: z.string().uuid(),
    movementId: z.string().uuid(),
    reasonCode: z.string().trim().min(1).max(200),
    replacementQuantity: requiredMoneyDecimal,
    replacementAmount: z.union([z.string().regex(/^\d+(\.\d{1,4})?$/), z.number()]).optional().nullable(),
    currencyCode: z.string().trim().length(3).optional().nullable(),
    expectedSourceVersion: z.number().int().positive().optional().nullable(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict();

export type CorrectPhysicalMovementSchemaInput = z.infer<typeof correctPhysicalMovementSchema>;
