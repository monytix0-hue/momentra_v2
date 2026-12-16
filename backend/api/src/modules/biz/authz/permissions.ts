/** Canonical permission catalog — sourced from p16/permission-registry.json (frozen). */
export const AUTHZ_POLICY_ID = 'AUTHZ-EVAL-01' as const;
export const AUTHZ_POLICY_VERSION = '1.0.0-p16' as const;

export const CANONICAL_PERMISSION_IDS = [
  'PERM-AUTH-SESSION',
  'PERM-GOV-OWNER',
  'PERM-APPR-ACT',
  'PERM-APPR-SUBMIT',
  'PERM-MASTER-WRITE',
  'PERM-COMM-SALE-WRITE',
  'PERM-COMM-PURCHASE-WRITE',
  'PERM-COMM-EXPENSE-WRITE',
  'PERM-FIN-POST',
  'PERM-FIN-CORRECT',
  'PERM-ORD-WRITE',
  'PERM-INV-MOVE',
  'PERM-INV-CORRECT',
  'PERM-MFG-WRITE',
  'PERM-MFG-CORRECT',
  'PERM-MFG-QC',
  'PERM-MKT-CAMPAIGN',
  'PERM-MKT-CREATIVE',
  'PERM-MKT-RESULTS',
  'PERM-MKT-BOOKING',
  'PERM-PLAN-WRITE',
  'PERM-ACT-WRITE',
  'PERM-MEM-WRITE',
  'PERM-DRAFT-WRITE',
  'PERM-GOV-COMPANY-READ',
  'PERM-GOV-MEMBER-READ',
  'PERM-GOV-MEMBER-WRITE',
  'PERM-GOV-SETTINGS-WRITE',
  'PERM-MOMENT-READ',
  'PERM-MOMENT-WRITE',
  'PERM-MOMENT-RESTRICTED',
  'PERM-LOC-READ',
  'PERM-LOC-WRITE',
  'PERM-LOC-SOURCE',
  'PERM-LOC-DEST',
  'PERM-FIN-READ',
  'PERM-FIN-PROFIT-READ',
  'PERM-FIN-TX-LOCAL',
  'PERM-INV-READ',
  'PERM-ANALYTICS-READ',
  'PERM-ATTN-READ',
  'PERM-MEM-READ',
  'PERM-STORY-READ',
  'PERM-STORY-EXPORT',
  'PERM-MEDIA-READ',
  'PERM-AUDIT-READ',
  'PERM-ADMIN-PLATFORM',
  'PERM-AI-INSIGHT',
] as const;

export type CanonicalPermissionId = (typeof CANONICAL_PERMISSION_IDS)[number];

const PERMISSION_SET = new Set<string>(CANONICAL_PERMISSION_IDS);

export function isCanonicalPermissionId(value: string): value is CanonicalPermissionId {
  return PERMISSION_SET.has(value);
}

/** Emergency permissions exist as dormant IDs — never granted to ordinary company roles. */
export const DORMANT_EMERGENCY_PERMISSION_IDS = [
  'PERM-EMERGENCY-REQUEST',
  'PERM-EMERGENCY-AUTHORIZE',
  'PERM-EMERGENCY-OPERATE',
] as const;
