import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import {
  assertGovernanceAllowed,
  assertGroupPeopleManageAllowed,
  assertPollCloseAllowed,
  canClosePoll,
} from '../governance/resolver';
import {
  assertCallerIsOrganizer,
  assertGroupMember,
  assertParticipantsOnMoment,
  listOtherMemberUserIds,
} from './group-membership';
import { insertDomainEventAndOutbox, recordCommandSideEffects } from '../../platform/events/outbox';
import { emitLeanBusinessEvent, loadMomentTaxonomy } from '../analytics/lean-events';
import { z } from 'zod';
import { travelCurrencyCodeSchema, optionalTravelCurrencyCodeSchema } from '../finance/travel-currencies';

export const participantSchema = z
  .object({
    userId: z.string().uuid().optional(),
    displayName: z.string().max(200).optional(),
    email: z.string().max(200).nullish(),
    phone: z.string().max(40).nullish(),
    roleCode: z
      .enum(['ORGANIZER', 'CO_ORGANIZER', 'PARTICIPANT', 'RESIDENT', 'CONTRIBUTOR', 'OBSERVER'])
      .default('PARTICIPANT'),
  })
  .strict();

export const pollSchema = z
  .object({
    question: z.string().min(1).max(1000),
    options: z.array(z.string().min(1).max(500)).min(2).max(20),
    // Offset ISO / Gson null — see clientIsoDatetime notes in group-collab-commands.
    closesAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' })
      .nullish(),
    pollType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'YES_NO']).nullish(),
    asDraft: z.boolean().optional(),
  })
  .strict();

async function assertMomentAccess(client: PoolClient, ctx: RequestContext, momentId: string): Promise<{
  domainCode: 'GROUP' | 'BUSINESS' | 'PERSONAL';
  companyId: string | null;
}> {
  const row = await client.query<{ domain_code: string; company_id: string | null }>(
    `SELECT m.domain_code,
            bmc.company_id
     FROM core.moment m
     LEFT JOIN business.business_moment_context bmc ON bmc.moment_id = m.moment_id
     LEFT JOIN personal.personal_moment_context pmc ON pmc.moment_id = m.moment_id AND pmc.user_id = $2
     LEFT JOIN collaboration.moment_participant mp ON mp.moment_id = m.moment_id AND mp.user_id = $2
     LEFT JOIN business.company_membership cm
       ON cm.company_id = bmc.company_id AND cm.user_id = $2 AND cm.status = 'ACTIVE'
     WHERE m.moment_id = $1
       AND (
         pmc.user_id IS NOT NULL
         OR mp.participant_id IS NOT NULL
         OR m.created_by_user_id = $2
         OR (m.domain_code = 'BUSINESS' AND cm.company_membership_id IS NOT NULL)
       )`,
    [momentId, ctx.userId]
  );
  if (!row.rows[0]) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Not permitted for this moment.', 403);
  }
  return {
    domainCode: row.rows[0].domain_code as 'GROUP' | 'BUSINESS' | 'PERSONAL',
    companyId: row.rows[0].company_id,
  };
}

export async function addParticipant(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof participantSchema>
): Promise<{ participantId: string; momentId: string }> {
  const isGuest = Boolean(body.displayName?.trim()) && !body.userId;

  if (isGuest) {
    const me = await assertGroupMember(client, ctx, momentId);
    assertCallerIsOrganizer(me);

    const displayName = body.displayName!.trim();
    const party = await client.query<{ external_party_id: string }>(
      `INSERT INTO core.external_party (party_type, display_name, status)
       VALUES ('PERSON', $1, 'ACTIVE')
       RETURNING external_party_id`,
      [displayName]
    );
    // ACTIVE so guests appear in expense paid-by / split pickers.
    const inserted = await client.query<{ participant_id: string }>(
      `INSERT INTO collaboration.moment_participant (
         moment_id, external_party_id, participant_role, status, invited_at, joined_at, version, metadata
       ) VALUES ($1, $2, 'OBSERVER', 'ACTIVE', now(), now(), 1, $3::jsonb)
       RETURNING participant_id`,
      [
        momentId,
        party.rows[0]!.external_party_id,
        JSON.stringify({
          displayName,
          email: body.email ?? null,
          phone: body.phone ?? null,
          guest: true,
        }),
      ]
    );
    const tax = await loadMomentTaxonomy(client, momentId);
    await emitLeanBusinessEvent(client, ctx, {
      eventName: 'participant_invited',
      momentId,
      momentDomain: tax?.domain ?? 'group',
      momentCategory: tax?.category,
      momentType: tax?.type,
      properties: {
        invite_id: inserted.rows[0]!.participant_id,
        invite_channel: 'in_app',
        invitee_user_status: 'external',
        invited_role: 'OBSERVER',
        is_guest: true,
      },
    });
    return { participantId: inserted.rows[0]!.participant_id, momentId };
  }

  await assertGroupPeopleManageAllowed(client, ctx, momentId);

  const targetUserId = body.userId ?? ctx.userId;
  const inserted = await client.query<{ participant_id: string }>(
    `INSERT INTO collaboration.moment_participant (
       moment_id, user_id, participant_role, status, joined_at, version
     ) VALUES ($1, $2, $3, 'ACTIVE', now(), 1)
     ON CONFLICT DO NOTHING
     RETURNING participant_id`,
    [momentId, targetUserId, body.roleCode]
  );
  if (!inserted.rows[0]) {
    const existing = await client.query<{ participant_id: string }>(
      `SELECT participant_id FROM collaboration.moment_participant WHERE moment_id = $1 AND user_id = $2 LIMIT 1`,
      [momentId, targetUserId]
    );
    return { participantId: existing.rows[0]!.participant_id, momentId };
  }
  const tax = await loadMomentTaxonomy(client, momentId);
  await emitLeanBusinessEvent(client, ctx, {
    eventName: 'participant_joined',
    momentId,
    momentDomain: tax?.domain ?? 'group',
    momentCategory: tax?.category,
    momentType: tax?.type,
    userId: targetUserId,
    properties: {
      participant_role: body.roleCode,
      join_source: 'add_participant',
      was_existing_user: true,
    },
  });
  return { participantId: inserted.rows[0].participant_id, momentId };
}

export async function createPoll(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof pollSchema>
): Promise<{ pollId: string; momentId: string; question: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'POLL_CREATE', resourceType: 'POLL', momentId });
  const scope = await assertMomentAccess(client, ctx, momentId);
  const domainCode = scope.domainCode === 'BUSINESS' ? 'BUSINESS' : 'GROUP';

  const pollType = body.pollType ?? 'SINGLE_CHOICE';
  const status = body.asDraft ? 'DRAFT' : 'OPEN';
  const pollInsert = await client.query<{ poll_id: string }>(
    `INSERT INTO shared.poll (
       moment_id, domain_code, company_id, question, poll_type, closes_at, status, created_by_user_id
     ) VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7, $8)
     RETURNING poll_id`,
    [momentId, domainCode, scope.companyId, body.question, pollType, body.closesAt ?? null, status, ctx.userId]
  );
  const pollId = pollInsert.rows[0]!.poll_id;

  for (let i = 0; i < body.options.length; i++) {
    await client.query(
      `INSERT INTO shared.poll_option (poll_id, option_text, sort_order) VALUES ($1, $2, $3)`,
      [pollId, body.options[i], i]
    );
  }

  await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PollCreated',
    domainCode,
    aggregateType: 'POLL',
    aggregateId: pollId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      pollId,
      momentId,
      question: body.question,
      asDraft: status === 'DRAFT',
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
  });

  return { pollId, momentId, question: body.question };
}

export const votePollSchema = z
  .object({
    pollOptionId: z.string().uuid(),
  })
  .strict();

export async function getPollById(
  client: PoolClient,
  ctx: RequestContext,
  pollId: string
): Promise<{
  pollId: string;
  momentId: string;
  question: string;
  status: string;
  pollType: string;
  closesAt: string | null;
  createdAt: string;
  createdByUserId: string;
  canClose: boolean;
  options: Array<{
    pollOptionId: string;
    text: string;
    sortOrder: number;
    voteCount: number;
    votedByMe: boolean;
  }>;
}> {
  const poll = await client.query<{
    poll_id: string;
    moment_id: string;
    question: string;
    status: string;
    poll_type: string;
    closes_at: Date | null;
    created_at: Date;
    created_by_user_id: string;
  }>(
    `SELECT poll_id, moment_id, question, status, poll_type, closes_at, created_at, created_by_user_id
     FROM shared.poll WHERE poll_id = $1`,
    [pollId]
  );
  if (!poll.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Poll not found', 404);
  }
  const row = poll.rows[0];
  await assertMomentAccess(client, ctx, row.moment_id);

  const opts = await client.query<{
    poll_option_id: string;
    option_text: string;
    sort_order: number;
  }>(
    `SELECT poll_option_id, option_text, sort_order
     FROM shared.poll_option WHERE poll_id = $1 ORDER BY sort_order ASC`,
    [pollId]
  );

  const voteCounts = await client.query<{ poll_option_id: string; n: string }>(
    `SELECT poll_option_id, COUNT(*)::text AS n
     FROM shared.poll_vote WHERE poll_id = $1 GROUP BY poll_option_id`,
    [pollId]
  );
  const countMap = new Map(voteCounts.rows.map((v) => [v.poll_option_id, Number(v.n)]));

  const myVotes = await client.query<{ poll_option_id: string }>(
    `SELECT poll_option_id FROM shared.poll_vote WHERE poll_id = $1 AND voter_user_id = $2`,
    [pollId, ctx.userId]
  );
  const mySet = new Set(myVotes.rows.map((v) => v.poll_option_id));

  const allowedToClose = await canClosePoll(client, ctx, row.moment_id, row.created_by_user_id);

  return {
    pollId: row.poll_id,
    momentId: row.moment_id,
    question: row.question,
    status: row.status,
    pollType: row.poll_type,
    closesAt: row.closes_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    createdByUserId: row.created_by_user_id,
    canClose: row.status === 'OPEN' && allowedToClose,
    options: opts.rows.map((o) => ({
      pollOptionId: o.poll_option_id,
      text: o.option_text,
      sortOrder: o.sort_order,
      voteCount: countMap.get(o.poll_option_id) ?? 0,
      votedByMe: mySet.has(o.poll_option_id),
    })),
  };
}

export async function votePoll(
  client: PoolClient,
  ctx: RequestContext,
  pollId: string,
  body: z.infer<typeof votePollSchema>
): Promise<{ pollId: string; pollOptionId: string; momentId: string }> {
  const poll = await client.query<{ moment_id: string; status: string; closes_at: Date | null }>(
    `SELECT moment_id, status, closes_at FROM shared.poll WHERE poll_id = $1`,
    [pollId]
  );
  if (!poll.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Poll not found', 404);
  }
  const { moment_id: momentId, status, closes_at: closesAt } = poll.rows[0];
  await assertGovernanceAllowed(client, ctx, { actionCode: 'POLL_VOTE', resourceType: 'POLL', momentId });
  await assertMomentAccess(client, ctx, momentId);

  if (status !== 'OPEN') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Poll is closed', 409);
  }
  if (closesAt && closesAt.getTime() <= Date.now()) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Poll voting period has ended', 409);
  }

  const option = await client.query<{ poll_option_id: string }>(
    `SELECT poll_option_id FROM shared.poll_option WHERE poll_option_id = $1 AND poll_id = $2`,
    [body.pollOptionId, pollId]
  );
  if (!option.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid poll option', 400);
  }

  await client.query(
    `INSERT INTO shared.poll_vote (poll_id, poll_option_id, moment_id, voter_user_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (poll_option_id, voter_user_id) DO NOTHING`,
    [pollId, body.pollOptionId, momentId, ctx.userId]
  );

  await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PollVoted',
    domainCode: 'GROUP',
    aggregateType: 'POLL',
    aggregateId: pollId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      pollId,
      pollOptionId: body.pollOptionId,
      momentId,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
  });

  return { pollId, pollOptionId: body.pollOptionId, momentId };
}

export async function closePoll(
  client: PoolClient,
  ctx: RequestContext,
  pollId: string
): Promise<{ pollId: string; momentId: string; status: string }> {
  const poll = await client.query<{ moment_id: string; status: string; created_by_user_id: string }>(
    `SELECT moment_id, status, created_by_user_id FROM shared.poll WHERE poll_id = $1`,
    [pollId]
  );
  if (!poll.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Poll not found', 404);
  }
  const { moment_id: momentId, status, created_by_user_id: createdByUserId } = poll.rows[0];
  await assertGovernanceAllowed(client, ctx, { actionCode: 'POLL_CLOSE', resourceType: 'POLL', momentId });
  await assertMomentAccess(client, ctx, momentId);

  if (status === 'CLOSED') {
    return { pollId, momentId, status: 'CLOSED' };
  }
  if (status !== 'OPEN') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Poll cannot be closed', 409);
  }
  await assertPollCloseAllowed(client, ctx, momentId, createdByUserId);

  await client.query(
    `UPDATE shared.poll SET status = 'CLOSED', updated_at = now() WHERE poll_id = $1`,
    [pollId]
  );

  await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PollClosed',
    domainCode: 'GROUP',
    aggregateType: 'POLL',
    aggregateId: pollId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      pollId,
      momentId,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
  });

  return { pollId, momentId, status: 'CLOSED' };
}

export async function createPlanningItem(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    title: string;
    dueAt?: string | null;
    categoryCode?: string | null;
    location?: string | null;
    priorityCode?: string | null;
    description?: string | null;
    asDraft?: boolean;
    packingScope?: 'PERSONAL' | 'SHARED' | null;
    assignedParticipantId?: string | null;
    quantity?: number | null;
  }
): Promise<{ planningItemId: string; momentId: string; status: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'PLANNING_ITEM_CREATE', resourceType: 'PLANNING_ITEM', momentId });
  if (body.assignedParticipantId) {
    await assertParticipantsOnMoment(client, momentId, [body.assignedParticipantId]);
  }
  const status = body.asDraft ? 'DRAFT' : 'OPEN';
  const r = await client.query<{ planning_item_id: string }>(
    `INSERT INTO collaboration.planning_item (
       moment_id, title, description, due_at, status, category_code, location, priority_code,
       packing_scope, assigned_participant_id, quantity
     )
     VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, $8, $9, $10, $11)
     RETURNING planning_item_id`,
    [
      momentId,
      body.title,
      body.description ?? null,
      body.dueAt ?? null,
      status,
      body.categoryCode ?? null,
      body.location ?? null,
      body.priorityCode ?? null,
      body.packingScope ?? null,
      body.assignedParticipantId ?? null,
      body.quantity ?? 1,
    ]
  );
  return { planningItemId: r.rows[0]!.planning_item_id, momentId, status };
}

export async function updatePlanningItem(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  planningItemId: string,
  body: {
    title: string;
    dueAt?: string | null;
    categoryCode?: string | null;
    location?: string | null;
    priorityCode?: string | null;
    description?: string | null;
    asDraft?: boolean;
    status?: string | null;
    packingScope?: 'PERSONAL' | 'SHARED' | null;
    assignedParticipantId?: string | null;
    quantity?: number | null;
  }
): Promise<{
  planningItemId: string;
  momentId: string;
  status: string;
  title: string;
  categoryCode: string | null;
}> {
  // Same people who can create can update — no separate UPDATE capability seed yet.
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'PLANNING_ITEM_CREATE',
    resourceType: 'PLANNING_ITEM',
    momentId,
  });
  const existing = await client.query<{
    planning_item_id: string;
    status: string;
    category_code: string | null;
  }>(
    `SELECT planning_item_id, status, category_code
     FROM collaboration.planning_item
     WHERE planning_item_id = $1 AND moment_id = $2`,
    [planningItemId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Planning item not found.', 404);
  }
  let status = body.status ?? existing.rows[0].status;
  if (body.asDraft === true) status = 'DRAFT';
  else if (body.asDraft === false && status === 'DRAFT') status = 'OPEN';

  const categoryCode = body.categoryCode ?? existing.rows[0].category_code ?? null;
  if (body.assignedParticipantId) {
    await assertParticipantsOnMoment(client, momentId, [body.assignedParticipantId]);
  }

  const r = await client.query<{
    planning_item_id: string;
    status: string;
    title: string;
    category_code: string | null;
  }>(
    `UPDATE collaboration.planning_item
     SET title = $3,
         description = $4,
         due_at = $5::timestamptz,
         status = $6,
         category_code = $7,
         location = $8,
         priority_code = $9,
         packing_scope = COALESCE($10, packing_scope),
         assigned_participant_id = CASE WHEN $11::boolean THEN $12::uuid ELSE assigned_participant_id END,
         quantity = COALESCE($13, quantity),
         updated_at = now(),
         version = version + 1
     WHERE planning_item_id = $1 AND moment_id = $2
     RETURNING planning_item_id, status, title, category_code`,
    [
      planningItemId,
      momentId,
      body.title,
      body.description ?? null,
      body.dueAt ?? null,
      status,
      categoryCode,
      body.location ?? null,
      body.priorityCode ?? null,
      body.packingScope ?? null,
      body.assignedParticipantId !== undefined,
      body.assignedParticipantId ?? null,
      body.quantity ?? null,
    ]
  );
  return {
    planningItemId: r.rows[0]!.planning_item_id,
    momentId,
    status: r.rows[0]!.status,
    title: r.rows[0]!.title,
    categoryCode: r.rows[0]!.category_code,
  };
}

/** Hard-delete a planning item for this moment only (seed catalog is client-side and untouched). */
export async function deletePlanningItem(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  planningItemId: string
): Promise<{
  planningItemId: string;
  momentId: string;
  title: string;
  categoryCode: string | null;
  /** True when the row was already gone (idempotent DELETE). */
  alreadyDeleted?: boolean;
}> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'PLANNING_ITEM_CREATE',
    resourceType: 'PLANNING_ITEM',
    momentId,
  });
  const existing = await client.query<{
    planning_item_id: string;
    title: string;
    category_code: string | null;
  }>(
    `SELECT planning_item_id, title, category_code
     FROM collaboration.planning_item
     WHERE planning_item_id = $1 AND moment_id = $2`,
    [planningItemId, momentId]
  );
  if (!existing.rows[0]) {
    // Idempotent: UI may still show a stale life/facet row after a prior delete.
    return {
      planningItemId,
      momentId,
      title: '',
      categoryCode: null,
      alreadyDeleted: true,
    };
  }
  await client.query(
    `DELETE FROM collaboration.planning_item
     WHERE planning_item_id = $1 AND moment_id = $2`,
    [planningItemId, momentId]
  );
  return {
    planningItemId: existing.rows[0].planning_item_id,
    momentId,
    title: existing.rows[0].title,
    categoryCode: existing.rows[0].category_code,
  };
}

export type CreateBookingInput = {
  title: string;
  bookingType?: 'HOTEL' | 'FLIGHT' | 'TRANSPORT' | 'ACTIVITY' | 'RESTAURANT' | 'OTHER';
  referenceCode?: string | null;
  amount?: string | null;
  currencyCode?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  bookedAt?: string | null;
  status?: string | null;
  bookedByParticipantId?: string | null;
  paidByParticipantId?: string | null;
  placeIds?: string[];
  stays?: Array<{
    hotelName: string;
    referenceCode?: string | null;
    amount?: string | null;
    currencyCode?: string | null;
    startAt?: string | null;
    endAt?: string | null;
  }>;
  flightSegments?: Array<{
    legLabel?: 'OUTBOUND' | 'RETURN' | 'CONNECTING' | 'OTHER';
    airline?: string | null;
    flightNumber?: string | null;
    originCode?: string | null;
    destinationCode?: string | null;
    seatClass?: string | null;
    seatNumber?: string | null;
    departAt?: string | null;
    arriveAt?: string | null;
  }>;
  linkExpense?: boolean;
  splitStrategy?: 'EQUAL' | 'PERCENTAGE' | 'EXACT' | 'SHARES' | 'POOLED';
  splitInputs?: Array<{
    participantId: string;
    amount?: string | null;
    percent?: string | null;
    shares?: number | null;
  }>;
  /** @deprecated Prefer linkExpense + splitStrategy + splitInputs */
  equalSplit?: boolean;
  /** @deprecated Prefer splitInputs */
  splitParticipantIds?: string[];
  attachmentUploadIds?: string[];
  asDraft?: boolean;
};

export async function createBooking(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: CreateBookingInput
): Promise<{
  bookingId: string;
  momentId: string;
  status: string;
  linkedExpenseId?: string | null;
}> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'BOOKING_CREATE', resourceType: 'BOOKING', momentId });

  const bookingType = body.bookingType ?? 'OTHER';
  const stays = body.stays ?? [];
  const flightSegments = body.flightSegments ?? [];
  const placeIds = body.placeIds ?? [];
  const attachmentUploadIds = body.attachmentUploadIds ?? [];

  let status: string;
  if (body.asDraft) {
    status = 'DRAFT';
  } else if (body.status) {
    status = body.status;
  } else {
    status = 'PLANNED';
  }

  // Derive header dates/amount from children when omitted.
  let startAt = body.startAt ?? null;
  let endAt = body.endAt ?? null;
  let amount = body.amount ?? null;
  let currencyCode = body.currencyCode ?? null;
  let referenceCode = body.referenceCode ?? null;

  if (!startAt && stays.length > 0) {
    startAt = stays.map((s) => s.startAt).find((v) => !!v) ?? null;
  }
  if (!endAt && stays.length > 0) {
    endAt = [...stays].reverse().map((s) => s.endAt).find((v) => !!v) ?? null;
  }
  if (!startAt && flightSegments.length > 0) {
    startAt = flightSegments.map((s) => s.departAt).find((v) => !!v) ?? null;
  }
  if (!endAt && flightSegments.length > 0) {
    endAt = [...flightSegments].reverse().map((s) => s.arriveAt).find((v) => !!v) ?? null;
  }
  if (!amount && stays.length === 1 && stays[0]?.amount) {
    amount = stays[0].amount;
    currencyCode = currencyCode ?? stays[0].currencyCode ?? null;
  }
  if (!referenceCode && stays.length === 1 && stays[0]?.referenceCode) {
    referenceCode = stays[0].referenceCode;
  }

  const incomingSplitInputs = body.splitInputs ?? [];
  const participantIds = [
    body.bookedByParticipantId,
    body.paidByParticipantId,
    ...(body.splitParticipantIds ?? []),
    ...incomingSplitInputs.map((s) => s.participantId),
  ].filter((id): id is string => !!id);
  if (participantIds.length > 0) {
    const { assertParticipantsOnMoment } = await import('./group-membership');
    await assertParticipantsOnMoment(client, momentId, [...new Set(participantIds)]);
  }

  const resolvedSplitStrategy: CreateBookingInput['splitStrategy'] =
    body.splitStrategy ??
    (body.equalSplit === false && body.linkExpense !== true ? undefined : 'EQUAL');

  if (placeIds.length > 0) {
    const placeCheck = await client.query<{ place_id: string }>(
      `SELECT place_id FROM collaboration.shared_experience_place
       WHERE moment_id = $1 AND place_id = ANY($2::uuid[])`,
      [momentId, placeIds]
    );
    if (placeCheck.rows.length !== placeIds.length) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'One or more places are not on this moment.', 400);
    }
  }

  if (attachmentUploadIds.length > 0) {
    const uploadCheck = await client.query<{ media_upload_id: string; status: string; user_id: string }>(
      `SELECT media_upload_id, status, user_id FROM platform.media_upload
       WHERE media_upload_id = ANY($1::uuid[])`,
      [attachmentUploadIds]
    );
    if (uploadCheck.rows.length !== attachmentUploadIds.length) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'One or more attachment uploads were not found.', 400);
    }
    for (const u of uploadCheck.rows) {
      if (u.user_id !== ctx.userId) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Attachment upload must belong to the caller.', 400);
      }
      if (u.status !== 'COMPLETED') {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Attachment uploads must be completed first.', 400);
      }
    }
  }

  const r = await client.query<{ booking_id: string }>(
    `INSERT INTO collaboration.booking (
       moment_id, booking_type, provider_name, reference_code,
       booked_at, start_at, end_at, amount, currency_code, status, version,
       booked_by_participant_id, paid_by_participant_id, split_strategy
     )
     VALUES (
       $1, $2, $3, $4,
       $5::timestamptz, $6::timestamptz, $7::timestamptz, $8::numeric, $9, $10, 1,
       $11, $12, $13
     )
     RETURNING booking_id`,
    [
      momentId,
      bookingType,
      body.title,
      referenceCode,
      body.bookedAt ?? startAt,
      startAt,
      endAt,
      amount,
      currencyCode,
      status,
      body.bookedByParticipantId ?? null,
      body.paidByParticipantId ?? null,
      resolvedSplitStrategy ?? null,
    ]
  );
  const bookingId = r.rows[0]!.booking_id;

  for (let i = 0; i < stays.length; i++) {
    const s = stays[i]!;
    await client.query(
      `INSERT INTO collaboration.booking_stay (
         booking_id, sort_order, hotel_name, reference_code, amount, currency_code, start_at, end_at
       ) VALUES ($1, $2, $3, $4, $5::numeric, $6, $7::timestamptz, $8::timestamptz)`,
      [
        bookingId,
        i,
        s.hotelName,
        s.referenceCode ?? null,
        s.amount ?? null,
        s.currencyCode ?? null,
        s.startAt ?? null,
        s.endAt ?? null,
      ]
    );
  }

  for (let i = 0; i < flightSegments.length; i++) {
    const s = flightSegments[i]!;
    await client.query(
      `INSERT INTO collaboration.booking_flight_segment (
         booking_id, sort_order, leg_label, airline, flight_number,
         origin_code, destination_code, seat_class, seat_number, depart_at, arrive_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)`,
      [
        bookingId,
        i,
        s.legLabel ?? (i === 0 ? 'OUTBOUND' : i === 1 ? 'RETURN' : 'CONNECTING'),
        s.airline ?? null,
        s.flightNumber ?? null,
        s.originCode ?? null,
        s.destinationCode ?? null,
        s.seatClass ?? null,
        s.seatNumber ?? null,
        s.departAt ?? null,
        s.arriveAt ?? null,
      ]
    );
  }

  for (const placeId of placeIds) {
    await client.query(
      `INSERT INTO collaboration.booking_place (booking_id, place_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [bookingId, placeId]
    );
  }

  for (const uploadId of attachmentUploadIds) {
    await client.query(
      `INSERT INTO collaboration.booking_attachment (booking_id, upload_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [bookingId, uploadId]
    );
  }

  let linkedExpenseId: string | null = null;
  const linkExpense =
    body.linkExpense !== undefined
      ? body.linkExpense
      : body.equalSplit !== false;
  const shouldCreateExpense =
    linkExpense &&
    !body.asDraft &&
    status !== 'DRAFT' &&
    !!amount &&
    !!currencyCode &&
    !!body.paidByParticipantId &&
    !!resolvedSplitStrategy;

  if (shouldCreateExpense) {
    const splitStrategy = resolvedSplitStrategy!;
    let splitInputs = (body.splitInputs ?? []).map((s) => ({
      participantId: s.participantId,
      amount: s.amount ?? undefined,
      percent: s.percent ?? undefined,
      shares: s.shares ?? undefined,
    }));

    if (splitInputs.length === 0 && splitStrategy !== 'POOLED') {
      let splitIds = body.splitParticipantIds;
      if (!splitIds || splitIds.length === 0) {
        const active = await client.query<{ participant_id: string }>(
          `SELECT participant_id FROM collaboration.moment_participant
           WHERE moment_id = $1 AND status = 'ACTIVE'
           ORDER BY participant_id ASC`,
          [momentId]
        );
        splitIds = active.rows.map((row) => row.participant_id);
      }
      if (splitIds.length === 0) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'No participants available for split.', 400);
      }
      splitInputs = splitIds.map((participantId) => ({
        participantId,
        amount: undefined,
        percent: undefined,
        shares: undefined,
      }));
    }

    const { createGroupExpense } = await import('../finance/group-expense');
    const expenseAmount = amount as string;
    const expenseCurrency = currencyCode as string;
    const expense = await createGroupExpense(client, ctx, momentId, {
      amount: expenseAmount,
      currencyCode: expenseCurrency as Parameters<typeof createGroupExpense>[3]['currencyCode'],
      description: body.title,
      paidByParticipantId: body.paidByParticipantId!,
      splitStrategy,
      splitInputs,
    });
    linkedExpenseId = expense.expenseId;
    await client.query(
      `UPDATE collaboration.booking
       SET linked_expense_id = $1, split_strategy = $2, updated_at = now()
       WHERE booking_id = $3`,
      [linkedExpenseId, splitStrategy, bookingId]
    );
    await client.query(
      `INSERT INTO finance.expense_resource_link (expense_id, resource_type, resource_id, relation_type)
       VALUES ($1, 'BOOKING', $2, 'RELATED')
       ON CONFLICT (expense_id, resource_type, resource_id, relation_type) DO NOTHING`,
      [linkedExpenseId, bookingId]
    );
  }

  return { bookingId, momentId, status, linkedExpenseId };
}

export async function updateBooking(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  bookingId: string,
  body: Partial<CreateBookingInput>
): Promise<{ bookingId: string; momentId: string; status: string; title: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'BOOKING_CREATE', resourceType: 'BOOKING', momentId });
  const existing = await client.query<{
    booking_id: string;
    provider_name: string | null;
    booking_type: string;
    reference_code: string | null;
    booked_at: Date | null;
    start_at: Date | null;
    end_at: Date | null;
    amount: string | null;
    currency_code: string | null;
    status: string;
    booked_by_participant_id: string | null;
    paid_by_participant_id: string | null;
  }>(
    `SELECT booking_id, provider_name, booking_type, reference_code, booked_at, start_at, end_at,
            amount::text, currency_code, status, booked_by_participant_id, paid_by_participant_id
     FROM collaboration.booking
     WHERE booking_id = $1 AND moment_id = $2`,
    [bookingId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Booking not found.', 404);
  }
  const row = existing.rows[0];
  const title = body.title ?? row.provider_name ?? 'Booking';
  const bookingType = body.bookingType ?? row.booking_type;
  const referenceCode = body.referenceCode !== undefined ? body.referenceCode : row.reference_code;
  const startAt = body.startAt !== undefined ? body.startAt : row.start_at?.toISOString() ?? null;
  const endAt = body.endAt !== undefined ? body.endAt : row.end_at?.toISOString() ?? null;
  const bookedAt = body.bookedAt !== undefined ? body.bookedAt : row.booked_at?.toISOString() ?? null;
  const amount = body.amount !== undefined ? body.amount : row.amount;
  const currencyCode = body.currencyCode !== undefined ? body.currencyCode : row.currency_code;
  let status = body.status ?? row.status;
  if (body.asDraft === true) status = 'DRAFT';
  else if (body.asDraft === false && status === 'DRAFT') status = 'PLANNED';
  const bookedBy = body.bookedByParticipantId !== undefined ? body.bookedByParticipantId : row.booked_by_participant_id;
  const paidBy = body.paidByParticipantId !== undefined ? body.paidByParticipantId : row.paid_by_participant_id;
  const participantIds = [bookedBy, paidBy].filter((id): id is string => !!id);
  if (participantIds.length > 0) {
    await assertParticipantsOnMoment(client, momentId, [...new Set(participantIds)]);
  }

  await client.query(
    `UPDATE collaboration.booking
     SET booking_type = $3,
         provider_name = $4,
         reference_code = $5,
         booked_at = $6::timestamptz,
         start_at = $7::timestamptz,
         end_at = $8::timestamptz,
         amount = $9::numeric,
         currency_code = $10,
         status = $11,
         booked_by_participant_id = $12,
         paid_by_participant_id = $13,
         updated_at = now(),
         version = version + 1
     WHERE booking_id = $1 AND moment_id = $2`,
    [
      bookingId,
      momentId,
      bookingType,
      title,
      referenceCode,
      bookedAt,
      startAt,
      endAt,
      amount,
      currencyCode,
      status,
      bookedBy,
      paidBy,
    ]
  );

  if (body.stays) {
    await client.query(`DELETE FROM collaboration.booking_stay WHERE booking_id = $1`, [bookingId]);
    for (let i = 0; i < body.stays.length; i++) {
      const s = body.stays[i]!;
      await client.query(
        `INSERT INTO collaboration.booking_stay (
           booking_id, sort_order, hotel_name, reference_code, amount, currency_code, start_at, end_at
         ) VALUES ($1, $2, $3, $4, $5::numeric, $6, $7::timestamptz, $8::timestamptz)`,
        [
          bookingId,
          i,
          s.hotelName,
          s.referenceCode ?? null,
          s.amount ?? null,
          s.currencyCode ?? null,
          s.startAt ?? null,
          s.endAt ?? null,
        ]
      );
    }
  }

  if (body.flightSegments) {
    await client.query(`DELETE FROM collaboration.booking_flight_segment WHERE booking_id = $1`, [bookingId]);
    for (let i = 0; i < body.flightSegments.length; i++) {
      const s = body.flightSegments[i]!;
      await client.query(
        `INSERT INTO collaboration.booking_flight_segment (
           booking_id, sort_order, leg_label, airline, flight_number,
           origin_code, destination_code, seat_class, seat_number, depart_at, arrive_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)`,
        [
          bookingId,
          i,
          s.legLabel ?? (i === 0 ? 'OUTBOUND' : i === 1 ? 'RETURN' : 'CONNECTING'),
          s.airline ?? null,
          s.flightNumber ?? null,
          s.originCode ?? null,
          s.destinationCode ?? null,
          s.seatClass ?? null,
          s.seatNumber ?? null,
          s.departAt ?? null,
          s.arriveAt ?? null,
        ]
      );
    }
  }

  return { bookingId, momentId, status, title };
}

export async function cancelBooking(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  bookingId: string
): Promise<{ bookingId: string; momentId: string; status: string; title: string }> {
  return updateBooking(client, ctx, momentId, bookingId, { status: 'CANCELLED' });
}

export const contributionSchema = z
  .object({
    amount: z.string().regex(/^\d+(\.\d{1,4})?$/),
    currencyCode: travelCurrencyCodeSchema,
    label: z.string().max(200).optional(),
    paymentMethodCode: z.enum(['UPI', 'BANK_TRANSFER', 'CASH', 'CARD']).optional(),
    participantId: z.string().uuid().optional(),
    status: z.enum(['PAID', 'PENDING']).optional(),
    attachmentUploadIds: z.array(z.string().uuid()).max(5).optional(),
  })
  .strict();

export const updateContributionSchema = z
  .object({
    amount: z.string().regex(/^\d+(\.\d{1,4})?$/).optional(),
    currencyCode: travelCurrencyCodeSchema.optional(),
    label: z.string().max(200).optional(),
    paymentMethodCode: z.enum(['UPI', 'BANK_TRANSFER', 'CASH', 'CARD']).optional(),
    participantId: z.string().uuid().optional(),
    status: z.enum(['PAID', 'PENDING']).optional(),
  })
  .strict()
  .refine(
    (b) =>
      b.amount != null ||
      b.currencyCode != null ||
      b.label !== undefined ||
      b.paymentMethodCode !== undefined ||
      b.participantId != null ||
      b.status != null,
    { message: 'At least one field is required.' }
  );

export type UpdateContributionInput = z.infer<typeof updateContributionSchema>;

function mapContributionStatus(ui?: 'PAID' | 'PENDING'): 'RECORDED' | 'PENDING' {
  return ui === 'PENDING' ? 'PENDING' : 'RECORDED';
}

function negateContributionAmount(amount: string): string {
  return amount.startsWith('-') ? amount.slice(1) : `-${amount}`;
}

/** Apply ±contribution_total on snapshot + position (same SQL pattern as recordContribution). */
async function applyContributionTotalDelta(
  client: PoolClient,
  momentId: string,
  participantId: string,
  currencyCode: string,
  signedAmount: string,
  sourceEventId: string | null
): Promise<void> {
  await client.query(
    `INSERT INTO projection.group_finance_snapshot (
       moment_id, currency_code, expense_total, outstanding_total, contribution_total,
       snapshot_payload, source_event_id, projection_version
     ) VALUES ($1, $2, 0, 0, $3::numeric, '{}'::jsonb, $4::uuid, 1)
     ON CONFLICT (moment_id, currency_code) DO UPDATE SET
       contribution_total = COALESCE(projection.group_finance_snapshot.contribution_total, 0)
         + EXCLUDED.contribution_total,
       source_event_id = COALESCE(EXCLUDED.source_event_id, projection.group_finance_snapshot.source_event_id),
       projection_version = projection.group_finance_snapshot.projection_version + 1,
       updated_at = now()`,
    [momentId, currencyCode, signedAmount, sourceEventId]
  );
  await client.query(
    `INSERT INTO projection.group_finance_position (
       moment_id, participant_id, currency_code,
       paid_total, allocated_total, contribution_total,
       payable_total, receivable_total, net_position,
       source_event_id, projection_version
     ) VALUES ($1, $2, $3, 0, 0, $4::numeric, 0, 0, 0, $5::uuid, 1)
     ON CONFLICT (moment_id, participant_id, currency_code) DO UPDATE SET
       contribution_total = COALESCE(projection.group_finance_position.contribution_total, 0)
         + EXCLUDED.contribution_total,
       source_event_id = COALESCE(EXCLUDED.source_event_id, projection.group_finance_position.source_event_id),
       projection_version = projection.group_finance_position.projection_version + 1,
       updated_at = now()`,
    [momentId, participantId, currencyCode, signedAmount, sourceEventId]
  );
}

async function loadEditableContribution(
  client: PoolClient,
  momentId: string,
  contributionId: string
): Promise<{
  contribution_id: string;
  moment_id: string;
  participant_id: string;
  amount: string;
  currency_code: string;
  label: string | null;
  payment_method_code: string | null;
  status: string;
}> {
  const row = await client.query<{
    contribution_id: string;
    moment_id: string;
    participant_id: string;
    amount: string;
    currency_code: string;
    label: string | null;
    payment_method_code: string | null;
    status: string;
  }>(
    `SELECT contribution_id, moment_id, participant_id, amount::text, currency_code,
            label, payment_method_code, status
     FROM finance.contribution
     WHERE contribution_id = $1::uuid AND moment_id = $2::uuid
       AND status IN ('RECORDED', 'PENDING')`,
    [contributionId, momentId]
  );
  if (!row.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Contribution not found.', 404);
  }
  return row.rows[0];
}

export async function recordContribution(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof contributionSchema>
): Promise<{ contributionId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'CONTRIBUTION_RECORD', resourceType: 'CONTRIBUTION', momentId });
  const caller = await client.query<{ participant_id: string }>(
    `SELECT participant_id FROM collaboration.moment_participant WHERE moment_id = $1 AND user_id = $2 LIMIT 1`,
    [momentId, ctx.userId]
  );
  if (!caller.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Active participant required to record contribution.', 400);
  }
  let participantId = caller.rows[0].participant_id;
  if (body.participantId) {
    await assertParticipantsOnMoment(client, momentId, [body.participantId]);
    participantId = body.participantId;
  }
  const attachmentUploadIds = body.attachmentUploadIds ?? [];
  if (attachmentUploadIds.length > 0) {
    const uploadCheck = await client.query<{ media_upload_id: string; status: string; user_id: string }>(
      `SELECT media_upload_id, status, user_id FROM platform.media_upload
       WHERE media_upload_id = ANY($1::uuid[])`,
      [attachmentUploadIds]
    );
    if (uploadCheck.rows.length !== attachmentUploadIds.length) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'One or more attachment uploads were not found.', 400);
    }
    for (const u of uploadCheck.rows) {
      if (u.user_id !== ctx.userId) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Attachment upload must belong to the caller.', 400);
      }
      if (u.status !== 'COMPLETED') {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Attachment uploads must be completed first.', 400);
      }
    }
  }
  const status = mapContributionStatus(body.status);
  const label = body.label?.trim() || null;
  const paymentMethod = body.paymentMethodCode ?? null;
  const r = await client.query<{ contribution_id: string }>(
    `INSERT INTO finance.contribution (
       moment_id, participant_id, amount, currency_code, status, version, label, payment_method_code
     )
     VALUES ($1, $2, $3, $4, $5, 1, $6, $7)
     RETURNING contribution_id`,
    [momentId, participantId, body.amount, body.currencyCode, status, label, paymentMethod]
  );
  const contributionId = r.rows[0]!.contribution_id;
  for (const uploadId of attachmentUploadIds) {
    await client.query(
      `INSERT INTO finance.contribution_attachment (contribution_id, upload_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [contributionId, uploadId]
    );
  }

  const { domainEventId } = await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupContributionRecorded',
    domainCode: 'GROUP',
    aggregateType: 'CONTRIBUTION',
    aggregateId: contributionId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      contributionId,
      momentId,
      amount: body.amount,
      currencyCode: body.currencyCode,
      participantId,
      status,
      label,
      paymentMethodCode: paymentMethod,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'CONTRIBUTION_RECORD',
    auditResourceType: 'CONTRIBUTION',
    auditResourceId: contributionId,
    afterSnapshot: {
      contributionId,
      momentId,
      amount: body.amount,
      currencyCode: body.currencyCode,
      participantId,
      status,
      label,
      paymentMethodCode: paymentMethod,
    },
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_CONTRIBUTION_RECORDED',
      title: label ?? 'Contribution recorded',
      payload: {
        contributionId,
        amount: body.amount,
        currencyCode: body.currencyCode,
        participantId,
        status,
      },
    },
  });

  // Collected totals only move for RECORDED (Paid). PENDING stays ledger-only.
  if (status === 'RECORDED') {
    await applyContributionTotalDelta(
      client,
      momentId,
      participantId,
      body.currencyCode,
      body.amount,
      domainEventId
    );
  }

  return { contributionId, momentId };
}

export async function updateContribution(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  contributionId: string,
  body: UpdateContributionInput
): Promise<{ contributionId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'CONTRIBUTION_RECORD',
    resourceType: 'CONTRIBUTION',
    momentId,
  });

  const existing = await loadEditableContribution(client, momentId, contributionId);

  const nextAmount = body.amount ?? existing.amount;
  const nextCurrency = body.currencyCode ?? existing.currency_code;
  const nextLabel = body.label !== undefined ? body.label.trim() || null : existing.label;
  const nextPaymentMethod =
    body.paymentMethodCode !== undefined ? body.paymentMethodCode : existing.payment_method_code;
  let nextParticipantId = existing.participant_id;
  if (body.participantId) {
    await assertParticipantsOnMoment(client, momentId, [body.participantId]);
    nextParticipantId = body.participantId;
  }
  const nextStatus =
    body.status !== undefined ? mapContributionStatus(body.status) : (existing.status as 'RECORDED' | 'PENDING');

  if (existing.status === 'RECORDED') {
    await applyContributionTotalDelta(
      client,
      momentId,
      existing.participant_id,
      existing.currency_code,
      negateContributionAmount(existing.amount),
      null
    );
  }

  await client.query(
    `UPDATE finance.contribution SET
       amount = $3,
       currency_code = $4,
       label = $5,
       payment_method_code = $6,
       participant_id = $7,
       status = $8,
       version = version + 1,
       updated_at = now()
     WHERE contribution_id = $1::uuid AND moment_id = $2::uuid`,
    [
      contributionId,
      momentId,
      nextAmount,
      nextCurrency,
      nextLabel,
      nextPaymentMethod,
      nextParticipantId,
      nextStatus,
    ]
  );

  const { domainEventId } = await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupContributionUpdated',
    domainCode: 'GROUP',
    aggregateType: 'CONTRIBUTION',
    aggregateId: contributionId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      contributionId,
      momentId,
      amount: nextAmount,
      currencyCode: nextCurrency,
      participantId: nextParticipantId,
      status: nextStatus,
      label: nextLabel,
      paymentMethodCode: nextPaymentMethod,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'CONTRIBUTION_RECORD',
    auditResourceType: 'CONTRIBUTION',
    auditResourceId: contributionId,
    afterSnapshot: {
      contributionId,
      momentId,
      amount: nextAmount,
      currencyCode: nextCurrency,
      participantId: nextParticipantId,
      status: nextStatus,
      label: nextLabel,
      paymentMethodCode: nextPaymentMethod,
    },
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_CONTRIBUTION_UPDATED',
      title: nextLabel ?? 'Contribution updated',
      payload: {
        contributionId,
        amount: nextAmount,
        currencyCode: nextCurrency,
        participantId: nextParticipantId,
        status: nextStatus,
      },
    },
  });

  if (nextStatus === 'RECORDED') {
    await applyContributionTotalDelta(
      client,
      momentId,
      nextParticipantId,
      nextCurrency,
      nextAmount,
      domainEventId
    );
  }

  return { contributionId };
}

export async function voidContribution(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  contributionId: string
): Promise<{ contributionId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'CONTRIBUTION_RECORD',
    resourceType: 'CONTRIBUTION',
    momentId,
  });

  const existing = await loadEditableContribution(client, momentId, contributionId);

  if (existing.status === 'RECORDED') {
    await applyContributionTotalDelta(
      client,
      momentId,
      existing.participant_id,
      existing.currency_code,
      negateContributionAmount(existing.amount),
      null
    );
  }

  await client.query(
    `UPDATE finance.contribution
     SET status = 'VOIDED', version = version + 1, updated_at = now()
     WHERE contribution_id = $1::uuid AND moment_id = $2::uuid`,
    [contributionId, momentId]
  );

  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupContributionVoided',
    domainCode: 'GROUP',
    aggregateType: 'CONTRIBUTION',
    aggregateId: contributionId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      contributionId,
      momentId,
      amount: existing.amount,
      currencyCode: existing.currency_code,
      participantId: existing.participant_id,
      status: 'VOIDED',
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'CONTRIBUTION_RECORD',
    auditResourceType: 'CONTRIBUTION',
    auditResourceId: contributionId,
    afterSnapshot: {
      contributionId,
      momentId,
      status: 'VOIDED',
    },
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_CONTRIBUTION_VOIDED',
      title: existing.label ?? 'Contribution voided',
      payload: {
        contributionId,
        amount: existing.amount,
        currencyCode: existing.currency_code,
        participantId: existing.participant_id,
        status: 'VOIDED',
      },
    },
  });

  return { contributionId };
}

export async function listContributions(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  limit = 50
): Promise<{
  momentId: string;
  items: Array<{
    contributionId: string;
    momentId: string;
    participantId: string;
    displayName: string | null;
    amount: string;
    currencyCode: string;
    label: string | null;
    paymentMethodCode: string | null;
    status: string;
    contributedAt: string;
    attachmentCount: number;
  }>;
}> {
  await assertGroupMember(client, ctx, momentId);
  const capped = Math.min(Math.max(1, limit), 100);
  const rows = await client.query<{
    contribution_id: string;
    moment_id: string;
    participant_id: string;
    display_name: string | null;
    amount: string;
    currency_code: string;
    label: string | null;
    payment_method_code: string | null;
    status: string;
    contributed_at: Date;
    attachment_count: string;
  }>(
    `SELECT c.contribution_id, c.moment_id, c.participant_id, c.amount::text, c.currency_code,
            c.label, c.payment_method_code, c.status, c.contributed_at,
            COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName') AS display_name,
            (
              SELECT count(*)::text FROM finance.contribution_attachment ca
              WHERE ca.contribution_id = c.contribution_id
            ) AS attachment_count
     FROM finance.contribution c
     LEFT JOIN collaboration.moment_participant mp
       ON mp.participant_id = c.participant_id AND mp.moment_id = c.moment_id
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE c.moment_id = $1::uuid
       AND c.status IN ('RECORDED', 'PENDING')
     ORDER BY c.contributed_at DESC, c.contribution_id DESC
     LIMIT $2`,
    [momentId, capped]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      contributionId: r.contribution_id,
      momentId: r.moment_id,
      participantId: r.participant_id,
      displayName: r.display_name,
      amount: r.amount,
      currencyCode: r.currency_code,
      label: r.label,
      paymentMethodCode: r.payment_method_code,
      status: r.status === 'PENDING' ? 'PENDING' : 'PAID',
      contributedAt: r.contributed_at.toISOString(),
      attachmentCount: parseInt(r.attachment_count, 10) || 0,
    })),
  };
}

export async function postUpdate(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { message: string; notifyMembers?: boolean; urgencyCode?: string; asDraft?: boolean }
): Promise<{ updateId: string; momentId: string; authorUserId: string; notifyMembers: boolean; urgencyCode: string; status: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'UPDATE_CREATE', resourceType: 'UPDATE', momentId });
  const participant = await client.query<{ participant_id: string }>(
    `SELECT participant_id FROM collaboration.moment_participant WHERE moment_id = $1 AND user_id = $2 LIMIT 1`,
    [momentId, ctx.userId]
  );
  const urgency = body.urgencyCode === 'URGENT' ? 'URGENT' : 'NORMAL';
  const status = body.asDraft ? 'DRAFT' : 'PUBLISHED';
  const r = await client.query<{ group_update_id: string }>(
    `INSERT INTO collaboration.group_update (moment_id, participant_id, body, status, urgency_code)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING group_update_id`,
    [momentId, participant.rows[0]?.participant_id ?? null, body.message, status, urgency]
  );
  return {
    updateId: r.rows[0]!.group_update_id,
    momentId,
    authorUserId: ctx.userId,
    notifyMembers: body.asDraft ? false : body.notifyMembers !== false,
    urgencyCode: urgency,
    status,
  };
}

export async function addPurchaseItem(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { label: string; amount?: string; customTypeLabel?: string }
): Promise<{ purchaseItemId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'PURCHASE_ITEM_CREATE', resourceType: 'PURCHASE_ITEM', momentId });
  const r = await client.query<{ purchase_item_id: string }>(
    `INSERT INTO collaboration.purchase_item (moment_id, title, target_amount, status, version)
     VALUES ($1, $2, $3, 'PLANNED', 1)
     RETURNING purchase_item_id`,
    [momentId, body.customTypeLabel ? `${body.label} (${body.customTypeLabel})` : body.label, body.amount ?? null]
  );
  return { purchaseItemId: r.rows[0]!.purchase_item_id, momentId };
}

export async function addResident(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { name: string; roleCode?: string }
): Promise<{ residentId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'RESIDENT_MANAGE', resourceType: 'RESIDENT', momentId });
  const participant = await client.query<{ participant_id: string }>(
    `SELECT participant_id FROM collaboration.moment_participant WHERE moment_id = $1 AND user_id = $2 LIMIT 1`,
    [momentId, ctx.userId]
  );
  if (!participant.rows[0]) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Active participant required to add resident.', 400);
  }
  const r = await client.query<{ resident_id: string }>(
    `INSERT INTO collaboration.resident (moment_id, participant_id, resident_role, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     RETURNING resident_id`,
    [momentId, participant.rows[0].participant_id, body.roleCode ?? 'RESIDENT']
  );
  return { residentId: r.rows[0]!.resident_id, momentId };
}

export async function createMemory(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    title: string;
    capturedAt?: string | null;
    asDraft?: boolean;
    memoryType?: string | null;
  }
): Promise<{ memoryId: string; momentId: string; status: string }> {
  await assertGovernanceAllowed(client, ctx, { actionCode: 'MEMORY_CREATE', resourceType: 'MEMORY', momentId });
  const status = body.asDraft ? 'DRAFT' : 'ACTIVE';
  const memoryType = body.memoryType?.trim().toUpperCase() || 'GENERAL';
  const r = await client.query<{ memory_id: string }>(
    `INSERT INTO memory.memory (
       scope_type, scope_id, domain_code, moment_id, title, occurred_at, status,
       memory_type, created_by_user_id, version
     ) VALUES (
       'MOMENT', $1,
       (SELECT domain_code FROM core.moment WHERE moment_id = $1),
       $1, $2, COALESCE($3::timestamptz, now()), $4, $5, $6, 1
     )
     RETURNING memory_id`,
    [momentId, body.title, body.capturedAt ?? null, status, memoryType, ctx.userId]
  );
  return { memoryId: r.rows[0]!.memory_id, momentId, status };
}

export async function createGroupVendor(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    vendorName: string;
    vendorType?: string;
    contactDetails?: Record<string, unknown>;
  }
): Promise<{ groupVendorId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'GROUP_VENDOR_MANAGE',
    resourceType: 'GROUP_VENDOR',
    momentId,
  });
  const r = await client.query<{ group_vendor_id: string }>(
    `INSERT INTO collaboration.group_vendor (
       moment_id, vendor_name, vendor_type, contact_details, status, version
     ) VALUES ($1, $2, $3, $4::jsonb, 'ACTIVE', 1)
     RETURNING group_vendor_id`,
    [
      momentId,
      body.vendorName,
      body.vendorType ?? null,
      JSON.stringify(body.contactDetails ?? {}),
    ]
  );
  return { groupVendorId: r.rows[0]!.group_vendor_id, momentId };
}

export async function recordAttendance(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    participantId: string;
    attendanceStatus: 'UNKNOWN' | 'EXPECTED' | 'CONFIRMED' | 'ATTENDED' | 'ABSENT';
    note?: string;
  }
): Promise<{ attendanceId: string; momentId: string; participantId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'ATTENDANCE_RECORD',
    resourceType: 'ATTENDANCE',
    momentId,
  });
  // Check-in (ATTENDED) requires a Going (CONFIRMED) RSVP on some occurrence of this moment.
  if (body.attendanceStatus === 'ATTENDED') {
    const rsvp = await client.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM collaboration.activity_registration
       WHERE moment_id = $1 AND participant_id = $2 AND status = 'CONFIRMED'`,
      [momentId, body.participantId]
    );
    if (parseInt(rsvp.rows[0]!.n, 10) === 0) {
      throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Check-in requires a Going RSVP', 400);
    }
  }
  const existing = await client.query<{ attendance_id: string }>(
    `SELECT attendance_id FROM collaboration.attendance WHERE moment_id = $1 AND participant_id = $2`,
    [momentId, body.participantId]
  );
  if (existing.rows[0]) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Attendance already recorded for this member on this moment', 400);
  }
  const r = await client.query<{ attendance_id: string }>(
    `INSERT INTO collaboration.attendance (
       moment_id, participant_id, attendance_status, note, checked_at, updated_at
     ) VALUES ($1, $2, $3, $4, now(), now())
     RETURNING attendance_id`,
    [momentId, body.participantId, body.attendanceStatus, body.note ?? null]
  );
  return {
    attendanceId: r.rows[0]!.attendance_id,
    momentId,
    participantId: body.participantId,
  };
}

export async function createLivingRule(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { title: string; ruleText: string }
): Promise<{ livingRuleId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'RULE_MANAGE',
    resourceType: 'LIVING_RULE',
    momentId,
  });
  const r = await client.query<{ living_rule_id: string }>(
    `INSERT INTO collaboration.living_rule (moment_id, title, rule_text, status, version)
     VALUES ($1, $2, $3, 'ACTIVE', 1)
     RETURNING living_rule_id`,
    [momentId, body.title, body.ruleText]
  );
  return { livingRuleId: r.rows[0]!.living_rule_id, momentId };
}

export async function createSharedAsset(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    title: string;
    assetType?: string;
    conditionCode?: 'NEW' | 'GOOD' | 'FAIR' | 'POOR' | 'OUT_OF_SERVICE';
  }
): Promise<{ sharedAssetId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'ASSET_MANAGE',
    resourceType: 'SHARED_ASSET',
    momentId,
  });
  const r = await client.query<{ shared_asset_id: string }>(
    `INSERT INTO collaboration.shared_asset (
       moment_id, title, asset_type, condition_code, status, version
     ) VALUES ($1, $2, $3, $4, 'ACTIVE', 1)
     RETURNING shared_asset_id`,
    [momentId, body.title, body.assetType ?? null, body.conditionCode ?? null]
  );
  return { sharedAssetId: r.rows[0]!.shared_asset_id, momentId };
}

export async function createMaintenanceRecord(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { title: string; description?: string; sharedAssetId?: string }
): Promise<{ maintenanceRecordId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'MAINTENANCE_CREATE',
    resourceType: 'MAINTENANCE_RECORD',
    momentId,
  });
  const r = await client.query<{ maintenance_record_id: string }>(
    `INSERT INTO collaboration.maintenance_record (
       moment_id, shared_asset_id, title, description, status
     ) VALUES ($1, $2, $3, $4, 'OPEN')
     RETURNING maintenance_record_id`,
    [momentId, body.sharedAssetId ?? null, body.title, body.description ?? null]
  );
  return { maintenanceRecordId: r.rows[0]!.maintenance_record_id, momentId };
}

async function resolveParticipantByDisplayName(
  client: PoolClient,
  momentId: string,
  displayName?: string
): Promise<string | null> {
  const name = displayName?.trim();
  if (!name) return null;
  const r = await client.query<{ participant_id: string }>(
    `SELECT mp.participant_id
     FROM collaboration.moment_participant mp
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE mp.moment_id = $1 AND mp.status = 'ACTIVE'
       AND LOWER(TRIM(COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName', ''))) = LOWER($2)
     LIMIT 1`,
    [momentId, name]
  );
  return r.rows[0]?.participant_id ?? null;
}

async function actorParticipantId(
  client: PoolClient,
  momentId: string,
  userId: string
): Promise<string | null> {
  const r = await client.query<{ participant_id: string }>(
    `SELECT participant_id FROM collaboration.moment_participant
     WHERE moment_id = $1 AND user_id = $2 AND status = 'ACTIVE' LIMIT 1`,
    [momentId, userId]
  );
  return r.rows[0]?.participant_id ?? null;
}

function normalizeScheduledAt(raw?: string): string | null {
  if (!raw?.trim()) return null;
  const t = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    return `${t}T12:00:00.000Z`;
  }
  return t;
}

export async function createDeliveryHandover(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    recipientName?: string;
    handoverType?: 'DELIVERY' | 'HANDOVER' | 'PICKUP';
    scheduledAt?: string;
    address?: string;
    note?: string;
    purchaseItemId?: string;
  }
): Promise<{ deliveryHandoverId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'PURCHASE_ITEM_CREATE',
    resourceType: 'DELIVERY_HANDOVER',
    momentId,
  });
  const participantId = await resolveParticipantByDisplayName(client, momentId, body.recipientName);
  const noteParts = [
    body.recipientName ? `Recipient: ${body.recipientName}` : null,
    body.address ? `Address: ${body.address}` : null,
    body.note?.trim() || null,
  ].filter(Boolean);
  const r = await client.query<{ delivery_handover_id: string }>(
    `INSERT INTO collaboration.delivery_handover (
       moment_id, purchase_item_id, participant_id, handover_type, scheduled_at, status, note
     ) VALUES ($1, $2, $3, $4, $5::timestamptz, 'PLANNED', $6)
     RETURNING delivery_handover_id`,
    [
      momentId,
      body.purchaseItemId ?? null,
      participantId,
      body.handoverType ?? 'DELIVERY',
      normalizeScheduledAt(body.scheduledAt),
      noteParts.length ? noteParts.join('\n') : null,
    ]
  );
  return { deliveryHandoverId: r.rows[0]!.delivery_handover_id, momentId };
}

export async function createOwnershipRecord(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: {
    purchaseItemId?: string;
    toParticipantName?: string;
    fromOwnerName?: string;
    ownershipShare?: number;
    ownershipNote?: string;
    effectiveAt?: string;
  }
): Promise<{ ownershipRecordId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'PURCHASE_ITEM_CREATE',
    resourceType: 'OWNERSHIP_RECORD',
    momentId,
  });
  let participantId = await resolveParticipantByDisplayName(client, momentId, body.toParticipantName);
  if (!participantId) {
    participantId = await actorParticipantId(client, momentId, ctx.userId);
  }
  if (!participantId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Could not resolve owner participant for transfer.', 400);
  }
  const noteParts = [
    body.fromOwnerName ? `From: ${body.fromOwnerName}` : null,
    body.toParticipantName ? `To: ${body.toParticipantName}` : null,
    body.effectiveAt ? `Effective: ${body.effectiveAt}` : null,
    body.ownershipNote?.trim() || null,
  ].filter(Boolean);
  const r = await client.query<{ ownership_record_id: string }>(
    `INSERT INTO collaboration.ownership_record (
       moment_id, purchase_item_id, participant_id, ownership_share, ownership_note, status
     ) VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
     RETURNING ownership_record_id`,
    [
      momentId,
      body.purchaseItemId ?? null,
      participantId,
      body.ownershipShare ?? null,
      noteParts.length ? noteParts.join('\n') : null,
    ]
  );
  return { ownershipRecordId: r.rows[0]!.ownership_record_id, momentId };
}

export async function createSeries(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: { title: string; description?: string; schedule?: string; recurrenceRule?: string }
): Promise<{ seriesId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'ACTIVITY_CREATE',
    resourceType: 'ACTIVITY_SERIES',
    momentId,
  });
  const r = await client.query<{ series_id: string }>(
    `INSERT INTO collaboration.activity_series (
       moment_id, title, description, schedule, recurrence_rule, status, version
     ) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', 1)
     RETURNING series_id`,
    [
      momentId,
      body.title,
      body.description ?? null,
      body.schedule ?? 'One-off',
      body.recurrenceRule ?? 'FREQ=ONCE',
    ]
  );
  return { seriesId: r.rows[0]!.series_id, momentId };
}

export async function createOccurrence(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string,
  body: { startsAt: string; endsAt: string; capacity?: number }
): Promise<{ occurrenceId: string; seriesId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'ACTIVITY_CREATE',
    resourceType: 'ACTIVITY_OCCURRENCE',
    momentId,
  });
  const r = await client.query<{ occurrence_id: string }>(
    `INSERT INTO collaboration.activity_occurrence (
       series_id, moment_id, starts_at, ends_at, capacity, status, version
     ) VALUES ($1, $2, $3, $4, $5, 'SCHEDULED', 1)
     RETURNING occurrence_id`,
    [seriesId, momentId, body.startsAt, body.endsAt, body.capacity ?? 0]
  );
  return { occurrenceId: r.rows[0]!.occurrence_id, seriesId, momentId };
}

export async function registerRsvp(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string,
  body: { participantId: string }
): Promise<{ registrationId: string; status: string; momentId: string; occurrenceId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'RSVP_REGISTER',
    resourceType: 'ACTIVITY_REGISTRATION',
    momentId,
  });

  // Occurrence must exist and not be cancelled.
  const occ = await client.query<{ status: string; capacity: number }>(
    `SELECT status, capacity FROM collaboration.activity_occurrence
     WHERE occurrence_id = $1 AND moment_id = $2`,
    [occurrenceId, momentId]
  );
  if (!occ.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Occurrence not found', 404);
  }
  if (occ.rows[0].status === 'CANCELLED') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Registrations closed for cancelled occurrence', 400);
  }

  // Count current confirmed registrations.
  const confirmed = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM collaboration.activity_registration
     WHERE occurrence_id = $1 AND status = 'CONFIRMED'`,
    [occurrenceId]
  );
  const acceptedCount = parseInt(confirmed.rows[0]!.n, 10);

  const status = acceptedCount < occ.rows[0].capacity ? 'CONFIRMED' : 'WAITLISTED';

  const r = await client.query<{ registration_id: string }>(
    `INSERT INTO collaboration.activity_registration (
       occurrence_id, moment_id, participant_id, status, version
     ) VALUES ($1, $2, $3, $4, 1)
     ON CONFLICT (occurrence_id, participant_id) DO UPDATE
       SET status = EXCLUDED.status,
           updated_at = now()
     RETURNING registration_id`,
    [occurrenceId, momentId, body.participantId, status]
  );
  return {
    registrationId: r.rows[0]!.registration_id,
    status,
    momentId,
    occurrenceId,
  };
}

export async function cancelRsvp(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string,
  participantId: string
): Promise<{ cancelled: boolean; momentId: string; occurrenceId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'RSVP_CANCEL',
    resourceType: 'ACTIVITY_REGISTRATION',
    momentId,
  });
  const r = await client.query(
    `UPDATE collaboration.activity_registration
     SET status = 'CANCELLED', updated_at = now()
     WHERE occurrence_id = $1 AND participant_id = $2 AND status <> 'CANCELLED'
     RETURNING registration_id`,
    [occurrenceId, participantId]
  );
  return { cancelled: r.rowCount! > 0, momentId, occurrenceId };
}

export async function listRegistrations(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string
): Promise<{
  momentId: string;
  occurrenceId: string;
  items: Array<{ registrationId: string; participantId: string; status: string; registeredAt: string }>;
  waitlistCount: number;
}> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'GROUP_ACCESS',
    resourceType: 'MOMENT',
    momentId,
  });
  const rows = await client.query<{
    registration_id: string;
    participant_id: string;
    status: string;
    registered_at: Date;
  }>(
    `SELECT registration_id, participant_id, status, registered_at
     FROM collaboration.activity_registration
     WHERE occurrence_id = $1 AND moment_id = $2
     ORDER BY registered_at DESC
     LIMIT 500`,
    [occurrenceId, momentId]
  );
  const items = rows.rows.map((r) => ({
    registrationId: r.registration_id,
    participantId: r.participant_id,
    status: r.status,
    registeredAt: r.registered_at.toISOString(),
  }));
  const waitlistCount = items.filter((i) => i.status === 'WAITLISTED').length;
  return { momentId, occurrenceId, items, waitlistCount };
}

export async function updateOccurrence(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string,
  occurrenceId: string,
  body: { startsAt?: string; endsAt?: string; capacity?: number; status?: string }
): Promise<{ occurrenceId: string; seriesId: string; momentId: string }> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'ACTIVITY_CREATE',
    resourceType: 'ACTIVITY_OCCURRENCE',
    momentId,
  });
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  if (body.startsAt !== undefined) { fields.push(`starts_at = $${idx++}`); values.push(body.startsAt); }
  if (body.endsAt !== undefined) { fields.push(`ends_at = $${idx++}`); values.push(body.endsAt); }
  if (body.capacity !== undefined) { fields.push(`capacity = $${idx++}`); values.push(body.capacity); }
  if (body.status !== undefined) { fields.push(`status = $${idx++}`); values.push(body.status); }
  if (fields.length === 0) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'No fields to update', 400);
  }
  fields.push(`updated_at = now()`);
  const r = await client.query<{ occurrence_id: string }>(
    `UPDATE collaboration.activity_occurrence
     SET ${fields.join(', ')}
     WHERE occurrence_id = $${idx} AND moment_id = $${idx + 1}
     RETURNING occurrence_id`,
    [...values, occurrenceId, momentId]
  );
  if (!r.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Occurrence not found', 404);
  }
  // Guard: capacity cannot be reduced below accepted registrations.
  if (body.capacity !== undefined) {
    const accepted = await client.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM collaboration.activity_registration
       WHERE occurrence_id = $1 AND status = 'CONFIRMED'`,
      [occurrenceId]
    );
    const acceptedCount = parseInt(accepted.rows[0]!.n, 10);
    if (acceptedCount > body.capacity) {
      throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Capacity below accepted registrations', 400);
    }
  }
  return { occurrenceId: r.rows[0]!.occurrence_id, seriesId, momentId };
}

export async function listSeries(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string
): Promise<{
  momentId: string;
  items: Array<{ seriesId: string; title: string; schedule: string; status: string }>;
}> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'GROUP_ACCESS',
    resourceType: 'MOMENT',
    momentId,
  });
  const rows = await client.query<{ series_id: string; title: string; schedule: string; status: string }>(
    `SELECT series_id, title, schedule, status
     FROM collaboration.activity_series
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({ seriesId: r.series_id, title: r.title, schedule: r.schedule, status: r.status })),
  };
}

export async function listOccurrences(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string
): Promise<{
  momentId: string;
  seriesId: string;
  items: Array<{ occurrenceId: string; startsAt: string; endsAt: string; capacity: number; status: string }>;
}> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'GROUP_ACCESS',
    resourceType: 'MOMENT',
    momentId,
  });
  const rows = await client.query<{ occurrence_id: string; starts_at: Date; ends_at: Date; capacity: number; status: string }>(
    `SELECT occurrence_id, starts_at, ends_at, capacity, status
     FROM collaboration.activity_occurrence
     WHERE series_id = $1 AND moment_id = $2
     ORDER BY starts_at DESC
     LIMIT 200`,
    [seriesId, momentId]
  );
  return {
    momentId,
    seriesId,
    items: rows.rows.map((r) => ({
      occurrenceId: r.occurrence_id,
      startsAt: r.starts_at.toISOString(),
      endsAt: r.ends_at.toISOString(),
      capacity: r.capacity,
      status: r.status,
    })),
  };
}
