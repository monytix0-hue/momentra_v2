/**
 * Approved maximum offline authorization windows (DEC-P17A-OFFLINE-AUTHZ-TTL).
 * Evidence issuance / sync is WP-OFF-* — not implemented here.
 */
export const OFFLINE_AUTHZ_WINDOWS = {
  operationalCachedDataHours: 24,
  eligibleTransactionQueuingHours: 12,
  sensitiveBalancesHours: 4,
  profitAndSensitiveGovernance: 'ONLINE_ONLY',
} as const;
