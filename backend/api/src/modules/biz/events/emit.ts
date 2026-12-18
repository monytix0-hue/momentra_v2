/**
 * WP-P2.9 — Biz-aware side-effect emitter on shared platform outbox.
 * Reuses recordCommandSideEffects; does not introduce a second bus.
 */
import type { PoolClient } from 'pg';
import {
  recordCommandSideEffects,
  type CommandSideEffectsInput,
} from '../../../platform/events/outbox';
import type { RequestContext } from '../../../platform/request-context/context';
import { buildBizEventEnvelope, bizEnvelopeMetadata } from './envelope';
import { bizTopicCodeForEventName } from './registry';

export interface BizSideEffectsInput extends Omit<CommandSideEffectsInput, 'metadata' | 'topicCode' | 'partitionKey'> {
  /** Persistent command id for envelope commandId (freeze required). */
  commandId: string;
  /** Tenant company id (envelope + partition). */
  companyId: string;
  momentId?: string | null;
  /** Defaults to payload.version or 1. */
  aggregateVersion?: number;
}

/**
 * Persist domain event + outbox + audit with canonical envelope metadata.
 * Topic uses BIZ.V1.* uppercase form when freeze-registered.
 */
export async function recordBizCommandSideEffects(
  client: PoolClient,
  ctx: RequestContext,
  input: BizSideEffectsInput
): Promise<{ domainEventId: string; outboxEventId: string }> {
  const aggregateVersion =
    input.aggregateVersion ??
    (typeof input.payload?.version === 'number' ? input.payload.version : 1);

  const momentId =
    input.momentId !== undefined
      ? input.momentId
      : ((input.payload?.momentId as string | null | undefined) ?? null);

  const envelope = buildBizEventEnvelope(ctx, {
    eventName: input.eventName,
    companyId: input.companyId,
    momentId,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    aggregateVersion,
    commandId: input.commandId,
    causationId: input.causationId,
    payload: input.payload,
  });

  return recordCommandSideEffects(client, ctx, {
    ...input,
    aggregateVersion,
    scopeType: input.scopeType ?? 'COMPANY',
    scopeId: input.scopeId ?? input.companyId,
    payload: {
      ...input.payload,
      companyId: input.companyId,
      ...(momentId !== undefined ? { momentId } : {}),
    },
    metadata: bizEnvelopeMetadata(envelope),
    topicCode: bizTopicCodeForEventName(input.eventName),
    partitionKey: input.companyId,
  });
}
