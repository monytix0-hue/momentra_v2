/**
 * WP-P2.9 — Bounded Business consumer (durable dedupe + ordering + failure class).
 * Does not apply projections / finance / inventory. Effects = consumer_state (+ optional DLQ).
 */
import type { PoolClient } from 'pg';
import {
  claimConsumerEvent,
  markConsumerFailed,
  markConsumerSkipped,
  markConsumerSucceeded,
  recordConsumerDeadLetter,
} from '../../../platform/events/consumer-state';
import {
  classifyConsumerFailure,
  DEFAULT_CONSUMER_MAX_ATTEMPTS,
} from '../../../platform/events/failure-classification';
import { classifyAggregateOrder } from '../../../platform/events/ordering';
import { assertSupportedBizEventSchemaVersion } from './envelope';
import { BIZ_SERVICE_IDENTITY } from './activation';

export const BIZ_BOUNDED_CONSUMER_CODE = 'BIZ_BOUNDED_PROJECTION' as const;

export interface BizDomainEventRow {
  domain_event_id: string;
  event_name: string;
  event_version: number;
  aggregate_type: string;
  aggregate_id: string;
  aggregate_version: number | null;
  scope_type: string | null;
  scope_id: string | null;
  actor_user_id: string | null;
  metadata: Record<string, unknown> | null;
  payload: Record<string, unknown> | null;
}

export type BoundedConsumeResult =
  | { outcome: 'processed' }
  | { outcome: 'duplicate_skip' }
  | { outcome: 'deferred' }
  | { outcome: 'quarantined'; reason: string }
  | { outcome: 'failed'; retryable: boolean; errorCode: string }
  | { outcome: 'dead_letter'; errorCode: string }
  | { outcome: 'in_flight' };

async function loadAppliedAggregateVersion(
  client: PoolClient,
  consumerCode: string,
  aggregateType: string,
  aggregateId: string
): Promise<number | null> {
  const r = await client.query<{ max_v: string | null }>(
    `SELECT MAX(de.aggregate_version)::text AS max_v
     FROM events.event_consumer_state ecs
     JOIN events.domain_event de ON de.domain_event_id = ecs.domain_event_id
     WHERE ecs.consumer_code = $1
       AND ecs.status = 'SUCCEEDED'
       AND de.aggregate_type = $2
       AND de.aggregate_id = $3
       AND de.aggregate_version IS NOT NULL`,
    [consumerCode, aggregateType, aggregateId]
  );
  const raw = r.rows[0]?.max_v;
  if (raw == null) return null;
  return Number.parseInt(raw, 10);
}

/**
 * Process one BUSINESS domain event for the bounded consumer.
 * Caller supplies outboxEventId for DLQ linkage.
 */
export async function processBizBoundedEvent(
  client: PoolClient,
  event: BizDomainEventRow,
  outboxEventId: string,
  opts?: { consumerCode?: string; maxAttempts?: number }
): Promise<BoundedConsumeResult> {
  const consumerCode = opts?.consumerCode ?? BIZ_BOUNDED_CONSUMER_CODE;
  const maxAttempts = opts?.maxAttempts ?? DEFAULT_CONSUMER_MAX_ATTEMPTS;

  // Tenant scope: BUSINESS events must be COMPANY-scoped for foundation commands.
  if (event.scope_type && event.scope_type !== 'COMPANY' && event.scope_type !== 'MOMENT') {
    const classified = classifyConsumerFailure({ code: 'UNAUTHORIZED_TENANT_SCOPE' });
    await claimAndFail(client, consumerCode, event.domain_event_id, outboxEventId, classified, true);
    return { outcome: 'dead_letter', errorCode: classified.errorCode };
  }

  try {
    const schemaVersion =
      (event.metadata?.eventSchemaVersion as string | undefined) ??
      (event.event_version != null ? `1.0.0` : null);
    assertSupportedBizEventSchemaVersion(schemaVersion);
  } catch (e) {
    const classified = classifyConsumerFailure({
      code: (e as { code?: string }).code,
      message: String(e),
    });
    await claimAndFail(client, consumerCode, event.domain_event_id, outboxEventId, classified, true);
    return { outcome: 'dead_letter', errorCode: classified.errorCode };
  }

  const claim = await claimConsumerEvent(client, consumerCode, event.domain_event_id);
  if (claim.outcome === 'already_succeeded') {
    return { outcome: 'duplicate_skip' };
  }
  if (claim.outcome === 'in_flight') {
    return { outcome: 'in_flight' };
  }

  const applied = await loadAppliedAggregateVersion(
    client,
    consumerCode,
    event.aggregate_type,
    event.aggregate_id
  );
  const order = classifyAggregateOrder(applied, event.aggregate_version);

  if (order.action === 'SKIP_DUPLICATE') {
    await markConsumerSkipped(client, consumerCode, event.domain_event_id, order.reason);
    return { outcome: 'duplicate_skip' };
  }
  if (order.action === 'DEFER_RETRY') {
    // Release claim as FAILED retryable — do not dead-letter yet.
    await markConsumerFailed(
      client,
      consumerCode,
      event.domain_event_id,
      'ORDER_DEFER',
      order.reason,
      false
    );
    return { outcome: 'deferred' };
  }
  if (order.action === 'QUARANTINE') {
    await markConsumerFailed(
      client,
      consumerCode,
      event.domain_event_id,
      'ORDER_QUARANTINE',
      order.reason,
      true
    );
    await recordConsumerDeadLetter(client, {
      outboxEventId,
      domainEventId: event.domain_event_id,
      consumerCode,
      reasonCode: 'ORDER_QUARANTINE',
      reasonMessage: `${order.reason}; worker=${BIZ_SERVICE_IDENTITY}`,
    });
    return { outcome: 'quarantined', reason: order.reason };
  }

  // Bounded effect: durable success marker only (no projection rebuild in WP-P2.9).
  await markConsumerSucceeded(client, consumerCode, event.domain_event_id);
  return { outcome: 'processed' };
}

async function claimAndFail(
  client: PoolClient,
  consumerCode: string,
  domainEventId: string,
  outboxEventId: string,
  classified: { errorCode: string; retryable: boolean },
  forceDeadLetter: boolean
): Promise<void> {
  await claimConsumerEvent(client, consumerCode, domainEventId);
  const dead = forceDeadLetter || !classified.retryable;
  await markConsumerFailed(
    client,
    consumerCode,
    domainEventId,
    classified.errorCode,
    classified.errorCode,
    dead
  );
  if (dead) {
    await recordConsumerDeadLetter(client, {
      outboxEventId,
      domainEventId,
      consumerCode,
      reasonCode: classified.errorCode,
      reasonMessage: `${classified.errorCode}; worker=${BIZ_SERVICE_IDENTITY}`,
    });
  }
}

export async function loadDomainEvent(
  client: PoolClient,
  domainEventId: string
): Promise<BizDomainEventRow | null> {
  const r = await client.query<BizDomainEventRow & { aggregate_version: number | string | null }>(
    `SELECT domain_event_id, event_name, event_version, aggregate_type, aggregate_id,
            aggregate_version, scope_type, scope_id, actor_user_id, metadata, payload
     FROM events.domain_event WHERE domain_event_id = $1`,
    [domainEventId]
  );
  const row = r.rows[0];
  if (!row) return null;
  // pg returns BIGINT as string — coerce for ordering contracts.
  const raw: unknown = row.aggregate_version;
  let aggregateVersion: number | null = null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    aggregateVersion = raw;
  } else if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number.parseInt(raw, 10);
    aggregateVersion = Number.isFinite(parsed) ? parsed : null;
  }
  return {
    ...row,
    aggregate_version:
      aggregateVersion != null && Number.isFinite(aggregateVersion) ? aggregateVersion : null,
  };
}

/** Exhaustion helper for tests / operator tooling (no unrestricted replay). */
export function shouldDeadLetterAfterAttempts(attemptCount: number, maxAttempts = DEFAULT_CONSUMER_MAX_ATTEMPTS): boolean {
  return attemptCount >= maxAttempts;
}
