/**
 * AMD-D12-001 + WP-P3.1 scaffold + WP-P3.2 accounts (non-posting).
 *
 * Namespace: /v1/biz (and /api/v1/biz via app compatibility mount).
 * Schema: biz (V106–V116 foundation / D-12 / journal / accounts / obligations / AMD-FIN-001).
 * Events: biz.v1.* via shared platform outbox (ENG-P14-04); production workers not activated.
 *
 * Does not restore retired modules/business. Does not activate sales/collection/inventory posting engines.
 */
export const BIZ_MODULE_ID = 'biz' as const;
export const BIZ_WORK_PACKAGE = 'AMD-D12-001' as const;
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
