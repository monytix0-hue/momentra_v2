/**
 * Aggregate-version ordering semantics (no global event order).
 * Canonical outcomes: process, skip duplicate, defer/retry, quarantine.
 */

export type AggregateOrderDecision =
  | { action: 'PROCESS'; reason: 'expected_next' | 'first_or_unversioned' }
  | { action: 'SKIP_DUPLICATE'; reason: 'duplicate_version' }
  | { action: 'DEFER_RETRY'; reason: 'future_version_gap' | 'out_of_order_newer_gap' }
  | { action: 'QUARANTINE'; reason: 'older_than_applied' | 'invalid_version' };

/**
 * @param appliedVersion Highest aggregate version already successfully applied by this consumer
 *                       (null if none).
 * @param eventVersion   Aggregate version on the incoming event (null/undefined = unversioned).
 */
export function classifyAggregateOrder(
  appliedVersion: number | null | undefined,
  eventVersion: number | null | undefined
): AggregateOrderDecision {
  if (eventVersion == null) {
    return { action: 'PROCESS', reason: 'first_or_unversioned' };
  }
  if (!Number.isInteger(eventVersion) || eventVersion <= 0) {
    return { action: 'QUARANTINE', reason: 'invalid_version' };
  }
  if (appliedVersion == null) {
    // First versioned event for aggregate — accept any positive version (no silent discard).
    // Gaps are deferred only when we already have a watermark.
    return { action: 'PROCESS', reason: 'first_or_unversioned' };
  }
  if (eventVersion === appliedVersion) {
    return { action: 'SKIP_DUPLICATE', reason: 'duplicate_version' };
  }
  if (eventVersion === appliedVersion + 1) {
    return { action: 'PROCESS', reason: 'expected_next' };
  }
  if (eventVersion < appliedVersion) {
    return { action: 'QUARANTINE', reason: 'older_than_applied' };
  }
  // eventVersion > appliedVersion + 1 → gap / out-of-order newer
  return { action: 'DEFER_RETRY', reason: 'future_version_gap' };
}
