import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';

export interface DomainEventInput {
  eventName: string;
  domainCode: string;
  aggregateType: string;
  aggregateId: string;
  scopeType?: string;
  scopeId?: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  /** Optional aggregate monotonic version (ordering contracts). */
  aggregateVersion?: number | null;
  causationId?: string | null;
  dedupeKey?: string | null;
  eventVersion?: number;
  /** Extra durable envelope metadata (canonical type, schema version, etc.). */
  metadata?: Record<string, unknown>;
  /**
   * Outbox topic override. Must satisfy events.outbox_event topic CHECK
   * (`^[A-Z][A-Z0-9_.-]*$`). Defaults to `eventName.toUpperCase()`.
   */
  topicCode?: string;
  /** Outbox partition key override. Defaults to scopeId ?? actor userId. */
  partitionKey?: string;
}

export interface CommandSideEffectsInput extends DomainEventInput {
  auditActionCode: string;
  auditResourceType: string;
  auditResourceId: string;
  afterSnapshot: unknown;
  /** When set, also inserts one moment-scoped recent_activity row. */
  activity?: {
    domainCode: string;
    momentId: string;
    activityCode: string;
    title: string;
    payload: Record<string, unknown>;
  };
}

function resolveTopicCode(input: DomainEventInput): string {
  return (input.topicCode ?? input.eventName).toUpperCase();
}

function resolvePartitionKey(ctx: RequestContext, input: DomainEventInput): string {
  return input.partitionKey ?? input.scopeId ?? ctx.userId;
}

/** Event + outbox in one RTT (CTE). */
export async function insertDomainEventAndOutbox(
  client: PoolClient,
  ctx: RequestContext,
  input: DomainEventInput
): Promise<{ domainEventId: string; outboxEventId: string }> {
  const correlationId = ctx.correlationId || randomUUID();
  const result = await client.query<{ domain_event_id: string; outbox_event_id: string }>(
    `WITH ev AS (
       INSERT INTO events.domain_event (
         event_name, domain_code, aggregate_type, aggregate_id,
         aggregate_version, scope_type, scope_id, actor_user_id, correlation_id,
         causation_id, idempotency_key, dedupe_key, event_version, payload, metadata
       ) VALUES (
         $1, $2, $3, $4,
         $5, $6, $7, $8, $9,
         $10, $11, $12, $13, $14::jsonb, $15::jsonb
       )
       RETURNING domain_event_id
     ),
     ob AS (
       INSERT INTO events.outbox_event (domain_event_id, topic_code, partition_key)
       SELECT domain_event_id, $16, $17 FROM ev
       RETURNING outbox_event_id, domain_event_id
     )
     SELECT domain_event_id, outbox_event_id FROM ob`,
    [
      input.eventName,
      input.domainCode,
      input.aggregateType,
      input.aggregateId,
      input.aggregateVersion ?? null,
      input.scopeType ?? 'USER',
      input.scopeId ?? ctx.userId,
      ctx.userId,
      correlationId,
      input.causationId ?? null,
      input.idempotencyKey ?? null,
      input.dedupeKey ?? null,
      input.eventVersion ?? 1,
      JSON.stringify(input.payload),
      JSON.stringify(input.metadata ?? {}),
      resolveTopicCode(input),
      resolvePartitionKey(ctx, input),
    ]
  );

  return {
    domainEventId: result.rows[0]!.domain_event_id,
    outboxEventId: result.rows[0]!.outbox_event_id,
  };
}

/**
 * Event + outbox + audit (+ optional activity) in one RTT.
 * Preserves transaction semantics — all statements run on the caller's client.
 */
export async function recordCommandSideEffects(
  client: PoolClient,
  ctx: RequestContext,
  input: CommandSideEffectsInput
): Promise<{ domainEventId: string; outboxEventId: string }> {
  const correlationId = ctx.correlationId || randomUUID();
  const hasActivity = Boolean(input.activity);
  const result = await client.query<{ domain_event_id: string; outbox_event_id: string }>(
    `WITH ev AS (
       INSERT INTO events.domain_event (
         event_name, domain_code, aggregate_type, aggregate_id,
         aggregate_version, scope_type, scope_id, actor_user_id, correlation_id,
         causation_id, idempotency_key, dedupe_key, event_version, payload, metadata
       ) VALUES (
         $1, $2, $3, $4,
         $5, $6, $7, $8, $9,
         $10, $11, $12, $13, $14::jsonb, $15::jsonb
       )
       RETURNING domain_event_id
     ),
     ob AS (
       INSERT INTO events.outbox_event (domain_event_id, topic_code, partition_key)
       SELECT domain_event_id, $16, $17 FROM ev
       RETURNING outbox_event_id, domain_event_id
     ),
     aud AS (
       INSERT INTO audit.audit_record (
         actor_type, actor_user_id, action_code, resource_type, resource_id,
         scope_type, scope_id, domain_event_id, correlation_id, outcome,
         after_snapshot, snapshot_schema_version
       )
       SELECT 'USER', $8, $18, $19, $20, 'USER', $8, domain_event_id, $9, 'SUCCEEDED', $21::jsonb, 1
       FROM ev
     ),
     act AS (
       INSERT INTO projection.recent_activity (
         user_id, source_event_id, domain_code, scope_type, scope_id,
         activity_code, title, occurred_at, activity_payload, projection_version
       )
       SELECT $8, domain_event_id, $22, 'MOMENT', $23::uuid, $24, $25, now(), $26::jsonb, 1
       FROM ev
       WHERE $27::boolean
       ON CONFLICT (user_id, source_event_id) DO NOTHING
     )
     SELECT domain_event_id, outbox_event_id FROM ob`,
    [
      input.eventName,
      input.domainCode,
      input.aggregateType,
      input.aggregateId,
      input.aggregateVersion ?? null,
      input.scopeType ?? 'USER',
      input.scopeId ?? ctx.userId,
      ctx.userId,
      correlationId,
      input.causationId ?? null,
      input.idempotencyKey ?? null,
      input.dedupeKey ?? null,
      input.eventVersion ?? 1,
      JSON.stringify(input.payload),
      JSON.stringify(input.metadata ?? {}),
      resolveTopicCode(input),
      resolvePartitionKey(ctx, input),
      input.auditActionCode,
      input.auditResourceType,
      input.auditResourceId,
      JSON.stringify(input.afterSnapshot),
      input.activity?.domainCode ?? 'GROUP',
      input.activity?.momentId ?? ctx.userId,
      input.activity?.activityCode ?? '',
      input.activity?.title ?? '',
      JSON.stringify(input.activity?.payload ?? {}),
      hasActivity,
    ]
  );

  return {
    domainEventId: result.rows[0]!.domain_event_id,
    outboxEventId: result.rows[0]!.outbox_event_id,
  };
}

export async function insertAudit(
  client: PoolClient,
  ctx: RequestContext,
  actionCode: string,
  resourceType: string,
  resourceId: string,
  domainEventId: string,
  afterSnapshot: unknown
): Promise<void> {
  await client.query(
    `INSERT INTO audit.audit_record (
       actor_type, actor_user_id, action_code, resource_type, resource_id,
       scope_type, scope_id, domain_event_id, correlation_id, outcome,
       after_snapshot, snapshot_schema_version
     ) VALUES ('USER', $1, $2, $3, $4, 'USER', $1, $5, $6, 'SUCCEEDED', $7::jsonb, 1)`,
    [
      ctx.userId,
      actionCode,
      resourceType,
      resourceId,
      domainEventId,
      ctx.correlationId,
      JSON.stringify(afterSnapshot),
    ]
  );
}
