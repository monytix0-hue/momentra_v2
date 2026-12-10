/**
 * WP-P2.3 — Minimum company role codes for membership foundation.
 * Full permission matrix is WP-P2.4. These codes map to ROLE-TPL-* templates.
 */
export const BIZ_ROLE_OWNER = 'OWNER' as const;
export const BIZ_ROLE_ADMIN = 'ADMIN' as const;
export const BIZ_ROLE_MEMBER = 'MEMBER' as const;

export const BIZ_COMPANY_ROLE_CODES = [BIZ_ROLE_OWNER, BIZ_ROLE_ADMIN, BIZ_ROLE_MEMBER] as const;
export type BizCompanyRoleCode = (typeof BIZ_COMPANY_ROLE_CODES)[number];

export function isBizCompanyRoleCode(value: string): value is BizCompanyRoleCode {
  return (BIZ_COMPANY_ROLE_CODES as readonly string[]).includes(value);
}

export function isOwnerRole(roleCode: string): boolean {
  return roleCode === BIZ_ROLE_OWNER;
}

export function canManageMembers(roleCode: string): boolean {
  return roleCode === BIZ_ROLE_OWNER || roleCode === BIZ_ROLE_ADMIN;
}

export function canUpdateCompanySettings(roleCode: string): boolean {
  return roleCode === BIZ_ROLE_OWNER || roleCode === BIZ_ROLE_ADMIN;
}
