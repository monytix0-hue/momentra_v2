import type { Pool } from 'pg';
import type { DerivedNotificationSignal } from './types';

/**
 * P0-B: Business derived notification signals isolated.
 * Shared scheduler still invokes this evaluator; returns no signals (no purge).
 */
export async function evaluateBusinessSignals(_pool: Pool): Promise<DerivedNotificationSignal[]> {
  return [];
}
