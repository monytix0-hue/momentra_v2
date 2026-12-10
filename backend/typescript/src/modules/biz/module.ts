/**
 * WP-P2.10 — Business V1 foundation integration gate (P2 exit verification).
 *
 * Namespace: /v1/biz (and /api/v1/biz via app compatibility mount).
 * Schema: biz (V106–V111 foundation / tenant / lifecycle / masters / command mirror / approvals).
 * Events: biz.v1.* via shared platform outbox (ENG-P14-04); production workers not activated.
 *
 * Does not restore retired modules/business. Does not implement P3/P4 engines.
 */
export const BIZ_MODULE_ID = 'biz' as const;
export const BIZ_WORK_PACKAGE = 'WP-P2.10' as const;
export const BIZ_HTTP_NAMESPACE = '/v1/biz' as const;
export const BIZ_EVENT_NAMESPACE = 'biz.v1' as const;
export const BIZ_SCHEMA_NAMESPACE = 'biz' as const;

/** Canonical Moment types — discovery + setup; no industry workflows in WP-P2.5–P2.8. */
export const BIZ_CANONICAL_MOMENT_TYPES = [
  'TRADING_DISTRIBUTION',
  'MANUFACTURING',
  'RETAIL_STORE',
  'CLIENT_CAMPAIGN',
  'OWN_BUSINESS_CAMPAIGN',
] as const;

export type BizCanonicalMomentType = (typeof BIZ_CANONICAL_MOMENT_TYPES)[number];
