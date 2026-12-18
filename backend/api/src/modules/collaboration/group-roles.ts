/**
 * V8.9 display and write policy. Stored participant codes stay compatible.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';

export const GROUP_DUTIES = [
  'TREASURER',
  'EVENT_HOST',
  'COORDINATOR',
  'CONTENT_MODERATOR',
  'MEMBERSHIP_MANAGER',
] as const;

export type GroupDuty = (typeof GROUP_DUTIES)[number];

const ROLE_ALIASES: Record<string, string> = {
  OWNER: 'ORGANIZER',
  MODERATOR: 'CO_ORGANIZER',
  MEMBER: 'PARTICIPANT',
  VIEWER: 'OBSERVER',
  ORGANIZER: 'ORGANIZER',
  CO_ORGANIZER: 'CO_ORGANIZER',
  PARTICIPANT: 'PARTICIPANT',
  RESIDENT: 'RESIDENT',
  CONTRIBUTOR: 'CONTRIBUTOR',
  OBSERVER: 'OBSERVER',
};

const VIEWER_CREATE_KINDS = new Set(['rsvp', 'help', 'feedback', 'claims']);

export function canonicalRoleCode(roleCode: string): string {
  const mapped = ROLE_ALIASES[roleCode.trim().toUpperCase()];
  if (!mapped) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown group role: ${roleCode}`, 400);
  }
  return mapped;
}

export function v89RoleLabel(roleCode: string, isGuest: boolean): string {
  if (isGuest) return 'Guest';
  switch (roleCode) {
    case 'ORGANIZER':
      return 'Owner';
    case 'CO_ORGANIZER':
      return 'Moderator';
    case 'OBSERVER':
      return 'Viewer';
    default:
      return 'Member';
  }
}

export function normalizeDuties(raw: unknown): GroupDuty[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(GROUP_DUTIES);
  const next: GroupDuty[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const code = item.trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (allowed.has(code) && !next.includes(code as GroupDuty)) next.push(code as GroupDuty);
  }
  return next;
}

export function assertCallerIsOwner(role: string): void {
  if (role !== 'ORGANIZER') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Only the owner can change roles, duties, or membership.', 403);
  }
}

export function assertGroupEditAllowed(role: string): void {
  if (role === 'OBSERVER') {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Viewers can add supported new records and cannot edit existing shared records.',
      403
    );
  }
}

export function assertGroupRecordCreateAllowed(role: string, kind: string): void {
  if (role !== 'OBSERVER') return;
  if (!VIEWER_CREATE_KINDS.has(kind)) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Viewers can submit only supported new records.',
      403
    );
  }
}
