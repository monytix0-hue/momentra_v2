/** Canonical role templates — sourced from p16/role-registry.json (frozen). */
export const CANONICAL_ROLE_TEMPLATE_IDS = [
  'ROLE-TPL-OWNER',
  'ROLE-TPL-ADMIN',
  'ROLE-TPL-MANAGER',
  'ROLE-TPL-FINANCE',
  'ROLE-TPL-SALES',
  'ROLE-TPL-PURCHASE',
  'ROLE-TPL-INVENTORY',
  'ROLE-TPL-PRODUCTION',
  'ROLE-TPL-MARKETING',
  'ROLE-TPL-CASHIER',
  'ROLE-TPL-VIEWER',
] as const;

export type CanonicalRoleTemplateId = (typeof CANONICAL_ROLE_TEMPLATE_IDS)[number];

const ROLE_SET = new Set<string>(CANONICAL_ROLE_TEMPLATE_IDS);

/** Legacy WP-P2.3 short codes → canonical templates. */
export const LEGACY_ROLE_CODE_ALIASES: Record<string, CanonicalRoleTemplateId> = {
  OWNER: 'ROLE-TPL-OWNER',
  ADMIN: 'ROLE-TPL-ADMIN',
  MEMBER: 'ROLE-TPL-VIEWER',
};

export function isCanonicalRoleTemplateId(value: string): value is CanonicalRoleTemplateId {
  return ROLE_SET.has(value);
}

export function normalizeRoleTemplateId(value: string): CanonicalRoleTemplateId | null {
  if (isCanonicalRoleTemplateId(value)) return value;
  const mapped = LEGACY_ROLE_CODE_ALIASES[value];
  return mapped ?? null;
}

export function isOwnerTemplate(roleId: string): boolean {
  return normalizeRoleTemplateId(roleId) === 'ROLE-TPL-OWNER';
}

export function isAdminTemplate(roleId: string): boolean {
  return normalizeRoleTemplateId(roleId) === 'ROLE-TPL-ADMIN';
}

export function isOwnerOrAdminTemplate(roleId: string): boolean {
  return isOwnerTemplate(roleId) || isAdminTemplate(roleId);
}
