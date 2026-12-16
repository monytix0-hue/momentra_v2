export {
  BIZ_EVENT_SCHEMA_VERSION,
  BIZ_ENVELOPE_DOMAIN,
  BIZ_FOUNDATION_EVENT_DEFINITIONS,
  bizFoundationEventInventory,
  bizTopicCodeForEventName,
  bizCanonicalEventType,
  resolveBizEventDefinition,
  isBizV1Namespace,
} from './registry';
export type { BizEventDefinition, BizEventFamily } from './registry';

export {
  buildBizEventEnvelope,
  bizEnvelopeMetadata,
  assertSupportedBizEventSchemaVersion,
} from './envelope';
export type { BizEnvelopeInput, BizEventEnvelope } from './envelope';

export { recordBizCommandSideEffects } from './emit';
export type { BizSideEffectsInput } from './emit';

export {
  BIZ_SERVICE_IDENTITY,
  isBizWorkersProductionEnabled,
  isBizOutboxTestConsumerEnabled,
  isBizSchedulersEnabled,
  assertBizWorkerMayRun,
  bizWorkerActivationStatus,
} from './activation';

export {
  BIZ_BOUNDED_CONSUMER_CODE,
  processBizBoundedEvent,
  loadDomainEvent,
  shouldDeadLetterAfterAttempts,
} from './bounded-consumer';
export type { BizDomainEventRow, BoundedConsumeResult } from './bounded-consumer';

export { collectBizOutboxObservability } from './observability';
export type { BizOutboxObservabilitySnapshot } from './observability';
