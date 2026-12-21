import type { Tone } from '../helpers/format';
import type { Role } from './user.models';

/**
 * Audit log (brief §10.1, extra feature), as returned by GET /api/audit-logs.
 * `userId` / `userName` are null when a background job made the change.
 */
export interface AuditLogDto {
  id: number;
  userId: number | null;
  userName: string | null;
  userRole: Role | null;
  action: AuditAction;
  entityName: AuditEntity;
  entityId: number;
  /** What changed, as JSON text; see describeAuditDetails(). */
  details: string | null;
  timestamp: string;
}

/** A user who appears in the log, for the user filter (GET /api/audit-logs/actors). */
export interface AuditActorDto {
  id: number;
  fullName: string;
  role: Role;
}

export interface AuditLogQuery {
  userId?: number;
  systemOnly?: boolean;
  action?: AuditAction;
  /** ISO date-time, inclusive. */
  from?: string;
  /** ISO date-time, exclusive. */
  to?: string;
  page?: number;
  pageSize?: number;
}

export const AUDIT_ACTIONS = [
  'RoleChanged',
  'UserDeactivated',
  'UserReactivated',
  'ScoreRuleChanged',
  'DisputeAccepted',
  'DisputeDismissed',
  'CoachingScheduled',
  'CoachingRescheduled',
  'CoachingCompleted',
  'CoachingMissed',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditEntity = 'User' | 'ScoreRule' | 'DrivingEvent' | 'CoachingSession';

/** How each action is shown: a readable label and the tone of its badge. */
export const AUDIT_ACTION_INFO: Readonly<Record<AuditAction, { label: string; tone: Tone }>> = {
  RoleChanged: { label: 'Role changed', tone: 'primary' },
  UserDeactivated: { label: 'Account deactivated', tone: 'danger' },
  UserReactivated: { label: 'Account reactivated', tone: 'success' },
  ScoreRuleChanged: { label: 'Score rule changed', tone: 'warning' },
  DisputeAccepted: { label: 'Dispute: event kept', tone: 'info' },
  DisputeDismissed: { label: 'Dispute: event removed', tone: 'success' },
  CoachingScheduled: { label: 'Coaching scheduled', tone: 'info' },
  CoachingRescheduled: { label: 'Coaching rescheduled', tone: 'info' },
  CoachingCompleted: { label: 'Coaching completed', tone: 'success' },
  CoachingMissed: { label: 'Coaching missed', tone: 'warning' },
};

/** The record each kind of entity refers to, and the page that lists it. */
export const AUDIT_ENTITY_INFO: Readonly<Record<AuditEntity, { label: string; path: string }>> = {
  User: { label: 'Account', path: '/users' },
  ScoreRule: { label: 'Score rule', path: '/score-rules' },
  DrivingEvent: { label: 'Driving event', path: '/events' },
  CoachingSession: { label: 'Coaching session', path: '/coaching' },
};
