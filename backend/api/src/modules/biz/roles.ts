/**
 * WP-P2.4 — Company role helpers over canonical ROLE-TPL-* templates.
 * Legacy WP-P2.3 short codes remain accepted as aliases.
 */
import { roleHasPermission } from './authz/role-permissions';
import {
  isOwnerOrAdminTemplate,
  isOwnerTemplate,
  normalizeRoleTemplateId,
  type CanonicalRoleTemplateId,
  CANONICAL_ROLE_TEMPLATE_IDS,
  LEGACY_ROLE_CODE_ALIASES,
} from './authz/role-templates';

export const BIZ_ROLE_OWNER = 'ROLE-TPL-OWNER' as const;
export const BIZ_ROLE_ADMIN = 'ROLE-TPL-ADMIN' as const;
/** @deprecated Prefer ROLE-TPL-VIEWER; kept as alias input for WP-P2.3 clients. */
export const BIZ_ROLE_MEMBER = 'MEMBER' as const;

export const BIZ_COMPANY_ROLE_CODES = CANONICAL_ROLE_TEMPLATE_IDS;
export type BizCompanyRoleCode = CanonicalRoleTemplateId;

export function isBizCompanyRoleCode(value: string): boolean {
  return normalizeRoleTemplateId(value) !== null;
}

export function isOwnerRole(roleCode: string): boolean {
  return isOwnerTemplate(roleCode);
}

export function canManageMembers(roleCode: string): boolean {
  const id = normalizeRoleTemplateId(roleCode);
  return id ? roleHasPermission(id, 'PERM-GOV-MEMBER-WRITE') : false;
}

export function canUpdateCompanySettings(roleCode: string): boolean {
  const id = normalizeRoleTemplateId(roleCode);
  return id ? roleHasPermission(id, 'PERM-GOV-SETTINGS-WRITE') : false;
}

export function canReadCompany(roleCode: string): boolean {
  const id = normalizeRoleTemplateId(roleCode);
  return id ? roleHasPermission(id, 'PERM-GOV-COMPANY-READ') : false;
}

export {
  normalizeRoleTemplateId,
  isOwnerOrAdminTemplate,
  LEGACY_ROLE_CODE_ALIASES,
  CANONICAL_ROLE_TEMPLATE_IDS,
};
