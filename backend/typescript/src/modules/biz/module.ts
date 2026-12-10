/**
 * WP-P2.4 — Business V1 runtime module metadata (authorization + company workspace).
 *
 * Namespace: /v1/biz (and /api/v1/biz via app compatibility mount).
 * Schema: biz (V106/V107 foundation; no new WP-P2.4 tables).
 * Events: biz.v1.company.* via platform outbox (workers not activated).
 *
 * Does not restore retired modules/business.
 */
export const BIZ_MODULE_ID = 'biz' as const;
export const BIZ_WORK_PACKAGE = 'WP-P2.4' as const;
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
