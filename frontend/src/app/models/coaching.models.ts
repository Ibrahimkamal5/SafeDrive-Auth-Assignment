import type { PagedQuery, PagedResult } from './api.models';

export type CoachingSessionStatus = 'Scheduled' | 'Completed' | 'Missed';

export interface CoachingSessionDto {
  id: number;
  driverId: number;
  driverName: string;
  managerId: number;
  managerName: string;
  scheduledAt: string;
  topic: string;
  status: CoachingSessionStatus;
  notes: string | null;
  createdAt: string;
  events: {
    id: number;
    tripId: number;
    driverId: number;
    type: string;
    severity: string;
    occurredAt: string;
  }[];
}

export interface CoachingSessionQuery extends PagedQuery {
  driverId?: number;
  status?: CoachingSessionStatus;
  from?: string;
  to?: string;
  sortBy?: 'scheduledAt';
  sortDirection?: 'asc' | 'desc';
}

export interface CreateCoachingSessionRequest {
  driverId: number;
  scheduledAt: string;
  topic: string;
  eventIds: number[];
}

export interface RescheduleCoachingSessionRequest {
  scheduledAt: string;
}

export interface CompleteCoachingSessionRequest {
  notes: string;
}

export type CoachingSessionPage = PagedResult<CoachingSessionDto>;
