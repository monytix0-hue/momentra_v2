/**
 * WP-P2.3 — Zod request schemas aligned to biz.company / membership / invite columns.
 * Frozen OpenAPI payloads are sparse; fields limited to V107 + approved settings_json.
 */
import { z } from 'zod';
import { BIZ_COMPANY_ROLE_CODES, BIZ_ROLE_MEMBER } from './roles';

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
    // Client-supplied actor / owner / company identity is never authoritative.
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
    // Rejected if present — immutable after create.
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
    roleCode: z.enum(BIZ_COMPANY_ROLE_CODES).default(BIZ_ROLE_MEMBER),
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

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanySettingsInput = z.infer<typeof updateCompanySettingsSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type RevokeAccessInput = z.infer<typeof revokeAccessSchema>;
export type CompanySettings = z.infer<typeof companySettingsSchema>;
