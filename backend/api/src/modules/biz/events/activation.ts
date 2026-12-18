/**
 * WP-P2.9 — Worker / scheduler activation gates.
 * Production Business workers and schedulers remain disabled by default.
 */

export const BIZ_SERVICE_IDENTITY = 'momentra-biz-worker' as const;

/** Production authorization for Business outbox consumers (default: off). */
export function isBizWorkersProductionEnabled(): boolean {
  return process.env.BIZ_WORKERS_PRODUCTION_ENABLED === '1';
}

/** Isolated test consumer only — never implies production authorization. */
export function isBizOutboxTestConsumerEnabled(): boolean {
  return process.env.BIZ_OUTBOX_TEST_CONSUMER === '1';
}

export function isBizSchedulersEnabled(): boolean {
  return process.env.BIZ_SCHEDULERS_ENABLED === '1';
}

export function assertBizWorkerMayRun(mode: 'production' | 'test'): void {
  if (mode === 'production' && !isBizWorkersProductionEnabled()) {
    throw new Error('BIZ_WORKERS_PRODUCTION_ENABLED is not set — production biz workers blocked');
  }
  if (mode === 'test' && !isBizOutboxTestConsumerEnabled()) {
    throw new Error('BIZ_OUTBOX_TEST_CONSUMER is not set — test biz consumer blocked');
  }
}

export function bizWorkerActivationStatus() {
  return {
    serviceIdentity: BIZ_SERVICE_IDENTITY,
    productionWorkersEnabled: isBizWorkersProductionEnabled(),
    testConsumerEnabled: isBizOutboxTestConsumerEnabled(),
    schedulersEnabled: isBizSchedulersEnabled(),
    productionAuthorized: false,
    note: 'REL-PROD-HOLD-01 OPEN — local success does not authorize production activation',
  };
}
