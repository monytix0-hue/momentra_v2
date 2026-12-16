/**
 * Durable consumer deduplication against events.event_consumer_state.
 * Redis-only markers are forbidden for integrity; this table is authoritative.
 */
import type { PoolClient } from 'pg';

export type ConsumerStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'SKIPPED'
  | 'DEAD_LETTER';

export type ConsumerClaimResult =
  | { outcome: 'claimed'; attemptCount: number }
  | { outcome: 'already_succeeded'; attemptCount: number }
  | { outcome: 'in_flight'; attemptCount: number; status: ConsumerStatus };

/**
 * Atomically claim an event for a consumer.
 * First delivery inserts PROCESSING; identical redelivery of SUCCEEDED returns already_succeeded;
 * concurrent claim of PROCESSING returns in_flight.
 */
export async function claimConsumerEvent(
  client: PoolClient,
  consumerCode: string,
  domainEventId: string
): Promise<ConsumerClaimResult> {
  const existing = await client.query<{
    status: ConsumerStatus;
    attempt_count: number;
  }>(
    `SELECT status, attempt_count
     FROM events.event_consumer_state
     WHERE consumer_code = $1 AND domain_event_id = $2
     FOR UPDATE`,
    [consumerCode, domainEventId]
  );

  if (existing.rowCount && existing.rows[0]) {
    const row = existing.rows[0];
    if (row.status === 'SUCCEEDED' || row.status === 'SKIPPED') {
      return { outcome: 'already_succeeded', attemptCount: row.attempt_count };
    }
    if (row.status === 'PROCESSING') {
      return { outcome: 'in_flight', attemptCount: row.attempt_count, status: row.status };
    }
    const updated = await client.query<{ attempt_count: number }>(
      `UPDATE events.event_consumer_state
       SET status = 'PROCESSING',
           started_at = COALESCE(started_at, now()),
           completed_at = NULL,
           attempt_count = attempt_count + 1,
           last_error_code = NULL,
           last_error_message = NULL,
           updated_at = now()
       WHERE consumer_code = $1 AND domain_event_id = $2
       RETURNING attempt_count`,
      [consumerCode, domainEventId]
    );
    return { outcome: 'claimed', attemptCount: updated.rows[0]!.attempt_count };
  }

  const inserted = await client.query<{ attempt_count: number }>(
    `INSERT INTO events.event_consumer_state (
       consumer_code, domain_event_id, status, started_at, attempt_count
     ) VALUES ($1, $2, 'PROCESSING', now(), 1)
     ON CONFLICT (consumer_code, domain_event_id) DO NOTHING
     RETURNING attempt_count`,
    [consumerCode, domainEventId]
  );

  if (inserted.rowCount && inserted.rows[0]) {
    return { outcome: 'claimed', attemptCount: inserted.rows[0].attempt_count };
  }

  // Race: another transaction inserted first — re-read.
  return claimConsumerEvent(client, consumerCode, domainEventId);
}

/** Mark SUCCEEDED only after required consumer effects commit (same TX). */
export async function markConsumerSucceeded(
  client: PoolClient,
  consumerCode: string,
  domainEventId: string
): Promise<void> {
  await client.query(
    `UPDATE events.event_consumer_state
     SET status = 'SUCCEEDED',
         completed_at = now(),
         updated_at = now(),
         last_error_code = NULL,
         last_error_message = NULL
     WHERE consumer_code = $1 AND domain_event_id = $2`,
    [consumerCode, domainEventId]
  );
}

export async function markConsumerSkipped(
  client: PoolClient,
  consumerCode: string,
  domainEventId: string,
  reasonCode: string
): Promise<void> {
  await client.query(
    `UPDATE events.event_consumer_state
     SET status = 'SKIPPED',
         completed_at = now(),
         updated_at = now(),
         last_error_code = $3,
         last_error_message = $3
     WHERE consumer_code = $1 AND domain_event_id = $2`,
    [consumerCode, domainEventId, reasonCode.slice(0, 200)]
  );
}

export async function markConsumerFailed(
  client: PoolClient,
  consumerCode: string,
  domainEventId: string,
  errorCode: string,
  errorMessage: string,
  deadLetter = false
): Promise<void> {
  await client.query(
    `UPDATE events.event_consumer_state
     SET status = $4,
         completed_at = CASE WHEN $4 IN ('DEAD_LETTER', 'FAILED') THEN now() ELSE completed_at END,
         updated_at = now(),
         last_error_code = $3,
         last_error_message = $5
     WHERE consumer_code = $1 AND domain_event_id = $2`,
    [
      consumerCode,
      domainEventId,
      errorCode.slice(0, 64),
      deadLetter ? 'DEAD_LETTER' : 'FAILED',
      errorMessage.slice(0, 500),
    ]
  );
}

/**
 * Persist dead-letter row with redacted evidence only (no raw sensitive payloads).
 */
export async function recordConsumerDeadLetter(
  client: PoolClient,
  input: {
    outboxEventId: string;
    domainEventId: string;
    consumerCode: string;
    reasonCode: string;
    reasonMessage: string;
  }
): Promise<void> {
  await client.query(
    `INSERT INTO events.dead_letter_event (
       outbox_event_id, domain_event_id, consumer_code,
       reason_code, reason_message, status, first_failed_at
     ) VALUES ($1, $2, $3, $4, $5, 'OPEN', now())
     ON CONFLICT (outbox_event_id, consumer_code) DO UPDATE SET
       reason_code = EXCLUDED.reason_code,
       reason_message = EXCLUDED.reason_message,
       updated_at = now()`,
    [
      input.outboxEventId,
      input.domainEventId,
      input.consumerCode,
      input.reasonCode.slice(0, 64),
      input.reasonMessage.slice(0, 500),
    ]
  );
}
