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
    expectedVersion: z.number().int().min(1),
    baseCurrencyCode: currencyCode.optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']).optional(),
    ownerUserId: z.string().uuid().optional(),
    actorUserId: z.string().uuid().optional(),
  })
  .strict()
  .refine((b) => b.displayName !== undefined || b.settings !== undefined, {
    message: 'At least one of displayName or settings is required.',
  });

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
