/**
 * GX2-C collaboration list + write helpers for Group moments.
 * Complements service.ts writers with membership checks, side-effects, and reads.
 */
import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordCommandSideEffects } from '../../platform/events/outbox';
import { assertGroupMember, listOtherMemberUserIds, roleLabelFor } from './group-membership';
import * as collaborationService from './service';
import { countMediaForMemories, listMediaForMemories } from '../memory/memory-attachments';
import { travelCurrencyCodeSchema } from '../finance/travel-currencies';

/**
 * Mobile clients send local-offset ISO (e.g. +05:30). Zod .datetime() defaults to Z-only.
 * Gson also encodes Kotlin null as JSON null — nullish, not optional.
 * Use Date.parse so fractional seconds / offset variants from iOS & Android all pass.
 */
const clientIsoDatetime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), {
  message: 'Invalid ISO datetime',
});

const CHECKLIST_CATEGORY_CODES = new Set([
  'DOCUMENTS_MONEY',
  'TRAVEL_ESSENTIALS',
  'MEDICINES_HEALTH',
  'CLOTHING',
]);

export function isChecklistCategoryCode(code: string | null | undefined): boolean {
  const normalized = (code ?? '').trim().toUpperCase();
  return normalized.length > 0 && CHECKLIST_CATEGORY_CODES.has(normalized);
}

function planningActivityCodes(categoryCode: string | null | undefined): {
  created: string;
  updated: string;
  deleted: string;
} {
  if (isChecklistCategoryCode(categoryCode)) {
    return {
      created: 'GROUP_CHECKLIST_ITEM_CREATED',
      updated: 'GROUP_CHECKLIST_ITEM_UPDATED',
      deleted: 'GROUP_CHECKLIST_ITEM_DELETED',
    };
  }
  return {
    created: 'GROUP_PLANNING_ITEM_CREATED',
    updated: 'GROUP_PLANNING_ITEM_UPDATED',
    deleted: 'GROUP_PLANNING_ITEM_DELETED',
  };
}

export const planningItemSchema = z
  .object({
    title: z.string().min(1).max(500),
    dueAt: clientIsoDatetime.nullish(),
    categoryCode: z.string().min(1).max(64).nullish(),
    location: z.string().max(500).nullish(),
    priorityCode: z.enum(['LOW', 'MEDIUM', 'HIGH']).nullish(),
    description: z.string().max(5000).nullish(),
    asDraft: z.boolean().optional(),
    packingScope: z.enum(['PERSONAL', 'SHARED']).nullish(),
    assignedParticipantId: z.string().uuid().nullish(),
    quantity: z.number().int().min(1).max(999).nullish(),
  })
  .strict();

export const updatePlanningItemSchema = planningItemSchema
  .extend({
    status: z.enum(['DRAFT', 'OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED']).nullish(),
  })
  .strict();

const moneyString = z.string().regex(/^\d+(\.\d{1,4})?$/);

const bookingStaySchema = z
  .object({
    hotelName: z.string().min(1).max(500),
    referenceCode: z.string().max(120).nullish(),
    amount: moneyString.nullish(),
    currencyCode: travelCurrencyCodeSchema.nullish(),
    startAt: clientIsoDatetime.nullish(),
    endAt: clientIsoDatetime.nullish(),
  })
  .strict();

const bookingFlightSegmentSchema = z
  .object({
    legLabel: z.enum(['OUTBOUND', 'RETURN', 'CONNECTING', 'OTHER']).optional().default('OUTBOUND'),
    airline: z.string().max(200).nullish(),
    flightNumber: z.string().max(40).nullish(),
    originCode: z.string().max(16).nullish(),
    destinationCode: z.string().max(16).nullish(),
    seatClass: z.string().max(40).nullish(),
    seatNumber: z.string().max(20).nullish(),
    departAt: clientIsoDatetime.nullish(),
    arriveAt: clientIsoDatetime.nullish(),
  })
  .strict();

export const bookingSchema = z
  .object({
    title: z.string().min(1).max(500),
    bookingType: z
      .enum(['HOTEL', 'FLIGHT', 'TRANSPORT', 'ACTIVITY', 'RESTAURANT', 'OTHER'])
      .optional()
      .default('OTHER'),
    referenceCode: z.string().max(120).nullish(),
    amount: moneyString.nullish(),
    currencyCode: travelCurrencyCodeSchema.nullish(),
    startAt: clientIsoDatetime.nullish(),
    endAt: clientIsoDatetime.nullish(),
    bookedAt: clientIsoDatetime.nullish(),
    status: z.enum(['DRAFT', 'PLANNED', 'BOOKED', 'CONFIRMED', 'CANCELLED', 'COMPLETED']).nullish(),
    bookedByParticipantId: z.string().uuid().nullish(),
    paidByParticipantId: z.string().uuid().nullish(),
    placeIds: z.array(z.string().uuid()).max(50).optional().default([]),
    stays: z.array(bookingStaySchema).max(20).optional().default([]),
    flightSegments: z.array(bookingFlightSegmentSchema).max(40).optional().default([]),
    linkExpense: z.boolean().optional(),
    splitStrategy: z.enum(['EQUAL', 'PERCENTAGE', 'EXACT', 'SHARES', 'POOLED']).optional(),
    splitInputs: z
      .array(
        z
          .object({
            participantId: z.string().uuid(),
            amount: moneyString.nullish(),
            percent: z.string().regex(/^\d+(\.\d{1,6})?$/).nullish(),
            shares: z.number().positive().nullish(),
          })
          .strict()
      )
      .optional()
      .default([]),
    /** @deprecated Prefer linkExpense + splitStrategy + splitInputs */
    equalSplit: z.boolean().optional(),
    /** @deprecated Prefer splitInputs */
    splitParticipantIds: z.array(z.string().uuid()).max(100).optional(),
    attachmentUploadIds: z.array(z.string().uuid()).max(20).optional().default([]),
    asDraft: z.boolean().optional(),
  })
  .strict();

export const updateBookingSchema = bookingSchema.partial().extend({
  title: z.string().min(1).max(500).optional(),
});

export const updateSchema = z
  .object({
    message: z.string().min(1).max(5000),
    notifyMembers: z.boolean().optional().default(true),
    urgencyCode: z.enum(['NORMAL', 'URGENT']).optional().default('NORMAL'),
    asDraft: z.boolean().optional(),
  })
  .strict();

export const purchaseItemSchema = z
  .object({
    label: z.string().min(1).max(500),
    amount: z.string().optional(),
    customTypeLabel: z.string().max(200).optional(),
  })
  .strict();

export const deliveryHandoverSchema = z
  .object({
    recipientName: z.string().max(200).optional(),
    handoverType: z.enum(['DELIVERY', 'HANDOVER', 'PICKUP']).optional(),
    scheduledAt: z.string().max(64).optional(),
    address: z.string().max(1000).optional(),
    note: z.string().max(5000).optional(),
    purchaseItemId: z.string().uuid().optional(),
  })
  .strict();

export const ownershipRecordSchema = z
  .object({
    purchaseItemId: z.string().uuid().optional(),
    toParticipantName: z.string().max(200).optional(),
    fromOwnerName: z.string().max(200).optional(),
    ownershipShare: z.number().min(0).max(1).optional(),
    ownershipNote: z.string().max(5000).optional(),
    effectiveAt: z.string().max(64).optional(),
    assetLabel: z.string().max(500).optional(),
  })
  .strict();

export const residentSchema = z
  .object({
    name: z.string().min(1).max(200),
    roleCode: z.string().max(40).optional(),
  })
  .strict();

export const memorySchema = z
  .object({
    title: z.string().min(1).max(500),
    capturedAt: clientIsoDatetime.nullish(),
    asDraft: z.boolean().optional(),
    memoryType: z
      .enum([
        'GENERAL',
        'EXPERIENCE',
        'MILESTONE',
        'DECISION',
        'FINANCIAL',
        'RELATIONSHIP',
        'BUSINESS',
        'LEARNING',
        'OTHER',
      ])
      .optional(),
  })
  .strict();

export async function createPlanningItemCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof planningItemSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createPlanningItem(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'PlanningItemCreated',
    domainCode: 'GROUP',
    aggregateType: 'PLANNING_ITEM',
    aggregateId: result.planningItemId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      planningItemId: result.planningItemId,
      momentId,
      title: body.title,
      asDraft: body.asDraft === true,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'PLANNING_ITEM_CREATE',
    auditResourceType: 'PLANNING_ITEM',
    auditResourceId: result.planningItemId,
    afterSnapshot: result,
    activity: body.asDraft
      ? undefined
      : {
          domainCode: 'GROUP',
          momentId,
          activityCode: planningActivityCodes(body.categoryCode).created,
          title: body.title,
          payload: {
            planningItemId: result.planningItemId,
            categoryCode: body.categoryCode ?? null,
          },
        },
  });
  if (!body.asDraft) {
    await client
      .query(
        `INSERT INTO projection.group_pulse (moment_id, participant_count, attention_count, task_open_count, projection_version, updated_at)
         VALUES ($1, 0, 0, 1, 1, now())
         ON CONFLICT (moment_id) DO UPDATE
           SET task_open_count = projection.group_pulse.task_open_count + 1,
               projection_version = projection.group_pulse.projection_version + 1,
               updated_at = now()`,
        [momentId]
      )
      .catch(() => undefined);
  }
  await client
    .query(
      `INSERT INTO projection.group_life (moment_id, planning_payload, projection_version, updated_at)
       VALUES ($1, $2::jsonb, 1, now())
       ON CONFLICT (moment_id) DO UPDATE
         SET planning_payload = $2::jsonb,
             projection_version = projection.group_life.projection_version + 1,
             updated_at = now()`,
      [momentId, JSON.stringify({ lastPlanningItemId: result.planningItemId, title: body.title })]
    )
    .catch(() => undefined);
  return result;
}

export async function updatePlanningItemCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  planningItemId: string,
  body: z.infer<typeof updatePlanningItemSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.updatePlanningItem(
    client,
    ctx,
    momentId,
    planningItemId,
    body
  );
  await recordCommandSideEffects(client, ctx, {
    eventName: 'PlanningItemUpdated',
    domainCode: 'GROUP',
    aggregateType: 'PLANNING_ITEM',
    aggregateId: result.planningItemId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      planningItemId: result.planningItemId,
      momentId,
      title: result.title,
      status: result.status,
      asDraft: body.asDraft === true || result.status === 'DRAFT',
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'PLANNING_ITEM_UPDATE',
    auditResourceType: 'PLANNING_ITEM',
    auditResourceId: result.planningItemId,
    afterSnapshot: result,
    activity:
      body.asDraft === true || result.status === 'DRAFT'
        ? undefined
        : {
            domainCode: 'GROUP',
            momentId,
            activityCode: planningActivityCodes(result.categoryCode).updated,
            title: result.title,
            payload: {
              planningItemId: result.planningItemId,
              status: result.status,
              categoryCode: result.categoryCode ?? null,
            },
          },
  });
  await client
    .query(
      `INSERT INTO projection.group_life (moment_id, planning_payload, projection_version, updated_at)
       VALUES ($1, $2::jsonb, 1, now())
       ON CONFLICT (moment_id) DO UPDATE
         SET planning_payload = $2::jsonb,
             projection_version = projection.group_life.projection_version + 1,
             updated_at = now()`,
      [momentId, JSON.stringify({ lastPlanningItemId: result.planningItemId, title: result.title })]
    )
    .catch(() => undefined);
  return result;
}

/**
 * Delete a moment-scoped planning/checklist item only.
 * Never touches client seed catalogs — those are compile-time constants.
 */
export async function deletePlanningItemCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  planningItemId: string
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.deletePlanningItem(client, ctx, momentId, planningItemId);
  if (result.alreadyDeleted) {
    return result;
  }
  await recordCommandSideEffects(client, ctx, {
    eventName: 'PlanningItemDeleted',
    domainCode: 'GROUP',
    aggregateType: 'PLANNING_ITEM',
    aggregateId: result.planningItemId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      planningItemId: result.planningItemId,
      momentId,
      title: result.title,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'PLANNING_ITEM_DELETE',
    auditResourceType: 'PLANNING_ITEM',
    auditResourceId: result.planningItemId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: planningActivityCodes(result.categoryCode).deleted,
      title: result.title,
      payload: {
        planningItemId: result.planningItemId,
        categoryCode: result.categoryCode ?? null,
      },
    },
  });
  await client
    .query(
      `INSERT INTO projection.group_life (moment_id, planning_payload, projection_version, updated_at)
       VALUES ($1, $2::jsonb, 1, now())
       ON CONFLICT (moment_id) DO UPDATE
         SET planning_payload = $2::jsonb,
             projection_version = projection.group_life.projection_version + 1,
             updated_at = now()`,
      [momentId, JSON.stringify({ lastDeletedPlanningItemId: result.planningItemId, title: result.title })]
    )
    .catch(() => undefined);
  return result;
}

export async function createBookingCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof bookingSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createBooking(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'BookingCreated',
    domainCode: 'GROUP',
    aggregateType: 'BOOKING',
    aggregateId: result.bookingId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      bookingId: result.bookingId,
      momentId,
      title: body.title,
      bookingType: body.bookingType,
      status: result.status,
      linkedExpenseId: result.linkedExpenseId ?? null,
      asDraft: body.asDraft === true || result.status === 'DRAFT',
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'BOOKING_CREATE',
    auditResourceType: 'BOOKING',
    auditResourceId: result.bookingId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_BOOKING_CREATED',
      title: body.title,
      payload: {
        bookingId: result.bookingId,
        bookingType: body.bookingType,
        linkedExpenseId: result.linkedExpenseId ?? null,
      },
    },
  });
  return result;
}

export async function updateBookingCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  bookingId: string,
  body: z.infer<typeof updateBookingSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.updateBooking(client, ctx, momentId, bookingId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'BookingUpdated',
    domainCode: 'GROUP',
    aggregateType: 'BOOKING',
    aggregateId: result.bookingId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      bookingId: result.bookingId,
      momentId,
      title: result.title,
      status: result.status,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'BOOKING_UPDATE',
    auditResourceType: 'BOOKING',
    auditResourceId: result.bookingId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_BOOKING_UPDATED',
      title: result.title,
      payload: { bookingId: result.bookingId, status: result.status },
    },
  });
  return result;
}

export async function cancelBookingCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  bookingId: string
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.cancelBooking(client, ctx, momentId, bookingId);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'BookingCancelled',
    domainCode: 'GROUP',
    aggregateType: 'BOOKING',
    aggregateId: result.bookingId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      bookingId: result.bookingId,
      momentId,
      title: result.title,
      status: result.status,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'BOOKING_DELETE',
    auditResourceType: 'BOOKING',
    auditResourceId: result.bookingId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_BOOKING_CANCELLED',
      title: result.title,
      payload: { bookingId: result.bookingId, status: result.status },
    },
  });
  return result;
}

export async function createPollCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof collaborationService.pollSchema>
) {
  const domain = await client.query<{ domain_code: string }>(
    `SELECT domain_code FROM core.moment WHERE moment_id = $1`,
    [momentId]
  );
  const domainCode = domain.rows[0]?.domain_code ?? 'GROUP';
  if (domainCode === 'BUSINESS') {
    /* Business V4: company moment access no-op */
  } else {
    await assertGroupMember(client, ctx, momentId);
  }
  const result = await collaborationService.createPoll(client, ctx, momentId, body);
  const activityDomain = domainCode === 'BUSINESS' ? 'BUSINESS' : 'GROUP';
  const activityCode = domainCode === 'BUSINESS' ? 'BUSINESS_POLL_CREATED' : 'GROUP_POLL_CREATED';
  await client.query(
    `INSERT INTO projection.recent_activity (
       user_id, source_event_id, domain_code, scope_type, scope_id,
       activity_code, title, occurred_at, activity_payload, projection_version
     )
     SELECT $1, de.domain_event_id, $6, 'MOMENT', $2::uuid,
            $7, $3, now(), $4::jsonb, 1
     FROM events.domain_event de
     WHERE de.aggregate_id = $5::uuid AND de.event_name = 'PollCreated'
     ORDER BY de.occurred_at DESC
     LIMIT 1
     ON CONFLICT (user_id, source_event_id) DO NOTHING`,
    [
      ctx.userId,
      momentId,
      body.question,
      JSON.stringify({ pollId: result.pollId }),
      result.pollId,
      activityDomain,
      activityCode,
    ]
  ).catch(() => undefined);
  return result;
}

export async function postUpdateCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof updateSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.postUpdate(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupUpdatePosted',
    domainCode: 'GROUP',
    aggregateType: 'UPDATE',
    aggregateId: result.updateId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      updateId: result.updateId,
      momentId,
      notifyMembers: result.notifyMembers,
      targetUserIds: await listOtherMemberUserIds(client, momentId, ctx.userId),
    },
    auditActionCode: 'UPDATE_CREATE',
    auditResourceType: 'UPDATE',
    auditResourceId: result.updateId,
    afterSnapshot: result,
    activity: body.asDraft
      ? undefined
      : {
          domainCode: 'GROUP',
          momentId,
          activityCode: 'GROUP_UPDATE_POSTED',
          title: body.message.slice(0, 120),
          payload: { updateId: result.updateId, notifyMembers: result.notifyMembers },
        },
  });
  return result;
}

export async function addPurchaseItemCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof purchaseItemSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.addPurchaseItem(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'PurchaseItemAdded',
    domainCode: 'GROUP',
    aggregateType: 'PURCHASE_ITEM',
    aggregateId: result.purchaseItemId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { purchaseItemId: result.purchaseItemId, momentId, label: body.label },
    auditActionCode: 'PURCHASE_ITEM_CREATE',
    auditResourceType: 'PURCHASE_ITEM',
    auditResourceId: result.purchaseItemId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_PURCHASE_ITEM_ADDED',
      title: body.label,
      payload: { purchaseItemId: result.purchaseItemId },
    },
  });
  return result;
}

export async function addDeliveryHandoverCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof deliveryHandoverSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createDeliveryHandover(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'DeliveryHandoverPlanned',
    domainCode: 'GROUP',
    aggregateType: 'DELIVERY_HANDOVER',
    aggregateId: result.deliveryHandoverId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { deliveryHandoverId: result.deliveryHandoverId, momentId },
    auditActionCode: 'PURCHASE_ITEM_CREATE',
    auditResourceType: 'DELIVERY_HANDOVER',
    auditResourceId: result.deliveryHandoverId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_DELIVERY_PLANNED',
      title: body.recipientName ?? 'Delivery planned',
      payload: { deliveryHandoverId: result.deliveryHandoverId },
    },
  });
  return result;
}

export async function addOwnershipRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof ownershipRecordSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  let purchaseItemId = body.purchaseItemId;
  if (!purchaseItemId && body.assetLabel?.trim()) {
    const item = await client.query<{ purchase_item_id: string }>(
      `SELECT purchase_item_id FROM collaboration.purchase_item
       WHERE moment_id = $1 AND title ILIKE $2 LIMIT 1`,
      [momentId, body.assetLabel.trim()]
    );
    purchaseItemId = item.rows[0]?.purchase_item_id;
  }
  const result = await collaborationService.createOwnershipRecord(client, ctx, momentId, {
    ...body,
    purchaseItemId,
    ownershipNote: [body.assetLabel ? `Asset: ${body.assetLabel}` : null, body.ownershipNote]
      .filter(Boolean)
      .join('\n') || undefined,
  });
  await recordCommandSideEffects(client, ctx, {
    eventName: 'OwnershipRecordCreated',
    domainCode: 'GROUP',
    aggregateType: 'OWNERSHIP_RECORD',
    aggregateId: result.ownershipRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { ownershipRecordId: result.ownershipRecordId, momentId },
    auditActionCode: 'PURCHASE_ITEM_CREATE',
    auditResourceType: 'OWNERSHIP_RECORD',
    auditResourceId: result.ownershipRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_OWNERSHIP_TRANSFERRED',
      title: body.toParticipantName ?? body.assetLabel ?? 'Ownership transfer',
      payload: { ownershipRecordId: result.ownershipRecordId },
    },
  });
  return result;
}

export async function addResidentCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof residentSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.addResident(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'ResidentAdded',
    domainCode: 'GROUP',
    aggregateType: 'RESIDENT',
    aggregateId: result.residentId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { residentId: result.residentId, momentId, name: body.name },
    auditActionCode: 'RESIDENT_MANAGE',
    auditResourceType: 'RESIDENT',
    auditResourceId: result.residentId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RESIDENT_ADDED',
      title: body.name,
      payload: { residentId: result.residentId },
    },
  });
  return result;
}

export async function createMemoryCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof memorySchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createMemory(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'MemoryCreated',
    domainCode: 'GROUP',
    aggregateType: 'MEMORY',
    aggregateId: result.memoryId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { memoryId: result.memoryId, momentId, title: body.title, memoryType: body.memoryType ?? 'GENERAL' },
    auditActionCode: 'MEMORY_CREATE',
    auditResourceType: 'MEMORY',
    auditResourceId: result.memoryId,
    afterSnapshot: result,
    activity: body.asDraft
      ? undefined
      : {
          domainCode: 'GROUP',
          momentId,
          activityCode: 'GROUP_MEMORY_CREATED',
          title: body.title,
          payload: { memoryId: result.memoryId },
        },
  });
  // Keep memory facet non-empty: upsert a thin projection row if table supports it.
  if (!body.asDraft) {
    await client
      .query(
        `INSERT INTO projection.group_memory (
           moment_id, memory_count, recent_memory_payload, projection_version, updated_at
         ) VALUES ($1, 1, $2::jsonb, 1, now())
         ON CONFLICT (moment_id) DO UPDATE
           SET memory_count = projection.group_memory.memory_count + 1,
               recent_memory_payload = $2::jsonb,
               projection_version = projection.group_memory.projection_version + 1,
               updated_at = now()`,
        [momentId, JSON.stringify({ lastMemoryId: result.memoryId, title: body.title })]
      )
      .catch(() => undefined);
  }
  return result;
}

export async function listPlanningItems(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  type PlanningRow = {
    planning_item_id: string;
    title: string;
    due_at: Date | null;
    status: string;
    created_at: Date;
    category_code: string | null;
    location: string | null;
    priority_code: string | null;
    description: string | null;
    packing_scope?: string | null;
    assigned_participant_id?: string | null;
    quantity?: number | null;
  };
  let rows: { rows: PlanningRow[] };
  try {
    rows = await client.query<PlanningRow>(
      `SELECT planning_item_id, title, due_at, status, created_at,
              category_code, location, priority_code, description,
              packing_scope, assigned_participant_id, quantity
       FROM collaboration.planning_item
       WHERE moment_id = $1
         AND status <> 'CANCELLED'
       ORDER BY COALESCE(due_at, created_at) ASC
       LIMIT 200`,
      [momentId]
    );
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== '42703') throw err;
    rows = await client.query<PlanningRow>(
      `SELECT planning_item_id, title, due_at, status, created_at,
              category_code, location, priority_code, description
       FROM collaboration.planning_item
       WHERE moment_id = $1
         AND status <> 'CANCELLED'
       ORDER BY COALESCE(due_at, created_at) ASC
       LIMIT 200`,
      [momentId]
    );
  }
  return {
    momentId,
    items: rows.rows.map((r) => ({
      planningItemId: r.planning_item_id,
      title: r.title,
      dueAt: r.due_at?.toISOString() ?? null,
      status: r.status,
      createdAt: r.created_at.toISOString(),
      categoryCode: r.category_code,
      location: r.location,
      priorityCode: r.priority_code,
      description: r.description,
      packingScope: r.packing_scope ?? null,
      assignedParticipantId: r.assigned_participant_id ?? null,
      quantity: r.quantity ?? 1,
    })),
    openCount: rows.rows.filter((r) => r.status === 'OPEN' || r.status === 'IN_PROGRESS').length,
  };
}

export async function listBookings(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    booking_id: string;
    booking_type: string;
    provider_name: string | null;
    reference_code: string | null;
    amount: string | null;
    currency_code: string | null;
    booked_at: Date | null;
    start_at: Date | null;
    end_at: Date | null;
    status: string;
    booked_by_participant_id: string | null;
    paid_by_participant_id: string | null;
    linked_expense_id: string | null;
    split_strategy: string | null;
  }>(
    `SELECT booking_id, booking_type, provider_name, reference_code, amount::text, currency_code,
            booked_at, start_at, end_at, status,
            booked_by_participant_id, paid_by_participant_id, linked_expense_id, split_strategy
     FROM collaboration.booking
     WHERE moment_id = $1
     ORDER BY COALESCE(start_at, booked_at, created_at) ASC
     LIMIT 200`,
    [momentId]
  );
  const bookingIds = rows.rows.map((r) => r.booking_id);
  const staysByBooking = new Map<string, Array<Record<string, unknown>>>();
  const segmentsByBooking = new Map<string, Array<Record<string, unknown>>>();
  const placesByBooking = new Map<string, string[]>();
  const attachmentsByBooking = new Map<string, string[]>();

  if (bookingIds.length > 0) {
    const stays = await client.query<{
      booking_id: string;
      stay_id: string;
      sort_order: number;
      hotel_name: string;
      reference_code: string | null;
      amount: string | null;
      currency_code: string | null;
      start_at: Date | null;
      end_at: Date | null;
    }>(
      `SELECT booking_id, stay_id, sort_order, hotel_name, reference_code, amount::text, currency_code, start_at, end_at
       FROM collaboration.booking_stay
       WHERE booking_id = ANY($1::uuid[])
       ORDER BY sort_order ASC`,
      [bookingIds]
    );
    for (const s of stays.rows) {
      const list = staysByBooking.get(s.booking_id) ?? [];
      list.push({
        stayId: s.stay_id,
        sortOrder: s.sort_order,
        hotelName: s.hotel_name,
        referenceCode: s.reference_code,
        amount: s.amount,
        currencyCode: s.currency_code,
        startAt: s.start_at?.toISOString() ?? null,
        endAt: s.end_at?.toISOString() ?? null,
      });
      staysByBooking.set(s.booking_id, list);
    }

    const segments = await client.query<{
      booking_id: string;
      segment_id: string;
      sort_order: number;
      leg_label: string;
      airline: string | null;
      flight_number: string | null;
      origin_code: string | null;
      destination_code: string | null;
      seat_class: string | null;
      seat_number: string | null;
      depart_at: Date | null;
      arrive_at: Date | null;
    }>(
      `SELECT booking_id, segment_id, sort_order, leg_label, airline, flight_number,
              origin_code, destination_code, seat_class, seat_number, depart_at, arrive_at
       FROM collaboration.booking_flight_segment
       WHERE booking_id = ANY($1::uuid[])
       ORDER BY sort_order ASC`,
      [bookingIds]
    );
    for (const s of segments.rows) {
      const list = segmentsByBooking.get(s.booking_id) ?? [];
      list.push({
        segmentId: s.segment_id,
        sortOrder: s.sort_order,
        legLabel: s.leg_label,
        airline: s.airline,
        flightNumber: s.flight_number,
        originCode: s.origin_code,
        destinationCode: s.destination_code,
        seatClass: s.seat_class,
        seatNumber: s.seat_number,
        departAt: s.depart_at?.toISOString() ?? null,
        arriveAt: s.arrive_at?.toISOString() ?? null,
      });
      segmentsByBooking.set(s.booking_id, list);
    }

    const places = await client.query<{ booking_id: string; place_id: string }>(
      `SELECT booking_id, place_id FROM collaboration.booking_place WHERE booking_id = ANY($1::uuid[])`,
      [bookingIds]
    );
    for (const p of places.rows) {
      const list = placesByBooking.get(p.booking_id) ?? [];
      list.push(p.place_id);
      placesByBooking.set(p.booking_id, list);
    }

    const attachments = await client.query<{ booking_id: string; upload_id: string }>(
      `SELECT booking_id, upload_id FROM collaboration.booking_attachment WHERE booking_id = ANY($1::uuid[])`,
      [bookingIds]
    );
    for (const a of attachments.rows) {
      const list = attachmentsByBooking.get(a.booking_id) ?? [];
      list.push(a.upload_id);
      attachmentsByBooking.set(a.booking_id, list);
    }
  }

  return {
    momentId,
    items: rows.rows.map((r) => ({
      bookingId: r.booking_id,
      title: r.provider_name,
      bookingType: r.booking_type,
      referenceCode: r.reference_code,
      amount: r.amount,
      currencyCode: r.currency_code,
      bookedAt: r.booked_at?.toISOString() ?? null,
      startAt: r.start_at?.toISOString() ?? null,
      endAt: r.end_at?.toISOString() ?? null,
      status: r.status,
      bookedByParticipantId: r.booked_by_participant_id,
      paidByParticipantId: r.paid_by_participant_id,
      linkedExpenseId: r.linked_expense_id,
      splitStrategy: r.split_strategy,
      stays: staysByBooking.get(r.booking_id) ?? [],
      flightSegments: segmentsByBooking.get(r.booking_id) ?? [],
      placeIds: placesByBooking.get(r.booking_id) ?? [],
      attachmentUploadIds: attachmentsByBooking.get(r.booking_id) ?? [],
    })),
  };
}

export async function listUpdates(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    group_update_id: string;
    body: string;
    status: string;
    created_at: Date;
    participant_id: string | null;
    urgency_code: string;
    author_display_name: string | null;
  }>(
    `SELECT gu.group_update_id, gu.body, gu.status, gu.created_at, gu.participant_id, gu.urgency_code,
            COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName') AS author_display_name
     FROM collaboration.group_update gu
     LEFT JOIN collaboration.moment_participant mp
       ON mp.participant_id = gu.participant_id AND mp.moment_id = gu.moment_id
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE gu.moment_id = $1
     ORDER BY gu.created_at DESC
     LIMIT 100`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      updateId: r.group_update_id,
      message: r.body,
      status: r.status,
      createdAt: r.created_at.toISOString(),
      participantId: r.participant_id,
      authorDisplayName: r.author_display_name,
      urgencyCode: r.urgency_code ?? 'NORMAL',
    })),
  };
}

export async function listPolls(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const polls = await client.query<{
    poll_id: string;
    question: string;
    status: string;
    closes_at: Date | null;
    created_at: Date;
    created_by_user_id: string | null;
    created_by_display_name: string | null;
  }>(
    `SELECT p.poll_id, p.question, p.status, p.closes_at, p.created_at, p.created_by_user_id,
            up.display_name AS created_by_display_name
     FROM shared.poll p
     LEFT JOIN core.user_profile up ON up.user_id = p.created_by_user_id
     WHERE p.moment_id = $1
     ORDER BY p.created_at DESC
     LIMIT 50`,
    [momentId]
  );
  const items = [];
  for (const p of polls.rows) {
    const opts = await client.query<{ poll_option_id: string; option_text: string; sort_order: number }>(
      `SELECT poll_option_id, option_text, sort_order FROM shared.poll_option
       WHERE poll_id = $1 ORDER BY sort_order ASC`,
      [p.poll_id]
    );
    const voteCounts = await client.query<{ poll_option_id: string; n: string }>(
      `SELECT poll_option_id, COUNT(*)::text AS n
       FROM shared.poll_vote WHERE poll_id = $1 GROUP BY poll_option_id`,
      [p.poll_id]
    );
    const countMap = new Map(voteCounts.rows.map((v) => [v.poll_option_id, Number(v.n)]));
    const options = opts.rows.map((o) => ({
      pollOptionId: o.poll_option_id,
      text: o.option_text,
      sortOrder: o.sort_order,
      voteCount: countMap.get(o.poll_option_id) ?? 0,
    }));
    const totalVotes = options.reduce((sum, o) => sum + o.voteCount, 0);
    items.push({
      pollId: p.poll_id,
      question: p.question,
      status: p.status,
      closesAt: p.closes_at?.toISOString() ?? null,
      createdAt: p.created_at.toISOString(),
      createdByUserId: p.created_by_user_id,
      createdByDisplayName: p.created_by_display_name,
      totalVotes,
      options,
    });
  }
  return { momentId, items };
}

export async function getPollCommand(client: PoolClient, ctx: RequestContext, pollId: string) {
  return collaborationService.getPollById(client, ctx, pollId);
}

export async function votePollCommand(
  client: PoolClient,
  ctx: RequestContext,
  pollId: string,
  body: z.infer<typeof collaborationService.votePollSchema>
) {
  const domain = await client.query<{ domain_code: string; moment_id: string }>(
    `SELECT m.domain_code, p.moment_id
     FROM shared.poll p
     JOIN core.moment m ON m.moment_id = p.moment_id
     WHERE p.poll_id = $1`,
    [pollId]
  );
  const momentId = domain.rows[0]?.moment_id;
  if (!momentId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Poll not found', 404);
  }
  if (domain.rows[0]?.domain_code === 'BUSINESS') {
    /* Business V4: company moment access no-op */
  } else {
    await assertGroupMember(client, ctx, momentId);
  }
  return collaborationService.votePoll(client, ctx, pollId, body);
}

export async function closePollCommand(client: PoolClient, ctx: RequestContext, pollId: string) {
  const domain = await client.query<{ domain_code: string; moment_id: string }>(
    `SELECT m.domain_code, p.moment_id
     FROM shared.poll p
     JOIN core.moment m ON m.moment_id = p.moment_id
     WHERE p.poll_id = $1`,
    [pollId]
  );
  const momentId = domain.rows[0]?.moment_id;
  if (!momentId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Poll not found', 404);
  }
  if (domain.rows[0]?.domain_code === 'BUSINESS') {
    /* Business V4: company moment access no-op */
  } else {
    await assertGroupMember(client, ctx, momentId);
  }
  return collaborationService.closePoll(client, ctx, pollId);
}

export async function listPurchaseItems(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    purchase_item_id: string;
    title: string;
    target_amount: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT purchase_item_id, title, target_amount::text, status, created_at
     FROM collaboration.purchase_item
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      purchaseItemId: r.purchase_item_id,
      label: r.title,
      amount: r.target_amount,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function listDeliveryHandovers(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    delivery_handover_id: string;
    handover_type: string;
    scheduled_at: Date | null;
    status: string;
    note: string | null;
    created_at: Date;
  }>(
    `SELECT delivery_handover_id, handover_type, scheduled_at, status, note, created_at
     FROM collaboration.delivery_handover
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      deliveryHandoverId: r.delivery_handover_id,
      handoverType: r.handover_type,
      scheduledAt: r.scheduled_at?.toISOString() ?? null,
      status: r.status,
      note: r.note,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function listOwnershipRecords(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    ownership_record_id: string;
    purchase_item_id: string | null;
    participant_id: string | null;
    ownership_share: string | null;
    ownership_note: string | null;
    status: string;
    created_at: Date;
    display_name: string | null;
  }>(
    `SELECT o.ownership_record_id, o.purchase_item_id, o.participant_id, o.ownership_share::text,
            o.ownership_note, o.status, o.created_at,
            COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName') AS display_name
     FROM collaboration.ownership_record o
     LEFT JOIN collaboration.moment_participant mp
       ON mp.participant_id = o.participant_id AND mp.moment_id = o.moment_id
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE o.moment_id = $1
     ORDER BY o.created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      ownershipRecordId: r.ownership_record_id,
      purchaseItemId: r.purchase_item_id,
      participantId: r.participant_id,
      displayName: r.display_name,
      ownershipShare: r.ownership_share,
      ownershipNote: r.ownership_note,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function listResidents(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    resident_id: string;
    participant_id: string;
    resident_role: string | null;
    participant_role: string | null;
    status: string;
    display_name: string | null;
  }>(
    `SELECT r.resident_id, r.participant_id, r.resident_role, r.status,
            mp.participant_role,
            COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName') AS display_name
     FROM collaboration.resident r
     LEFT JOIN collaboration.moment_participant mp
       ON mp.participant_id = r.participant_id AND mp.moment_id = r.moment_id
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE r.moment_id = $1 AND r.status = 'ACTIVE'
     ORDER BY r.created_at ASC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => {
      const roleCode = r.resident_role ?? r.participant_role ?? 'RESIDENT';
      return {
        residentId: r.resident_id,
        participantId: r.participant_id,
        roleCode,
        roleLabel: roleLabelFor(roleCode, false),
        status: r.status,
        displayName: r.display_name,
      };
    }),
  };
}

export async function listMemories(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    memory_id: string;
    title: string | null;
    occurred_at: Date | null;
    status: string;
    memory_type: string;
  }>(
    `SELECT memory_id, title, occurred_at, status, memory_type
     FROM memory.memory
     WHERE moment_id = $1 AND status = 'ACTIVE'
     ORDER BY COALESCE(occurred_at, created_at) DESC
     LIMIT 100`,
    [momentId]
  );
  const memoryIds = rows.rows.map((r) => r.memory_id);
  const [mediaByMemory, mediaCounts] = await Promise.all([
    listMediaForMemories(client, memoryIds, null),
    countMediaForMemories(client, memoryIds),
  ]);
  return {
    momentId,
    items: rows.rows.map((r) => {
      const media = mediaByMemory.get(r.memory_id) ?? [];
      return {
        memoryId: r.memory_id,
        title: r.title,
        occurredAt: r.occurred_at?.toISOString() ?? null,
        status: r.status,
        memoryType: r.memory_type,
        media,
        mediaCount: mediaCounts.get(r.memory_id) ?? media.length,
      };
    }),
    memoryCount: rows.rows.length,
  };
}

export const vendorSchema = z
  .object({
    vendorName: z.string().min(1).max(500),
    vendorType: z.string().max(100).optional(),
    phone: z.string().max(40).optional(),
    email: z.string().max(200).optional(),
    notes: z.string().max(2000).optional(),
    quotedPrice: z.string().max(40).optional(),
    statusLabel: z.string().max(100).optional(),
  })
  .strict();

export const attendanceSchema = z
  .object({
    participantId: z.string().uuid(),
    attendanceStatus: z.enum(['UNKNOWN', 'EXPECTED', 'CONFIRMED', 'ATTENDED', 'ABSENT']),
    note: z.string().max(2000).optional(),
  })
  .strict();

export const seriesSchema = z
  .object({
    title: z.string().min(1).max(500),
    description: z.string().max(2000).optional(),
    schedule: z.string().min(1).max(100).default('One-off'),
    recurrenceRule: z.string().min(1).max(200).default('FREQ=ONCE'),
  })
  .strict();

export const occurrenceSchema = z
  .object({
    startsAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' }),
    endsAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' }),
    capacity: z.number().int().nonnegative().default(0),
  })
  .strict();

export const occurrenceUpdateSchema = z
  .object({
    startsAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' })
      .optional(),
    endsAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' })
      .optional(),
    capacity: z.number().int().nonnegative().optional(),
    status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED']).optional(),
  })
  .strict();

export const rsvpSchema = z
  .object({
    participantId: z.string().uuid(),
  })
  .strict();

export const livingRuleSchema = z
  .object({
    title: z.string().min(1).max(500),
    ruleText: z.string().min(1).max(10000),
  })
  .strict();

export const sharedAssetSchema = z
  .object({
    title: z.string().min(1).max(500),
    assetType: z.string().max(100).optional(),
    conditionCode: z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'OUT_OF_SERVICE']).optional(),
  })
  .strict();

export const maintenanceSchema = z
  .object({
    title: z.string().min(1).max(500),
    description: z.string().max(5000).optional(),
    sharedAssetId: z.string().uuid().optional(),
  })
  .strict();

function packVendorContactDetails(body: z.infer<typeof vendorSchema>): Record<string, unknown> {
  const contact: Record<string, unknown> = {};
  if (body.phone !== undefined) contact.phone = body.phone;
  if (body.email !== undefined) contact.email = body.email;
  if (body.notes !== undefined) contact.notes = body.notes;
  if (body.quotedPrice !== undefined) contact.quotedPrice = body.quotedPrice;
  if (body.statusLabel !== undefined) contact.statusLabel = body.statusLabel;
  return contact;
}

export async function createGroupVendorCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof vendorSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createGroupVendor(client, ctx, momentId, {
    vendorName: body.vendorName,
    vendorType: body.vendorType,
    contactDetails: packVendorContactDetails(body),
  });
  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupVendorCreated',
    domainCode: 'GROUP',
    aggregateType: 'GROUP_VENDOR',
    aggregateId: result.groupVendorId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { groupVendorId: result.groupVendorId, momentId, vendorName: body.vendorName },
    auditActionCode: 'GROUP_VENDOR_MANAGE',
    auditResourceType: 'GROUP_VENDOR',
    auditResourceId: result.groupVendorId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_VENDOR_CREATED',
      title: body.vendorName,
      payload: { groupVendorId: result.groupVendorId },
    },
  });
  return result;
}

export async function recordAttendanceCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof attendanceSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.recordAttendance(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'AttendanceRecorded',
    domainCode: 'GROUP',
    aggregateType: 'ATTENDANCE',
    aggregateId: result.attendanceId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      attendanceId: result.attendanceId,
      momentId,
      participantId: body.participantId,
      attendanceStatus: body.attendanceStatus,
    },
    auditActionCode: 'ATTENDANCE_RECORD',
    auditResourceType: 'ATTENDANCE',
    auditResourceId: result.attendanceId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_ATTENDANCE_RECORDED',
      title: body.attendanceStatus,
      payload: { attendanceId: result.attendanceId, participantId: body.participantId },
    },
  });
  return result;
}

export async function createSeriesCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof seriesSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createSeries(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'SeriesCreated',
    domainCode: 'GROUP',
    aggregateType: 'ACTIVITY_SERIES',
    aggregateId: result.seriesId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { seriesId: result.seriesId, momentId },
    auditActionCode: 'ACTIVITY_SERIES_CREATE',
    auditResourceType: 'ACTIVITY_SERIES',
    auditResourceId: result.seriesId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_ACTIVITY_SERIES_CREATED',
      title: body.title,
      payload: { seriesId: result.seriesId },
    },
  });
  return result;
}

export async function createOccurrenceCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string,
  body: z.infer<typeof occurrenceSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createOccurrence(client, ctx, momentId, seriesId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'OccurrenceCreated',
    domainCode: 'GROUP',
    aggregateType: 'ACTIVITY_OCCURRENCE',
    aggregateId: result.occurrenceId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { occurrenceId: result.occurrenceId, seriesId, momentId },
    auditActionCode: 'ACTIVITY_OCCURRENCE_CREATE',
    auditResourceType: 'ACTIVITY_OCCURRENCE',
    auditResourceId: result.occurrenceId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_ACTIVITY_OCCURRENCE_CREATED',
      title: 'Occurrence',
      payload: { occurrenceId: result.occurrenceId, seriesId },
    },
  });
  return result;
}

export async function registerRsvpCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string,
  body: z.infer<typeof rsvpSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.registerRsvp(client, ctx, momentId, occurrenceId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'RsvpRegistered',
    domainCode: 'GROUP',
    aggregateType: 'ACTIVITY_REGISTRATION',
    aggregateId: result.registrationId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      registrationId: result.registrationId,
      participantId: body.participantId,
      occurrenceId,
      status: result.status,
    },
    auditActionCode: 'RSVP_REGISTER',
    auditResourceType: 'ACTIVITY_REGISTRATION',
    auditResourceId: result.registrationId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RSVP_REGISTERED',
      title: result.status,
      payload: { registrationId: result.registrationId, participantId: body.participantId },
    },
  });
  return result;
}

export async function cancelRsvpCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string,
  participantId: string
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.cancelRsvp(client, ctx, momentId, occurrenceId, participantId);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'RsvpCancelled',
    domainCode: 'GROUP',
    aggregateType: 'ACTIVITY_REGISTRATION',
    aggregateId: occurrenceId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { participantId, occurrenceId, cancelled: result.cancelled },
    auditActionCode: 'RSVP_CANCEL',
    auditResourceType: 'ACTIVITY_REGISTRATION',
    auditResourceId: occurrenceId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RSVP_CANCELLED',
      title: 'RSVP cancelled',
      payload: { participantId, occurrenceId },
    },
  });
  return result;
}

export async function updateOccurrenceCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string,
  occurrenceId: string,
  body: z.infer<typeof occurrenceUpdateSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.updateOccurrence(
    client,
    ctx,
    momentId,
    seriesId,
    occurrenceId,
    body
  );
  await recordCommandSideEffects(client, ctx, {
    eventName: 'OccurrenceUpdated',
    domainCode: 'GROUP',
    aggregateType: 'ACTIVITY_OCCURRENCE',
    aggregateId: occurrenceId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { occurrenceId, seriesId, ...body },
    auditActionCode: 'ACTIVITY_OCCURRENCE_UPDATE',
    auditResourceType: 'ACTIVITY_OCCURRENCE',
    auditResourceId: occurrenceId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_ACTIVITY_OCCURRENCE_UPDATED',
      title: 'Occurrence updated',
      payload: { occurrenceId, seriesId },
    },
  });
  return result;
}

export async function listRegistrations(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  occurrenceId: string
) {
  await assertGroupMember(client, ctx, momentId);
  return collaborationService.listRegistrations(client, ctx, momentId, occurrenceId);
}

export async function listSeries(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string
) {
  await assertGroupMember(client, ctx, momentId);
  return collaborationService.listSeries(client, ctx, momentId);
}

export async function listOccurrences(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  seriesId: string
) {
  await assertGroupMember(client, ctx, momentId);
  return collaborationService.listOccurrences(client, ctx, momentId, seriesId);
}

export async function createLivingRuleCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof livingRuleSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createLivingRule(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'LivingRuleCreated',
    domainCode: 'GROUP',
    aggregateType: 'LIVING_RULE',
    aggregateId: result.livingRuleId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { livingRuleId: result.livingRuleId, momentId, title: body.title },
    auditActionCode: 'RULE_MANAGE',
    auditResourceType: 'LIVING_RULE',
    auditResourceId: result.livingRuleId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_LIVING_RULE_CREATED',
      title: body.title,
      payload: { livingRuleId: result.livingRuleId },
    },
  });
  return result;
}

export async function createSharedAssetCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof sharedAssetSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createSharedAsset(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'SharedAssetCreated',
    domainCode: 'GROUP',
    aggregateType: 'SHARED_ASSET',
    aggregateId: result.sharedAssetId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { sharedAssetId: result.sharedAssetId, momentId, title: body.title },
    auditActionCode: 'ASSET_MANAGE',
    auditResourceType: 'SHARED_ASSET',
    auditResourceId: result.sharedAssetId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_SHARED_ASSET_CREATED',
      title: body.title,
      payload: { sharedAssetId: result.sharedAssetId },
    },
  });
  return result;
}

export async function createMaintenanceRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof maintenanceSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  const result = await collaborationService.createMaintenanceRecord(client, ctx, momentId, body);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'MaintenanceRecordCreated',
    domainCode: 'GROUP',
    aggregateType: 'MAINTENANCE_RECORD',
    aggregateId: result.maintenanceRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { maintenanceRecordId: result.maintenanceRecordId, momentId, title: body.title },
    auditActionCode: 'MAINTENANCE_CREATE',
    auditResourceType: 'MAINTENANCE_RECORD',
    auditResourceId: result.maintenanceRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_MAINTENANCE_CREATED',
      title: body.title,
      payload: { maintenanceRecordId: result.maintenanceRecordId },
    },
  });
  return result;
}

export async function listVendors(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    group_vendor_id: string;
    vendor_name: string;
    vendor_type: string | null;
    contact_details: Record<string, unknown>;
    status: string;
    created_at: Date;
  }>(
    `SELECT group_vendor_id, vendor_name, vendor_type, contact_details, status, created_at
     FROM collaboration.group_vendor
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => {
      const contact = r.contact_details ?? {};
      const statusLabel =
        typeof contact.statusLabel === 'string' && contact.statusLabel.trim()
          ? contact.statusLabel
          : vendorHtmlStatus(r.status);
      return {
        groupVendorId: r.group_vendor_id,
        vendorName: r.vendor_name,
        vendorType: r.vendor_type,
        contactDetails: contact,
        status: r.status,
        statusLabel,
        createdAt: r.created_at.toISOString(),
      };
    }),
  };
}

function vendorHtmlStatus(status: string): string {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
      return 'Confirmed';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
    case 'CANCELED':
      return 'Cancelled';
    case 'SHORTLISTED':
      return 'Shortlisted';
    case 'PROSPECT':
      return 'Prospect';
    default:
      return status;
  }
}

export async function listAttendance(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    attendance_id: string;
    participant_id: string;
    attendance_status: string;
    note: string | null;
    checked_at: Date | null;
    updated_at: Date;
    display_name: string | null;
  }>(
    `SELECT a.attendance_id, a.participant_id, a.attendance_status, a.note, a.checked_at, a.updated_at,
            COALESCE(up.display_name, ep.display_name, mp.metadata->>'displayName') AS display_name
     FROM collaboration.attendance a
     LEFT JOIN collaboration.moment_participant mp
       ON mp.participant_id = a.participant_id AND mp.moment_id = a.moment_id
     LEFT JOIN core.user_profile up ON up.user_id = mp.user_id
     LEFT JOIN core.external_party ep ON ep.external_party_id = mp.external_party_id
     WHERE a.moment_id = $1
     ORDER BY a.updated_at DESC
     LIMIT 500`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      attendanceId: r.attendance_id,
      participantId: r.participant_id,
      displayName: r.display_name,
      attendanceStatus: r.attendance_status,
      note: r.note,
      checkedAt: r.checked_at?.toISOString() ?? null,
      updatedAt: r.updated_at.toISOString(),
    })),
  };
}

export async function listLivingRules(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    living_rule_id: string;
    title: string;
    rule_text: string;
    status: string;
    created_at: Date;
  }>(
    `SELECT living_rule_id, title, rule_text, status, created_at
     FROM collaboration.living_rule
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      livingRuleId: r.living_rule_id,
      title: r.title,
      ruleText: r.rule_text,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function listSharedAssets(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    shared_asset_id: string;
    title: string;
    asset_type: string | null;
    condition_code: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT shared_asset_id, title, asset_type, condition_code, status, created_at
     FROM collaboration.shared_asset
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      sharedAssetId: r.shared_asset_id,
      title: r.title,
      assetType: r.asset_type,
      conditionCode: r.condition_code,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function listMaintenanceRecords(client: PoolClient, ctx: RequestContext, momentId: string) {
  await assertGroupMember(client, ctx, momentId);
  const rows = await client.query<{
    maintenance_record_id: string;
    shared_asset_id: string | null;
    title: string;
    description: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT maintenance_record_id, shared_asset_id, title, description, status, created_at
     FROM collaboration.maintenance_record
     WHERE moment_id = $1
     ORDER BY created_at DESC
     LIMIT 200`,
    [momentId]
  );
  return {
    momentId,
    items: rows.rows.map((r) => ({
      maintenanceRecordId: r.maintenance_record_id,
      sharedAssetId: r.shared_asset_id,
      title: r.title,
      description: r.description,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
  };
}
