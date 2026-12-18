/**
 * Generates authoritative openapi/momentra-v1.yaml (Phase 2 freeze).
 * Run: npm run openapi:build
 */
import { writeFileSync } from 'fs';
import { join } from 'path';

type HttpMethod = 'get' | 'post' | 'patch' | 'delete';
type EndpointKind = 'command' | 'read';

interface EndpointDef {
  method: HttpMethod;
  path: string;
  operationId: string;
  summary: string;
  tags: string[];
  kind: EndpointKind;
  idempotency?: boolean;
  occ?: boolean;
  pagination?: boolean;
  implStatus: 'IMPLEMENTED' | 'CONTRACT_ONLY' | 'UNAVAILABLE';
}

const ENDPOINTS: EndpointDef[] = [
  { method: 'get', path: '/me', operationId: 'getMe', summary: 'Bootstrap authenticated identity', tags: ['Auth'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/me/devices', operationId: 'registerDevice', summary: 'Register push device', tags: ['Devices'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/me/devices/{deviceId}', operationId: 'revokeDevice', summary: 'Revoke push device', tags: ['Devices'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/me/notification-preferences', operationId: 'getMyNotificationPreferences', summary: 'Get global push notification preferences', tags: ['Notifications'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/me/notification-preferences', operationId: 'patchMyNotificationPreferences', summary: 'Update global push notification preferences', tags: ['Notifications'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/moments/{momentId}/notification-preferences', operationId: 'getMomentNotificationPreferences', summary: 'Get moment push notification preferences', tags: ['Notifications'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}/notification-preferences', operationId: 'patchMomentNotificationPreferences', summary: 'Update moment push notification preferences', tags: ['Notifications'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments', operationId: 'createMoment', summary: 'Create moment', tags: ['Moments'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/moments/{momentId}', operationId: 'getMoment', summary: 'Get moment', tags: ['Moments'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}', operationId: 'updateMoment', summary: 'Update moment', tags: ['Moments'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/archive', operationId: 'archiveMoment', summary: 'Archive moment', tags: ['Moments'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/cancel', operationId: 'cancelMoment', summary: 'Cancel moment', tags: ['Moments'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/moments/{momentId}', operationId: 'deleteMoment', summary: 'Hard-delete moment (status=DELETED)', tags: ['Moments'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/moments/{momentId}/activity', operationId: 'getMomentActivity', summary: 'Moment activity timeline', tags: ['Activity'], kind: 'read', pagination: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/goals', operationId: 'createGoal', summary: 'Create goal in moment', tags: ['Work'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/milestones', operationId: 'createMilestone', summary: 'Create milestone in moment', tags: ['Work'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/tasks', operationId: 'createTask', summary: 'Create task in moment', tags: ['Work'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/expenses', operationId: 'createExpense', summary: 'Record expense in moment', tags: ['Finance'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/movements', operationId: 'createMovement', summary: 'Record movement in moment', tags: ['Finance'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/contributions', operationId: 'recordContribution', summary: 'Record contribution', tags: ['Finance'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/polls', operationId: 'createPoll', summary: 'Create poll in moment', tags: ['Poll'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/polls/{pollId}', operationId: 'getPoll', summary: 'Get poll', tags: ['Poll'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/polls/{pollId}/votes', operationId: 'votePoll', summary: 'Cast poll vote', tags: ['Poll'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/polls/{pollId}/close', operationId: 'closePoll', summary: 'Close poll', tags: ['Poll'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/planning-items', operationId: 'createPlanningItem', summary: 'Create planning item', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/bookings', operationId: 'createBooking', summary: 'Create booking', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}/bookings/{bookingId}', operationId: 'updateBooking', summary: 'Reschedule or update booking', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/moments/{momentId}/bookings/{bookingId}', operationId: 'cancelBooking', summary: 'Cancel booking', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/planning-items', operationId: 'listPlanningItems', summary: 'List planning and packing items', tags: ['Collaboration'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/bookings', operationId: 'listBookings', summary: 'List bookings', tags: ['Collaboration'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/budget', operationId: 'listGroupBudgets', summary: 'List per-currency group budgets', tags: ['Group', 'Finance'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/tasks', operationId: 'listGroupTasks', summary: 'List group tasks', tags: ['Group', 'Work'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/vendors', operationId: 'listGroupVendors', summary: 'List group vendors', tags: ['Group', 'Wedding'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/wedding-records', operationId: 'listWeddingRecords', summary: 'List live wedding records', tags: ['Group', 'Wedding'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/wedding-records', operationId: 'createWeddingRecord', summary: 'Create wedding record', tags: ['Group', 'Wedding'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}/wedding-records/{weddingRecordId}', operationId: 'updateWeddingRecord', summary: 'Update wedding record', tags: ['Group', 'Wedding'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/moments/{momentId}/wedding-records/{weddingRecordId}', operationId: 'deleteWeddingRecord', summary: 'Delete wedding record', tags: ['Group', 'Wedding'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/group-records', operationId: 'listGroupRecords', summary: 'List live specialist group records', tags: ['Group'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/group-records', operationId: 'createGroupRecord', summary: 'Create group record', tags: ['Group'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}/group-records/{groupRecordId}', operationId: 'updateGroupRecord', summary: 'Update group record', tags: ['Group'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/moments/{momentId}/group-records/{groupRecordId}', operationId: 'deleteGroupRecord', summary: 'Delete group record', tags: ['Group'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/moments/{momentId}/settlements', operationId: 'listSettlements', summary: 'List group settlements', tags: ['Finance'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/updates', operationId: 'postUpdate', summary: 'Post group update', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/participants', operationId: 'addParticipant', summary: 'Add participant', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/purchase-items', operationId: 'addPurchaseItem', summary: 'Add purchase item', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/delivery-handovers', operationId: 'listDeliveryHandovers', summary: 'List delivery handovers', tags: ['Collaboration'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/delivery-handovers', operationId: 'createDeliveryHandover', summary: 'Plan delivery handover', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments/{momentId}/ownership-records', operationId: 'listOwnershipRecords', summary: 'List ownership records', tags: ['Collaboration'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/ownership-records', operationId: 'createOwnershipRecord', summary: 'Record ownership transfer', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/residents', operationId: 'addResident', summary: 'Add resident', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/memories', operationId: 'createMemory', summary: 'Create memory', tags: ['Collaboration'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/observations', operationId: 'recordObservation', summary: 'Record observation', tags: ['Personal'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/future-items', operationId: 'createFutureItem', summary: 'Create future item', tags: ['Personal'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/lifestyle-activities', operationId: 'createLifestyleActivity', summary: 'Create lifestyle activity', tags: ['Personal'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/moments/{momentId}/lifestyle-activities/{activityId}', operationId: 'updateLifestyleActivity', summary: 'Update lifestyle activity', tags: ['Personal'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'delete', path: '/moments/{momentId}/lifestyle-activities/{activityId}', operationId: 'voidLifestyleActivity', summary: 'Void lifestyle activity', tags: ['Personal'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/moments/{momentId}/relationship-activities', operationId: 'recordRelationshipActivity', summary: 'Record relationship activity', tags: ['Personal'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/pulse', operationId: 'getPersonalPulse', summary: 'Personal pulse projection', tags: ['Personal'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/moments', operationId: 'listPersonalMoments', summary: 'Personal moments list', tags: ['Personal'], kind: 'read', pagination: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/life', operationId: 'getPersonalLife', summary: 'Personal life projection', tags: ['Personal'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/memory', operationId: 'getPersonalMemory', summary: 'Personal memory projection', tags: ['Personal'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/attention', operationId: 'getPersonalAttention', summary: 'Personal attention projection', tags: ['Personal'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/personal/activity', operationId: 'getPersonalActivity', summary: 'Personal activity timeline', tags: ['Personal', 'Activity'], kind: 'read', pagination: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/group/moments', operationId: 'listGroupMoments', summary: 'Group moments list', tags: ['Group'], kind: 'read', pagination: true, implStatus: 'IMPLEMENTED' },
  ...(['pulse', 'life', 'memory', 'finance', 'actions'] as const).map((facet) => ({
    method: 'get' as const,
    path: `/group/moments/{momentId}/${facet}`,
    operationId: `getGroupMoment${facet.charAt(0).toUpperCase()}${facet.slice(1)}`,
    summary: `Group moment ${facet} projection`,
    tags: ['Group'],
    kind: 'read' as const,
    implStatus: 'IMPLEMENTED' as const,
  })),
  { method: 'patch', path: '/group/moments/{momentId}/budget', operationId: 'patchGroupMomentBudget', summary: 'Update group moment budget', tags: ['Group', 'Finance'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  // P0-C: Legacy Business surface retained in the contract as UNAVAILABLE (HTTP 501).
  // Historical inventory: docs/business-rebuild/historical/business-openapi-paths-pre-p0c.json
  { method: 'get', path: '/business/moments', operationId: 'listBusinessMoments', summary: '[UNAVAILABLE] Business moments list', tags: ['Business'], kind: 'read', pagination: true, implStatus: 'UNAVAILABLE' },
  ...(['pulse', 'life', 'memory', 'finance', 'actions'] as const).map((facet) => ({
    method: 'get' as const,
    path: `/business/moments/{momentId}/${facet}`,
    operationId: `getBusinessMoment${facet.charAt(0).toUpperCase()}${facet.slice(1)}`,
    summary: `[UNAVAILABLE] Business moment ${facet} projection`,
    tags: ['Business'],
    kind: 'read' as const,
    implStatus: 'UNAVAILABLE' as const,
  })),
  { method: 'get', path: '/companies', operationId: 'listCompanies', summary: '[UNAVAILABLE] List authorized companies', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies', operationId: 'createCompany', summary: '[UNAVAILABLE] Create company', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}', operationId: 'getCompany', summary: '[UNAVAILABLE] Get company', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/companies/{companyId}', operationId: 'updateCompany', summary: '[UNAVAILABLE] Update company', tags: ['Business'], kind: 'command', idempotency: true, occ: true, implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/company/invites', operationId: 'mintCompanyInvite', summary: '[UNAVAILABLE] Mint company invite code/QR', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/company/invites/{code}', operationId: 'getCompanyInvite', summary: '[UNAVAILABLE] Preview company invite by code', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/company/invites/{code}/redeem', operationId: 'redeemCompanyInvite', summary: '[UNAVAILABLE] Redeem company invite and join', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/locations', operationId: 'listCompanyLocations', summary: '[UNAVAILABLE] List company locations', tags: ['Business', 'CompanyLocation'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies/{companyId}/locations', operationId: 'createCompanyLocation', summary: '[UNAVAILABLE] Create company location', tags: ['Business', 'CompanyLocation'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/companies/{companyId}/locations/{locationId}', operationId: 'updateCompanyLocation', summary: '[UNAVAILABLE] Update company location', tags: ['Business', 'CompanyLocation'], kind: 'command', idempotency: true, occ: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/teams', operationId: 'listCompanyTeams', summary: '[UNAVAILABLE] List company teams', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies/{companyId}/teams', operationId: 'createCompanyTeam', summary: '[UNAVAILABLE] Create company team', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/media/uploads', operationId: 'createMediaUpload', summary: 'Create signed upload intent', tags: ['Media'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/media/uploads/{uploadId}/complete', operationId: 'completeMediaUpload', summary: 'Complete media upload', tags: ['Media'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/life360', operationId: 'getLife360', summary: 'Circle (Life360) projection read', tags: ['Circle'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/ai/action-proposals/{actionProposalId}/execute', operationId: 'executeActionProposal', summary: 'Execute AI action proposal', tags: ['AI'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/business/moments/{momentId}/capacity', operationId: 'getBusinessCapacity', summary: '[UNAVAILABLE] Business team capacity heuristic', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/workload', operationId: 'getBusinessWorkload', summary: '[UNAVAILABLE] Business workload by severity proxy', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/mom-deltas', operationId: 'getBusinessMomDeltas', summary: '[UNAVAILABLE] Business revenue/expense MoM deltas', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/progress-snapshot', operationId: 'getBusinessProgressSnapshot', summary: '[UNAVAILABLE] Business forecast/review progress snapshot', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/roster', operationId: 'getBusinessRoster', summary: '[UNAVAILABLE] Business company roster', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/weekly-report', operationId: 'getBusinessWeeklyReport', summary: '[UNAVAILABLE] Business weekly activity report', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/business/moments/{momentId}/share-link', operationId: 'createBusinessShareLink', summary: '[UNAVAILABLE] Create business dashboard share link', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/operating', operationId: 'getOperatingMoment', summary: '[UNAVAILABLE] Business operating projection', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/ledger', operationId: 'getBusinessMomentLedger', summary: '[UNAVAILABLE] Business ledger projection', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/widgets', operationId: 'getBusinessMomentWidgets', summary: '[UNAVAILABLE] Business widgets', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/widgets/{widgetId}/sources', operationId: 'getBusinessMomentWidgetSources', summary: '[UNAVAILABLE] Business widget sources', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/business/moments/{momentId}/operating-events', operationId: 'recordOperatingEvent', summary: '[UNAVAILABLE] Record operating event', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/business/moments/{momentId}/operating-events/{eventId}', operationId: 'reviseOperatingEvent', summary: '[UNAVAILABLE] Revise operating event', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/business/moments/{momentId}/operating-events/{eventId}/decision', operationId: 'decideOperatingEvent', summary: '[UNAVAILABLE] Decide operating event', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/business/moments/{momentId}/operating-events/{eventId}/document', operationId: 'getOperatingDocument', summary: '[UNAVAILABLE] Operating document', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/operating-masters', operationId: 'listOperatingMasters', summary: '[UNAVAILABLE] List operating masters', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies/{companyId}/operating-masters', operationId: 'createOperatingMaster', summary: '[UNAVAILABLE] Create operating master', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/companies/{companyId}/operating-masters/{masterId}', operationId: 'updateOperatingMaster', summary: '[UNAVAILABLE] Update operating master', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'delete', path: '/companies/{companyId}/operating-masters/{masterId}', operationId: 'archiveOperatingMaster', summary: '[UNAVAILABLE] Archive operating master', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/products', operationId: 'listCompanyProducts', summary: '[UNAVAILABLE] List company products', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies/{companyId}/products', operationId: 'createCompanyProduct', summary: '[UNAVAILABLE] Create company product', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/companies/{companyId}/products/{productId}', operationId: 'updateCompanyProduct', summary: '[UNAVAILABLE] Update company product', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/products/{productId}/stock', operationId: 'getCompanyProductStock', summary: '[UNAVAILABLE] Company product stock', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'get', path: '/companies/{companyId}/operating-price-lists', operationId: 'listOperatingPriceLists', summary: '[UNAVAILABLE] List operating price lists', tags: ['Business'], kind: 'read', implStatus: 'UNAVAILABLE' },
  { method: 'post', path: '/companies/{companyId}/operating-price-lists', operationId: 'createOperatingPriceList', summary: '[UNAVAILABLE] Create operating price list', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },
  { method: 'patch', path: '/companies/{companyId}/operating-price-lists/{priceListId}', operationId: 'updateOperatingPriceList', summary: '[UNAVAILABLE] Update operating price list', tags: ['Business'], kind: 'command', idempotency: true, implStatus: 'UNAVAILABLE' },

  // NXT-B01 — Biz V1 company workspace (mounted at /v1/biz/*). Runtime gated by biz_v1_runtime.
  // Architecture-only industry commands are NOT listed here; use POST /biz/commands for executed set.
  { method: 'get', path: '/biz/foundation', operationId: 'getBizFoundation', summary: 'Business V1 foundation / feature-gate snapshot', tags: ['Biz'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/biz/companies', operationId: 'listBizCompanies', summary: 'List authorized companies for the caller', tags: ['Biz'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies', operationId: 'createBizCompany', summary: 'Create company and owner membership', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/biz/companies/{companyId}', operationId: 'getBizCompany', summary: 'Get company projection for an authorized member', tags: ['Biz'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies/{companyId}/context', operationId: 'selectBizCompanyContext', summary: 'Revalidate and select company workspace context', tags: ['Biz'], kind: 'command', implStatus: 'IMPLEMENTED' },
  { method: 'patch', path: '/biz/companies/{companyId}/settings', operationId: 'updateBizCompanySettings', summary: 'Update company profile/settings (OCC)', tags: ['Biz'], kind: 'command', idempotency: true, occ: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/biz/companies/{companyId}/memberships', operationId: 'listBizCompanyMemberships', summary: 'List company memberships', tags: ['Biz'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies/{companyId}/invites', operationId: 'inviteBizCompanyMember', summary: 'Mint company invitation (raw code once)', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/company-invites/{code}/accept', operationId: 'acceptBizCompanyInvite', summary: 'Redeem company invitation by code', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies/{companyId}/access/revoke', operationId: 'revokeBizCompanyAccess', summary: 'Revoke company membership', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies/{companyId}/roles', operationId: 'assignBizCompanyRole', summary: 'Assign canonical role template to membership', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/biz/moment-types', operationId: 'listBizMomentTypes', summary: 'Discover canonical Business Moment types', tags: ['Biz'], kind: 'read', implStatus: 'IMPLEMENTED' },
  { method: 'get', path: '/biz/companies/{companyId}/moments', operationId: 'listBizCompanyMoments', summary: 'List visible Business Moments for a company', tags: ['Biz'], kind: 'read', pagination: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/companies/{companyId}/setup-drafts', operationId: 'createBizMomentSetupDraft', summary: 'Create Moment setup draft (NXT-B02 entry)', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
  { method: 'post', path: '/biz/commands', operationId: 'executeBizCommand', summary: 'Biz command gateway (P28 executable set only)', tags: ['Biz'], kind: 'command', idempotency: true, implStatus: 'IMPLEMENTED' },
];

function pathParams(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
}

function buildOperation(ep: EndpointDef): string {
  const lines: string[] = [
    `    ${ep.method}:`,
    `      operationId: ${ep.operationId}`,
    `      summary: ${JSON.stringify(ep.summary)}`,
    `      tags: [${ep.tags.map((t) => `"${t}"`).join(', ')}]`,
    `      x-momentra-kind: ${ep.kind}`,
    `      x-momentra-impl: ${ep.implStatus}`,
  ];
  if (ep.idempotency) lines.push('      x-momentra-idempotency: required');
  if (ep.occ) lines.push('      x-momentra-occ: required');
  if (ep.pagination) lines.push('      x-momentra-pagination: cursor');

  const params = pathParams(ep.path);
  if (params.length || ep.idempotency || ep.pagination) {
    lines.push('      parameters:');
    for (const p of params) {
      lines.push(`        - $ref: '#/components/parameters/${p}Param'`);
    }
    if (ep.pagination) {
      lines.push("        - $ref: '#/components/parameters/cursorQuery'");
      lines.push("        - $ref: '#/components/parameters/limitQuery'");
    }
    if (ep.idempotency) lines.push("        - $ref: '#/components/parameters/idempotencyKeyHeader'");
    lines.push("        - $ref: '#/components/parameters/correlationIdHeader'");
  }

  lines.push('      security:');
  lines.push('        - bearerAuth: []');

  if (ep.method === 'post' || ep.method === 'patch') {
    lines.push('      requestBody:');
    lines.push('        required: true');
    lines.push('        content:');
    lines.push('          application/json:');
    lines.push('            schema:');
    lines.push('              type: object');
  }

  lines.push('      responses:');
  if (ep.implStatus === 'UNAVAILABLE') {
    lines.push("        '501':");
    lines.push("          $ref: './schemas/responses.yaml#/Error501'");
    lines.push("        '401':");
    lines.push("          $ref: './schemas/responses.yaml#/Error401'");
    lines.push("        '500':");
    lines.push("          $ref: './schemas/responses.yaml#/Error500'");
    return lines.join('\n');
  }

  const successCode = ep.method === 'post' && ep.kind === 'command' ? '201' : '200';
  const envelope = ep.kind === 'read' ? 'ProjectionEnvelope' : 'CommandEnvelope';

  lines.push(`        '${successCode}':`);
  lines.push('          description: Success');
  lines.push('          content:');
  lines.push('            application/json:');
  lines.push('              schema:');
  lines.push(`                $ref: './schemas/common.yaml#/${envelope}'`);
  lines.push("        '400':");
  lines.push("          $ref: './schemas/responses.yaml#/Error400'");
  lines.push("        '401':");
  lines.push("          $ref: './schemas/responses.yaml#/Error401'");
  lines.push("        '403':");
  lines.push("          $ref: './schemas/responses.yaml#/Error403'");
  lines.push("        '404':");
  lines.push("          $ref: './schemas/responses.yaml#/Error404'");
  if (ep.occ || ep.idempotency) {
    lines.push("        '409':");
    lines.push("          $ref: './schemas/responses.yaml#/Error409Version'");
  }
  lines.push("        '500':");
  lines.push("          $ref: './schemas/responses.yaml#/Error500'");

  return lines.join('\n');
}

function buildPaths(endpoints: EndpointDef[]): string {
  const byPath = new Map<string, EndpointDef[]>();
  for (const ep of endpoints) {
    if (!byPath.has(ep.path)) byPath.set(ep.path, []);
    byPath.get(ep.path)!.push(ep);
  }
  const lines: string[] = [];
  for (const [path, eps] of [...byPath.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  ${path}:`);
    for (const ep of eps) {
      lines.push(buildOperation(ep));
    }
  }
  return lines.join('\n');
}

const components = `
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: Firebase ID token (Authorization Bearer)
  parameters:
    correlationIdHeader:
      name: X-Correlation-Id
      in: header
      required: false
      schema:
        type: string
        format: uuid
      description: Optional client correlation ID; echoed in responses.
    idempotencyKeyHeader:
      name: Idempotency-Key
      in: header
      required: true
      schema:
        type: string
        minLength: 8
        maxLength: 128
    cursorQuery:
      name: cursor
      in: query
      schema:
        type: string
    limitQuery:
      name: limit
      in: query
      schema:
        type: integer
        minimum: 1
        maximum: 100
        default: 20
    momentIdParam:
      name: momentId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    deviceIdParam:
      name: deviceId
      in: path
      required: true
      schema:
        type: string
    pollIdParam:
      name: pollId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    bookingIdParam:
      name: bookingId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    weddingRecordIdParam:
      name: weddingRecordId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    groupRecordIdParam:
      name: groupRecordId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    companyIdParam:
      name: companyId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    codeParam:
      name: code
      in: path
      required: true
      schema:
        type: string
        minLength: 8
        maxLength: 8
        pattern: '^[a-hj-np-z2-9]{8}$'
    locationIdParam:
      name: locationId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    uploadIdParam:
      name: uploadId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    actionProposalIdParam:
      name: actionProposalId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    eventIdParam:
      name: eventId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    activityIdParam:
      name: activityId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    masterIdParam:
      name: masterId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    priceListIdParam:
      name: priceListId
      in: path
      required: true
      schema:
        type: string
        format: uuid
    widgetIdParam:
      name: widgetId
      in: path
      required: true
      schema:
        type: string
        minLength: 1
        maxLength: 64
        description: Widget contract id (e.g. P02, MKT-ATTRIBUTION, MFG-STOCK)
    productIdParam:
      name: productId
      in: path
      required: true
      schema:
        type: string
        format: uuid
  schemas:
    Money:
      $ref: './schemas/common.yaml#/Money'
    ErrorEnvelope:
      $ref: './schemas/common.yaml#/ErrorEnvelope'
    CommandEnvelope:
      $ref: './schemas/common.yaml#/CommandEnvelope'
    ProjectionEnvelope:
      $ref: './schemas/common.yaml#/ProjectionEnvelope'
    MeResponse:
      $ref: './schemas/common.yaml#/MeResponse'
    MomentCreateRequest:
      $ref: './schemas/common.yaml#/MomentCreateRequest'
    ExpenseCreateRequest:
      $ref: './schemas/common.yaml#/ExpenseCreateRequest'
    PollResponse:
      $ref: './schemas/common.yaml#/PollResponse'
    CompanyLocationResponse:
      $ref: './schemas/common.yaml#/CompanyLocationResponse'
    ActivityItem:
      $ref: './schemas/common.yaml#/ActivityItem'
`;

const header = `openapi: 3.1.0
info:
  title: Momentra API
  version: 1.0.0
  description: |
    Authoritative /v1 transport contract (Phase 2 freeze).
    PostgreSQL is canonical truth; this spec defines HTTP transport only.
    Work and Finance commands are moment-scoped (single canonical engines).
    Group context uses GROUP-domain moments — no separate /groups CRUD entity.
    Circle full CRUD is CONTRACT_DEFERRED; GET /life360 is the Circle read projection.
    P0-C: Legacy Business routes (/business/*, /companies/*, /company/invites/*) are
    temporarily UNAVAILABLE (HTTP 501 BUSINESS_UNAVAILABLE) pending unified rebuild.
    Historical Business path inventory: docs/business-rebuild/historical/.
    NXT-B01: Authoritative Business V1 company workspace is /biz/* (tag Biz).
    Runtime is fail-closed unless biz_v1_runtime / BIZ_V1_RUNTIME_ENABLED is enabled.
    POST /biz/commands exposes only the executable P28 command set — architecture-only
    commands remain unavailable and must not be assumed by clients.
servers:
  - url: /v1
    description: Product API
paths:
`;

const root = join(__dirname, '..');
const outPath = join(root, 'openapi', 'momentra-v1.yaml');
writeFileSync(outPath, header + buildPaths(ENDPOINTS) + components, 'utf8');

const inventory = ENDPOINTS.map((e) => ({
  method: e.method.toUpperCase(),
  path: `/v1${e.path}`,
  operationId: e.operationId,
  domain: e.tags[0],
  kind: e.kind,
  auth: true,
  idempotency: !!e.idempotency,
  occ: !!e.occ,
  pagination: !!e.pagination,
  implStatus: e.implStatus,
}));

writeFileSync(join(root, 'openapi', 'endpoint-inventory.json'), JSON.stringify(inventory, null, 2));

console.log('Generated', outPath);
console.log(
  JSON.stringify(
    {
      total: ENDPOINTS.length,
      get: ENDPOINTS.filter((e) => e.method === 'get').length,
      post: ENDPOINTS.filter((e) => e.method === 'post').length,
      patch: ENDPOINTS.filter((e) => e.method === 'patch').length,
      delete: ENDPOINTS.filter((e) => e.method === 'delete').length,
      commands: ENDPOINTS.filter((e) => e.kind === 'command').length,
      reads: ENDPOINTS.filter((e) => e.kind === 'read').length,
    },
    null,
    2
  )
);
