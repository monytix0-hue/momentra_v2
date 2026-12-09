/**
 * WP-P2.1 — Business V1 runtime module metadata (isolation foundation only).
 *
 * Namespace: /v1/biz (and /api/v1/biz via app compatibility mount).
 * Schema (future): biz — not created in WP-P2.1.
 * Events (future): biz.v1.* — not activated in WP-P2.1.
 *
 * Does not restore retired modules/business.
 */
export const BIZ_MODULE_ID = 'biz' as const;
export const BIZ_WORK_PACKAGE = 'WP-P2.1' as const;
export const BIZ_HTTP_NAMESPACE = '/v1/biz' as const;
export const BIZ_EVENT_NAMESPACE = 'biz.v1' as const;
export const BIZ_SCHEMA_NAMESPACE = 'biz' as const;

/** Canonical Moment types — discovery only; no industry workflows in WP-P2.1. */
export const BIZ_CANONICAL_MOMENT_TYPES = [
  'TRADING_DISTRIBUTION',
  'MANUFACTURING',
  'RETAIL_STORE',
  'CLIENT_CAMPAIGN',
  'OWN_BUSINESS_CAMPAIGN',
] as const;

export type BizCanonicalMomentType = (typeof BIZ_CANONICAL_MOMENT_TYPES)[number];
